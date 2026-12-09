import { execFile } from 'child_process';
import * as crypto from 'crypto';
import * as vscode from 'vscode';
import { SecretAuthService } from '../auth/SecretAuthService';
import { SanitizedLogger, TargetprocessClient } from '../client/TargetprocessClient';
import { TargetprocessUiWriteClient } from '../client/TargetprocessUiWriteClient';
import { sanitizeErrorMessage } from '../domain/errorSanitizer';
import {
  buildCustomFieldPrompt,
  buildExecutiveCommentPrompt,
  synthesizeCustomFieldFallback,
  synthesizeExecutiveCommentFallback
} from '../domain/executiveCommentSynthesizer';
import { StartTaskTimerInput } from '../domain/taskTimer';
import {
  AllowedWriteEntityType,
  assertSingleEntityTarget,
  CustomFieldUpdateEntry
} from '../domain/uiWriteValidators';
import { formatEntityDetailAsMarkdown } from '../domain/htmlToMarkdown';
import { TpActivityDetail, TpDetailEntityKind } from '../domain/viewModels';
import { buildDetailWebviewHtml } from './detailHtmlBuilder';

export interface DetailPanelDependencies {
  readonly authService: SecretAuthService;
  readonly client: TargetprocessClient;
  readonly uiWriteClient?: TargetprocessUiWriteClient;
  readonly onEntityMutated?: () => Promise<void> | void;
  readonly onStartTaskTimer?: (input: StartTaskTimerInput) => Promise<void> | void;
  readonly logger?: SanitizedLogger;
}

export interface DetailPanelState {
  readonly loading: boolean;
  readonly itemId?: number;
  readonly detail: TpActivityDetail | null;
  readonly errorMessage: string | null;
}

/**
 * Panel dedicado de detalle de solo lectura en el área del editor (a la derecha del Sidebar).
 * Reutiliza una sola pestaña y nunca expone credenciales ni URLs con `access_token`.
 */
export class TpDetailWebviewPanel implements vscode.Disposable {
  private readonly deps: DetailPanelDependencies;
  private panel?: vscode.WebviewPanel;
  private panelDisposables: vscode.Disposable[] = [];
  private state: DetailPanelState = {
    loading: false,
    detail: null,
    errorMessage: null
  };

  public constructor(deps: DetailPanelDependencies) {
    this.deps = deps;
  }

  public getState(): DetailPanelState {
    return this.state;
  }

  public async showActivity(kind: TpDetailEntityKind, id: number): Promise<void> {
    const credentials = await this.deps.authService.getCredentials();
    if (!credentials) {
      this.state = {
        loading: false,
        itemId: id,
        detail: null,
        errorMessage: 'No hay credenciales configuradas para consultar Targetprocess.'
      };
      this.ensurePanel(`#${id}`);
      this.pushState();
      return;
    }

    this.ensurePanel(`#${id} — Detalle`);
    this.state = {
      loading: true,
      itemId: id,
      detail: null,
      errorMessage: null
    };
    this.pushState();

    try {
      const detail = await this.deps.client.getActivityDetail(
        credentials.instanceUrl,
        credentials.apiKey,
        kind,
        id
      );
      this.state = {
        loading: false,
        itemId: id,
        detail,
        errorMessage: null
      };
      if (this.panel) {
        this.panel.title = `#${detail.id} ${detail.title}`;
      }
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
      const message = `No se pudo cargar el detalle de #${id}: ${sanitized}`;
      this.deps.logger?.error(message);
      this.state = {
        loading: false,
        itemId: id,
        detail: null,
        errorMessage: message
      };
    } finally {
      this.pushState();
    }
  }

  public async showTestCase(id: number): Promise<void> {
    const credentials = await this.deps.authService.getCredentials();
    if (!credentials) {
      this.state = {
        loading: false,
        itemId: id,
        detail: null,
        errorMessage: 'No hay credenciales configuradas para consultar Targetprocess.'
      };
      this.ensurePanel(`TC #${id}`);
      this.pushState();
      return;
    }

    this.ensurePanel(`TC #${id} — Cargando`);
    this.state = {
      loading: true,
      itemId: id,
      detail: null,
      errorMessage: null
    };
    this.pushState();

    try {
      const detail = await this.deps.client.getTestCaseDetail(
        credentials.instanceUrl,
        credentials.apiKey,
        id
      );
      this.state = {
        loading: false,
        itemId: id,
        detail,
        errorMessage: null
      };
      if (this.panel) {
        this.panel.title = detail.title;
      }
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
      const message = `No se pudo cargar el Test Case #${id}: ${sanitized}`;
      this.deps.logger?.error(message);
      this.state = {
        loading: false,
        itemId: id,
        detail: null,
        errorMessage: message
      };
    } finally {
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

  private ensurePanel(title: string): void {
    if (this.panel) {
      this.panel.title = title;
      this.panel.reveal(vscode.ViewColumn.One, true);
      return;
    }

    const panel = vscode.window.createWebviewPanel(
      'tpActivityDetail',
      title,
      vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true
      }
    );

    this.panel = panel;
    const nonce = crypto.randomBytes(16).toString('hex');
    panel.webview.html = buildDetailWebviewHtml({
      cspSource: panel.webview.cspSource,
      nonce
    });

    this.panelDisposables = [
      panel.webview.onDidReceiveMessage(
        (msg: {
          type?: string;
          payload?: {
            id?: number;
            entityId?: number;
            entityType?: AllowedWriteEntityType;
            stateId?: number;
            fieldName?: string;
            fields?: CustomFieldUpdateEntry[];
            text?: string;
            notifyCreator?: boolean;
            notifyAssigned?: boolean;
            spentHours?: number;
            remainHours?: number | string;
            dateIso?: string;
            description?: string;
            taskId?: number;
            taskTitle?: string;
            projectName?: string;
            initialRemainHours?: number;
          };
        }) => {
          if (msg?.type === 'close') {
            this.close();
          } else if (msg?.type === 'ready') {
            this.pushState();
          } else if (msg?.type === 'openTask' && typeof msg.payload?.id === 'number') {
            void this.showActivity('Task', msg.payload.id);
          } else if (msg?.type === 'copyMarkdown' && this.state.detail) {
            const md = formatEntityDetailAsMarkdown(this.state.detail);
            void vscode.env.clipboard.writeText(md).then(() => {
              void vscode.window.showInformationMessage(
                `Detalle de #${this.state.detail?.id} copiado en formato Markdown.`
              );
            });
          } else if (
            msg?.type === 'submitComment' &&
            typeof msg.payload?.entityId === 'number' &&
            typeof msg.payload?.text === 'string'
          ) {
            void this.handleSubmitComment({
              entityId: msg.payload.entityId,
              entityType: msg.payload.entityType,
              rawText: msg.payload.text,
              notifyCreator: msg.payload.notifyCreator,
              notifyAssigned: msg.payload.notifyAssigned
            });
          } else if (
            msg?.type === 'updateCustomFields' &&
            typeof msg.payload?.entityId === 'number' &&
            Array.isArray(msg.payload?.fields)
          ) {
            const targetKind = msg.payload.entityType ?? this.state.detail?.kind;
            if (targetKind && targetKind !== 'Project') {
              void this.handleUpdateCustomFields({
                entityId: msg.payload.entityId,
                entityType: targetKind as AllowedWriteEntityType,
                fields: msg.payload.fields
              });
            }
          } else if (
            msg?.type === 'updateEntityState' &&
            typeof msg.payload?.entityId === 'number' &&
            typeof msg.payload?.stateId === 'number'
          ) {
            const targetKind = msg.payload.entityType ?? this.state.detail?.kind;
            if (targetKind && targetKind !== 'Project') {
              void this.handleUpdateEntityState({
                entityId: msg.payload.entityId,
                entityType: targetKind as AllowedWriteEntityType,
                stateId: msg.payload.stateId
              });
            }
          } else if (
            msg?.type === 'submitDetailTimeEntry' &&
            typeof msg.payload?.entityId === 'number'
          ) {
            void this.handleSubmitDetailTimeEntry({
              entityId: msg.payload.entityId,
              entityType:
                msg.payload.entityType === 'Task' ||
                msg.payload.entityType === 'UserStory' ||
                msg.payload.entityType === 'Bug' ||
                msg.payload.entityType === 'Feature'
                  ? msg.payload.entityType
                  : undefined,
              spentHours: Number(msg.payload.spentHours),
              remainHours:
                msg.payload.remainHours !== undefined && msg.payload.remainHours !== ''
                  ? Number(msg.payload.remainHours)
                  : undefined,
              dateIso: String(msg.payload.dateIso ?? ''),
              description:
                typeof msg.payload.description === 'string' ? msg.payload.description : undefined
            });
          } else if (
            msg?.type === 'startTaskTimer' &&
            typeof msg.payload?.taskId === 'number' &&
            msg.payload.taskId > 0
          ) {
            void this.deps.onStartTaskTimer?.({
              taskId: msg.payload.taskId,
              taskTitle: String(msg.payload.taskTitle ?? `Task #${msg.payload.taskId}`),
              projectName:
                typeof msg.payload.projectName === 'string' ? msg.payload.projectName : undefined,
              initialRemainHours:
                typeof msg.payload.initialRemainHours === 'number' &&
                Number.isFinite(msg.payload.initialRemainHours)
                  ? msg.payload.initialRemainHours
                  : undefined
            });
          } else if (msg?.type === 'generateExecutiveComment') {
            void this.handleGenerateExecutiveComment();
          } else if (
            msg?.type === 'generateCustomFieldText' &&
            typeof msg.payload?.fieldName === 'string'
          ) {
            void this.handleGenerateCustomFieldText(msg.payload.fieldName);
          }
        }
      ),
      panel.onDidDispose(() => {
        this.disposePanelResources();
      })
    ];
  }

  private isSubmittingComment = false;

  private async handleSubmitComment(payload: {
    readonly entityId: number;
    readonly entityType?: AllowedWriteEntityType;
    readonly rawText: string;
    readonly notifyCreator?: boolean;
    readonly notifyAssigned?: boolean;
  }): Promise<void> {
    if (this.isSubmittingComment) {
      return;
    }
    this.isSubmittingComment = true;
    try {
      if (!this.deps.uiWriteClient) {
        void this.panel?.webview.postMessage({
          type: 'commentResult',
          payload: { ok: false, errorMessage: 'Escritura manual de comentarios no habilitada.' }
        });
        return;
      }

      const credentials = await this.deps.authService.getCredentials();
      if (!credentials) {
        void this.panel?.webview.postMessage({
          type: 'commentResult',
          payload: { ok: false, errorMessage: 'No hay credenciales configuradas para comentar.' }
        });
        return;
      }

      try {
        const validEntityId = assertSingleEntityTarget(payload.entityId, payload.entityType);
        if (!this.state.detail || this.state.detail.id !== validEntityId) {
          throw new Error(
            `La entidad destino #${validEntityId} no coincide con el detalle abierto actualmente.`
          );
        }

        const user = await this.deps.client.validateConnection(
          credentials.instanceUrl,
          credentials.apiKey
        );
        const writeEntityType: AllowedWriteEntityType | undefined =
          this.state.detail.kind !== 'Project' ? this.state.detail.kind : undefined;
        await this.deps.uiWriteClient.createComment(
          credentials.instanceUrl,
          credentials.apiKey,
          user.id,
          {
            ...payload,
            entityId: validEntityId,
            entityType: writeEntityType
          }
        );
        void this.panel?.webview.postMessage({
          type: 'commentResult',
          payload: { ok: true }
        });
        await this.showActivity(this.state.detail.kind, validEntityId);
      } catch (error) {
        const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
        this.deps.logger?.error(`Error al publicar comentario en #${payload.entityId}: ${sanitized}`);
        void this.panel?.webview.postMessage({
          type: 'commentResult',
          payload: { ok: false, errorMessage: sanitized }
        });
      }
    } finally {
      this.isSubmittingComment = false;
    }
  }

  private isUpdatingCustomFields = false;
  private isUpdatingState = false;
  private isSubmittingDetailTime = false;

  private async handleSubmitDetailTimeEntry(payload: {
    readonly entityId: number;
    readonly entityType?: AllowedWriteEntityType;
    readonly spentHours: number;
    readonly remainHours?: number;
    readonly dateIso: string;
    readonly description?: string;
  }): Promise<void> {
    if (this.isSubmittingDetailTime) {
      return;
    }
    this.isSubmittingDetailTime = true;
    try {
      if (!this.deps.uiWriteClient) {
        void this.panel?.webview.postMessage({
          type: 'detailTimeResult',
          payload: { ok: false, errorMessage: 'Registro manual de horas no habilitado.' }
        });
        return;
      }
      const credentials = await this.deps.authService.getCredentials();
      if (!credentials) {
        void this.panel?.webview.postMessage({
          type: 'detailTimeResult',
          payload: { ok: false, errorMessage: 'No hay credenciales configuradas.' }
        });
        return;
      }
      try {
        const currentKind = this.state.detail?.kind;
        const targetKind: AllowedWriteEntityType =
          payload.entityType ??
          (currentKind === 'Task' ||
          currentKind === 'UserStory' ||
          currentKind === 'Bug' ||
          currentKind === 'Feature'
            ? currentKind
            : 'Task');
        const validId = assertSingleEntityTarget(payload.entityId, targetKind);
        if (!this.state.detail || this.state.detail.id !== validId || this.state.detail.kind !== targetKind) {
          throw new Error(`La entidad destino #${validId} no coincide con el detalle abierto.`);
        }
        const user = await this.deps.client.validateConnection(
          credentials.instanceUrl,
          credentials.apiKey
        );
        await this.deps.uiWriteClient.createTimeEntry(
          credentials.instanceUrl,
          credentials.apiKey,
          user.id,
          {
            entityId: validId,
            entityType: targetKind,
            dateIso: payload.dateIso,
            spentHours: payload.spentHours,
            remainHours: payload.remainHours,
            description: payload.description
          }
        );
        void this.panel?.webview.postMessage({
          type: 'detailTimeResult',
          payload: { ok: true }
        });
        await this.showActivity(targetKind, validId);
        await this.deps.onEntityMutated?.();
      } catch (error) {
        const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
        this.deps.logger?.error(`Error al registrar horas en #${payload.entityId}: ${sanitized}`);
        void this.panel?.webview.postMessage({
          type: 'detailTimeResult',
          payload: { ok: false, errorMessage: sanitized }
        });
      }
    } finally {
      this.isSubmittingDetailTime = false;
    }
  }

  private async handleUpdateCustomFields(payload: {
    readonly entityId: number;
    readonly entityType: AllowedWriteEntityType;
    readonly fields: readonly CustomFieldUpdateEntry[];
  }): Promise<void> {
    if (this.isUpdatingCustomFields) {
      return;
    }
    this.isUpdatingCustomFields = true;
    try {
      if (!this.deps.uiWriteClient) {
        void this.panel?.webview.postMessage({
          type: 'customFieldsResult',
          payload: { ok: false, errorMessage: 'Edición manual de campos no habilitada.' }
        });
        return;
      }
      const credentials = await this.deps.authService.getCredentials();
      if (!credentials) {
        void this.panel?.webview.postMessage({
          type: 'customFieldsResult',
          payload: { ok: false, errorMessage: 'No hay credenciales configuradas.' }
        });
        return;
      }
      try {
        const validId = assertSingleEntityTarget(payload.entityId, payload.entityType);
        if (!this.state.detail || this.state.detail.id !== validId) {
          throw new Error(`La entidad destino #${validId} no coincide con el detalle abierto.`);
        }
        if (this.state.detail.kind === 'Project') {
          throw new Error('La edición de campos personalizados no aplica a Project.');
        }
        await this.deps.uiWriteClient.updateCustomFields(
          credentials.instanceUrl,
          credentials.apiKey,
          { entityId: validId, entityType: this.state.detail.kind, fields: payload.fields }
        );
        void this.panel?.webview.postMessage({
          type: 'customFieldsResult',
          payload: { ok: true }
        });
        await this.showActivity(this.state.detail.kind, validId);
      } catch (error) {
        const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
        this.deps.logger?.error(`Error al actualizar Custom Fields en #${payload.entityId}: ${sanitized}`);
        void this.panel?.webview.postMessage({
          type: 'customFieldsResult',
          payload: { ok: false, errorMessage: sanitized }
        });
      }
    } finally {
      this.isUpdatingCustomFields = false;
    }
  }

  private async handleUpdateEntityState(payload: {
    readonly entityId: number;
    readonly entityType: AllowedWriteEntityType;
    readonly stateId: number;
  }): Promise<void> {
    if (this.isUpdatingState) {
      return;
    }
    this.isUpdatingState = true;
    try {
      if (!this.deps.uiWriteClient) {
        void this.panel?.webview.postMessage({
          type: 'entityStateResult',
          payload: { ok: false, errorMessage: 'Cambio de estado manual no habilitado.' }
        });
        return;
      }
      const credentials = await this.deps.authService.getCredentials();
      if (!credentials) {
        void this.panel?.webview.postMessage({
          type: 'entityStateResult',
          payload: { ok: false, errorMessage: 'No hay credenciales configuradas.' }
        });
        return;
      }
      try {
        const validId = assertSingleEntityTarget(payload.entityId, payload.entityType);
        if (!this.state.detail || this.state.detail.id !== validId) {
          throw new Error(`La entidad destino #${validId} no coincide con el detalle abierto.`);
        }
        if (this.state.detail.kind === 'Project') {
          throw new Error('El cambio de estado no aplica a Project.');
        }
        await this.deps.uiWriteClient.updateEntityState(
          credentials.instanceUrl,
          credentials.apiKey,
          { entityId: validId, entityType: this.state.detail.kind, stateId: payload.stateId }
        );
        void this.panel?.webview.postMessage({
          type: 'entityStateResult',
          payload: { ok: true }
        });
        await this.showActivity(this.state.detail.kind, validId);
        await this.deps.onEntityMutated?.();
      } catch (error) {
        const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
        this.deps.logger?.error(`Error al cambiar estado de #${payload.entityId}: ${sanitized}`);
        void this.panel?.webview.postMessage({
          type: 'entityStateResult',
          payload: { ok: false, errorMessage: sanitized }
        });
      }
    } finally {
      this.isUpdatingState = false;
    }
  }

  private async handleGenerateExecutiveComment(): Promise<void> {
    const detail = this.state.detail;
    if (!detail) {
      return;
    }
    const gitCommits = await this.readRecentGitCommitsSafe();
    const ctx = {
      entityId: detail.id,
      entityKind: detail.kind,
      title: detail.title,
      stage: detail.canonicalStage,
      recentComments: detail.comments.map((c) => c.sanitizedHtml),
      gitCommits
    };

    let generatedText = '';
    try {
      const lm = (vscode as unknown as {
        lm?: {
          selectChatModels?: () => Promise<
            Array<{
              sendRequest: (
                messages: unknown[],
                options?: unknown,
                token?: unknown
              ) => Promise<{ text: AsyncIterable<string> }>;
            }>
          >;
        };
        LanguageModelChatMessage?: { User?: (content: string) => unknown };
      }).lm;
      const UserMsg = (vscode as unknown as {
        LanguageModelChatMessage?: { User?: (content: string) => unknown };
      }).LanguageModelChatMessage?.User;

      if (lm?.selectChatModels && UserMsg) {
        const models = await lm.selectChatModels();
        if (models && models.length > 0) {
          const prompt = buildExecutiveCommentPrompt(ctx);
          const response = await models[0].sendRequest([UserMsg(prompt)], {});
          const chunks: string[] = [];
          for await (const chunk of response.text) {
            chunks.push(chunk);
          }
          generatedText = chunks.join('').trim();
        }
      }
    } catch {
      // Fallback determinista local si no hay modelo IA disponible o se cancela
    }

    if (!generatedText) {
      generatedText = synthesizeExecutiveCommentFallback(ctx);
    }

    void this.panel?.webview.postMessage({
      type: 'generatedComment',
      payload: { ok: true, text: generatedText }
    });
  }

  private async handleGenerateCustomFieldText(fieldName: string): Promise<void> {
    const detail = this.state.detail;
    if (!detail) {
      return;
    }
    const gitCommits = await this.readRecentGitCommitsSafe();
    const ctx = {
      entityId: detail.id,
      entityKind: detail.kind,
      title: detail.title,
      stage: detail.canonicalStage,
      descriptionText: detail.sanitizedDescriptionHtml,
      recentComments: detail.comments.map((c) => c.sanitizedHtml),
      gitCommits
    };

    let generatedText = '';
    try {
      const lm = (vscode as unknown as {
        lm?: {
          selectChatModels?: () => Promise<
            Array<{
              sendRequest: (
                messages: unknown[],
                options?: unknown,
                token?: unknown
              ) => Promise<{ text: AsyncIterable<string> }>;
            }>
          >;
        };
      }).lm;
      const UserMsg = (vscode as unknown as {
        LanguageModelChatMessage?: { User?: (content: string) => unknown };
      }).LanguageModelChatMessage?.User;

      if (lm?.selectChatModels && UserMsg) {
        const models = await lm.selectChatModels();
        if (models && models.length > 0) {
          const prompt = buildCustomFieldPrompt(ctx, fieldName);
          const response = await models[0].sendRequest([UserMsg(prompt)], {});
          const chunks: string[] = [];
          for await (const chunk of response.text) {
            chunks.push(chunk);
          }
          generatedText = chunks.join('').trim();
        }
      }
    } catch {
      // Fallback determinista local
    }

    if (!generatedText) {
      generatedText = synthesizeCustomFieldFallback(ctx, fieldName);
    }

    void this.panel?.webview.postMessage({
      type: 'generatedCustomFieldText',
      payload: { ok: true, fieldName, text: generatedText }
    });
  }

  private async readRecentGitCommitsSafe(): Promise<string[]> {
    const cwd = vscode.workspace?.workspaceFolders?.[0]?.uri?.fsPath;
    if (!cwd) {
      return [];
    }
    return new Promise<string[]>((resolve) => {
      execFile(
        'git',
        ['log', '-n', '8', '--pretty=format:%s'],
        { cwd, timeout: 3000 },
        (err, stdout) => {
          if (err || !stdout) {
            resolve([]);
            return;
          }
          resolve(
            stdout
              .split(/\r?\n/)
              .map((line) => line.trim())
              .filter(Boolean)
          );
        }
      );
    });
  }

  private pushState(): void {
    if (!this.panel) {
      return;
    }
    void this.panel.webview.postMessage({
      type: 'detailUpdate',
      payload: this.state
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
