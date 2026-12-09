import { describe, expect, it, vi } from 'vitest';

const vscodeMocks = vi.hoisted(() => ({
  showInformationMessage: vi.fn(async () => undefined),
  showWarningMessage: vi.fn(async () => undefined)
}));

vi.mock('vscode', () => ({
  window: {
    showInformationMessage: vscodeMocks.showInformationMessage,
    showWarningMessage: vscodeMocks.showWarningMessage
  }
}));

import { GlobalStatePort, SecretAuthService, SecretStoragePort } from '../../src/auth/SecretAuthService';
import { TargetprocessClient } from '../../src/client/TargetprocessClient';
import { normalizeStage } from '../../src/domain/stageNormalizer';
import {
  SIDEBAR_NESTED_VIEWS,
  TpSidebarWebviewProvider
} from '../../src/views/TpSidebarWebviewProvider';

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

describe('TpSidebarWebviewProvider', () => {
  it('entra en estado no autenticado cuando no hay API_KEY', async () => {
    const provider = new TpSidebarWebviewProvider({
      authService: createAuth(),
      client: {} as TargetprocessClient,
      onRequestConfigure: vi.fn(async () => undefined),
      onOpenSettingsMenu: vi.fn(async () => undefined),
      onSelectActivity: vi.fn(async () => undefined)
    });

    await provider.refresh();
    expect(provider.buildStatePayload().authenticated).toBe(false);
  });

  it('carga Árbol completo por defecto, cambia a Asignaciones, abre detalle y nunca filtra el API_KEY', async () => {
    const secret = 'sidebar-secret-token-never-exposed';
    const onSelectActivity = vi.fn(async () => undefined);
    const onOpenSettingsMenu = vi.fn(async () => undefined);
    const onOpenFullTimesheet = vi.fn(async () => undefined);
    const onExportMonthlyTimesheet = vi.fn(async () => undefined);

    const client = {
      validateConnection: vi.fn(async () => ({ id: 42, fullName: 'Patrick J. Hernandez' })),
      getUserAvatarDataUri: vi.fn(async () => 'data:image/png;base64,iVBORw0KGgo='),
      getUserTimeEntries: vi.fn(async () => []),
      getAssignedWorkItems: vi.fn(async () => ({
        features: [],
        userStories: [
          {
            id: 142212,
            name: 'US-F05-01 Mostrar bandeja',
            state: 'En progreso',
            project: { id: 10, name: 'Cancelación de cargos' }
          }
        ],
        tasks: [],
        bugs: []
      })),
      getFilterCatalogs: vi.fn(async () => ({
        projects: [{ id: 10, name: 'Cancelación de cargos' }],
        teams: [{ id: 5, name: 'DesarrolloTI' }],
        users: [{ id: 42, fullName: 'Patrick J. Hernandez' }],
        entityStates: []
      })),
      getViewActivities: vi.fn(async () => [
        {
          id: 161582,
          kind: 'Task' as const,
          typeBadge: 'Task' as const,
          title: 'T-F05-01-05 - Ajustes después de pruebas',
          rawStage: 'En progreso',
          canonicalStage: normalizeStage('En progreso'),
          project: { id: 10, name: 'Cancelación de cargos' },
          team: { id: 5, name: 'DesarrolloTI' },
          assignees: [{ id: 42, fullName: 'Patrick J. Hernandez' }],
          entityUrl: 'https://ptxit.tpondemand.com/entity/161582'
        }
      ])
    } as unknown as TargetprocessClient;

    const provider = new TpSidebarWebviewProvider({
      authService: createAuth(secret),
      client,
      onRequestConfigure: vi.fn(async () => undefined),
      onOpenSettingsMenu,
      onSelectActivity,
      onOpenFullTimesheet,
      onExportMonthlyTimesheet
    });

    await provider.refresh();
    const initial = provider.buildStatePayload();
    expect(initial.authenticated).toBe(true);
    expect(initial.mainTab).toBe('TIMESHEET');
    expect(initial.user?.avatarDataUri).toBe('data:image/png;base64,iVBORw0KGgo=');
    expect(initial.timesheet?.days).toHaveLength(7);

    await provider.handleMessage({ type: 'switchMainTab', payload: { tab: 'TREE' } });
    expect(provider.buildStatePayload().treeNodes).toHaveLength(1);

    await provider.handleMessage({ type: 'switchMainTab', payload: { tab: 'TIMESHEET' } });
    expect(provider.buildStatePayload().timesheet?.days).toHaveLength(7);
    await provider.handleMessage({ type: 'jumpTimesheetDate', payload: { dateIso: '2026-11-27' } });
    expect(provider.buildStatePayload().timesheet?.weekStartIso).toBe('2026-11-23');
    await provider.handleMessage({ type: 'shiftTimesheetMonth', payload: { deltaMonths: -1 } });
    expect(provider.buildStatePayload().timesheet?.weekStartIso).toBe('2026-10-19');
    await provider.handleMessage({ type: 'openFullTimesheet' });
    expect(onOpenFullTimesheet).toHaveBeenCalledTimes(1);
    await provider.handleMessage({
      type: 'exportMonthlyTimesheet',
      payload: { yearMonth: '2026-11' }
    });
    expect(onExportMonthlyTimesheet).toHaveBeenCalledWith('2026-11');

    await provider.handleMessage({ type: 'openSettingsMenu' });
    expect(onOpenSettingsMenu).toHaveBeenCalledTimes(1);

    await provider.handleMessage({ type: 'switchMainTab', payload: { tab: 'VIEWS' } });
    const viewsState = provider.buildStatePayload();
    expect(viewsState.nestedViews.map((v) => v.name)).toEqual([
      'Asignadas',
      'Todas',
      'Bugs',
      'Tasks',
      'Features'
    ]);
    expect(SIDEBAR_NESTED_VIEWS).toHaveLength(5);
    expect(viewsState.visibleItems).toHaveLength(1);
    expect(JSON.stringify(viewsState)).not.toContain(secret);

    await provider.handleMessage({
      type: 'selectActivity',
      payload: { kind: 'Task', id: 161582 }
    });
    expect(onSelectActivity).toHaveBeenCalledWith('Task', 161582);
  });

  it('emite notificaciones nativas del IDE una sola vez por ID sin duplicar en refrescos posteriores', async () => {
    vscodeMocks.showInformationMessage.mockClear();
    vscodeMocks.showWarningMessage.mockClear();

    const client = {
      validateConnection: vi.fn(async () => ({ id: 42, fullName: 'Patrick J. Hernandez' })),
      getUserAvatarDataUri: vi.fn(async () => undefined),
      getFilterCatalogs: vi.fn(async () => ({
        projects: [{ id: 10, name: 'Proyecto Demo' }],
        teams: [],
        users: [{ id: 42, fullName: 'Patrick J. Hernandez' }],
        entityStates: []
      })),
      getViewActivities: vi.fn(async () => [
        {
          id: 5001,
          kind: 'Task' as const,
          typeBadge: 'Task' as const,
          title: 'Completar integración',
          rawStage: 'En progreso',
          canonicalStage: normalizeStage('En progreso'),
          project: { id: 10, name: 'Proyecto Demo' },
          assignees: [{ id: 42, fullName: 'Patrick J. Hernandez' }],
          progress: { timeSpentHours: 8, timeRemainHours: 0, percent: 100 },
          entityUrl: 'https://ptxit.tpondemand.com/entity/5001'
        }
      ])
    } as unknown as TargetprocessClient;

    const provider = new TpSidebarWebviewProvider({
      authService: createAuth('token-123'),
      client,
      getLatestLoggedDateIso: () => '2099-12-31',
      onRequestConfigure: vi.fn(async () => undefined),
      onOpenSettingsMenu: vi.fn(async () => undefined),
      onSelectActivity: vi.fn(async () => undefined)
    });

    const mockView = {
      webview: {
        cspSource: 'vscode-webview:',
        options: {},
        html: '',
        postMessage: vi.fn(async () => true),
        onDidReceiveMessage: vi.fn()
      },
      badge: undefined
    };
    provider.resolveWebviewView(mockView as never);

    await provider.handleMessage({ type: 'switchMainTab', payload: { tab: 'VIEWS' } });
    expect(vscodeMocks.showInformationMessage).toHaveBeenCalledTimes(1);
    expect(vscodeMocks.showInformationMessage.mock.calls[0][0]).toContain('Termina la tarea');

    // Un refresco posterior con la misma notificación no vuelve a spammear el toast nativo
    await provider.handleMessage({ type: 'updateFilter', payload: { searchText: '' } });
    expect(vscodeMocks.showInformationMessage).toHaveBeenCalledTimes(1);
  });

  it('precarga notificaciones en segundo plano al iniciar el IDE antes de abrir el Sidebar', async () => {
    vscodeMocks.showInformationMessage.mockClear();
    const onUnreadCountChanged = vi.fn();

    const client = {
      validateConnection: vi.fn(async () => ({ id: 42, fullName: 'Patrick J. Hernandez' })),
      getUserAvatarDataUri: vi.fn(async () => undefined),
      getMyCreatedTestPlans: vi.fn(async () => []),
      getViewActivities: vi.fn(async () => [
        {
          id: 5002,
          kind: 'Task' as const,
          typeBadge: 'Task' as const,
          title: 'Cerrar despliegue',
          rawStage: 'En progreso',
          canonicalStage: normalizeStage('En progreso'),
          project: { id: 10, name: 'Proyecto Demo' },
          assignees: [{ id: 42, fullName: 'Patrick J. Hernandez' }],
          progress: { timeSpentHours: 6, timeRemainHours: 0, percent: 100 },
          entityUrl: 'https://ptxit.tpondemand.com/entity/5002'
        }
      ])
    } as unknown as TargetprocessClient;

    const provider = new TpSidebarWebviewProvider({
      authService: createAuth('token-startup'),
      client,
      getLatestLoggedDateIso: () => '2099-12-31',
      onUnreadCountChanged,
      onRequestConfigure: vi.fn(async () => undefined),
      onOpenSettingsMenu: vi.fn(async () => undefined),
      onSelectActivity: vi.fn(async () => undefined)
    });

    // Sin haber llamado resolveWebviewView (Sidebar cerrado al iniciar el IDE)
    await provider.preloadNotificationsInBackground();
    expect(onUnreadCountChanged).toHaveBeenCalledWith(1);
    expect(vscodeMocks.showInformationMessage).toHaveBeenCalledTimes(1);
  });

  it('inicia, pausa, persiste en globalState y guarda horas confirmadas del cronómetro sin exponer secretos', async () => {
    const globalMap = new Map<string, unknown>();
    const globalState: GlobalStatePort = {
      get: <T>(k: string) => globalMap.get(k) as T | undefined,
      update: async (k, v) => {
        globalMap.set(k, v);
      }
    };
    const createTimeEntry = vi.fn(async () => ({
      id: 777,
      spentHours: 1.5,
      remainHours: 2,
      dateIso: '2026-12-09'
    }));
    const onActiveTimerChanged = vi.fn();
    const onTimerTimeSaved = vi.fn(async () => undefined);
    const client = {
      validateConnection: vi.fn(async () => ({ id: 42, fullName: 'Patrick J. Hernandez' })),
      getUserAvatarDataUri: vi.fn(async () => undefined),
      getUserTimeEntries: vi.fn(async () => []),
      getViewActivities: vi.fn(async () => [])
    } as unknown as TargetprocessClient;

    const provider = new TpSidebarWebviewProvider({
      authService: createAuth('super-secret-timer-key'),
      client,
      uiWriteClient: { createTimeEntry } as never,
      globalState,
      onActiveTimerChanged,
      onTimerTimeSaved,
      onRequestConfigure: vi.fn(async () => undefined),
      onOpenSettingsMenu: vi.fn(async () => undefined),
      onSelectActivity: vi.fn(async () => undefined)
    });

    await provider.handleMessage({
      type: 'startTaskTimer',
      payload: {
        taskId: 161591,
        taskTitle: 'T-F05-01-06 Ajustar matriz',
        initialRemainHours: 5
      }
    });

    expect(provider.getActiveTimer()?.taskId).toBe(161591);
    expect(onActiveTimerChanged).toHaveBeenCalled();
    expect(JSON.stringify(globalMap.get('tp.activeTaskTimer.v1'))).not.toContain('super-secret-timer-key');

    await provider.handleMessage({ type: 'pauseTaskTimer' });
    expect(provider.getActiveTimer()?.paused).toBe(true);

    await provider.handleMessage({
      type: 'confirmStopTaskTimer',
      payload: {
        taskId: 161591,
        spentHours: 1.5,
        remainHours: 2,
        dateIso: '2026-12-09',
        description: 'Implementación final'
      }
    });

    expect(createTimeEntry).toHaveBeenCalledTimes(1);
    expect(provider.getActiveTimer()).toBeNull();
    expect(onTimerTimeSaved).toHaveBeenCalledTimes(1);
  });

  it('sincroniza el cronómetro entre múltiples ventanas al cambiar globalState externamente', async () => {
    const globalMap = new Map<string, unknown>();
    const globalState: GlobalStatePort = {
      get: <T>(k: string) => globalMap.get(k) as T | undefined,
      update: async (k, v) => {
        globalMap.set(k, v);
      }
    };
    const onActiveTimerChanged = vi.fn();
    const provider = new TpSidebarWebviewProvider({
      authService: createAuth('token-multi-win'),
      client: {} as TargetprocessClient,
      globalState,
      onActiveTimerChanged,
      onRequestConfigure: vi.fn(async () => undefined),
      onOpenSettingsMenu: vi.fn(async () => undefined),
      onSelectActivity: vi.fn(async () => undefined)
    });

    // Otra ventana inicia el cronómetro en globalState
    globalMap.set('tp.activeTaskTimer.v1', {
      taskId: 161739,
      taskTitle: 'Cambiar color botón',
      startedAtMs: 1_700_000_000_000,
      accumulatedMs: 0,
      paused: false
    });
    expect(provider.syncActiveTimerFromGlobalState()).toBe(true);
    expect(provider.getActiveTimer()?.taskId).toBe(161739);
    expect(onActiveTimerChanged).toHaveBeenLastCalledWith(
      expect.objectContaining({ taskId: 161739 })
    );

    // Otra ventana detiene/descarta el cronómetro
    globalMap.set('tp.activeTaskTimer.v1', null);
    expect(provider.syncActiveTimerFromGlobalState()).toBe(true);
    expect(provider.getActiveTimer()).toBeNull();
    expect(onActiveTimerChanged).toHaveBeenLastCalledWith(null);
  });
});
