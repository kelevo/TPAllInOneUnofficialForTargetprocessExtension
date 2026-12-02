import { describe, expect, it, vi } from 'vitest';

const postMessageSpy = vi.fn(async () => true);
let capturedMessageHandler: ((msg: unknown) => void) | undefined;

vi.mock('vscode', () => ({
  ViewColumn: { One: 1 },
  window: {
    createWebviewPanel: vi.fn(() => ({
      title: '',
      webview: {
        cspSource: 'vscode-webview://timesheet',
        html: '',
        postMessage: postMessageSpy,
        onDidReceiveMessage: vi.fn((cb: (msg: unknown) => void) => {
          capturedMessageHandler = cb;
          return { dispose: vi.fn() };
        })
      },
      reveal: vi.fn(),
      onDidDispose: vi.fn(() => ({ dispose: vi.fn() })),
      dispose: vi.fn()
    }))
  }
}));

import { GlobalStatePort, SecretAuthService, SecretStoragePort } from '../../src/auth/SecretAuthService';
import { TargetprocessClient } from '../../src/client/TargetprocessClient';
import { TpTimesheetWebviewPanel } from '../../src/views/TpTimesheetWebviewPanel';

function createAuth(initialToken?: string) {
  const secretMap = new Map<string, string>();
  if (initialToken) {
    secretMap.set('targetprocess.apiKey', initialToken);
  }
  const globalMap = new Map<string, unknown>();

  const secrets: SecretStoragePort = {
    get: async (key) => secretMap.get(key),
    store: async (key, value) => {
      secretMap.set(key, value);
    },
    delete: async (key) => {
      secretMap.delete(key);
    }
  };

  const globalState: GlobalStatePort = {
    get: <T>(key: string) => globalMap.get(key) as T | undefined,
    update: async (key, value) => {
      globalMap.set(key, value);
    }
  };

  return new SecretAuthService(secrets, globalState);
}

describe('TpTimesheetWebviewPanel', () => {
  it('carga la tabla semanal y sanitiza errores HTTP sin exponer el API_KEY', async () => {
    const secret = 'ts-secret-token-never-leaked';
    const client = {
      validateConnection: vi.fn(async () => ({ id: 42, fullName: 'Patrick Hernandez' })),
      getUserTimeEntries: vi.fn(async () => {
        throw new Error(`HTTP 500 en /api/v1/Times?access_token=${secret}`);
      }),
      getViewActivities: vi.fn(async () => [])
    } as unknown as TargetprocessClient;

    const panel = new TpTimesheetWebviewPanel({
      authService: createAuth(secret),
      client,
      onSelectActivity: vi.fn(async () => undefined)
    });

    await panel.open('2026-11-23');

    expect(panel.getState().errorMessage).toContain('[REDACTED]');
    expect(panel.getState().errorMessage).not.toContain(secret);
    expect(postMessageSpy).toHaveBeenCalled();
  });

  it('soporta navegación a meses pasados (shiftMonth) y salto por fecha (jumpToDate)', async () => {
    const getUserTimeEntries = vi.fn(async () => []);
    const client = {
      validateConnection: vi.fn(async () => ({ id: 42, fullName: 'Patrick Hernandez' })),
      getUserTimeEntries,
      getViewActivities: vi.fn(async () => [])
    } as unknown as TargetprocessClient;

    const panel = new TpTimesheetWebviewPanel({
      authService: createAuth('valid-token'),
      client,
      onSelectActivity: vi.fn(async () => undefined)
    });

    await panel.open('2026-11-23');
    expect(panel.getState().model?.weekStartIso).toBe('2026-11-23');

    capturedMessageHandler?.({ type: 'shiftMonth', payload: { deltaMonths: -1 } });
    await vi.waitFor(() => {
      expect(panel.getState().model?.weekStartIso).toBe('2026-10-19');
    });

    capturedMessageHandler?.({ type: 'jumpToDate', payload: { dateIso: '2026-08-14' } });
    await vi.waitFor(() => {
      expect(panel.getState().model?.weekStartIso).toBe('2026-08-10');
    });
  });

  it('envía POST /api/v1/Times al confirmar Save en Add Time y recarga totales', async () => {
    const createTimeEntry = vi.fn(async () => ({
      id: 900,
      spentHours: 2.5,
      remainHours: 1,
      dateIso: '2026-11-26'
    }));
    const onTimeEntryCreated = vi.fn(async () => undefined);
    const getUserTimeEntries = vi.fn(async () => []);
    const client = {
      validateConnection: vi.fn(async () => ({ id: 42, fullName: 'Patrick Hernandez' })),
      getUserTimeEntries,
      getViewActivities: vi.fn(async () => [])
    } as unknown as TargetprocessClient;

    const panel = new TpTimesheetWebviewPanel({
      authService: createAuth('valid-token'),
      client,
      uiWriteClient: { createTimeEntry } as never,
      onSelectActivity: vi.fn(async () => undefined),
      onTimeEntryCreated
    });

    await panel.open('2026-11-23');
    capturedMessageHandler?.({
      type: 'submitAddTime',
      payload: {
        entityId: 142234,
        dateIso: '2026-11-26',
        spentHours: 2.5,
        remainHours: 1,
        description: 'Pruebas'
      }
    });

    await vi.waitFor(() => {
      expect(createTimeEntry).toHaveBeenCalledTimes(1);
      expect(onTimeEntryCreated).toHaveBeenCalledTimes(1);
    });
  });

  it('rechaza actividades ajenas (ID fuera de la hoja cargada) y bloquea doble envío concurrente (inFlight lock)', async () => {
    let releaseFirst!: () => void;
    const createTimeEntry = vi.fn(
      () =>
        new Promise((resolve) => {
          releaseFirst = () =>
            resolve({ id: 901, spentHours: 1, dateIso: '2026-11-26' });
        })
    );
    const client = {
      validateConnection: vi.fn(async () => ({ id: 42, fullName: 'Patrick Hernandez' })),
      getUserTimeEntries: vi.fn(async () => []),
      getViewActivities: vi.fn(async () => [
        {
          id: 142234,
          kind: 'Task',
          typeBadge: 'Task',
          title: 'Tarea propia',
          rawStage: 'En progreso',
          canonicalStage: 'En progreso',
          assignees: [{ id: 42, fullName: 'Patrick Hernandez' }],
          entityUrl: 'https://ptxit.tpondemand.com/entity/142234'
        }
      ])
    } as unknown as TargetprocessClient;

    const panel = new TpTimesheetWebviewPanel({
      authService: createAuth('valid-token'),
      client,
      uiWriteClient: { createTimeEntry } as never,
      onSelectActivity: vi.fn(async () => undefined)
    });

    await panel.open('2026-11-23');

    // 1. Intento sobre ID ajeno #999999 -> rechazado sin llamar a createTimeEntry
    postMessageSpy.mockClear();
    capturedMessageHandler?.({
      type: 'submitAddTime',
      payload: {
        entityId: 999999,
        dateIso: '2026-11-26',
        spentHours: 2
      }
    });

    await vi.waitFor(() => {
      const errCall = postMessageSpy.mock.calls.find(
        (c) => (c[0] as { type?: string })?.type === 'addTimeResult'
      );
      expect(errCall).toBeDefined();
    });
    expect(createTimeEntry).not.toHaveBeenCalled();

    // 2. Doble clic concurrente sobre ID válido #142234 -> solo 1 POST en vuelo
    capturedMessageHandler?.({
      type: 'submitAddTime',
      payload: { entityId: 142234, dateIso: '2026-11-26', spentHours: 1 }
    });
    capturedMessageHandler?.({
      type: 'submitAddTime',
      payload: { entityId: 142234, dateIso: '2026-11-26', spentHours: 1 }
    });

    await vi.waitFor(() => {
      expect(createTimeEntry).toHaveBeenCalledTimes(1);
    });
    releaseFirst();
  });
});
