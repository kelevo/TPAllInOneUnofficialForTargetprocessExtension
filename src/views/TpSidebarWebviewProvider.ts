import * as crypto from 'crypto';
import * as vscode from 'vscode';
import { GlobalStatePort, SecretAuthService } from '../auth/SecretAuthService';
import { SanitizedLogger, TargetprocessClient } from '../client/TargetprocessClient';
import { TargetprocessUiWriteClient } from '../client/TargetprocessUiWriteClient';
import { buildDashboardMetrics, DashboardMetrics } from '../domain/dashboardMetrics';
import { sanitizeErrorMessage } from '../domain/errorSanitizer';
import { buildWorkHierarchy } from '../domain/hierarchyBuilder';
import { applyActivityFilters, createDefaultFilterState } from '../domain/itemFilter';
import { TpUser, TpWorkNode } from '../domain/models';
import { ExportMonthOption, getAvailableExportMonths } from '../domain/monthlyTimesheetExport';
import { TpTestPlanSummary } from '../domain/qaTestPlans';
import {
  buildSmartNotifications,
  countUnreadNotifications,
  SmartNotificationItem
} from '../domain/smartNotifications';
import {
  ActiveTaskTimerState,
  parsePersistedTaskTimer,
  pauseTaskTimer,
  resumeTaskTimer,
  startTaskTimer,
  StartTaskTimerInput
} from '../domain/taskTimer';
import {
  buildWeeklyTimesheet,
  dateInputToWeekMondayIso,
  getTodayIso,
  getWeekMondayIso,
  shiftMonthToMondayIso,
  shiftWeekIso,
  TpTimeEntry,
  TpTimesheetEntityKind,
  WeeklyTimesheetModel
} from '../domain/timesheetBuilder';
import { filterWorkTree } from '../domain/treeFilter';
import { validateAddTimeInput } from '../domain/uiWriteValidators';
import {
  TpActivityItem,
  TpDetailEntityKind,
  TpFilterCatalogs,
  TpFilterState,
  TpViewDefinition
} from '../domain/viewModels';
import { buildSidebarWebviewHtml } from './sidebarHtmlBuilder';

export type SidebarMainTab =
  | 'TREE'
  | 'QA_TESTS'
  | 'TIMESHEET'
  | 'VIEWS'
  | 'NOTIFICATIONS'
  | 'DASHBOARD';

export const READ_NOTIFICATIONS_STATE_KEY = 'tpExtension.readNotificationIds';
export const ACTIVE_TASK_TIMER_STATE_KEY = 'tp.activeTaskTimer.v1';

export const SIDEBAR_NESTED_VIEWS: readonly TpViewDefinition[] = [
  {
    id: 'sidebar:assigned',
    name: 'Asignadas',
    isFavorite: true,
    isRemoteFavorite: false,
    entityTypes: ['Feature', 'UserStory', 'Task', 'Bug'],
    source: 'fallback-virtual',
    presetFilter: { userId: 'ME' }
  },
  {
    id: 'sidebar:all',
    name: 'Todas',
    isFavorite: false,
    isRemoteFavorite: false,
    entityTypes: ['UserStory'],
    source: 'fallback-virtual'
  },
  {
    id: 'sidebar:bugs',
    name: 'Bugs',
    isFavorite: false,
    isRemoteFavorite: false,
    entityTypes: ['Bug'],
    source: 'fallback-virtual'
  },
  {
    id: 'sidebar:tasks',
    name: 'Tasks',
    isFavorite: false,
    isRemoteFavorite: false,
    entityTypes: ['Task'],
    source: 'fallback-virtual'
  },
  {
    id: 'sidebar:features',
    name: 'Features',
    isFavorite: false,
    isRemoteFavorite: false,
    entityTypes: ['Feature'],
    source: 'fallback-virtual'
  }
];

export interface SidebarDependencies {
  readonly authService: SecretAuthService;
  readonly client: TargetprocessClient;
  readonly uiWriteClient?: TargetprocessUiWriteClient;
  readonly globalState?: GlobalStatePort;
  readonly getLatestLoggedDateIso?: () => string | null;
  readonly onRequestConfigure: () => Promise<void>;
  readonly onOpenSettingsMenu: () => Promise<void>;
  readonly onSelectActivity: (kind: TpDetailEntityKind, id: number) => Promise<void>;
  readonly onSelectTestCase?: (id: number) => Promise<void>;
  readonly onUnreadCountChanged?: (count: number) => void;
  readonly onActiveTimerChanged?: (timer: ActiveTaskTimerState | null) => void;
  readonly onTimerTimeSaved?: () => Promise<void>;
  readonly onOpenFullTimesheet?: (
    weekStartIso: string,
    enabledKinds: readonly TpTimesheetEntityKind[]
  ) => Promise<void>;
  readonly onExportMonthlyTimesheet?: (yearMonth: string) => Promise<void>;
  readonly logger?: SanitizedLogger;
}

export type SidebarMessage =
  | { readonly type: 'ready' }
  | { readonly type: 'configureConnection' }
  | { readonly type: 'openSettingsMenu' }
  | { readonly type: 'switchMainTab'; readonly payload: { readonly tab: SidebarMainTab } }
  | { readonly type: 'searchTree'; readonly payload: { readonly query: string } }
  | { readonly type: 'shiftTimesheetWeek'; readonly payload: { readonly deltaWeeks: number } }
  | { readonly type: 'shiftTimesheetMonth'; readonly payload: { readonly deltaMonths: number } }
  | { readonly type: 'jumpTimesheetDate'; readonly payload: { readonly dateIso: string } }
  | { readonly type: 'resetTimesheetWeek' }
  | { readonly type: 'toggleTimesheetKind'; readonly payload: { readonly kind: TpTimesheetEntityKind } }
  | { readonly type: 'openFullTimesheet' }
  | { readonly type: 'exportMonthlyTimesheet'; readonly payload: { readonly yearMonth: string } }
  | { readonly type: 'selectView'; readonly payload: { readonly viewId: string } }
  | { readonly type: 'updateFilter'; readonly payload: Partial<TpFilterState> }
  | { readonly type: 'clearFilters' }
  | { readonly type: 'selectActivity'; readonly payload: { readonly kind: TpDetailEntityKind; readonly id: number } }
  | { readonly type: 'selectTestCase'; readonly payload: { readonly id: number } }
  | { readonly type: 'markNotificationRead'; readonly payload: { readonly id: string } }
  | { readonly type: 'markAllNotificationsRead' }
  | {
      readonly type: 'loadTestPlanDetails';
      readonly payload: { readonly testPlanId: number; readonly lastRunId?: number };
    }
  | {
      readonly type: 'startTaskTimer';
      readonly payload: {
        readonly taskId: number;
        readonly taskTitle: string;
        readonly projectName?: string;
        readonly initialRemainHours?: number;
      };
    }
  | { readonly type: 'pauseTaskTimer' }
  | { readonly type: 'resumeTaskTimer' }
  | { readonly type: 'discardTaskTimer' }
  | {
      readonly type: 'confirmStopTaskTimer';
      readonly payload: {
        readonly taskId: number;
        readonly spentHours: number;
        readonly remainHours?: number;
        readonly dateIso?: string;
        readonly description?: string;
      };
    };

export interface SidebarStatePayload {
  readonly authenticated: boolean;
  readonly loading: boolean;
  readonly user: TpUser | null;
  readonly mainTab: SidebarMainTab;
  readonly treeNodes: readonly TpWorkNode[];
  readonly treeSearch: string;
  readonly timesheet: WeeklyTimesheetModel | null;
  readonly timesheetKinds: readonly TpTimesheetEntityKind[];
  readonly timesheetSearchTasks: readonly TpActivityItem[];
  readonly exportMonths: readonly ExportMonthOption[];
  readonly nestedViews: readonly TpViewDefinition[];
  readonly selectedViewId: string;
  readonly errorMessage: string | null;
  readonly catalogs: {
    readonly projects: TpFilterCatalogs['projects'];
    readonly teams: TpFilterCatalogs['teams'];
    readonly users: TpFilterCatalogs['users'];
  };
  readonly filter: TpFilterState;
  readonly stageTabs: ReturnType<typeof applyActivityFilters>['stageTabs'];
  readonly visibleItems: readonly TpActivityItem[];
  readonly totalLoaded: number;
  readonly selectedItemKey: string | null;
  readonly notifications: readonly SmartNotificationItem[];
  readonly unreadNotifications: number;
  readonly dashboard: DashboardMetrics;
  readonly qaTestPlans: readonly TpTestPlanSummary[];
  readonly qaLoaded: boolean;
  readonly activeTimer: ActiveTaskTimerState | null;
}

/**
 * Proveedor WebviewView del Activity Bar (`TP All in one - Unofficial for Targetprocess extension`).
 * Modo 100% solo lectura (`GET`); jamás envía `API_KEY` al Webview.
 */
export class TpSidebarWebviewProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'tpAllInOneSidebar';

  private readonly deps: SidebarDependencies;
  private view?: vscode.WebviewView;

  private authenticated = false;
  private loading = false;
  private user: TpUser | null = null;
  private mainTab: SidebarMainTab = 'TIMESHEET';

  private rawTreeNodes: TpWorkNode[] = [];
  private treeSearch = '';

  private timesheetLoaded = false;
  private timesheetWeekStartIso: string = getWeekMondayIso();
  private timesheetKinds: TpTimesheetEntityKind[] = ['Task', 'Bug'];
  private timesheetEntries: TpTimeEntry[] = [];
  private timesheetAssignedItems: TpActivityItem[] = [];

  private viewsLoaded = false;
  private selectedViewId: string = SIDEBAR_NESTED_VIEWS[0].id;
  private errorMessage: string | null = null;
  private readNotificationIds: Set<string> = new Set();
  private emittedIdeNotificationIds: Set<string> = new Set();
  private myAssignedActivities: TpActivityItem[] = [];
  private qaTestPlans: TpTestPlanSummary[] = [];
  private qaLoaded = false;
  private catalogs: TpFilterCatalogs = { projects: [], teams: [], users: [], entityStates: [] };
  private rawItems: TpActivityItem[] = [];
  private filter: TpFilterState = {
    ...createDefaultFilterState(),
    ...(SIDEBAR_NESTED_VIEWS[0].presetFilter ?? {})
  };
  private selectedItemKey: string | null = null;
  private activeTimer: ActiveTaskTimerState | null = null;
  private timerSaveInFlight = false;

  public constructor(deps: SidebarDependencies) {
    this.deps = deps;
    this.activeTimer = parsePersistedTaskTimer(
      this.deps.globalState?.get<unknown>(ACTIVE_TASK_TIMER_STATE_KEY)
    );
  }

  public getActiveTimer(): ActiveTaskTimerState | null {
    return this.activeTimer;
  }

  /**
   * Sincroniza el estado del cronómetro desde `globalState` para reflejar
   * cambios hechos desde otra ventana del IDE (pausar, reanudar, detener o descartar).
   */
  public syncActiveTimerFromGlobalState(): boolean {
    if (!this.deps.globalState) {
      return false;
    }
    const persisted = parsePersistedTaskTimer(
      this.deps.globalState.get<unknown>(ACTIVE_TASK_TIMER_STATE_KEY)
    );
    const same =
      (persisted === null && this.activeTimer === null) ||
      (persisted !== null &&
        this.activeTimer !== null &&
        persisted.taskId === this.activeTimer.taskId &&
        persisted.startedAtMs === this.activeTimer.startedAtMs &&
        persisted.accumulatedMs === this.activeTimer.accumulatedMs &&
        persisted.paused === this.activeTimer.paused);
    if (same) {
      return false;
    }
    this.activeTimer = persisted;
    this.deps.onActiveTimerChanged?.(this.activeTimer);
    this.pushState();
    return true;
  }

  public async startTimerForTask(input: StartTaskTimerInput): Promise<void> {
    if (this.activeTimer && this.activeTimer.taskId !== input.taskId) {
      const choice = await vscode.window.showWarningMessage(
        `Ya tienes un cronómetro activo en la Task #${this.activeTimer.taskId} ("${this.activeTimer.taskTitle}"). ¿Deseas cambiar a la Task #${input.taskId}?`,
        { modal: true },
        'Cambiar de tarea'
      );
      if (choice !== 'Cambiar de tarea') {
        return;
      }
    }

    if (this.activeTimer && this.activeTimer.taskId === input.taskId) {
      if (this.activeTimer.paused) {
        this.activeTimer = resumeTaskTimer(this.activeTimer);
        await this.persistActiveTimer();
      }
      this.pushState();
      return;
    }

    this.activeTimer = startTaskTimer(input);
    await this.persistActiveTimer();
    this.pushState();
  }

  private async persistActiveTimer(): Promise<void> {
    await this.deps.globalState?.update(ACTIVE_TASK_TIMER_STATE_KEY, this.activeTimer);
    this.deps.onActiveTimerChanged?.(this.activeTimer);
  }

  private async handleConfirmStopTaskTimer(payload: {
    readonly taskId: number;
    readonly spentHours: number;
    readonly remainHours?: number;
    readonly dateIso?: string;
    readonly description?: string;
  }): Promise<void> {
    if (this.timerSaveInFlight) {
      return;
    }
    if (!this.deps.uiWriteClient) {
      void this.view?.webview.postMessage({
        type: 'timerSaveResult',
        payload: {
          ok: false,
          errorMessage: 'El cliente de registro de horas no está disponible.'
        }
      });
      return;
    }
    const credentials = await this.deps.authService.getCredentials();
    if (!credentials) {
      void this.view?.webview.postMessage({
        type: 'timerSaveResult',
        payload: {
          ok: false,
          errorMessage: 'No hay credenciales configuradas para registrar horas.'
        }
      });
      return;
    }

    this.timerSaveInFlight = true;
    try {
      const user =
        this.user ??
        (await this.deps.client.validateConnection(credentials.instanceUrl, credentials.apiKey));
      this.user = user;

      const validated = validateAddTimeInput({
        entityId: payload.taskId,
        entityType: 'Task',
        dateIso: payload.dateIso?.trim() || getTodayIso(),
        spentHours: payload.spentHours,
        remainHours: payload.remainHours,
        description: payload.description
      });
      await this.deps.uiWriteClient.createTimeEntry(
        credentials.instanceUrl,
        credentials.apiKey,
        user.id,
        validated
      );
      this.activeTimer = null;
      await this.persistActiveTimer();
      void this.view?.webview.postMessage({
        type: 'timerSaveResult',
        payload: { ok: true }
      });
      await this.deps.onTimerTimeSaved?.();
      await this.loadTimesheetTab();
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
      this.deps.logger?.error(`Error al guardar horas del cronómetro en #${payload.taskId}: ${sanitized}`);
      void this.view?.webview.postMessage({
        type: 'timerSaveResult',
        payload: { ok: false, errorMessage: sanitized }
      });
    } finally {
      this.timerSaveInFlight = false;
    }
  }

  public resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true
    };

    const nonce = crypto.randomBytes(16).toString('hex');
    webviewView.webview.html = buildSidebarWebviewHtml({
      cspSource: webviewView.webview.cspSource,
      nonce
    });

    // Si ya se precargaron notificaciones al iniciar el IDE, aplicar el badge al instante
    if (this.authenticated) {
      const preloaded = this.buildStatePayload();
      this.applyUnreadIndicators(preloaded.unreadNotifications);
    }

    webviewView.webview.onDidReceiveMessage((message: SidebarMessage) => {
      void this.handleMessage(message);
    });
  }

  /**
   * Precarga en segundo plano (al iniciar el IDE) las asignaciones y Test Plans QA
   * para calcular y mostrar el contador de notificaciones sin esperar a que el usuario
   * abra manualmente el panel del Sidebar.
   */
  public async preloadNotificationsInBackground(): Promise<void> {
    const persistedReads = this.deps.globalState?.get<string[]>(READ_NOTIFICATIONS_STATE_KEY);
    if (Array.isArray(persistedReads)) {
      this.readNotificationIds = new Set(persistedReads);
    }

    const credentials = await this.deps.authService.getCredentials();
    if (!credentials) {
      this.applyUnreadIndicators(0);
      return;
    }

    this.authenticated = true;
    try {
      const user =
        this.user ?? (await this.ensureUserWithAvatar(credentials.instanceUrl, credentials.apiKey));
      this.user = user;

      const assignedView = SIDEBAR_NESTED_VIEWS[0];
      const [assignedRes, qaRes] = await Promise.allSettled([
        this.deps.client.getViewActivities(
          credentials.instanceUrl,
          credentials.apiKey,
          assignedView,
          user.id
        ),
        typeof this.deps.client.getMyCreatedTestPlans === 'function'
          ? this.deps.client.getMyCreatedTestPlans(
              credentials.instanceUrl,
              credentials.apiKey,
              user.id
            )
          : Promise.resolve([])
      ]);

      if (assignedRes.status === 'fulfilled') {
        this.myAssignedActivities = assignedRes.value;
      }
      if (qaRes.status === 'fulfilled') {
        this.qaTestPlans = qaRes.value;
        this.qaLoaded = true;
      }

      const payload = this.buildStatePayload();
      this.applyUnreadIndicators(payload.unreadNotifications);
      this.dispatchNativeIdeNotifications(payload.notifications);
      if (this.view) {
        void this.view.webview.postMessage({
          type: 'stateUpdate',
          payload
        });
      }
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
      this.deps.logger?.error(`Error al precargar notificaciones en segundo plano: ${sanitized}`);
    }
  }

  public async openNotificationsTab(): Promise<void> {
    this.mainTab = 'NOTIFICATIONS';
    if (!this.viewsLoaded) {
      await this.loadViewsTab(false);
    }
    if (!this.qaLoaded) {
      await this.loadQaTab();
    } else {
      this.pushState();
    }
  }

  public async handleMessage(message: SidebarMessage): Promise<void> {
    switch (message.type) {
      case 'ready':
        await this.refresh();
        return;

      case 'configureConnection':
        await this.deps.onRequestConfigure();
        return;

      case 'openSettingsMenu':
        await this.deps.onOpenSettingsMenu();
        return;

      case 'switchMainTab':
        this.mainTab = message.payload.tab;
        if (this.mainTab === 'TREE' && this.rawTreeNodes.length === 0) {
          await this.loadTreeTab();
        } else if (this.mainTab === 'VIEWS' && !this.viewsLoaded) {
          await this.loadViewsTab(true);
        } else if (this.mainTab === 'TIMESHEET' && !this.timesheetLoaded) {
          await this.loadTimesheetTab();
        } else if (this.mainTab === 'QA_TESTS' && !this.qaLoaded) {
          await this.loadQaTab();
        } else if (this.mainTab === 'NOTIFICATIONS') {
          if (!this.viewsLoaded) {
            await this.loadViewsTab(false);
          }
          if (!this.qaLoaded) {
            await this.loadQaTab();
          } else {
            this.pushState();
          }
        } else if (this.mainTab === 'DASHBOARD') {
          if (!this.timesheetLoaded) {
            await this.loadTimesheetTab();
          }
          if (!this.qaLoaded) {
            await this.loadQaTab();
          } else {
            this.pushState();
          }
        } else {
          this.pushState();
        }
        return;

      case 'searchTree':
        this.treeSearch = message.payload.query ?? '';
        this.pushState();
        return;

      case 'shiftTimesheetWeek':
        this.timesheetWeekStartIso = shiftWeekIso(
          this.timesheetWeekStartIso,
          message.payload.deltaWeeks
        );
        await this.loadTimesheetTab();
        return;

      case 'shiftTimesheetMonth':
        this.timesheetWeekStartIso = shiftMonthToMondayIso(
          this.timesheetWeekStartIso,
          message.payload.deltaMonths
        );
        await this.loadTimesheetTab();
        return;

      case 'jumpTimesheetDate': {
        const monday = dateInputToWeekMondayIso(message.payload.dateIso);
        if (monday) {
          this.timesheetWeekStartIso = monday;
          await this.loadTimesheetTab();
        }
        return;
      }

      case 'resetTimesheetWeek':
        this.timesheetWeekStartIso = getWeekMondayIso();
        await this.loadTimesheetTab();
        return;

      case 'toggleTimesheetKind': {
        const kind = message.payload.kind;
        if (this.timesheetKinds.includes(kind) && this.timesheetKinds.length > 1) {
          this.timesheetKinds = this.timesheetKinds.filter((k) => k !== kind);
        } else if (!this.timesheetKinds.includes(kind)) {
          this.timesheetKinds = [...this.timesheetKinds, kind];
        }
        this.pushState();
        return;
      }

      case 'openFullTimesheet':
        await this.deps.onOpenFullTimesheet?.(this.timesheetWeekStartIso, [
          'Task',
          'Bug',
          'UserStory',
          'Feature'
        ]);
        return;

      case 'exportMonthlyTimesheet':
        await this.deps.onExportMonthlyTimesheet?.(message.payload.yearMonth);
        return;

      case 'selectView':
        await this.selectView(message.payload.viewId);
        return;

      case 'updateFilter':
        this.filter = { ...this.filter, ...message.payload };
        this.pushState();
        return;

      case 'clearFilters':
        this.filter = createDefaultFilterState();
        this.pushState();
        return;

      case 'selectActivity':
        this.selectedItemKey = `${message.payload.kind}:${message.payload.id}`;
        this.pushState();
        await this.deps.onSelectActivity(message.payload.kind, message.payload.id);
        return;

      case 'selectTestCase':
        if (typeof message.payload?.id === 'number') {
          await this.deps.onSelectTestCase?.(message.payload.id);
        }
        return;

      case 'markNotificationRead':
        if (message.payload?.id) {
          await this.markNotificationRead(message.payload.id);
        }
        return;

      case 'markAllNotificationsRead': {
        const current = this.buildStatePayload().notifications;
        for (const n of current) {
          this.readNotificationIds.add(n.id);
        }
        await this.deps.globalState?.update(
          READ_NOTIFICATIONS_STATE_KEY,
          Array.from(this.readNotificationIds)
        );
        this.pushState();
        return;
      }

      case 'loadTestPlanDetails':
        if (typeof message.payload?.testPlanId === 'number') {
          await this.loadTestPlanDetails(message.payload.testPlanId, message.payload.lastRunId);
        }
        return;

      case 'startTaskTimer':
        if (typeof message.payload?.taskId === 'number' && message.payload.taskId > 0) {
          await this.startTimerForTask(message.payload);
        }
        return;

      case 'pauseTaskTimer':
        if (this.activeTimer && !this.activeTimer.paused) {
          this.activeTimer = pauseTaskTimer(this.activeTimer);
          await this.persistActiveTimer();
          this.pushState();
        }
        return;

      case 'resumeTaskTimer':
        if (this.activeTimer && this.activeTimer.paused) {
          this.activeTimer = resumeTaskTimer(this.activeTimer);
          await this.persistActiveTimer();
          this.pushState();
        }
        return;

      case 'discardTaskTimer':
        if (this.activeTimer) {
          this.activeTimer = null;
          await this.persistActiveTimer();
          this.pushState();
        }
        return;

      case 'confirmStopTaskTimer':
        if (typeof message.payload?.taskId === 'number') {
          await this.handleConfirmStopTaskTimer(message.payload);
        }
        return;
    }
  }

  public async refresh(): Promise<void> {
    const persistedReads = this.deps.globalState?.get<string[]>(READ_NOTIFICATIONS_STATE_KEY);
    if (Array.isArray(persistedReads)) {
      this.readNotificationIds = new Set(persistedReads);
    }
    if (this.mainTab === 'TREE') {
      await this.loadTreeTab();
    } else if (this.mainTab === 'QA_TESTS') {
      await this.loadQaTab();
    } else if (this.mainTab === 'TIMESHEET' || this.mainTab === 'DASHBOARD') {
      await this.loadTimesheetTab();
    } else {
      await this.loadViewsTab(true);
    }
  }

  public reset(): void {
    this.authenticated = false;
    this.loading = false;
    this.user = null;
    this.rawTreeNodes = [];
    this.rawItems = [];
    this.timesheetEntries = [];
    this.timesheetAssignedItems = [];
    this.timesheetLoaded = false;
    this.viewsLoaded = false;
    this.qaTestPlans = [];
    this.qaLoaded = false;
    this.emittedIdeNotificationIds.clear();
    this.selectedItemKey = null;
    this.errorMessage = null;
    this.pushState();
  }

  public toggleCollapseTree(): void {
    if (!this.view) {
      return;
    }
    void this.view.webview.postMessage({ type: 'toggleCollapseAll' });
  }

  public buildStatePayload(): SidebarStatePayload {
    const filteredTree = filterWorkTree(this.rawTreeNodes, this.treeSearch);
    const filteredActivities = applyActivityFilters(this.rawItems, this.filter, this.user?.id);
    const timesheet = this.timesheetLoaded
      ? buildWeeklyTimesheet({
          weekStartIso: this.timesheetWeekStartIso,
          todayIso: getTodayIso(),
          timeEntries: this.timesheetEntries,
          assignedItems: this.timesheetAssignedItems,
          enabledKinds: this.timesheetKinds
        })
      : null;

    const sourceActivities =
      this.myAssignedActivities.length > 0
        ? this.myAssignedActivities
        : this.timesheetAssignedItems.length > 0
          ? this.timesheetAssignedItems
          : this.rawItems;
    const notifications = this.authenticated
      ? buildSmartNotifications({
          activities: sourceActivities,
          testPlans: this.qaTestPlans,
          currentUserId: this.user?.id,
          readIds: this.readNotificationIds,
          latestLoggedDateIso: this.deps.getLatestLoggedDateIso?.() ?? null
        })
      : [];
    const unreadNotifications = countUnreadNotifications(notifications);
    const dashboard = buildDashboardMetrics(timesheet, sourceActivities, this.qaTestPlans);

    return {
      authenticated: this.authenticated,
      loading: this.loading,
      user: this.user,
      mainTab: this.mainTab,
      treeNodes: filteredTree,
      treeSearch: this.treeSearch,
      timesheet,
      timesheetKinds: this.timesheetKinds,
      timesheetSearchTasks:
        this.timesheetAssignedItems.length > 0
          ? this.timesheetAssignedItems
          : this.myAssignedActivities.filter((a) => a.kind === 'Task'),
      exportMonths: getAvailableExportMonths(),
      nestedViews: SIDEBAR_NESTED_VIEWS,
      selectedViewId: this.selectedViewId,
      errorMessage: this.errorMessage,
      catalogs: {
        projects: this.catalogs.projects,
        teams: this.catalogs.teams,
        users: this.catalogs.users
      },
      filter: this.filter,
      stageTabs: filteredActivities.stageTabs,
      visibleItems: filteredActivities.visibleItems,
      totalLoaded: filteredActivities.totalLoaded,
      selectedItemKey: this.selectedItemKey,
      notifications,
      unreadNotifications,
      dashboard,
      qaTestPlans: this.qaTestPlans,
      qaLoaded: this.qaLoaded,
      activeTimer: this.activeTimer
    };
  }

  private async ensureUserWithAvatar(instanceUrl: string, apiKey: string): Promise<TpUser> {
    const validated = await this.deps.client.validateConnection(instanceUrl, apiKey);
    if (this.user && this.user.id === validated.id && this.user.avatarDataUri) {
      return { ...validated, avatarDataUri: this.user.avatarDataUri };
    }

    const avatarDataUri =
      typeof this.deps.client.getUserAvatarDataUri === 'function'
        ? await this.deps.client.getUserAvatarDataUri(
            instanceUrl,
            apiKey,
            validated.id,
            validated.avatarUri
          )
        : undefined;

    return {
      ...validated,
      avatarDataUri
    };
  }

  private async loadTreeTab(): Promise<void> {
    const credentials = await this.deps.authService.getCredentials();
    if (!credentials) {
      this.reset();
      return;
    }

    this.authenticated = true;
    this.loading = true;
    this.errorMessage = null;
    this.pushState();

    try {
      const user = await this.ensureUserWithAvatar(credentials.instanceUrl, credentials.apiKey);
      this.user = user;

      const assigned = await this.deps.client.getAssignedWorkItems(
        credentials.instanceUrl,
        credentials.apiKey,
        user.id
      );
      this.rawTreeNodes = buildWorkHierarchy(assigned);
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
      this.errorMessage = `Error al cargar el árbol: ${sanitized}`;
      this.deps.logger?.error(this.errorMessage);
    } finally {
      this.loading = false;
      this.pushState();
    }
  }

  private async loadTimesheetTab(): Promise<void> {
    const credentials = await this.deps.authService.getCredentials();
    if (!credentials) {
      this.reset();
      return;
    }

    this.authenticated = true;
    this.loading = true;
    this.errorMessage = null;
    this.pushState();

    try {
      const user =
        this.user ?? (await this.ensureUserWithAvatar(credentials.instanceUrl, credentials.apiKey));
      this.user = user;

      const weekEndIso = shiftWeekIso(this.timesheetWeekStartIso, 1);
      const [entries, assigned] = await Promise.all([
        this.deps.client.getUserTimeEntries(
          credentials.instanceUrl,
          credentials.apiKey,
          user.id,
          this.timesheetWeekStartIso,
          weekEndIso
        ),
        this.deps.client.getViewActivities(
          credentials.instanceUrl,
          credentials.apiKey,
          {
            id: 'timesheet:assigned',
            name: 'Asignadas',
            isFavorite: false,
            isRemoteFavorite: false,
            entityTypes: ['Task', 'Bug'],
            source: 'fallback-virtual',
            presetFilter: { userId: 'ME' }
          },
          user.id
        )
      ]);

      this.timesheetEntries = entries;
      this.timesheetAssignedItems = assigned.filter((item) =>
        item.assignees.some((assignee) => assignee.id === user.id)
      );
      this.timesheetLoaded = true;
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
      this.errorMessage = `Error al cargar la Hoja de tiempos: ${sanitized}`;
      this.deps.logger?.error(this.errorMessage);
    } finally {
      this.loading = false;
      this.pushState();
    }
  }

  private async loadViewsTab(forceCatalogs: boolean): Promise<void> {
    const credentials = await this.deps.authService.getCredentials();
    if (!credentials) {
      this.reset();
      return;
    }

    this.authenticated = true;
    this.loading = true;
    this.errorMessage = null;
    this.pushState();

    try {
      const user =
        this.user ?? (await this.ensureUserWithAvatar(credentials.instanceUrl, credentials.apiKey));
      this.user = user;

      if (forceCatalogs || !this.viewsLoaded) {
        this.catalogs = await this.deps.client.getFilterCatalogs(
          credentials.instanceUrl,
          credentials.apiKey
        );
      }

      const activeView =
        SIDEBAR_NESTED_VIEWS.find((v) => v.id === this.selectedViewId) ?? SIDEBAR_NESTED_VIEWS[0];
      this.selectedViewId = activeView.id;

      const loadedItems = await this.deps.client.getViewActivities(
        credentials.instanceUrl,
        credentials.apiKey,
        activeView,
        user.id
      );
      if (activeView.presetFilter?.userId === 'ME') {
        const directAssigned = loadedItems.filter((item) =>
          item.assignees.some((assignee) => assignee.id === user.id)
        );
        this.myAssignedActivities = directAssigned;
        const children =
          typeof this.deps.client.getChildrenForAssignedEntities === 'function'
            ? await this.deps.client.getChildrenForAssignedEntities(
                credentials.instanceUrl,
                credentials.apiKey,
                directAssigned
              )
            : [];
        this.rawItems = [...directAssigned, ...children];
      } else {
        this.rawItems = loadedItems;
      }
      this.viewsLoaded = true;
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
      this.errorMessage = `Error al cargar asignaciones: ${sanitized}`;
      this.deps.logger?.error(this.errorMessage);
    } finally {
      this.loading = false;
      this.pushState();
    }
  }

  private async selectView(viewId: string): Promise<void> {
    const view = SIDEBAR_NESTED_VIEWS.find((v) => v.id === viewId);
    if (!view) {
      return;
    }
    this.selectedViewId = view.id;
    this.filter = {
      ...createDefaultFilterState(),
      ...(view.presetFilter ?? {})
    };
    await this.loadViewsTab(false);
  }

  private async loadQaTab(): Promise<void> {
    const credentials = await this.deps.authService.getCredentials();
    if (!credentials) {
      this.reset();
      return;
    }

    this.authenticated = true;
    this.loading = true;
    this.errorMessage = null;
    this.pushState();

    try {
      const user =
        this.user ?? (await this.ensureUserWithAvatar(credentials.instanceUrl, credentials.apiKey));
      this.user = user;
      this.qaTestPlans = await this.deps.client.getMyCreatedTestPlans(
        credentials.instanceUrl,
        credentials.apiKey,
        user.id
      );
      this.qaLoaded = true;
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
      this.errorMessage = `Error al cargar Test Plans QA: ${sanitized}`;
      this.deps.logger?.error(this.errorMessage);
    } finally {
      this.loading = false;
      this.pushState();
    }
  }

  private async loadTestPlanDetails(testPlanId: number, lastRunId?: number): Promise<void> {
    const credentials = await this.deps.authService.getCredentials();
    if (!credentials) {
      return;
    }
    try {
      const details = await this.deps.client.getTestPlanDetails(
        credentials.instanceUrl,
        credentials.apiKey,
        testPlanId,
        lastRunId
      );
      this.qaTestPlans = this.qaTestPlans.map((plan) => {
        if (plan.id !== testPlanId) {
          return plan;
        }
        let passedCount = plan.passedCount;
        let failedCount = plan.failedCount;
        let blockedCount = plan.blockedCount;
        let notRunCount = plan.notRunCount;
        if (
          details.caseRuns.length > 0 &&
          passedCount + failedCount + blockedCount + notRunCount === 0
        ) {
          passedCount = details.caseRuns.filter((c) => c.status === 'Passed').length;
          failedCount = details.caseRuns.filter((c) => c.status === 'Failed').length;
          blockedCount = details.caseRuns.filter((c) => c.status === 'Blocked').length;
          notRunCount = details.caseRuns.filter((c) => c.status === 'NotRun').length;
        }
        return {
          ...plan,
          passedCount,
          failedCount,
          blockedCount,
          notRunCount,
          detailsLoaded: true,
          testCases: details.testCases,
          caseRuns: details.caseRuns,
          comments: details.comments
        };
      });
      this.pushState();
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
      this.deps.logger?.error(
        `Error al cargar detalles del Test Plan #${testPlanId}: ${sanitized}`
      );
    }
  }

  private async markNotificationRead(id: string): Promise<void> {
    this.readNotificationIds.add(id);
    await this.deps.globalState?.update(
      READ_NOTIFICATIONS_STATE_KEY,
      Array.from(this.readNotificationIds)
    );
    this.pushState();
  }

  private dispatchNativeIdeNotifications(notifications: readonly SmartNotificationItem[]): void {
    if (!this.authenticated) {
      return;
    }
    const showInfo = vscode.window?.showInformationMessage;
    const showWarn = vscode.window?.showWarningMessage;
    if (typeof showInfo !== 'function' && typeof showWarn !== 'function') {
      return;
    }

    const fresh = notifications.filter(
      (n) => !n.read && !this.emittedIdeNotificationIds.has(n.id)
    );
    if (fresh.length === 0) {
      return;
    }

    for (const n of fresh) {
      this.emittedIdeNotificationIds.add(n.id);
    }

    const individualLimit = fresh.length <= 3 ? fresh.length : 2;
    const individualBatch = fresh.slice(0, individualLimit);
    const remainingCount = fresh.length - individualLimit;

    for (const n of individualBatch) {
      const actionLabel =
        n.action === 'openTimesheet'
          ? 'Abrir Hoja de tiempos'
          : n.action === 'openQa'
            ? 'Abrir QA'
            : 'Ver detalle';
      const isWarning =
        n.level === 'dailyReminder' ||
        (n.level === 'qa' && n.id.includes('fail'));
      const presenter =
        isWarning && typeof showWarn === 'function'
          ? showWarn
          : typeof showInfo === 'function'
            ? showInfo
            : showWarn;
      if (typeof presenter !== 'function') {
        continue;
      }

      const text = `Target Process: ${n.title} — ${n.description}`;
      Promise.resolve(presenter(text, actionLabel, 'Marcar leída'))
        .then((choice) => {
          if (!choice) {
            return;
          }
          void this.markNotificationRead(n.id);
          if (choice === 'Ver detalle' && n.entityKind && n.entityId) {
            void this.deps.onSelectActivity(n.entityKind, n.entityId);
          } else if (choice === 'Abrir QA') {
            this.mainTab = 'QA_TESTS';
            if (!this.qaLoaded) {
              void this.loadQaTab();
            } else {
              this.pushState();
            }
          } else if (choice === 'Abrir Hoja de tiempos') {
            void this.deps.onOpenFullTimesheet?.(this.timesheetWeekStartIso, [
              'Task',
              'UserStory',
              'Bug'
            ]);
          }
        })
        .catch(() => undefined);
    }

    if (remainingCount > 0 && typeof showInfo === 'function') {
      Promise.resolve(
        showInfo(
          `Target Process: Tienes ${remainingCount} notificaciones adicionales sin leer.`,
          'Ver notificaciones'
        )
      )
        .then((choice) => {
          if (choice === 'Ver notificaciones') {
            this.mainTab = 'NOTIFICATIONS';
            this.pushState();
          }
        })
        .catch(() => undefined);
    }
  }

  private applyUnreadIndicators(unreadCount: number): void {
    this.deps.onUnreadCountChanged?.(unreadCount);
    if (this.view) {
      this.view.badge =
        unreadCount > 0
          ? {
              value: unreadCount,
              tooltip: `${unreadCount} notificaciones sin leer en Targetprocess`
            }
          : undefined;
    }
  }

  private pushState(): void {
    const payload = this.buildStatePayload();
    this.applyUnreadIndicators(payload.unreadNotifications);
    this.dispatchNativeIdeNotifications(payload.notifications);
    if (!this.view) {
      return;
    }
    void this.view.webview.postMessage({
      type: 'stateUpdate',
      payload
    });
  }
}
