import { describe, expect, it, vi } from 'vitest';

const postMessageSpy = vi.fn(async () => true);
const disposeSpy = vi.fn();
let capturedMessageHandler: ((msg: unknown) => Promise<void> | void) | undefined;

vi.mock('vscode', () => ({
  ViewColumn: { One: 1 },
  window: {
    createWebviewPanel: vi.fn(() => ({
      title: '',
      webview: {
        cspSource: 'vscode-webview://detail',
        html: '',
        postMessage: postMessageSpy,
        onDidReceiveMessage: vi.fn((cb: (msg: unknown) => Promise<void> | void) => {
          capturedMessageHandler = cb;
          return { dispose: vi.fn() };
        })
      },
      reveal: vi.fn(),
      onDidDispose: vi.fn(() => ({ dispose: vi.fn() })),
      dispose: disposeSpy
    }))
  }
}));

import { GlobalStatePort, SecretAuthService, SecretStoragePort } from '../../src/auth/SecretAuthService';
import { TargetprocessClient } from '../../src/client/TargetprocessClient';
import { TargetprocessUiWriteClient } from '../../src/client/TargetprocessUiWriteClient';
import { normalizeStage } from '../../src/domain/stageNormalizer';
import { TpDetailWebviewPanel } from '../../src/views/TpDetailWebviewPanel';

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

describe('TpDetailWebviewPanel', () => {
  it('carga detalle de solo lectura y actualiza el panel en el editor', async () => {
    const client = {
      getActivityDetail: vi.fn(async () => ({
        id: 161582,
        kind: 'Task' as const,
        typeBadge: 'Task' as const,
        title: 'T-F05-01-05 - Ajustes después de pruebas',
        rawStage: 'En progreso',
        canonicalStage: normalizeStage('En progreso'),
        project: { id: 10, name: 'Cancelación de cargos por excedente' },
        team: { id: 5, name: 'DesarrolloTI' },
        assignees: [{ id: 42, fullName: 'Patrick Hernandez' }],
        entityUrl: 'https://ptxit.tpondemand.com/entity/161582',
        sanitizedDescriptionHtml: '<p>Detalle seguro</p>',
        hasDescription: true,
        relatedTasks: [],
        comments: [
          {
            id: 901,
            authorName: 'Laura QA',
            createDate: '2026-11-26T00:00:00.000Z',
            sanitizedHtml: '<p>Aprobado</p>'
          }
        ]
      }))
    } as unknown as TargetprocessClient;

    const panel = new TpDetailWebviewPanel({
      authService: createAuth('valid-token'),
      client
    });

    await panel.showActivity('Task', 161582);

    expect(panel.getState().detail?.id).toBe(161582);
    expect(panel.getState().errorMessage).toBeNull();
    expect(postMessageSpy).toHaveBeenCalled();
  });

  it('sanitiza errores HTTP al fallar la consulta de detalle sin exponer el API_KEY', async () => {
    const secret = 'detail-secret-token-xyz';
    const client = {
      getActivityDetail: vi.fn(async () => {
        throw new Error(`HTTP 500 en https://ptxit.tpondemand.com/api/v1/Tasks/161582?access_token=${secret}`);
      })
    } as unknown as TargetprocessClient;

    const panel = new TpDetailWebviewPanel({
      authService: createAuth(secret),
      client
    });

    await panel.showActivity('Task', 161582);

    expect(panel.getState().errorMessage).toContain('[REDACTED]');
    expect(panel.getState().errorMessage).not.toContain(secret);
  });

  it('publica un comentario manual via submitComment y refresca inmediatamente el detalle', async () => {
    postMessageSpy.mockClear();
    const validateConnection = vi.fn(async () => ({
      id: 42,
      fullName: 'Patrick Hernandez'
    }));
    const getActivityDetail = vi.fn(async () => ({
      id: 161582,
      kind: 'Task' as const,
      typeBadge: 'Task' as const,
      title: 'T-F05-01-05 - Ajustes',
      rawStage: 'En progreso',
      canonicalStage: normalizeStage('En progreso'),
      project: { id: 10, name: 'Cancelación' },
      team: { id: 5, name: 'DesarrolloTI' },
      assignees: [{ id: 42, fullName: 'Patrick Hernandez' }],
      entityUrl: 'https://ptxit.tpondemand.com/entity/161582',
      sanitizedDescriptionHtml: '<p>Detalle</p>',
      hasDescription: true,
      relatedTasks: [],
      comments: [
        {
          id: 901,
          authorName: 'Laura QA',
          createDate: '2026-11-26T00:00:00.000Z',
          sanitizedHtml: '<p>Aprobado</p>'
        }
      ]
    }));

    const createComment = vi.fn(async () => ({
      id: 902,
      entityId: 161582,
      description: '<p>Avance confirmado</p>'
    }));

    const panel = new TpDetailWebviewPanel({
      authService: createAuth('valid-token'),
      client: { getActivityDetail, validateConnection } as unknown as TargetprocessClient,
      uiWriteClient: { createComment } as unknown as TargetprocessUiWriteClient
    });

    await panel.showActivity('Task', 161582);
    expect(getActivityDetail).toHaveBeenCalledTimes(1);
    expect(capturedMessageHandler).toBeDefined();

    capturedMessageHandler?.({
      type: 'submitComment',
      payload: {
        entityId: 161582,
        text: 'Avance confirmado',
        notifyCreator: true,
        notifyAssigned: false
      }
    });

    await vi.waitFor(() => {
      expect(getActivityDetail).toHaveBeenCalledTimes(2);
    });

    expect(createComment).toHaveBeenCalledTimes(1);
    expect(createComment).toHaveBeenCalledWith(
      'https://ptxit.tpondemand.com',
      'valid-token',
      42,
      expect.objectContaining({
        entityId: 161582,
        rawText: 'Avance confirmado',
        notifyCreator: true,
        notifyAssigned: false
      })
    );
    expect(postMessageSpy).toHaveBeenCalledWith({
      type: 'commentResult',
      payload: { ok: true }
    });
  });

  it('sanitiza errores al fallar submitComment sin exponer el API_KEY', async () => {
    postMessageSpy.mockClear();
    const secret = 'comment-secret-token-abc';
    const validateConnection = vi.fn(async () => ({
      id: 42,
      fullName: 'Patrick Hernandez'
    }));
    const getActivityDetail = vi.fn(async () => ({
      id: 161582,
      kind: 'Task' as const,
      typeBadge: 'Task' as const,
      title: 'T-F05-01-05 - Ajustes',
      rawStage: 'En progreso',
      canonicalStage: normalizeStage('En progreso'),
      project: { id: 10, name: 'Cancelación' },
      team: { id: 5, name: 'DesarrolloTI' },
      assignees: [],
      entityUrl: 'https://ptxit.tpondemand.com/entity/161582',
      sanitizedDescriptionHtml: '<p>Detalle</p>',
      hasDescription: true,
      relatedTasks: [],
      comments: []
    }));

    const createComment = vi.fn(async () => {
      throw new Error(`HTTP 403 en https://ptxit.tpondemand.com/api/v1/Comments?access_token=${secret}`);
    });

    const panel = new TpDetailWebviewPanel({
      authService: createAuth(secret),
      client: { getActivityDetail, validateConnection } as unknown as TargetprocessClient,
      uiWriteClient: { createComment } as unknown as TargetprocessUiWriteClient
    });

    await panel.showActivity('Task', 161582);
    capturedMessageHandler?.({
      type: 'submitComment',
      payload: {
        entityId: 161582,
        text: 'Intento sin permiso',
        notifyCreator: false,
        notifyAssigned: false
      }
    });

    await vi.waitFor(() => {
      const resultCall = postMessageSpy.mock.calls.find(
        (call) => (call[0] as { type?: string })?.type === 'commentResult'
      );
      expect(resultCall).toBeDefined();
    });

    const resultCall = postMessageSpy.mock.calls.find(
      (call) => (call[0] as { type?: string })?.type === 'commentResult'
    );
    const payload = (resultCall?.[0] as { payload: { ok: boolean; errorMessage: string } }).payload;
    expect(payload.ok).toBe(false);
    expect(payload.errorMessage).toContain('[REDACTED]');
    expect(payload.errorMessage).not.toContain(secret);
  });

  it('rechaza comentarios sobre un entityId desfasado (anti-stale) y bloquea doble envío concurrente', async () => {
    postMessageSpy.mockClear();
    const validateConnection = vi.fn(async () => ({
      id: 42,
      fullName: 'Patrick Hernandez'
    }));
    const getActivityDetail = vi.fn(async () => ({
      id: 161582,
      kind: 'Task' as const,
      typeBadge: 'Task' as const,
      title: 'T-F05-01-05 - Ajustes',
      rawStage: 'En progreso',
      canonicalStage: normalizeStage('En progreso'),
      project: { id: 10, name: 'Cancelación' },
      team: { id: 5, name: 'DesarrolloTI' },
      assignees: [],
      entityUrl: 'https://ptxit.tpondemand.com/entity/161582',
      sanitizedDescriptionHtml: '<p>Detalle</p>',
      hasDescription: true,
      relatedTasks: [],
      comments: []
    }));

    let releaseFirst!: () => void;
    const createComment = vi.fn(
      () =>
        new Promise((resolve) => {
          releaseFirst = () => resolve({ id: 950, entityId: 161582 });
        })
    );

    const panel = new TpDetailWebviewPanel({
      authService: createAuth('valid-token'),
      client: { getActivityDetail, validateConnection } as unknown as TargetprocessClient,
      uiWriteClient: { createComment } as unknown as TargetprocessUiWriteClient
    });

    await panel.showActivity('Task', 161582);

    // 1. Intento stale contra entidad #999999 distinta a #161582 -> rechazado
    capturedMessageHandler?.({
      type: 'submitComment',
      payload: {
        entityId: 999999,
        entityType: 'Task',
        text: 'Comentario desfasado'
      }
    });

    await vi.waitFor(() => {
      const errCall = postMessageSpy.mock.calls.find(
        (call) => (call[0] as { type?: string })?.type === 'commentResult'
      );
      expect(errCall).toBeDefined();
    });
    expect(createComment).not.toHaveBeenCalled();

    // 2. Doble clic concurrente sobre #161582 -> solo 1 POST en vuelo
    capturedMessageHandler?.({
      type: 'submitComment',
      payload: { entityId: 161582, entityType: 'Task', text: 'Comentario único' }
    });
    capturedMessageHandler?.({
      type: 'submitComment',
      payload: { entityId: 161582, entityType: 'Task', text: 'Comentario único' }
    });

    await vi.waitFor(() => {
      expect(createComment).toHaveBeenCalledTimes(1);
    });
    releaseFirst();
  });
});
