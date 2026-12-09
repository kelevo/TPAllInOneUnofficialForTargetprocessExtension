import { describe, expect, it, vi } from 'vitest';

const { statusBarMock, showInfoMock } = vi.hoisted(() => ({
  statusBarMock: {
    text: '',
    tooltip: '',
    command: '',
    show: vi.fn(),
    hide: vi.fn(),
    dispose: vi.fn()
  },
  showInfoMock: vi.fn(async () => 'Abrir Hoja de tiempos')
}));

vi.mock('vscode', () => ({
  StatusBarAlignment: { Left: 1 },
  ThemeColor: class ThemeColor {
    public constructor(public readonly id: string) {}
  },
  window: {
    createStatusBarItem: vi.fn(() => statusBarMock),
    showInformationMessage: showInfoMock
  },
  workspace: {
    getConfiguration: vi.fn(() => ({
      get: <T>(key: string, defaultValue: T): T => {
        if (key === 'dailyReminder.enabled') return true as T;
        if (key === 'dailyReminder.hour') return 17 as T;
        if (key === 'dailyReminder.weekdaysOnly') return true as T;
        return defaultValue;
      }
    }))
  }
}));

import { GlobalStatePort, SecretAuthService, SecretStoragePort } from '../../src/auth/SecretAuthService';
import { TargetprocessClient } from '../../src/client/TargetprocessClient';
import {
  DAILY_REMINDER_STATE_KEY,
  TpStatusBarAndReminder
} from '../../src/views/TpStatusBarAndReminder';

function createAuth(initialToken?: string) {
  const secretsMap = new Map<string, string>();
  if (initialToken) secretsMap.set('targetprocess.apiKey', initialToken);
  const globalMap = new Map<string, unknown>();

  const secrets: SecretStoragePort = {
    get: async (k) => secretsMap.get(k),
    store: async (k, v) => {
      secretsMap.set(k, v);
    },
    delete: async (k) => {
      secretsMap.delete(k);
    }
  };
  const globalState: GlobalStatePort = {
    get: <T>(k: string) => globalMap.get(k) as T | undefined,
    update: async (k, v) => {
      globalMap.set(k, v);
    }
  };
  return { authService: new SecretAuthService(secrets, globalState), globalState, globalMap };
}

describe('TpStatusBarAndReminder', () => {
  it('muestra TP actualizado hasta DD/MM/AAAA y dispara recordatorio único diario a las 17:00 hrs abriendo Hoja de tiempos', async () => {
    showInfoMock.mockClear();
    const { authService, globalState, globalMap } = createAuth('valid-token');
    const onOpenTimesheet = vi.fn(async () => undefined);
    const client = {
      validateConnection: vi.fn(async () => ({ id: 42, fullName: 'Patrick Hernandez' })),
      getLatestLoggedTimeDate: vi.fn(async () => '2026-11-26')
    } as unknown as TargetprocessClient;

    const controller = new TpStatusBarAndReminder({
      authService,
      client,
      globalState,
      openTimesheetCommand: 'tpExtension.openTimesheet',
      onOpenTimesheet
    });

    await controller.refresh();
    expect(controller.getStatusText()).toBe('$(clock) TP actualizado hasta 26/11/2026');

    controller.setUnreadNotificationsCount(4);
    expect(controller.getUnreadNotificationsCount()).toBe(4);

    // Viernes 2026-11-27 17:01 -> debe disparar notificación y abrir Hoja de tiempos
    const friday1701 = new Date(2026, 10, 27, 17, 1, 0);
    const firstTrigger = await controller.evaluateReminder(friday1701);
    expect(firstTrigger).toBe(true);
    expect(showInfoMock).toHaveBeenCalledWith(
      'Actualiza tus horas de hoy en Targetprocess',
      'Abrir Hoja de tiempos'
    );
    expect(onOpenTimesheet).toHaveBeenCalledTimes(1);
    expect(globalMap.get(DAILY_REMINDER_STATE_KEY)).toBe('2026-11-27');

    // Segundo intento el mismo día -> no repite notificación
    const secondTrigger = await controller.evaluateReminder(new Date(2026, 10, 27, 17, 30, 0));
    expect(secondTrigger).toBe(false);
    expect(showInfoMock).toHaveBeenCalledTimes(1);

    controller.dispose();
  });

  it('muestra estado sin configurar cuando no existe API Key en SecretStorage', async () => {
    const { authService, globalState } = createAuth(undefined);
    const client = {
      validateConnection: vi.fn(),
      getLatestLoggedTimeDate: vi.fn()
    } as unknown as TargetprocessClient;

    const controller = new TpStatusBarAndReminder({
      authService,
      client,
      globalState,
      openTimesheetCommand: 'tpExtension.openTimesheet',
      onOpenTimesheet: vi.fn()
    });

    await controller.refresh();
    expect(controller.getStatusText()).toBe('$(clock) TP sin configurar');
    expect(client.validateConnection).not.toHaveBeenCalled();
    controller.dispose();
  });

  it('muestra el cronómetro activo $(watch) #ID HH:MM:SS en la barra de estado y lo limpia al detener', () => {
    const { authService, globalState } = createAuth('valid-token');
    const fixedNow = new Date(1_700_000_090_000);
    const controller = new TpStatusBarAndReminder({
      authService,
      client: {} as TargetprocessClient,
      globalState,
      openTimesheetCommand: 'tpExtension.openTimesheet',
      focusTimerCommand: 'tpExtension.focusActiveTimer',
      onOpenTimesheet: vi.fn(),
      nowProvider: () => fixedNow
    });

    controller.setActiveTimer({
      taskId: 161591,
      taskTitle: 'Ajustar matriz',
      startedAtMs: 1_700_000_000_000,
      accumulatedMs: 0,
      paused: false
    });
    expect(controller.getActiveTimerText()).toBe('$(record) #161591 00:01:30');

    controller.setActiveTimer({
      taskId: 161591,
      taskTitle: 'Ajustar matriz',
      startedAtMs: 1_700_000_000_000,
      accumulatedMs: 90_000,
      paused: true
    });
    expect(controller.getActiveTimerText()).toBe('$(debug-pause) #161591 00:01:30 (Pausado)');

    controller.setActiveTimer(null);
    expect(controller.getActiveTimerText()).toBe('');
    controller.dispose();
  });
});
