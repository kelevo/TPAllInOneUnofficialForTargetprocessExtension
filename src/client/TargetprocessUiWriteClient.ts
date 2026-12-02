import { sanitizeErrorMessage } from '../domain/errorSanitizer';
import { TpAuthError, TpNetworkError, TpValidationError } from '../domain/errors';
import {
  AddCommentInput,
  AddTimeInput,
  AllowedWriteEntityType,
  UpdateCustomFieldsInput,
  UpdateEntityStateInput,
  validateAddCommentInput,
  validateAddTimeInput,
  validateCustomFieldsUpdate,
  validateEntityStateChange
} from '../domain/uiWriteValidators';
import { validateApiKey, validateHttpsInstanceUrl } from '../domain/urlValidator';
import { SanitizedLogger } from './TargetprocessClient';
import { UiWriteHttpTransport } from './UiWriteHttpTransport';

const ENTITY_COLLECTION_PATHS: Readonly<Record<AllowedWriteEntityType, string>> = {
  Feature: '/api/v1/Features',
  UserStory: '/api/v1/UserStories',
  Task: '/api/v1/Tasks',
  Bug: '/api/v1/Bugs'
};

export interface CreatedTimeEntryResult {
  readonly id?: number;
  readonly spentHours: number;
  readonly remainHours?: number;
  readonly dateIso: string;
}

export interface CreatedCommentResult {
  readonly id?: number;
  readonly entityId: number;
}

/**
 * Cliente dedicado EXCLUSIVAMENTE a las dos operaciones de escritura manual desde la UI Webview:
 * 1. `POST /api/v1/Times` (Modal Add Time en Hoja de tiempos)
 * 2. `POST /api/v1/Comments` (+ Add comment en Panel de detalle)
 *
 * Aislado del MCP Server y de `HttpTransport` (que permanecen 100% `GET`).
 */
export class TargetprocessUiWriteClient {
  private readonly transport: UiWriteHttpTransport;
  private readonly logger?: SanitizedLogger;

  public constructor(transport: UiWriteHttpTransport, logger?: SanitizedLogger) {
    this.transport = transport;
    this.logger = logger;
  }

  public async createTimeEntry(
    instanceUrl: string,
    apiKey: string,
    userId: number,
    input: AddTimeInput
  ): Promise<CreatedTimeEntryResult> {
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new TpValidationError('El ID del usuario autenticado debe ser un entero positivo.');
    }
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);
    const valid = validateAddTimeInput(input);

    const payload: Record<string, unknown> = {
      Spent: valid.spentHours,
      Date: valid.dateIso,
      Assignable: { Id: valid.entityId },
      User: { Id: userId }
    };
    if (valid.remainHours !== undefined) {
      payload.Remain = valid.remainHours;
    }
    if (valid.description) {
      payload.Description = valid.description;
    }

    const parsed = await this.postJson<{ Id?: number }>(
      baseUrl,
      '/api/v1/Times',
      payload,
      token
    );

    return {
      id: typeof parsed.Id === 'number' ? parsed.Id : undefined,
      spentHours: valid.spentHours,
      remainHours: valid.remainHours,
      dateIso: valid.dateIso
    };
  }

  public async createComment(
    instanceUrl: string,
    apiKey: string,
    userId: number,
    input: AddCommentInput
  ): Promise<CreatedCommentResult> {
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new TpValidationError('El ID del usuario autenticado debe ser un entero positivo.');
    }
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);
    const valid = validateAddCommentInput(input);

    const payload: Record<string, unknown> = {
      Description: valid.sanitizedHtml,
      General: { Id: valid.entityId },
      Owner: { Id: userId }
    };

    const parsed = await this.postJson<{ Id?: number }>(
      baseUrl,
      '/api/v1/Comments',
      payload,
      token
    );

    return {
      id: typeof parsed.Id === 'number' ? parsed.Id : undefined,
      entityId: valid.entityId
    };
  }

  /**
   * Actualiza exclusivamente los campos personalizados autorizados (`Comentarios Estatus` y `Objetivo`)
   * sobre una única entidad vía `POST /api/v1/<Collection>/<id>`.
   */
  public async updateCustomFields(
    instanceUrl: string,
    apiKey: string,
    input: UpdateCustomFieldsInput
  ): Promise<{ readonly entityId: number }> {
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);
    const valid = validateCustomFieldsUpdate(input);
    const path = `${ENTITY_COLLECTION_PATHS[valid.entityType]}/${valid.entityId}`;

    await this.postJson<{ Id?: number }>(
      baseUrl,
      path,
      {
        CustomFields: valid.fields.map((f) => ({
          Name: f.name,
          Value: f.value
        }))
      },
      token
    );

    return { entityId: valid.entityId };
  }

  /**
   * Actualiza manualmente el estado (`EntityState`) de una única entidad vía `POST /api/v1/<Collection>/<id>`.
   */
  public async updateEntityState(
    instanceUrl: string,
    apiKey: string,
    input: UpdateEntityStateInput
  ): Promise<{ readonly entityId: number; readonly stateId: number }> {
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);
    const valid = validateEntityStateChange(input);
    const path = `${ENTITY_COLLECTION_PATHS[valid.entityType]}/${valid.entityId}`;

    await this.postJson<{ Id?: number }>(
      baseUrl,
      path,
      {
        EntityState: { Id: valid.stateId }
      },
      token
    );

    return { entityId: valid.entityId, stateId: valid.stateId };
  }

  private async postJson<T>(
    baseUrl: string,
    logicalPath: string,
    body: Record<string, unknown>,
    apiKey: string
  ): Promise<T> {
    const url = new URL(`${baseUrl}${logicalPath}`);
    url.searchParams.set('format', 'json');
    url.searchParams.set('access_token', apiKey);

    const startedAt = Date.now();
    try {
      const response = await this.transport.postJson(url.toString(), body);
      const elapsedMs = Date.now() - startedAt;
      this.logger?.info(`POST ${logicalPath} (UI manual) -> HTTP ${response.status} (${elapsedMs}ms)`);

      if (response.status === 401 || response.status === 403) {
        throw new TpAuthError(
          'No autorizado para escribir en Targetprocess. Verifica tu API Key y permisos.',
          response.status
        );
      }

      if (response.status < 200 || response.status >= 300) {
        const detail = sanitizeErrorMessage(response.bodyText?.slice(0, 220) || '', [apiKey]);
        throw new TpNetworkError(
          `Targetprocess respondió con HTTP ${response.status} al enviar ${logicalPath}${detail ? ` (${detail})` : ''}.`,
          response.status
        );
      }

      if (!response.bodyText.trim()) {
        return {} as T;
      }

      try {
        return JSON.parse(response.bodyText) as T;
      } catch {
        return {} as T;
      }
    } catch (error) {
      if (error instanceof TpAuthError || error instanceof TpNetworkError) {
        this.logger?.error(`POST ${logicalPath} -> ${sanitizeErrorMessage(error, [apiKey])}`);
        throw error;
      }
      const sanitized = sanitizeErrorMessage(error, [apiKey]);
      this.logger?.error(`POST ${logicalPath} -> Error de conexión: ${sanitized}`);
      throw new TpNetworkError(`No se pudo enviar ${logicalPath}: ${sanitized}`);
    }
  }
}
