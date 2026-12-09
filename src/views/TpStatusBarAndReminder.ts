import * as vscode from 'vscode';
import { GlobalStatePort, SecretAuthService } from '../auth/SecretAuthService';
import { SanitizedLogger, TargetprocessClient } from '../client/TargetprocessClient';
import { sanitizeErrorMessage } from '../domain/errorSanitizer';
import {
  formatDateDDMMYYYY,
  shouldTriggerDailyReminder,
  toLocalDateIso
} from '../domain/timesheetStatusTracker';
import {
  ActiveTaskTimerState,
  formatTimerClock,
  getElapsedMs
} from '../domain/taskTimer';

export const DAILY_REMINDER_STATE_KEY = 'tpExtension.lastDailyReminderDate';

export interface TpStatusBarAndReminderDeps {
  readonly authService: SecretAuthService;
  readonly client: TargetprocessClient;
  readonly globalState: GlobalStatePort;
  readonly openTimesheetCommand: string;
  readonly openNotificationsCommand?: string;
  readonly focusTimerCommand?: string;
  readonly onOpenTimesheet: () => Promise<void> | void;
  readonly logger?: SanitizedLogger;
  readonly nowProvider?: () => Date;
}

/**
 * Administra el indicador en la barra de estado (`TP actualizado hasta DD/MM/AAAA`),
 * el contador de notificaciones sin leer visible desde el arranque del IDE,
 * y el temporizador diario en memoria a las 17:00 hrs (días laborables) con control de
 * emisión única por día en `globalState`.
 */
export class TpStatusBarAndReminder implements vscode.Disposable {
  private readonly statusBarItem: vscode.StatusBarItem;
  private readonly notificationsBarItem: vscode.StatusBarItem;
  private readonly activeTimerBarItem: vscode.StatusBarItem;
  private latestLoggedDateIso: string | null = null;
  private unreadNotificationCount = 0;
  private activeTimerState: ActiveTaskTimerState | null = null;
  private activeTimerInterval: NodeJS.Timeout | undefined;
  private activeTimerBlinkOn = true;
  private isConfigured = false;
  private timer: NodeJS.Timeout | undefined;
  private reminderInFlight = false;

  public constructor(private readonly deps: TpStatusBarAndReminderDeps) {
    this.statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    this.statusBarItem.command = deps.openTimesheetCommand;
    this.statusBarItem.text = '$(clock) TP cargando...';
    this.statusBarItem.tooltip = 'Haz clic para abrir la Hoja de tiempos de Targetprocess';
    this.statusBarItem.show();

    this.notificationsBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 99);
    this.notificationsBarItem.command = deps.openNotificationsCommand ?? deps.openTimesheetCommand;
    this.notificationsBarItem.hide();

    this.activeTimerBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 98);
    this.activeTimerBarItem.command = deps.focusTimerCommand ?? deps.openTimesheetCommand;
    this.activeTimerBarItem.hide();
  }

  public setActiveTimer(state: ActiveTaskTimerState | null): void {
    this.activeTimerState = state;
    if (this.activeTimerInterval) {
      clearInterval(this.activeTimerInterval);
      this.activeTimerInterval = undefined;
    }

    if (!state) {
      this.activeTimerBarItem.text = '';
      this.activeTimerBarItem.backgroundColor = undefined;
      this.activeTimerBarItem.hide();
      return;
    }

    this.activeTimerBlinkOn = true;
    const renderClock = (toggleBlink: boolean): void => {
      if (!this.activeTimerState) {
        return;
      }
      if (toggleBlink && !this.activeTimerState.paused) {
        this.activeTimerBlinkOn = !this.activeTimerBlinkOn;
      }
      const nowMs = this.deps.nowProvider ? this.deps.nowProvider().getTime() : Date.now();
      const clock = formatTimerClock(getElapsedMs(this.activeTimerState, nowMs));
      if (this.activeTimerState.paused) {
        this.activeTimerBarItem.text = `$(debug-pause) #${this.activeTimerState.taskId} ${clock} (Pausado)`;
        this.activeTimerBarItem.backgroundColor = undefined;
      } else {
        const icon = this.activeTimerBlinkOn ? '$(record)' : '$(circle-outline)';
        this.activeTimerBarItem.text = `${icon} #${this.activeTimerState.taskId} ${clock}`;
        this.activeTimerBarItem.backgroundColor =
          this.activeTimerBlinkOn && typeof vscode.ThemeColor === 'function'
            ? new vscode.ThemeColor('statusBarItem.warningBackground')
            : undefined;
      }
      this.activeTimerBarItem.tooltip = `Cronómetro activo: #${this.activeTimerState.taskId} ${this.activeTimerState.taskTitle}. Haz clic para abrir la extensión y gestionar el timer.`;
    };

    renderClock(false);
    this.activeTimerBarItem.show();

    if (!state.paused) {
      this.activeTimerInterval = setInterval(() => renderClock(true), 1000);
    }
  }

  public getActiveTimerText(): string {
    return this.activeTimerBarItem.text;
  }

  public setUnreadNotificationsCount(count: number): void {
    const safeCount = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
    this.unreadNotificationCount = safeCount;
    if (safeCount > 0) {
      this.notificationsBarItem.text = `$(bell) TP: ${safeCount}`;
      this.notificationsBarItem.tooltip = `${safeCount} notificaciones sin leer en Targetprocess. Haz clic para verlas.`;
      this.notificationsBarItem.show();
    } else {
      this.notificationsBarItem.hide();
    }
  }

  public getUnreadNotificationsCount(): number {
    return this.unreadNotificationCount;
  }

  public getLatestLoggedDateIso(): string | null {
    return this.latestLoggedDateIso;
  }

  public getStatusText(): string {
    return this.statusBarItem.text;
  }

  /**
   * Consulta la última fecha con horas registradas (`GET /api/v1/Times`) y actualiza la Status Bar.
   */
  public async refresh(): Promise<void> {
    const credentials = await this.deps.authService.getCredentials();
    if (!credentials) {
      this.isConfigured = false;
      this.latestLoggedDateIso = null;
      this.statusBarItem.text = '$(clock) TP sin configurar';
      this.statusBarItem.tooltip = 'Configura tu conexión con Targetprocess para ver tus horas';
      return;
    }

    this.isConfigured = true;
    try {
      const user = await this.deps.client.validateConnection(
        credentials.instanceUrl,
        credentials.apiKey
      );
      const latestIso = await this.deps.client.getLatestLoggedTimeDate(
        credentials.instanceUrl,
        credentials.apiKey,
        user.id
      );
      this.latestLoggedDateIso = latestIso;
      if (latestIso) {
        const formatted = formatDateDDMMYYYY(latestIso);
        this.statusBarItem.text = `$(clock) TP actualizado hasta ${formatted}`;
        this.statusBarItem.tooltip = `Última fecha con horas registradas en Targetprocess: ${formatted}. Haz clic para abrir la Hoja de tiempos.`;
      } else {
        this.statusBarItem.text = '$(clock) TP sin horas registradas';
        this.statusBarItem.tooltip = 'Aún no hay horas registradas en Targetprocess. Haz clic para abrir la Hoja de tiempos.';
      }
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
      this.deps.logger?.error(`Error al actualizar Status Bar de Targetprocess: ${sanitized}`);
      this.statusBarItem.text = '$(clock) TP sin conexión';
      this.statusBarItem.tooltip = 'No se pudo consultar la última actualización de horas en Targetprocess.';
    }
  }

  /**
   * Evalúa si debe dispararse la notificación diaria (17:00 hrs en días hábiles) una única vez por día.
   */
  public async evaluateReminder(customNow?: Date): Promise<boolean> {
    if (!this.isConfigured || this.reminderInFlight) {
      return false;
    }
    const now = customNow ?? this.deps.nowProvider?.() ?? new Date();
    const config = vscode.workspace.getConfiguration('tpExtension');
    const enabled = config.get<boolean>('dailyReminder.enabled', true);
    const targetHour = config.get<number>('dailyReminder.hour', 17);
    const weekdaysOnly = config.get<boolean>('dailyReminder.weekdaysOnly', true);
    const lastNotified = this.deps.globalState.get<string>(DAILY_REMINDER_STATE_KEY) ?? null;

    const shouldNotify = shouldTriggerDailyReminder({
      now,
      latestLoggedDateIso: this.latestLoggedDateIso,
      lastNotifiedDateIso: lastNotified,
      enabled,
      targetHour,
      weekdaysOnly
    });

    if (!shouldNotify) {
      return false;
    }

    this.reminderInFlight = true;
    try {
      const todayIso = toLocalDateIso(now);
      await this.deps.globalState.update(DAILY_REMINDER_STATE_KEY, todayIso);
      const selection = await vscode.window.showInformationMessage(
        'Actualiza tus horas de hoy en Targetprocess',
        'Abrir Hoja de tiempos'
      );
      if (selection === 'Abrir Hoja de tiempos') {
        await this.deps.onOpenTimesheet();
      }
      return true;
    } finally {
      this.reminderInFlight = false;
    }
  }

  public startDailyTimer(intervalMs = 60_000): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
    this.timer = setInterval(() => {
      void this.evaluateReminder();
    }, intervalMs);
  }

  public dispose(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
    if (this.activeTimerInterval) {
      clearInterval(this.activeTimerInterval);
      this.activeTimerInterval = undefined;
    }
    this.statusBarItem.dispose();
    this.notificationsBarItem.dispose();
    this.activeTimerBarItem.dispose();
  }
}
