import * as crypto from 'crypto';
import * as vscode from 'vscode';
import { SecretAuthService } from '../auth/SecretAuthService';
import { SanitizedLogger, TargetprocessClient } from '../client/TargetprocessClient';
import { TargetprocessUiWriteClient } from '../client/TargetprocessUiWriteClient';
import { sanitizeErrorMessage } from '../domain/errorSanitizer';
import {
  assertSingleEntityTarget,
  assertUserOwnsOrAssigned
} from '../domain/uiWriteValidators';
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
import { TpActivityItem, TpActivityKind } from '../domain/viewModels';
import { buildTimesheetWebviewHtml } from './timesheetHtmlBuilder';

export interface TimesheetPanelDependencies {
  readonly authService: SecretAuthService;
  readonly client: TargetprocessClient;
  readonly uiWriteClient?: TargetprocessUiWriteClient;
  readonly onSelectActivity: (kind: TpActivityKind, id: number) => Promise<void>;
  readonly onTimeEntryCreated?: () => Promise<void>;
  readonly logger?: SanitizedLogger;
}

export interface TimesheetPanelState {
  readonly loading: boolean;
  readonly enabledKinds: readonly TpTimesheetEntityKind[];
  readonly model: WeeklyTimesheetModel | null;
  readonly errorMessage: string | null;
}

const DEFAULT_KINDS: readonly TpTimesheetEntityKind[] = ['Task', 'Bug', 'UserStory', 'Feature'];

/**
 * Panel de tabla semanal completa (7 días: Lun..Dom) en el área del editor.
 * Modo 100% solo lectura (`GET`); jamás expone `API_KEY` ni `access_token`.
 */
export class TpTimesheetWebviewPanel implements vscode.Disposable {
  private readonly deps: TimesheetPanelDependencies;
  private panel?: vscode.WebviewPanel;
  private panelDisposables: vscode.Disposable[] = [];

  private weekStartIso: string = getWeekMondayIso();
  private enabledKinds: TpTimesheetEntityKind[] = [...DEFAULT_KINDS];
  private rawTimeEntries: TpTimeEntry[] = [];
  private assignedItems: TpActivityItem[] = [];
  private loading = false;
  private errorMessage: string | null = null;

  public constructor(deps: TimesheetPanelDependencies) {
    this.deps = deps;
  }

  public getState(): TimesheetPanelState {
    const model =
      this.loading && this.rawTimeEntries.length === 0 && this.assignedItems.length === 0
        ? null
        : buildWeeklyTimesheet({
            weekStartIso: this.weekStartIso,
            todayIso: getTodayIso(),
            timeEntries: this.rawTimeEntries,
            assignedItems: this.assignedItems,
            enabledKinds: this.enabledKinds
          });

    return {
      loading: this.loading,
      enabledKinds: this.enabledKinds,
      model,
      errorMessage: this.errorMessage
    };
  }

  public async open(initialWeekStartIso?: string, initialKinds?: readonly TpTimesheetEntityKind[]): Promise<void> {
    if (initialWeekStartIso) {
      this.weekStartIso = initialWeekStartIso;
    }
    if (initialKinds && initialKinds.length > 0) {
      this.enabledKinds = [...initialKinds];
    }

    this.ensurePanel();
    await this.loadWeek();
  }

  public async loadWeek(): Promise<void> {
    const credentials = await this.deps.authService.getCredentials();
    if (!credentials) {
      this.loading = false;
      this.rawTimeEntries = [];
      this.assignedItems = [];
      this.errorMessage = 'No hay credenciales configuradas para consultar la Hoja de tiempos.';
      this.pushState();
      return;
    }

    this.loading = true;
    this.errorMessage = null;
    this.pushState();

    try {
      const user = await this.deps.client.validateConnection(
        credentials.instanceUrl,
        credentials.apiKey
      );
      const weekEndIso = shiftWeekIso(this.weekStartIso, 1);
      const [entries, assigned] = await Promise.all([
        this.deps.client.getUserTimeEntries(
          credentials.instanceUrl,
          credentials.apiKey,
          user.id,
          this.weekStartIso,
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
            entityTypes: ['Task', 'Bug', 'UserStory', 'Feature'],
            source: 'fallback-virtual',
            presetFilter: { userId: 'ME' }
          },
          user.id
        )
      ]);

      const directlyAssigned = assigned.filter((item) =>
        item.assignees.some((assignee) => assignee.id === user.id)
      );
      const children =
        typeof this.deps.client.getChildrenForAssignedEntities === 'function'
          ? await this.deps.client.getChildrenForAssignedEntities(
              credentials.instanceUrl,
              credentials.apiKey,
              directlyAssigned
            )
          : [];
      this.rawTimeEntries = entries;
      this.assignedItems = [...directlyAssigned, ...children];
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
      this.errorMessage = `No se pudo cargar la Hoja de tiempos: ${sanitized}`;
      this.deps.logger?.error(this.errorMessage);
    } finally {
      this.loading = false;
      this.pushState();
    }
  }

  public close(): void {
    this.panel?.dispose();
    this.disposePanelResources();
  }

  public dispose(): void {
    this.close();
  }

  private ensurePanel(): void {
    if (this.panel) {
      this.panel.reveal(vscode.ViewColumn.One, true);
      return;
    }

    const panel = vscode.window.createWebviewPanel(
      'tpWeeklyTimesheet',
      'Hoja de tiempos — Targetprocess',
      vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true
      }
    );

    this.panel = panel;
    const nonce = crypto.randomBytes(16).toString('hex');
    panel.webview.html = buildTimesheetWebviewHtml({
      cspSource: panel.webview.cspSource,
      nonce
    });

    this.panelDisposables = [
      panel.webview.onDidReceiveMessage(
        (msg: {
          type?: string;
          payload?: {
            deltaWeeks?: number;
            deltaMonths?: number;
            dateIso?: string;
            kind?: TpTimesheetEntityKind;
            id?: number;
            entityId?: number;
            spentHours?: number;
            remainHours?: number;
            description?: string;
          };
        }) => {
          if (msg?.type === 'ready') {
            this.pushState();
          } else if (msg?.type === 'refresh') {
            void this.loadWeek();
          } else if (msg?.type === 'shiftWeek' && typeof msg.payload?.deltaWeeks === 'number') {
            this.weekStartIso = shiftWeekIso(this.weekStartIso, msg.payload.deltaWeeks);
            void this.loadWeek();
          } else if (msg?.type === 'shiftMonth' && typeof msg.payload?.deltaMonths === 'number') {
            this.weekStartIso = shiftMonthToMondayIso(this.weekStartIso, msg.payload.deltaMonths);
            void this.loadWeek();
          } else if (msg?.type === 'jumpToDate' && typeof msg.payload?.dateIso === 'string') {
            const monday = dateInputToWeekMondayIso(msg.payload.dateIso);
            if (monday) {
              this.weekStartIso = monday;
              void this.loadWeek();
            }
          } else if (msg?.type === 'currentWeek') {
            this.weekStartIso = getWeekMondayIso();
            void this.loadWeek();
          } else if (msg?.type === 'toggleKind' && msg.payload?.kind) {
            const kind = msg.payload.kind;
            if (this.enabledKinds.includes(kind) && this.enabledKinds.length > 1) {
              this.enabledKinds = this.enabledKinds.filter((k) => k !== kind);
            } else if (!this.enabledKinds.includes(kind)) {
              this.enabledKinds = [...this.enabledKinds, kind];
            }
            this.pushState();
          } else if (
            msg?.type === 'selectActivity' &&
            msg.payload?.kind &&
            typeof msg.payload?.id === 'number'
          ) {
            void this.deps.onSelectActivity(msg.payload.kind, msg.payload.id);
          } else if (
            msg?.type === 'submitAddTime' &&
            typeof msg.payload?.entityId === 'number' &&
            typeof msg.payload?.dateIso === 'string' &&
            typeof msg.payload?.spentHours === 'number'
          ) {
            void this.handleSubmitAddTime({
              entityId: msg.payload.entityId,
              dateIso: msg.payload.dateIso,
              spentHours: msg.payload.spentHours,
              remainHours: msg.payload.remainHours,
              description: msg.payload.description
            });
          }
        }
      ),
      panel.onDidDispose(() => {
        this.disposePanelResources();
      })
    ];
  }

  private isSubmittingTime = false;

  private async handleSubmitAddTime(payload: {
    readonly entityId: number;
    readonly dateIso: string;
    readonly spentHours: number;
    readonly remainHours?: number;
    readonly description?: string;
  }): Promise<void> {
    if (this.isSubmittingTime) {
      return;
    }
    this.isSubmittingTime = true;
    try {
      if (!this.deps.uiWriteClient) {
        void this.panel?.webview.postMessage({
          type: 'addTimeResult',
          payload: { ok: false, errorMessage: 'Escritura manual de tiempo no habilitada.' }
        });
        return;
      }

      const credentials = await this.deps.authService.getCredentials();
      if (!credentials) {
        void this.panel?.webview.postMessage({
          type: 'addTimeResult',
          payload: { ok: false, errorMessage: 'No hay credenciales configuradas para guardar horas.' }
        });
        return;
      }

      try {
        const validEntityId = assertSingleEntityTarget(payload.entityId);
        const hasLoadedActivities = this.assignedItems.length > 0 || this.rawTimeEntries.length > 0;
        const matchedAssigned = this.assignedItems.find((item) => item.id === validEntityId);
        const matchedTimeEntry = this.rawTimeEntries.find((entry) => entry.entityId === validEntityId);

        if (hasLoadedActivities && !matchedAssigned && !matchedTimeEntry) {
          throw new Error(
            `La actividad #${validEntityId} no corresponde a tus actividades cargadas en la Hoja de tiempos.`
          );
        }

        const user = await this.deps.client.validateConnection(
          credentials.instanceUrl,
          credentials.apiKey
        );

        if (matchedAssigned && matchedAssigned.assignees.length > 0) {
          assertUserOwnsOrAssigned(
            user.id,
            matchedAssigned.assignees.map((assignee) => assignee.id)
          );
        }

        await this.deps.uiWriteClient.createTimeEntry(
          credentials.instanceUrl,
          credentials.apiKey,
          user.id,
          {
            ...payload,
            entityId: validEntityId,
            entityType: matchedAssigned?.kind ?? matchedTimeEntry?.entityKind
          }
        );
        void this.panel?.webview.postMessage({
          type: 'addTimeResult',
          payload: { ok: true }
        });
        await this.loadWeek();
        await this.deps.onTimeEntryCreated?.();
      } catch (error) {
        const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
        this.deps.logger?.error(`Error al registrar tiempo en #${payload.entityId}: ${sanitized}`);
        void this.panel?.webview.postMessage({
          type: 'addTimeResult',
          payload: { ok: false, errorMessage: sanitized }
        });
      }
    } finally {
      this.isSubmittingTime = false;
    }
  }

  private pushState(): void {
    if (!this.panel) {
      return;
    }
    void this.panel.webview.postMessage({
      type: 'timesheetUpdate',
      payload: this.getState()
    });
  }

  private disposePanelResources(): void {
    for (const d of this.panelDisposables) {
      d.dispose();
    }
    this.panelDisposables = [];
    this.panel = undefined;
  }
}
