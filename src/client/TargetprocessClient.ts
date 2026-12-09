import { buildEntityDetailCharts } from '../domain/entityDetailCharts';
import { TpAuthError, TpNetworkError } from '../domain/errors';
import { sanitizeErrorMessage } from '../domain/errorSanitizer';
import { sanitizeTpHtml } from '../domain/htmlSanitizer';
import {
  TpAssignedBug,
  TpAssignedFeature,
  TpAssignedTask,
  TpAssignedUserStory,
  TpEntityRef,
  TpProgressInfo,
  TpProjectRef,
  TpRawAssignedData,
  TpUser
} from '../domain/models';
import { normalizeStage } from '../domain/stageNormalizer';
import {
  normalizeTestCaseStatus,
  TpTestCaseItem,
  TpTestCaseRunItem,
  TpTestPlanRunSummary,
  TpTestPlanSummary
} from '../domain/qaTestPlans';
import { addDaysIso, TpTimeEntry, TpTimesheetEntityKind } from '../domain/timesheetBuilder';
import { findLatestLoggedTimeDate } from '../domain/timesheetStatusTracker';
import { isEditableCustomFieldName } from '../domain/uiWriteValidators';
import { validateApiKey, validateHttpsInstanceUrl } from '../domain/urlValidator';
import {
  parseTpDate,
  toActivityTypeBadge,
  TpActivityDetail,
  TpActivityItem,
  TpActivityKind,
  TpAssigneeRef,
  TpCommentItem,
  TpCustomFieldItem,
  TpDetailEntityKind,
  TpEntityStateRef,
  TpFilterCatalogs,
  TpParentRef,
  TpRelatedTaskItem,
  TpTeamRef,
  TpViewDefinition
} from '../domain/viewModels';
import { FetchHttpTransport, HttpTransport } from './HttpTransport';

export interface SanitizedLogger {
  info(message: string): void;
  error(message: string): void;
}

export interface TargetprocessClientOptions {
  readonly timeoutMs?: number;
  readonly maxPages?: number;
  readonly pageSize?: number;
  readonly logger?: SanitizedLogger;
}

interface TpRawProcess {
  Id?: number;
  Name?: string;
}

interface TpRawProject {
  Id?: number;
  Name?: string;
  IsActive?: boolean;
  Process?: TpRawProcess | null;
}

interface TpRawTeam {
  Id?: number;
  Name?: string;
}

interface TpRawEntityState {
  Id?: number;
  Name?: string;
  NumericPriority?: number;
  EntityType?: { Name?: string } | null;
  Process?: TpRawProcess | null;
}

interface TpRawGeneralUser {
  Id?: number;
  FullName?: string;
  FirstName?: string;
  LastName?: string;
  Login?: string;
  Email?: string;
  AvatarUri?: string | null;
}

interface TpRawTimeEntry {
  Id?: number;
  Spent?: number | null;
  Remain?: number | null;
  Date?: string | null;
  Assignable?: {
    Id?: number;
    Name?: string;
    EntityType?: { Name?: string } | null;
    EntityState?: { Name?: string } | null;
    Project?: TpRawProject | null;
  } | null;
}

interface TpRawAssignment {
  GeneralUser?: TpRawGeneralUser | null;
}

interface TpRawComment {
  Id?: number;
  Description?: string | null;
  CreateDate?: string | null;
  Owner?: TpRawGeneralUser | null;
}

interface TpRawCustomField {
  Name?: string;
  Value?: unknown;
}

interface TpRawEntity {
  Id?: number;
  Name?: string;
  Description?: string | null;
  CustomFields?: TpRawCustomField[] | null;
  EntityState?: TpRawEntityState | null;
  Process?: TpRawProcess | null;
  Project?: TpRawProject | null;
  Team?: TpRawTeam | null;
  Epic?: TpRawEntity | null;
  Release?: { Id?: number; Name?: string } | null;
  BusinessValue?: { Name?: string } | null;
  Tags?: string | null;
  Feature?: TpRawEntity | null;
  UserStory?: TpRawEntity | null;
  Assignments?: { Items?: TpRawAssignment[] } | TpRawAssignment[] | null;
  Progress?: number | null;
  TimeSpent?: number | null;
  TimeRemain?: number | null;
  Effort?: number | null;
  CreateDate?: string | null;
  ModifyDate?: string | null;
  PlannedStartDate?: string | null;
  PlannedEndDate?: string | null;
}

interface TpRawCollectionResponse<T = TpRawEntity> {
  Items?: T[];
  Next?: string;
}

const DEFAULT_MAX_PAGES = 5;
const DEFAULT_PAGE_SIZE = 200;

const COLLECTION_PATHS: Readonly<Record<TpActivityKind, string>> = {
  Feature: '/api/v1/Features',
  UserStory: '/api/v1/UserStories',
  Task: '/api/v1/Tasks',
  Bug: '/api/v1/Bugs'
};

const DETAIL_COLLECTION_PATHS: Readonly<Record<TpDetailEntityKind, string>> = {
  Project: '/api/v1/Projects',
  Feature: '/api/v1/Features',
  UserStory: '/api/v1/UserStories',
  Task: '/api/v1/Tasks',
  Bug: '/api/v1/Bugs'
};

function toFiniteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function mapProgress(raw: TpRawEntity): TpProgressInfo | undefined {
  const rawProgress = toFiniteNumber(raw.Progress);
  const progressPercent =
    rawProgress !== undefined && rawProgress >= 0
      ? rawProgress <= 1
        ? Math.round(rawProgress * 100)
        : Math.round(rawProgress)
      : undefined;

  const timeSpentHours = toFiniteNumber(raw.TimeSpent);
  const timeRemainHours = toFiniteNumber(raw.TimeRemain);
  const effortHours = toFiniteNumber(raw.Effort);

  if (
    progressPercent === undefined &&
    timeSpentHours === undefined &&
    timeRemainHours === undefined &&
    effortHours === undefined
  ) {
    return undefined;
  }

  return {
    progressPercent,
    timeSpentHours,
    timeRemainHours,
    effortHours
  };
}

function mapProject(raw: TpRawProject | null | undefined): TpProjectRef | undefined {
  if (!raw || typeof raw.Id !== 'number') {
    return undefined;
  }
  return {
    id: raw.Id,
    name: raw.Name?.trim() || `Proyecto #${raw.Id}`
  };
}

function mapTeam(raw: TpRawTeam | null | undefined): TpTeamRef | undefined {
  if (!raw || typeof raw.Id !== 'number') {
    return undefined;
  }
  return {
    id: raw.Id,
    name: raw.Name?.trim() || `Equipo #${raw.Id}`
  };
}

function mapUserName(raw: TpRawGeneralUser): string {
  const composed = [raw.FirstName, raw.LastName]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(' ')
    .trim();
  return raw.FullName?.trim() || composed || raw.Login?.trim() || `Usuario #${raw.Id ?? 0}`;
}

function mapAssignees(raw: TpRawEntity['Assignments']): TpAssigneeRef[] {
  const list = Array.isArray(raw) ? raw : raw?.Items;
  if (!Array.isArray(list)) {
    return [];
  }

  const seen = new Set<number>();
  const assignees: TpAssigneeRef[] = [];
  for (const entry of list) {
    const user = entry?.GeneralUser;
    if (!user || typeof user.Id !== 'number' || seen.has(user.Id)) {
      continue;
    }
    seen.add(user.Id);
    assignees.push({
      id: user.Id,
      fullName: mapUserName(user),
      login: user.Login?.trim() || undefined
    });
  }
  return assignees;
}

function mapEntityRef(raw: TpRawEntity | null | undefined): TpEntityRef | undefined {
  if (!raw || typeof raw.Id !== 'number') {
    return undefined;
  }
  return {
    id: raw.Id,
    name: raw.Name?.trim() || `Entidad #${raw.Id}`,
    state: raw.EntityState?.Name?.trim() || undefined,
    progress: mapProgress(raw),
    project: mapProject(raw.Project)
  };
}

function mapUserStory(raw: TpRawEntity): TpAssignedUserStory | undefined {
  const base = mapEntityRef(raw);
  if (!base) {
    return undefined;
  }
  return {
    ...base,
    feature: mapEntityRef(raw.Feature)
  };
}

function mapTaskOrBug(raw: TpRawEntity): TpAssignedTask | TpAssignedBug | undefined {
  const base = mapEntityRef(raw);
  if (!base) {
    return undefined;
  }
  return {
    ...base,
    feature: mapEntityRef(raw.Feature),
    userStory: raw.UserStory ? mapUserStory(raw.UserStory) : undefined
  };
}

function resolveParentRef(kind: TpActivityKind, raw: TpRawEntity): TpParentRef | undefined {
  if ((kind === 'Task' || kind === 'Bug') && raw.UserStory && typeof raw.UserStory.Id === 'number') {
    return {
      kind: 'UserStory',
      id: raw.UserStory.Id,
      name: raw.UserStory.Name?.trim() || `US #${raw.UserStory.Id}`
    };
  }
  if (kind !== 'Feature' && raw.Feature && typeof raw.Feature.Id === 'number') {
    return {
      kind: 'Feature',
      id: raw.Feature.Id,
      name: raw.Feature.Name?.trim() || `Feature #${raw.Feature.Id}`
    };
  }
  if (kind === 'Feature' && raw.Epic && typeof raw.Epic.Id === 'number') {
    return {
      kind: 'Epic',
      id: raw.Epic.Id,
      name: raw.Epic.Name?.trim() || `Epic #${raw.Epic.Id}`
    };
  }
  if (raw.Project && typeof raw.Project.Id === 'number') {
    return {
      kind: 'Project',
      id: raw.Project.Id,
      name: raw.Project.Name?.trim() || `Proyecto #${raw.Project.Id}`
    };
  }
  return undefined;
}

function mapActivityItem(
  baseUrl: string,
  kind: TpActivityKind,
  raw: TpRawEntity
): TpActivityItem | undefined {
  if (typeof raw.Id !== 'number') {
    return undefined;
  }
  const rawStage = raw.EntityState?.Name?.trim() || 'Sin etapa';
  const rawFeature = raw.Feature ?? raw.UserStory?.Feature;
  const feature =
    rawFeature && typeof rawFeature.Id === 'number'
      ? {
          id: rawFeature.Id,
          name: rawFeature.Name?.trim() || `Feature #${rawFeature.Id}`
        }
      : undefined;
  return {
    id: raw.Id,
    kind,
    typeBadge: toActivityTypeBadge(kind),
    title: raw.Name?.trim() || `${toActivityTypeBadge(kind)} #${raw.Id}`,
    rawStage,
    canonicalStage: normalizeStage(rawStage),
    project: mapProject(raw.Project),
    team: mapTeam(raw.Team),
    parent: resolveParentRef(kind, raw),
    feature,
    assignees: mapAssignees(raw.Assignments),
    progress: mapProgress(raw),
    createDate: parseTpDate(raw.CreateDate),
    modifyDate: parseTpDate(raw.ModifyDate),
    plannedStartDate: parseTpDate(raw.PlannedStartDate),
    plannedEndDate: parseTpDate(raw.PlannedEndDate),
    entityUrl: `${baseUrl}/entity/${raw.Id}`
  };
}

/**
 * Cliente REST v1 de Targetprocess estrictamente de solo lectura (`GET`).
 * Desacoplado de `vscode`; sanitiza todos los errores y nunca registra secretos ni query strings.
 */
export class TargetprocessClient {
  private readonly transport: HttpTransport;
  private readonly timeoutMs?: number;
  private readonly maxPages: number;
  private readonly pageSize: number;
  private readonly logger?: SanitizedLogger;

  public constructor(
    transport: HttpTransport = new FetchHttpTransport(),
    options: TargetprocessClientOptions = {}
  ) {
    this.transport = transport;
    this.timeoutMs = options.timeoutMs;
    this.maxPages = options.maxPages ?? DEFAULT_MAX_PAGES;
    this.pageSize = options.pageSize ?? DEFAULT_PAGE_SIZE;
    this.logger = options.logger;
  }

  public async validateConnection(instanceUrl: string, apiKey: string): Promise<TpUser> {
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);

    const payload = await this.getJson<TpRawGeneralUser>(
      baseUrl,
      '/api/v1/Users/loggeduser',
      { format: 'json' },
      token
    );

    if (typeof payload.Id !== 'number') {
      throw new TpAuthError(
        'La respuesta de Targetprocess no contiene un usuario autenticado válido.'
      );
    }

    return {
      id: payload.Id,
      fullName: mapUserName(payload),
      login: payload.Login?.trim() || undefined,
      email: payload.Email?.trim() || undefined,
      avatarUri: payload.AvatarUri?.trim() || undefined
    };
  }

  /**
   * Descarga de forma segura la imagen de perfil del usuario desde el mismo origen HTTPS
   * de Targetprocess y la devuelve como `data:image/...;base64,...` (o `undefined` como fallback).
   * Rechaza contenido no raster (como SVG/HTML) y archivos mayores a 256 KB.
   */
  public async getUserAvatarDataUri(
    instanceUrl: string,
    apiKey: string,
    userId: number,
    avatarUri?: string
  ): Promise<string | undefined> {
    if (!this.transport.getBinary) {
      return undefined;
    }

    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);
    const baseOrigin = new URL(baseUrl).origin;
    const rawCandidate = avatarUri?.trim() || `/avatar.ashx?UserId=${userId}&size=64`;

    let resolvedUrl: URL;
    try {
      resolvedUrl = new URL(rawCandidate, `${baseUrl}/`);
    } catch {
      return undefined;
    }

    if (resolvedUrl.protocol !== 'https:' || resolvedUrl.origin !== baseOrigin) {
      this.logger?.info('AvatarUri rechazado por origen distinto a la instancia HTTPS configurada.');
      return undefined;
    }

    resolvedUrl.searchParams.set('access_token', token);

    try {
      const response = await this.transport.getBinary(resolvedUrl.toString(), {
        timeoutMs: Math.min(this.timeoutMs ?? 8_000, 8_000)
      });

      this.logger?.info(`GET avatar usuario #${userId} -> HTTP ${response.status}`);

      if (response.status !== 200) {
        return undefined;
      }

      const mime = response.contentType.split(';')[0].trim().toLowerCase();
      const allowedMimes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
      if (!allowedMimes.has(mime)) {
        return undefined;
      }

      if (response.data.byteLength === 0 || response.data.byteLength > 262_144) {
        return undefined;
      }

      const base64 = Buffer.from(response.data).toString('base64');
      return `data:${mime};base64,${base64}`;
    } catch (error) {
      this.logger?.info(
        `No se pudo descargar el avatar de usuario #${userId} (usando fallback): ${sanitizeErrorMessage(error, [token])}`
      );
      return undefined;
    }
  }

  /**
   * Consulta en modo solo lectura (`GET`) los registros de tiempo (`/api/v1/Times`)
   * del usuario autenticado dentro del rango semanal indicado.
   */
  public async getUserTimeEntries(
    instanceUrl: string,
    apiKey: string,
    userId: number,
    weekStartIso: string,
    weekEndIso: string,
    maxPages = 3
  ): Promise<TpTimeEntry[]> {
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);
    const queryFrom = addDaysIso(weekStartIso, -1);
    const queryTo = addDaysIso(weekEndIso, 1);
    // En Targetprocess REST API v1 cada condición combinada con `and` debe ir entre paréntesis propios.
    const whereClause = `(User.Id eq ${userId}) and (Date gte '${queryFrom}') and (Date lte '${queryTo}')`;
    const fullInclude =
      '[Id,Spent,Remain,Date,Assignable[Id,Name,EntityType[Name],EntityState[Name],Project[Id,Name]]]';
    const safeInclude =
      '[Id,Spent,Remain,Date,Assignable[Id,Name,EntityType[Name],Project[Id,Name]]]';

    let rawEntries: TpRawTimeEntry[];
    try {
      rawEntries = await this.fetchCollection<TpRawTimeEntry>(
        baseUrl,
        '/api/v1/Times',
        whereClause,
        fullInclude,
        token,
        maxPages
      );
    } catch (error) {
      if (error instanceof TpNetworkError && error.statusCode === 400) {
        this.logger?.info(
          'GET /api/v1/Times devolvió HTTP 400 con include extendido; reintentando con include mínimo.'
        );
        try {
          rawEntries = await this.fetchCollection<TpRawTimeEntry>(
            baseUrl,
            '/api/v1/Times',
            whereClause,
            safeInclude,
            token,
            maxPages
          );
        } catch (secondError) {
          if (secondError instanceof TpNetworkError && secondError.statusCode === 400) {
            this.logger?.info(
              'GET /api/v1/Times devolvió HTTP 400 con filtro de fechas; reintentando solo por User.Id.'
            );
            rawEntries = await this.fetchCollection<TpRawTimeEntry>(
              baseUrl,
              '/api/v1/Times',
              `(User.Id eq ${userId})`,
              safeInclude,
              token,
              Math.min(maxPages, 4),
              'Date'
            );
          } else {
            throw secondError;
          }
        }
      } else {
        throw error;
      }
    }

    const entries: TpTimeEntry[] = [];
    for (const raw of rawEntries) {
      if (typeof raw.Id !== 'number' || !raw.Assignable || typeof raw.Assignable.Id !== 'number') {
        continue;
      }
      const parsedIso = parseTpDate(raw.Date);
      if (!parsedIso) {
        continue;
      }
      const rawType = raw.Assignable.EntityType?.Name?.trim();
      const entityKind: TpTimesheetEntityKind | undefined =
        rawType === 'Task'
          ? 'Task'
          : rawType === 'UserStory'
            ? 'UserStory'
            : rawType === 'Bug'
              ? 'Bug'
              : undefined;
      if (!entityKind) {
        continue;
      }

      entries.push({
        id: raw.Id,
        dateKey: parsedIso.slice(0, 10),
        spentHours: toFiniteNumber(raw.Spent) ?? 0,
        remainHours: toFiniteNumber(raw.Remain),
        entityId: raw.Assignable.Id,
        entityKind,
        entityName: raw.Assignable.Name?.trim() || `${entityKind} #${raw.Assignable.Id}`,
        entityState: raw.Assignable.EntityState?.Name?.trim() || undefined,
        project: mapProject(raw.Assignable.Project)
      });
    }

    return entries;
  }

  /**
   * Consulta en modo solo lectura (`GET`) todas las entradas de tiempo de un mes completo
   * y enriquece los `Tasks` y `Bugs` con su `UserStory` padre para el reporte mensual `.xlsx`.
   */
  public async getMonthlyTimeEntriesWithParents(
    instanceUrl: string,
    apiKey: string,
    userId: number,
    monthStartIso: string,
    monthEndIso: string
  ): Promise<TpTimeEntry[]> {
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);
    const entries = await this.getUserTimeEntries(
      baseUrl,
      token,
      userId,
      monthStartIso,
      monthEndIso,
      10
    );

    const taskIds = Array.from(
      new Set(
        entries
          .filter((e) => e.spentHours > 0 && e.entityKind === 'Task' && !e.parent)
          .map((e) => e.entityId)
      )
    );
    const bugIds = Array.from(
      new Set(
        entries
          .filter((e) => e.spentHours > 0 && e.entityKind === 'Bug' && !e.parent)
          .map((e) => e.entityId)
      )
    );

    const parentMap = new Map<string, { id: number; name: string }>();

    const fetchParents = async (
      endpoint: '/api/v1/Tasks' | '/api/v1/Bugs',
      kind: 'Task' | 'Bug',
      ids: number[]
    ): Promise<void> => {
      for (let i = 0; i < ids.length; i += 50) {
        const chunk = ids.slice(i, i + 50);
        try {
          const items = await this.fetchCollection<TpRawEntity>(
            baseUrl,
            endpoint,
            `(Id in (${chunk.join(',')}))`,
            '[Id,UserStory[Id,Name]]',
            token,
            2
          );
          for (const item of items) {
            if (typeof item.Id === 'number' && item.UserStory && typeof item.UserStory.Id === 'number') {
              parentMap.set(`${kind}:${item.Id}`, {
                id: item.UserStory.Id,
                name: item.UserStory.Name?.trim() || `US #${item.UserStory.Id}`
              });
            }
          }
        } catch (error) {
          this.logger?.info(
            `No se pudieron enriquecer UserStories padre en ${endpoint}: ${sanitizeErrorMessage(error, [token])}`
          );
        }
      }
    };

    await Promise.all([
      taskIds.length > 0 ? fetchParents('/api/v1/Tasks', 'Task', taskIds) : Promise.resolve(),
      bugIds.length > 0 ? fetchParents('/api/v1/Bugs', 'Bug', bugIds) : Promise.resolve()
    ]);

    return entries.map((e) => {
      const us = parentMap.get(`${e.entityKind}:${e.entityId}`);
      if (!us) {
        return e;
      }
      return {
        ...e,
        parent: { kind: 'UserStory', id: us.id, name: us.name }
      };
    });
  }

  public async getAssignedWorkItems(
    instanceUrl: string,
    apiKey: string,
    userId: number
  ): Promise<TpRawAssignedData> {
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);
    const whereClause = `(Assignments.GeneralUser.Id eq ${userId})`;

    const [rawFeatures, rawUserStories, rawTasks, rawBugs] = await Promise.all([
      this.fetchCollection<TpRawEntity>(
        baseUrl,
        '/api/v1/Features',
        whereClause,
        '[Id,Name,EntityState[Name],Project[Id,Name],Progress,TimeSpent,TimeRemain,Effort]',
        token
      ),
      this.fetchCollection<TpRawEntity>(
        baseUrl,
        '/api/v1/UserStories',
        whereClause,
        '[Id,Name,EntityState[Name],Project[Id,Name],Feature[Id,Name,EntityState[Name],Project[Id,Name]],Progress,TimeSpent,TimeRemain,Effort]',
        token
      ),
      this.fetchCollection<TpRawEntity>(
        baseUrl,
        '/api/v1/Tasks',
        whereClause,
        '[Id,Name,EntityState[Name],Project[Id,Name],UserStory[Id,Name,EntityState[Name],Project[Id,Name],Feature[Id,Name,EntityState[Name],Project[Id,Name]]],Progress,TimeSpent,TimeRemain,Effort]',
        token
      ),
      this.fetchCollection<TpRawEntity>(
        baseUrl,
        '/api/v1/Bugs',
        whereClause,
        '[Id,Name,EntityState[Name],Project[Id,Name],Feature[Id,Name,EntityState[Name],Project[Id,Name]],UserStory[Id,Name,EntityState[Name],Project[Id,Name],Feature[Id,Name,EntityState[Name],Project[Id,Name]]],Progress,TimeSpent,TimeRemain,Effort]',
        token
      )
    ]);

    const features: TpAssignedFeature[] = rawFeatures
      .map((item) => mapEntityRef(item))
      .filter((item): item is TpAssignedFeature => item !== undefined);

    const userStories: TpAssignedUserStory[] = rawUserStories
      .map((item) => mapUserStory(item))
      .filter((item): item is TpAssignedUserStory => item !== undefined);

    const tasks: TpAssignedTask[] = rawTasks
      .map((item) => mapTaskOrBug(item))
      .filter((item): item is TpAssignedTask => item !== undefined);

    const bugs: TpAssignedBug[] = rawBugs
      .map((item) => mapTaskOrBug(item))
      .filter((item): item is TpAssignedBug => item !== undefined);

    return { features, userStories, tasks, bugs };
  }

  public async getFilterCatalogs(instanceUrl: string, apiKey: string): Promise<TpFilterCatalogs> {
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);

    const [projectsRes, teamsRes, usersRes, statesRes] = await Promise.allSettled([
      this.fetchCollection<TpRawProject>(
        baseUrl,
        '/api/v1/Projects',
        undefined,
        '[Id,Name,IsActive]',
        token,
        1
      ),
      this.fetchCollection<TpRawTeam>(
        baseUrl,
        '/api/v1/Teams',
        undefined,
        '[Id,Name]',
        token,
        1
      ),
      this.fetchCollection<TpRawGeneralUser>(
        baseUrl,
        '/api/v1/Users',
        "(IsActive eq 'true')",
        '[Id,FullName,FirstName,LastName,Login]',
        token,
        1
      ),
      this.fetchCollection<TpRawEntityState>(
        baseUrl,
        '/api/v1/EntityStates',
        undefined,
        '[Id,Name,NumericPriority,EntityType[Name]]',
        token,
        1
      )
    ]);

    for (const settled of [projectsRes, teamsRes, usersRes, statesRes]) {
      if (settled.status === 'rejected' && settled.reason instanceof TpAuthError) {
        throw settled.reason;
      }
    }

    const projects = (projectsRes.status === 'fulfilled' ? projectsRes.value : [])
      .filter((p) => p.IsActive !== false)
      .map((p) => mapProject(p))
      .filter((p): p is TpProjectRef => p !== undefined)
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));

    const teams = (teamsRes.status === 'fulfilled' ? teamsRes.value : [])
      .map((t) => mapTeam(t))
      .filter((t): t is TpTeamRef => t !== undefined)
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));

    const users = (usersRes.status === 'fulfilled' ? usersRes.value : [])
      .filter((u): u is TpRawGeneralUser & { Id: number } => typeof u.Id === 'number')
      .map((u) => ({
        id: u.Id,
        fullName: mapUserName(u),
        login: u.Login?.trim() || undefined
      }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'es'));

    const entityStates: TpEntityStateRef[] = (statesRes.status === 'fulfilled' ? statesRes.value : [])
      .filter((s): s is TpRawEntityState & { Id: number; Name: string } =>
        typeof s.Id === 'number' && typeof s.Name === 'string' && s.Name.trim().length > 0
      )
      .map((s) => ({
        id: s.Id,
        name: s.Name.trim(),
        numericPriority: toFiniteNumber(s.NumericPriority),
        entityType: s.EntityType?.Name?.trim() || undefined
      }));

    return { projects, teams, users, entityStates };
  }

  public async getViewActivities(
    instanceUrl: string,
    apiKey: string,
    view: TpViewDefinition,
    loggedUserId?: number
  ): Promise<TpActivityItem[]> {
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);
    const kinds = view.entityTypes.length > 0 ? view.entityTypes : (['UserStory', 'Task', 'Bug', 'Feature'] as const);
    const whereClause =
      view.presetFilter?.userId === 'ME' && loggedUserId !== undefined
        ? `(Assignments.GeneralUser.Id eq ${loggedUserId})`
        : undefined;

    const settledResults = await Promise.allSettled(
      kinds.map(async (kind) => {
        const includeSpec = this.buildListIncludeSpec(kind);
        const minimalIncludeSpec =
          '[Id,Name,EntityState[Name],Project[Id,Name],Assignments[GeneralUser[Id,FullName]],Progress,TimeSpent,TimeRemain,Effort,CreateDate,ModifyDate]';

        let rawItems: TpRawEntity[];
        try {
          rawItems = await this.fetchCollection<TpRawEntity>(
            baseUrl,
            COLLECTION_PATHS[kind],
            whereClause,
            includeSpec,
            token,
            5,
            'ModifyDate'
          );
        } catch (error) {
          if (error instanceof TpNetworkError && error.statusCode === 400) {
            this.logger?.info(
              `GET ${COLLECTION_PATHS[kind]} devolvió HTTP 400 con include extendido; reintentando con include mínimo seguro.`
            );
            rawItems = await this.fetchCollection<TpRawEntity>(
              baseUrl,
              COLLECTION_PATHS[kind],
              whereClause,
              minimalIncludeSpec,
              token,
              5,
              'ModifyDate'
            );
          } else {
            throw error;
          }
        }

        return rawItems
          .map((item) => mapActivityItem(baseUrl, kind, item))
          .filter((item): item is TpActivityItem => item !== undefined);
      })
    );

    const collected: TpActivityItem[] = [];
    let firstError: unknown;

    for (const settled of settledResults) {
      if (settled.status === 'fulfilled') {
        collected.push(...settled.value);
      } else {
        if (settled.reason instanceof TpAuthError) {
          throw settled.reason;
        }
        if (!firstError) {
          firstError = settled.reason;
        }
      }
    }

    if (collected.length === 0 && firstError) {
      throw firstError;
    }

    return collected.sort((a, b) => {
      const aTime = a.modifyDate ? Date.parse(a.modifyDate) : 0;
      const bTime = b.modifyDate ? Date.parse(b.modifyDate) : 0;
      if (bTime !== aTime) {
        return bTime - aTime;
      }
      return b.id - a.id;
    });
  }

  /**
   * Obtiene vía `GET` las entidades hijas (`UserStories` y `Bugs` de `Features` asignados,
   * y `Tasks`/`Bugs` de `UserStories` asignadas) para completar la jerarquía
   * Proyecto > Feature > User Story > Task/Bug sin traer proyectos ni entidades ajenas.
   */
  public async getChildrenForAssignedEntities(
    instanceUrl: string,
    apiKey: string,
    assignedParents: readonly TpActivityItem[]
  ): Promise<TpActivityItem[]> {
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);
    if (assignedParents.length === 0) {
      return [];
    }

    const chunkIds = (ids: readonly number[], size = 40): number[][] => {
      const unique = Array.from(new Set(ids.filter((id) => Number.isInteger(id) && id > 0)));
      const chunks: number[][] = [];
      for (let i = 0; i < unique.length; i += size) {
        chunks.push(unique.slice(i, i + size));
      }
      return chunks;
    };

    const fetchKindByWhere = async (
      kind: TpActivityKind,
      whereClause: string
    ): Promise<TpActivityItem[]> => {
      const includeSpec = this.buildListIncludeSpec(kind);
      const minimalIncludeSpec =
        '[Id,Name,EntityState[Name],Project[Id,Name],Assignments[GeneralUser[Id,FullName]],Progress,TimeSpent,TimeRemain,Effort,CreateDate,ModifyDate]';
      try {
        const raw = await this.fetchCollection<TpRawEntity>(
          baseUrl,
          COLLECTION_PATHS[kind],
          whereClause,
          includeSpec,
          token,
          3,
          'ModifyDate'
        );
        return raw
          .map((item) => mapActivityItem(baseUrl, kind, item))
          .filter((item): item is TpActivityItem => item !== undefined)
          .map((item) => ({ ...item, inheritedAssignment: true }));
      } catch (error) {
        if (error instanceof TpNetworkError && error.statusCode === 400) {
          try {
            const raw = await this.fetchCollection<TpRawEntity>(
              baseUrl,
              COLLECTION_PATHS[kind],
              whereClause,
              minimalIncludeSpec,
              token,
              3,
              'ModifyDate'
            );
            return raw
              .map((item) => mapActivityItem(baseUrl, kind, item))
              .filter((item): item is TpActivityItem => item !== undefined)
              .map((item) => ({ ...item, inheritedAssignment: true }));
          } catch (fallbackError) {
            this.logger?.info(
              `No se pudieron cargar hijos ${kind}: ${sanitizeErrorMessage(fallbackError, [token])}`
            );
            return [];
          }
        }
        this.logger?.info(
          `No se pudieron cargar hijos ${kind}: ${sanitizeErrorMessage(error, [token])}`
        );
        return [];
      }
    };

    const featureIds = assignedParents.filter((i) => i.kind === 'Feature').map((i) => i.id);
    const usIds = assignedParents.filter((i) => i.kind === 'UserStory').map((i) => i.id);

    const featureChunks = chunkIds(featureIds);
    const childStoriesAndFeatureBugs = (
      await Promise.all(
        featureChunks.flatMap((chunk) => [
          fetchKindByWhere('UserStory', `(Feature.Id in (${chunk.join(',')}))`),
          fetchKindByWhere('Bug', `(Feature.Id in (${chunk.join(',')}))`)
        ])
      )
    ).flat();

    const allUsIds = [
      ...usIds,
      ...childStoriesAndFeatureBugs.filter((i) => i.kind === 'UserStory').map((i) => i.id)
    ];
    const usChunks = chunkIds(allUsIds);
    const childTasksAndUsBugs = (
      await Promise.all(
        usChunks.flatMap((chunk) => [
          fetchKindByWhere('Task', `(UserStory.Id in (${chunk.join(',')}))`),
          fetchKindByWhere('Bug', `(UserStory.Id in (${chunk.join(',')}))`)
        ])
      )
    ).flat();

    const existingKeys = new Set(assignedParents.map((i) => `${i.kind}:${i.id}`));
    const result: TpActivityItem[] = [];
    for (const child of [...childStoriesAndFeatureBugs, ...childTasksAndUsBugs]) {
      const key = `${child.kind}:${child.id}`;
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        result.push(child);
      }
    }
    return result;
  }

  public async getActivityDetail(
    instanceUrl: string,
    apiKey: string,
    kind: TpDetailEntityKind,
    id: number
  ): Promise<TpActivityDetail> {
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);
    const endpointPath = `${DETAIL_COLLECTION_PATHS[kind]}/${id}`;
    const includeSpec = this.buildDetailIncludeSpec(kind);
    const fallbackIncludeSpec = this.buildDetailFallbackIncludeSpec(kind);

    const fetchMainEntity = async (): Promise<TpRawEntity> => {
      try {
        return await this.getJson<TpRawEntity>(
          baseUrl,
          endpointPath,
          {
            format: 'json',
            include: includeSpec
          },
          token
        );
      } catch (error) {
        if (error instanceof TpNetworkError && error.statusCode === 400) {
          this.logger?.info(
            `GET ${endpointPath} devolvió HTTP 400 con include extendido; reintentando con include seguro.`
          );
          return this.getJson<TpRawEntity>(
            baseUrl,
            endpointPath,
            {
              format: 'json',
              include: fallbackIncludeSpec
            },
            token
          );
        }
        throw error;
      }
    };

    const [raw, relatedTasksResult, commentsResult, attachmentsResult] = await Promise.all([
      fetchMainEntity(),
      kind === 'Feature' || kind === 'UserStory' || kind === 'Project'
        ? this.fetchRelatedTasksForEntitySafe(baseUrl, token, kind, id)
        : Promise.resolve<TpRelatedTaskItem[]>([]),
      this.fetchEntityCommentsSafe(baseUrl, token, id),
      this.fetchEntityAttachmentsSafe(baseUrl, token, id)
    ]);

    if (typeof raw.Id !== 'number') {
      throw new TpNetworkError(`No se encontró la entidad #${id} en Targetprocess.`);
    }

    const rawStage = raw.EntityState?.Name?.trim() || 'Sin etapa';
    const stateId = typeof raw.EntityState?.Id === 'number' ? raw.EntityState.Id : undefined;
    const processId =
      typeof raw.EntityState?.Process?.Id === 'number'
        ? raw.EntityState.Process.Id
        : typeof raw.Project?.Process?.Id === 'number'
          ? raw.Project.Process.Id
          : typeof raw.Process?.Id === 'number'
            ? raw.Process.Id
            : undefined;

    const currentStateRef: TpEntityStateRef | undefined =
      stateId !== undefined && rawStage !== 'Sin etapa'
        ? { id: stateId, name: rawStage, entityType: kind }
        : undefined;

    const availableStatesResult = await this.fetchAvailableStatesSafe(
      baseUrl,
      token,
      kind,
      processId,
      currentStateRef
    );

    let baseDetail: Omit<
      TpActivityDetail,
      | 'stateId'
      | 'processId'
      | 'sanitizedDescriptionHtml'
      | 'hasDescription'
      | 'relatedTasks'
      | 'entityCharts'
      | 'comments'
      | 'attachments'
      | 'customFields'
      | 'availableStates'
    >;

    if (kind === 'Project') {
      baseDetail = {
        id: raw.Id,
        kind: 'Project',
        typeBadge: 'Project',
        title: raw.Name?.trim() || `Project #${raw.Id}`,
        rawStage,
        canonicalStage: normalizeStage(rawStage),
        project: { id: raw.Id, name: raw.Name?.trim() || `Project #${raw.Id}` },
        team: mapTeam(raw.Team),
        assignees: mapAssignees(raw.Assignments),
        progress: mapProgress(raw),
        createDate: parseTpDate(raw.CreateDate),
        modifyDate: parseTpDate(raw.ModifyDate),
        plannedStartDate: parseTpDate(raw.PlannedStartDate),
        plannedEndDate: parseTpDate(raw.PlannedEndDate),
        entityUrl: `${baseUrl}/entity/${raw.Id}`
      };
    } else {
      const mapped = mapActivityItem(baseUrl, kind, raw);
      if (!mapped) {
        throw new TpNetworkError(`No se encontró la entidad #${id} en Targetprocess.`);
      }
      baseDetail = mapped;
    }

    const customFields: TpCustomFieldItem[] = Array.isArray(raw.CustomFields)
      ? raw.CustomFields
          .filter((cf): cf is TpRawCustomField & { Name: string } =>
            typeof cf?.Name === 'string' && cf.Name.trim().length > 0
          )
          .map((cf) => {
            const name = cf.Name.trim();
            const rawVal = cf.Value;
            const value =
              rawVal === null || rawVal === undefined
                ? ''
                : typeof rawVal === 'string'
                  ? rawVal
                  : typeof rawVal === 'number' || typeof rawVal === 'boolean'
                    ? String(rawVal)
                    : typeof rawVal === 'object' && 'Name' in (rawVal as Record<string, unknown>)
                      ? String((rawVal as Record<string, unknown>).Name ?? '')
                      : JSON.stringify(rawVal);
            return {
              name,
              value,
              editable: isEditableCustomFieldName(name)
            };
          })
      : [];

    const sanitizedDescriptionHtml = sanitizeTpHtml(raw.Description);
    const entityCharts =
      kind === 'Project' || kind === 'Feature' || kind === 'UserStory'
        ? buildEntityDetailCharts(relatedTasksResult)
        : undefined;

    return {
      ...baseDetail,
      stateId,
      processId,
      releaseName: raw.Release?.Name?.trim() || undefined,
      businessValue: raw.BusinessValue?.Name?.trim() || undefined,
      tags: raw.Tags?.trim() || undefined,
      sanitizedDescriptionHtml,
      hasDescription: sanitizedDescriptionHtml.length > 0,
      relatedTasks: relatedTasksResult,
      entityCharts,
      comments: commentsResult,
      attachments: attachmentsResult.length > 0 ? attachmentsResult : undefined,
      customFields,
      availableStates: availableStatesResult
    };
  }

  private async fetchAvailableStatesSafe(
    baseUrl: string,
    apiKey: string,
    kind: TpDetailEntityKind,
    processId?: number,
    currentState?: TpEntityStateRef
  ): Promise<TpEntityStateRef[]> {
    const ensureCurrentState = (states: TpEntityStateRef[]): TpEntityStateRef[] => {
      if (!currentState) {
        return states;
      }
      const hasById = states.some((s) => s.id === currentState.id);
      if (hasById) {
        return states;
      }
      // Si ya existe otro estado con el mismo nombre (de otro proceso), reemplazarlo por el ID real
      const filtered = states.filter(
        (s) => s.name.toLowerCase() !== currentState.name.toLowerCase()
      );
      return [currentState, ...filtered];
    };

    try {
      let rawStates: TpRawEntityState[] = [];
      if (typeof processId === 'number' && processId > 0) {
        try {
          rawStates = await this.fetchCollection<TpRawEntityState>(
            baseUrl,
            '/api/v1/EntityStates',
            `(EntityType.Name eq '${kind}') and (Process.Id eq ${processId})`,
            '[Id,Name,NumericPriority,EntityType[Name]]',
            apiKey,
            1
          );
        } catch (procErr) {
          if (procErr instanceof TpAuthError) {
            throw procErr;
          }
          this.logger?.info(
            `Consulta de EntityStates filtrada por Process.Id=${processId} no disponible; degradando a filtro por tipo ${kind}.`
          );
        }
      }

      if (rawStates.length === 0) {
        rawStates = await this.fetchCollection<TpRawEntityState>(
          baseUrl,
          '/api/v1/EntityStates',
          `(EntityType.Name eq '${kind}')`,
          '[Id,Name,NumericPriority,EntityType[Name]]',
          apiKey,
          1
        );
      }

      const deduped = new Map<string, TpEntityStateRef>();
      for (const s of rawStates) {
        if (typeof s.Id !== 'number' || typeof s.Name !== 'string' || !s.Name.trim()) {
          continue;
        }
        const name = s.Name.trim();
        const key = name.toLowerCase();
        const existing = deduped.get(key);
        // Priorizar siempre el estado que coincide con el ID real actual de la entidad
        if (!existing || (currentState && s.Id === currentState.id)) {
          deduped.set(key, {
            id: s.Id,
            name,
            numericPriority: toFiniteNumber(s.NumericPriority),
            entityType: s.EntityType?.Name?.trim() || kind
          });
        }
      }

      const sorted = Array.from(deduped.values()).sort(
        (a, b) => (a.numericPriority ?? 999) - (b.numericPriority ?? 999)
      );
      return ensureCurrentState(sorted);
    } catch (error) {
      if (error instanceof TpAuthError) {
        throw error;
      }
      this.logger?.error(
        `No se pudieron cargar los estados disponibles para ${kind}: ${sanitizeErrorMessage(error, [apiKey])}`
      );
      return currentState ? [currentState] : [];
    }
  }

  private async fetchEntityAttachmentsSafe(
    baseUrl: string,
    apiKey: string,
    entityId: number
  ): Promise<Array<{ id: number; name: string; mimeType?: string; createDate?: string }>> {
    try {
      const items = await this.fetchCollection<{
        Id?: number;
        Name?: string;
        MimeType?: string;
        Date?: string;
      }>(
        baseUrl,
        '/api/v1/Attachments',
        `(General.Id eq ${entityId})`,
        '[Id,Name,MimeType,Date]',
        apiKey,
        1
      );
      return items
        .filter((a): a is { Id: number; Name?: string; MimeType?: string; Date?: string } => typeof a.Id === 'number')
        .map((a) => ({
          id: a.Id,
          name: a.Name?.trim() || `Adjunto #${a.Id}`,
          mimeType: a.MimeType?.trim() || undefined,
          createDate: parseTpDate(a.Date)
        }));
    } catch (error) {
      if (error instanceof TpAuthError) {
        throw error;
      }
      this.logger?.info(
        `Metadatos de adjuntos no disponibles para #${entityId}: ${sanitizeErrorMessage(error, [apiKey])}`
      );
      return [];
    }
  }

  private async fetchRelatedTasksForEntitySafe(
    baseUrl: string,
    apiKey: string,
    kind: 'Project' | 'Feature' | 'UserStory',
    entityId: number
  ): Promise<TpRelatedTaskItem[]> {
    const whereClause =
      kind === 'Feature'
        ? `(UserStory.Feature.Id eq ${entityId})`
        : kind === 'UserStory'
          ? `(UserStory.Id eq ${entityId})`
          : `(Project.Id eq ${entityId})`;
    const maxPages = kind === 'Project' ? 1 : 2;
    const orderBy = kind === 'Project' ? 'ModifyDate' : undefined;
    const fullInclude =
      '[Id,Name,EntityState[Name],UserStory[Id,Name],Assignments[GeneralUser[Id,FullName,FirstName,LastName,Login]],Progress,TimeSpent,TimeRemain,Effort,ModifyDate]';
    const minimalInclude =
      '[Id,Name,EntityState[Name],UserStory[Id,Name],Progress,TimeSpent,TimeRemain,Effort,ModifyDate]';

    try {
      let rawTasks: TpRawEntity[];
      try {
        rawTasks = await this.fetchCollection<TpRawEntity>(
          baseUrl,
          '/api/v1/Tasks',
          whereClause,
          fullInclude,
          apiKey,
          maxPages,
          orderBy
        );
      } catch (error) {
        if (error instanceof TpNetworkError && error.statusCode === 400) {
          this.logger?.info(
            `GET /api/v1/Tasks para ${kind} #${entityId} devolvió HTTP 400; reintentando con include mínimo.`
          );
          rawTasks = await this.fetchCollection<TpRawEntity>(
            baseUrl,
            '/api/v1/Tasks',
            whereClause,
            minimalInclude,
            apiKey,
            maxPages,
            orderBy
          );
        } else {
          throw error;
        }
      }

      return rawTasks
        .filter((t): t is TpRawEntity & { Id: number } => typeof t.Id === 'number')
        .map((t) => ({
          id: t.Id,
          title: t.Name?.trim() || `Task #${t.Id}`,
          stage: normalizeStage(t.EntityState?.Name?.trim()),
          userStory:
            t.UserStory && typeof t.UserStory.Id === 'number'
              ? { id: t.UserStory.Id, name: t.UserStory.Name?.trim() || `US #${t.UserStory.Id}` }
              : undefined,
          assignees: mapAssignees(t.Assignments),
          progress: mapProgress(t),
          modifyDate: parseTpDate(t.ModifyDate)
        }))
        .sort((a, b) => a.title.localeCompare(b.title, 'es', { sensitivity: 'base', numeric: true }));
    } catch (error) {
      if (error instanceof TpAuthError) {
        throw error;
      }
      this.logger?.error(
        `No se pudieron cargar las Tasks de ${kind} #${entityId}: ${sanitizeErrorMessage(error, [apiKey])}`
      );
      return [];
    }
  }

  private async fetchEntityCommentsSafe(
    baseUrl: string,
    apiKey: string,
    entityId: number
  ): Promise<TpCommentItem[]> {
    try {
      const rawComments = await this.fetchCollection<TpRawComment>(
        baseUrl,
        '/api/v1/Comments',
        `(General.Id eq ${entityId})`,
        '[Id,Description,CreateDate,Owner[Id,FullName,FirstName,LastName,Login]]',
        apiKey,
        2,
        'CreateDate'
      );

      return rawComments
        .filter((c): c is TpRawComment & { Id: number } => typeof c.Id === 'number')
        .map((c) => ({
          id: c.Id,
          authorName: c.Owner ? mapUserName(c.Owner) : 'Usuario desconocido',
          createDate: parseTpDate(c.CreateDate),
          sanitizedHtml: sanitizeTpHtml(c.Description)
        }));
    } catch (error) {
      if (error instanceof TpAuthError) {
        throw error;
      }
      this.logger?.error(
        `No se pudieron cargar los comentarios de #${entityId}: ${sanitizeErrorMessage(error, [apiKey])}`
      );
      return [];
    }
  }

  private buildListIncludeSpec(kind: TpActivityKind): string {
    switch (kind) {
      case 'Feature':
        return '[Id,Name,EntityState[Name],Project[Id,Name],Team[Id,Name],Assignments[GeneralUser[Id,FullName,FirstName,LastName,Login]],Progress,TimeSpent,TimeRemain,Effort,CreateDate,ModifyDate,PlannedStartDate,PlannedEndDate]';
      case 'UserStory':
        return '[Id,Name,EntityState[Name],Project[Id,Name],Team[Id,Name],Feature[Id,Name],Assignments[GeneralUser[Id,FullName,FirstName,LastName,Login]],Progress,TimeSpent,TimeRemain,Effort,CreateDate,ModifyDate,PlannedStartDate,PlannedEndDate]';
      case 'Task':
        // En Targetprocess v1, Task no tiene propiedad directa Feature; se obtiene vía UserStory.
        return '[Id,Name,EntityState[Name],Project[Id,Name],Team[Id,Name],UserStory[Id,Name,Feature[Id,Name]],Assignments[GeneralUser[Id,FullName,FirstName,LastName,Login]],Progress,TimeSpent,TimeRemain,Effort,CreateDate,ModifyDate,PlannedStartDate,PlannedEndDate]';
      case 'Bug':
        return '[Id,Name,EntityState[Name],Project[Id,Name],Team[Id,Name],Feature[Id,Name],UserStory[Id,Name],Assignments[GeneralUser[Id,FullName,FirstName,LastName,Login]],Progress,TimeSpent,TimeRemain,Effort,CreateDate,ModifyDate,PlannedStartDate,PlannedEndDate]';
    }
  }

  private buildDetailIncludeSpec(kind: TpDetailEntityKind): string {
    if (kind === 'Project') {
      return '[Id,Name,Description,CustomFields,EntityState[Id,Name,Process[Id,Name]],Process[Id,Name],Progress,TimeSpent,TimeRemain,Effort,CreateDate,ModifyDate,PlannedStartDate,PlannedEndDate,Tags]';
    }
    const extraFields =
      kind === 'Feature'
        ? 'Epic[Id,Name],Release[Id,Name],Tags,'
        : 'Release[Id,Name],Tags,';
    return this.buildListIncludeSpec(kind)
      .replace(
        '[Id,Name,EntityState[Name],Project[Id,Name],',
        `[Id,Name,Description,CustomFields,${extraFields}EntityState[Id,Name,Process[Id,Name]],Project[Id,Name,Process[Id,Name]],`
      );
  }

  private buildDetailFallbackIncludeSpec(kind: TpDetailEntityKind): string {
    if (kind === 'Project') {
      return '[Id,Name,Description,CustomFields,EntityState[Id,Name,Process[Id,Name]],Process[Id,Name],Progress,TimeSpent,TimeRemain,Effort,CreateDate,ModifyDate]';
    }
    return this.buildListIncludeSpec(kind).replace(
      '[Id,Name,EntityState[Name],Project[Id,Name],',
      '[Id,Name,Description,CustomFields,EntityState[Id,Name,Process[Id,Name]],Project[Id,Name,Process[Id,Name]],'
    );
  }

  private async fetchCollection<T>(
    baseUrl: string,
    endpointPath: string,
    whereClause: string | undefined,
    includeSpec: string,
    apiKey: string,
    maxPagesOverride?: number,
    orderByDesc?: string
  ): Promise<T[]> {
    const items: T[] = [];
    const baseOrigin = new URL(baseUrl).origin;
    const maxPages = maxPagesOverride ?? this.maxPages;

    let nextUrl: string | undefined;
    for (let page = 0; page < maxPages; page += 1) {
      let response: TpRawCollectionResponse<T>;
      if (page === 0) {
        const query: Record<string, string> = {
          format: 'json',
          take: String(this.pageSize),
          include: includeSpec
        };
        if (whereClause) {
          query.where = whereClause;
        }
        if (orderByDesc) {
          query.orderByDesc = orderByDesc;
        }
        response = await this.getJson<TpRawCollectionResponse<T>>(
          baseUrl,
          endpointPath,
          query,
          apiKey
        );
      } else if (nextUrl) {
        response = await this.getJsonByAbsoluteUrl<TpRawCollectionResponse<T>>(
          nextUrl,
          baseOrigin,
          endpointPath,
          apiKey
        );
      } else {
        break;
      }

      if (Array.isArray(response.Items)) {
        items.push(...response.Items);
      }

      if (!response.Next) {
        break;
      }
      nextUrl = response.Next;
    }

    return items;
  }

  private async getJson<T>(
    baseUrl: string,
    endpointPath: string,
    queryParams: Record<string, string>,
    apiKey: string
  ): Promise<T> {
    const url = new URL(`${baseUrl}${endpointPath}`);
    for (const [key, value] of Object.entries(queryParams)) {
      url.searchParams.set(key, value);
    }
    url.searchParams.set('access_token', apiKey);

    return this.executeGetJson<T>(url.toString(), endpointPath, apiKey);
  }

  private async getJsonByAbsoluteUrl<T>(
    rawNextUrl: string,
    expectedOrigin: string,
    logicalPath: string,
    apiKey: string
  ): Promise<T> {
    let parsed: URL;
    try {
      parsed = new URL(rawNextUrl);
    } catch {
      throw new TpNetworkError('La URL de paginación devuelta por Targetprocess no es válida.');
    }

    if (parsed.protocol !== 'https:' || parsed.origin !== expectedOrigin) {
      throw new TpNetworkError(
        'Se rechazó una URL de paginación fuera del origen HTTPS configurado.'
      );
    }

    if (!parsed.searchParams.has('access_token')) {
      parsed.searchParams.set('access_token', apiKey);
    }
    if (!parsed.searchParams.has('format')) {
      parsed.searchParams.set('format', 'json');
    }

    return this.executeGetJson<T>(parsed.toString(), logicalPath, apiKey);
  }

  private async executeGetJson<T>(
    fullUrlWithSecret: string,
    logicalPath: string,
    apiKey: string,
    attempt = 1
  ): Promise<T> {
    const startedAt = Date.now();
    try {
      const response = await this.transport.get(fullUrlWithSecret, {
        timeoutMs: this.timeoutMs
      });
      const elapsedMs = Date.now() - startedAt;

      this.logger?.info(`GET ${logicalPath} -> HTTP ${response.status} (${elapsedMs}ms)`);

      if (response.status === 401 || response.status === 403) {
        throw new TpAuthError(
          'Credenciales inválidas o permisos insuficientes en Targetprocess. Verifica tu API Key.',
          response.status
        );
      }

      if (response.status < 200 || response.status >= 300) {
        const serverDetail = this.extractSanitizedServerError(response.bodyText, apiKey);
        if (serverDetail) {
          this.logger?.error(
            `GET ${logicalPath} -> Detalle HTTP ${response.status}: ${serverDetail}`
          );
        }
        throw new TpNetworkError(
          serverDetail
            ? `Targetprocess respondió con HTTP ${response.status} al consultar ${logicalPath} (${serverDetail}).`
            : `Targetprocess respondió con HTTP ${response.status} al consultar ${logicalPath}.`,
          response.status
        );
      }

      try {
        return JSON.parse(response.bodyText) as T;
      } catch {
        throw new TpNetworkError(
          `No se pudo interpretar la respuesta JSON de Targetprocess para ${logicalPath}.`,
          response.status
        );
      }
    } catch (error) {
      if (error instanceof TpAuthError || error instanceof TpNetworkError) {
        this.logger?.error(`GET ${logicalPath} -> ${sanitizeErrorMessage(error, [apiKey])}`);
        throw error;
      }

      const sanitized = sanitizeErrorMessage(error, [apiKey]);
      const isTimeoutAbort =
        (error instanceof Error && error.name === 'AbortError') ||
        /aborted|timeout/i.test(sanitized);
      if (isTimeoutAbort && attempt < 2) {
        this.logger?.info(
          `GET ${logicalPath} -> Tiempo de espera agotado en intento ${attempt}; reintentando automáticamente...`
        );
        return this.executeGetJson<T>(fullUrlWithSecret, logicalPath, apiKey, attempt + 1);
      }

      this.logger?.error(`GET ${logicalPath} -> Error de conexión: ${sanitized}`);
      const readableDetail = isTimeoutAbort
        ? 'Tiempo de espera agotado (Targetprocess tardó demasiado en responder)'
        : sanitized;
      throw new TpNetworkError(
        `No se pudo conectar con Targetprocess (${logicalPath}): ${readableDetail}`
      );
    }
  }

  /**
   * Resuelve el tipo concreto (`Feature`, `UserStory`, `Task`, `Bug` o `Project`) de una entidad por su `#ID`
   * mediante `GET /api/v1/Assignables` y fallback a `GET /api/v1/Projects`.
   */
  public async resolveEntityKindById(
    instanceUrl: string,
    apiKey: string,
    entityId: number
  ): Promise<TpDetailEntityKind> {
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);
    const items = await this.fetchCollection<{
      Id?: number;
      EntityType?: { Name?: string };
    }>(baseUrl, '/api/v1/Assignables', `(Id eq ${entityId})`, '[Id,EntityType[Name]]', token, 1);

    const rawType = items[0]?.EntityType?.Name?.trim();
    if (
      rawType === 'Feature' ||
      rawType === 'UserStory' ||
      rawType === 'Task' ||
      rawType === 'Bug'
    ) {
      return rawType;
    }

    const projects = await this.fetchCollection<{ Id?: number }>(
      baseUrl,
      '/api/v1/Projects',
      `(Id eq ${entityId})`,
      '[Id]',
      token,
      1
    );
    if (projects.length > 0 && projects[0]?.Id === entityId) {
      return 'Project';
    }

    throw new TpNetworkError(
      `No se encontró una entidad Project, Feature, UserStory, Task o Bug con ID #${entityId}.`,
      404
    );
  }

  /**
   * Busca actividades en el backlog de Targetprocess exclusivamente vía `GET`,
   * filtrando opcionalmente por texto, tipos de entidad, proyecto y etapa.
   */
  public async searchBacklog(
    instanceUrl: string,
    apiKey: string,
    options: {
      readonly query?: string;
      readonly entityTypes?: readonly TpActivityKind[];
      readonly projectId?: number;
      readonly stage?: string;
      readonly limit?: number;
    } = {}
  ): Promise<TpActivityItem[]> {
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);
    const kinds: readonly TpActivityKind[] =
      options.entityTypes && options.entityTypes.length > 0
        ? options.entityTypes
        : ['UserStory', 'Task', 'Bug'];

    const clauses: string[] = [];
    if (typeof options.projectId === 'number' && Number.isInteger(options.projectId)) {
      clauses.push(`(Project.Id eq ${options.projectId})`);
    }
    const trimmedQuery = options.query?.trim() ?? '';
    const numericIdMatch = /^#?(\d+)$/.exec(trimmedQuery);
    if (numericIdMatch) {
      clauses.push(`(Id eq ${numericIdMatch[1]})`);
    }
    const whereClause = clauses.length > 0 ? clauses.join(' and ') : undefined;

    const lists = await Promise.all(
      kinds.map(async (kind) => {
        const rawItems = await this.fetchCollection<TpRawEntity>(
          baseUrl,
          COLLECTION_PATHS[kind],
          whereClause,
          this.buildListIncludeSpec(kind),
          token,
          2,
          'ModifyDate'
        );
        return rawItems
          .map((raw) => mapActivityItem(baseUrl, kind, raw))
          .filter((item): item is TpActivityItem => item !== undefined);
      })
    );

    let items = lists.flat();
    if (trimmedQuery && !numericIdMatch) {
      const q = trimmedQuery.toLowerCase();
      items = items.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          String(item.id).includes(q) ||
          (item.project?.name.toLowerCase().includes(q) ?? false) ||
          (item.parent?.name.toLowerCase().includes(q) ?? false)
      );
    }

    if (options.stage && options.stage.trim()) {
      const st = options.stage.trim().toLowerCase();
      items = items.filter(
        (item) =>
          item.canonicalStage.toLowerCase().includes(st) ||
          item.rawStage.toLowerCase().includes(st)
      );
    }

    items.sort((a, b) => a.title.localeCompare(b.title, 'es', { sensitivity: 'base', numeric: true }));
    const maxItems = Math.min(Math.max(options.limit ?? 25, 1), 50);
    return items.slice(0, maxItems);
  }

  /**
   * Consulta exclusivamente vía `GET /api/v1/Times` las entradas más recientes del usuario
   * autenticado y calcula la última fecha calendario (`YYYY-MM-DD`) con horas registradas (> 0).
   */
  public async getLatestLoggedTimeDate(
    instanceUrl: string,
    apiKey: string,
    userId: number
  ): Promise<string | null> {
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);
    const response = await this.getJson<TpRawCollectionResponse<{ Date?: string; Spent?: number }>>(
      baseUrl,
      '/api/v1/Times',
      {
        format: 'json',
        where: `(User.Id eq ${userId})`,
        orderByDesc: 'Date',
        take: '25',
        include: '[Date,Spent]'
      },
      token
    );
    const items = Array.isArray(response.Items) ? response.Items : [];
    return findLatestLoggedTimeDate(
      items.map((item) => ({
        dateRaw: item.Date,
        spentHours: typeof item.Spent === 'number' ? item.Spent : Number(item.Spent ?? 0)
      }))
    );
  }

  /**
   * Consulta exclusivamente vía `GET` los Test Plans creados por el usuario autenticado
   * (`Owner.Id eq <userId>`) junto con sus Test Plan Runs recientes (asignados/tester y resultados).
   */
  public async getMyCreatedTestPlans(
    instanceUrl: string,
    apiKey: string,
    userId: number
  ): Promise<TpTestPlanSummary[]> {
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);

    interface TpRawTestPlan {
      Id?: number;
      Name?: string;
      EntityState?: TpRawEntityState | null;
      Project?: TpRawProject | null;
      LinkedAssignable?: {
        Id?: number;
        Name?: string;
        EntityType?: { Name?: string } | null;
      } | null;
      Assignments?: { Items?: TpRawAssignment[] } | TpRawAssignment[] | null;
      PassedCount?: number | null;
      FailedCount?: number | null;
      BlockedCount?: number | null;
      NotRunCount?: number | null;
      OnHoldCount?: number | null;
    }

    interface TpRawTestPlanRun {
      Id?: number;
      Name?: string;
      EntityState?: TpRawEntityState | null;
      TestPlan?: { Id?: number } | null;
      PassedCount?: number | null;
      FailedCount?: number | null;
      BlockedCount?: number | null;
      NotRunCount?: number | null;
      OnHoldCount?: number | null;
      BugsCount?: number | null;
      StartDate?: string | null;
      EndDate?: string | null;
      Assignments?: { Items?: TpRawAssignment[] } | TpRawAssignment[] | null;
      TestCaseRuns?:
        | { Items?: Array<{ Id?: number; Status?: string | null }> }
        | Array<{ Id?: number; Status?: string | null }>
        | null;
    }

    const fullPlanInclude =
      '[Id,Name,EntityState[Name],Project[Id,Name],LinkedAssignable[Id,Name,EntityType[Name]],Assignments[GeneralUser[Id,FullName,FirstName,LastName,Login]]]';
    const safePlanInclude =
      '[Id,Name,EntityState[Name],Project[Id,Name],Assignments[GeneralUser[Id,FullName,FirstName,LastName,Login]]]';
    const minPlanInclude = '[Id,Name,EntityState[Name],Project[Id,Name]]';

    let rawPlans: TpRawTestPlan[];
    try {
      rawPlans = await this.fetchCollection<TpRawTestPlan>(
        baseUrl,
        '/api/v1/TestPlans',
        `(Owner.Id eq ${userId})`,
        fullPlanInclude,
        token,
        2,
        'ModifyDate'
      );
    } catch (error) {
      if (error instanceof TpNetworkError && error.statusCode === 400) {
        this.logger?.info(
          'GET /api/v1/TestPlans devolvió HTTP 400 con LinkedAssignable; reintentando con include seguro.'
        );
        try {
          rawPlans = await this.fetchCollection<TpRawTestPlan>(
            baseUrl,
            '/api/v1/TestPlans',
            `(Owner.Id eq ${userId})`,
            safePlanInclude,
            token,
            2,
            'ModifyDate'
          );
        } catch (secondError) {
          if (secondError instanceof TpNetworkError && secondError.statusCode === 400) {
            rawPlans = await this.fetchCollection<TpRawTestPlan>(
              baseUrl,
              '/api/v1/TestPlans',
              `(Owner.Id eq ${userId})`,
              minPlanInclude,
              token,
              2,
              'ModifyDate'
            );
          } else {
            throw secondError;
          }
        }
      } else {
        throw error;
      }
    }

    let rawRuns: TpRawTestPlanRun[] = [];
    try {
      rawRuns = await this.fetchCollection<TpRawTestPlanRun>(
        baseUrl,
        '/api/v1/TestPlanRuns',
        `(TestPlan.Owner.Id eq ${userId})`,
        '[Id,Name,EntityState[Name],TestPlan[Id],StartDate,EndDate,Assignments[GeneralUser[Id,FullName,FirstName,LastName,Login]],TestCaseRuns[Id,Status]]',
        token,
        3,
        'CreateDate'
      );
    } catch (error) {
      if (error instanceof TpAuthError) {
        throw error;
      }
      if (error instanceof TpNetworkError && error.statusCode === 400) {
        try {
          rawRuns = await this.fetchCollection<TpRawTestPlanRun>(
            baseUrl,
            '/api/v1/TestPlanRuns',
            `(TestPlan.Owner.Id eq ${userId})`,
            '[Id,Name,EntityState[Name],TestPlan[Id],StartDate,EndDate,Assignments[GeneralUser[Id,FullName,FirstName,LastName,Login]]]',
            token,
            3,
            'CreateDate'
          );
        } catch (secondError) {
          this.logger?.info(
            `No se pudieron cargar TestPlanRuns resumidos: ${sanitizeErrorMessage(secondError, [token])}`
          );
        }
      } else {
        this.logger?.info(
          `No se pudieron cargar TestPlanRuns resumidos: ${sanitizeErrorMessage(error, [token])}`
        );
      }
    }

    const runsByPlanId = new Map<number, TpTestPlanRunSummary[]>();
    for (const run of rawRuns) {
      const planId = run.TestPlan?.Id;
      if (typeof run.Id !== 'number' || typeof planId !== 'number') {
        continue;
      }
      const rawCaseList = Array.isArray(run.TestCaseRuns)
        ? run.TestCaseRuns
        : Array.isArray(run.TestCaseRuns?.Items)
          ? run.TestCaseRuns.Items
          : [];

      let passedCount = toFiniteNumber(run.PassedCount) ?? 0;
      let failedCount = toFiniteNumber(run.FailedCount) ?? 0;
      let blockedCount = toFiniteNumber(run.BlockedCount) ?? 0;
      let notRunCount = toFiniteNumber(run.NotRunCount) ?? 0;
      let onHoldCount = toFiniteNumber(run.OnHoldCount) ?? 0;

      if (rawCaseList.length > 0 && passedCount + failedCount + blockedCount + notRunCount + onHoldCount === 0) {
        for (const cr of rawCaseList) {
          const st = normalizeTestCaseStatus(cr.Status);
          if (st === 'Passed') passedCount += 1;
          else if (st === 'Failed') failedCount += 1;
          else if (st === 'Blocked') blockedCount += 1;
          else if (st === 'OnHold') onHoldCount += 1;
          else notRunCount += 1;
        }
      }

      const mappedRun: TpTestPlanRunSummary = {
        id: run.Id,
        name: run.Name?.trim() || `Run #${run.Id}`,
        state: run.EntityState?.Name?.trim() || 'Sin estado',
        passedCount,
        failedCount,
        blockedCount,
        notRunCount,
        onHoldCount,
        bugsCount: toFiniteNumber(run.BugsCount) ?? 0,
        startDate: parseTpDate(run.StartDate),
        endDate: parseTpDate(run.EndDate),
        assignees: mapAssignees(run.Assignments)
      };
      const arr = runsByPlanId.get(planId) ?? [];
      arr.push(mappedRun);
      runsByPlanId.set(planId, arr);
    }

    const plans: TpTestPlanSummary[] = [];
    for (const raw of rawPlans) {
      if (typeof raw.Id !== 'number') {
        continue;
      }
      const planRuns = runsByPlanId.get(raw.Id) ?? [];
      const lastRun = planRuns[0];
      const linkedType = raw.LinkedAssignable?.EntityType?.Name?.trim();
      const linkedKind: TpActivityKind | undefined =
        linkedType === 'Feature' ||
        linkedType === 'UserStory' ||
        linkedType === 'Task' ||
        linkedType === 'Bug'
          ? linkedType
          : undefined;
      const linkedEntity =
        linkedKind && raw.LinkedAssignable && typeof raw.LinkedAssignable.Id === 'number'
          ? {
              kind: linkedKind,
              id: raw.LinkedAssignable.Id,
              name: raw.LinkedAssignable.Name?.trim() || `${linkedKind} #${raw.LinkedAssignable.Id}`
            }
          : undefined;

      const planAssignees = mapAssignees(raw.Assignments);
      const mergedAssignees =
        planAssignees.length > 0 ? planAssignees : (lastRun?.assignees ?? []);

      plans.push({
        id: raw.Id,
        name: raw.Name?.trim() || `Test Plan #${raw.Id}`,
        state: raw.EntityState?.Name?.trim() || 'Sin estado',
        project: mapProject(raw.Project),
        linkedEntity,
        assignees: mergedAssignees,
        entityUrl: `${baseUrl}/entity/${raw.Id}`,
        passedCount: lastRun ? lastRun.passedCount : (toFiniteNumber(raw.PassedCount) ?? 0),
        failedCount: lastRun ? lastRun.failedCount : (toFiniteNumber(raw.FailedCount) ?? 0),
        blockedCount: lastRun ? lastRun.blockedCount : (toFiniteNumber(raw.BlockedCount) ?? 0),
        notRunCount: lastRun ? lastRun.notRunCount : (toFiniteNumber(raw.NotRunCount) ?? 0),
        onHoldCount: lastRun ? lastRun.onHoldCount : (toFiniteNumber(raw.OnHoldCount) ?? 0),
        totalRuns: planRuns.length,
        lastRun
      });
    }

    return plans;
  }

  /**
   * Consulta bajo demanda vía `GET` los Test Cases del Test Plan, los casos probados (`TestCaseRuns`)
   * del último run y los comentarios del tester/Test Plan (sanitizados).
   */
  public async getTestPlanDetails(
    instanceUrl: string,
    apiKey: string,
    testPlanId: number,
    lastRunId?: number
  ): Promise<{
    readonly testCases: readonly TpTestCaseItem[];
    readonly caseRuns: readonly TpTestCaseRunItem[];
    readonly comments: readonly TpCommentItem[];
  }> {
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);

    interface TpRawTestCase {
      Id?: number;
      Name?: string;
      LastStatus?: string | null;
      LastRunDate?: string | null;
    }

    interface TpRawTestCaseRun {
      Id?: number;
      Name?: string;
      Status?: string | null;
      Comment?: string | null;
      TestCase?: { Id?: number; Name?: string } | null;
    }

    const fetchTestCasesSafe = async (): Promise<TpTestCaseItem[]> => {
      try {
        const rawCases = await this.fetchCollection<TpRawTestCase>(
          baseUrl,
          '/api/v1/TestCases',
          `(TestPlans.Id eq ${testPlanId})`,
          '[Id,Name,LastStatus,LastRunDate]',
          token,
          2
        );
        return rawCases
          .filter((tc): tc is TpRawTestCase & { Id: number } => typeof tc.Id === 'number')
          .map((tc) => ({
            id: tc.Id,
            name: tc.Name?.trim() || `Test Case #${tc.Id}`,
            lastStatus: normalizeTestCaseStatus(tc.LastStatus),
            lastRunDate: parseTpDate(tc.LastRunDate)
          }));
      } catch (error) {
        if (error instanceof TpAuthError) {
          throw error;
        }
        this.logger?.info(
          `No se pudieron cargar TestCases del Test Plan #${testPlanId}: ${sanitizeErrorMessage(error, [token])}`
        );
        return [];
      }
    };

    const resolveLatestRunIdSafe = async (): Promise<number | undefined> => {
      if (lastRunId && Number.isInteger(lastRunId) && lastRunId > 0) {
        return lastRunId;
      }
      try {
        const runs = await this.fetchCollection<{ Id?: number }>(
          baseUrl,
          '/api/v1/TestPlanRuns',
          `(TestPlan.Id eq ${testPlanId})`,
          '[Id]',
          token,
          1,
          'CreateDate'
        );
        return typeof runs[0]?.Id === 'number' ? runs[0].Id : undefined;
      } catch {
        return undefined;
      }
    };

    const fetchCaseRunsSafe = async (): Promise<TpTestCaseRunItem[]> => {
      const resolvedRunId = await resolveLatestRunIdSafe();
      if (!resolvedRunId) {
        return [];
      }
      try {
        const rawCaseRuns = await this.fetchCollection<TpRawTestCaseRun>(
          baseUrl,
          '/api/v1/TestCaseRuns',
          `(TestPlanRun.Id eq ${resolvedRunId})`,
          '[Id,Name,Status,Comment,TestCase[Id,Name]]',
          token,
          2
        );
        return rawCaseRuns
          .filter((cr): cr is TpRawTestCaseRun & { Id: number } => typeof cr.Id === 'number')
          .map((cr) => {
            const sanitizedCommentHtml = sanitizeTpHtml(cr.Comment);
            const commentPlainText = sanitizedCommentHtml
              .replace(/<[^>]+>/g, ' ')
              .replace(/\s+/g, ' ')
              .trim();
            return {
              id: cr.Id,
              testCaseId: typeof cr.TestCase?.Id === 'number' ? cr.TestCase.Id : undefined,
              name: cr.TestCase?.Name?.trim() || cr.Name?.trim() || `Test Case #${cr.Id}`,
              status: normalizeTestCaseStatus(cr.Status),
              sanitizedCommentHtml,
              commentPlainText
            };
          });
      } catch (error) {
        if (error instanceof TpAuthError) {
          throw error;
        }
        this.logger?.error(
          `No se pudieron cargar TestCaseRuns del run #${resolvedRunId}: ${sanitizeErrorMessage(error, [token])}`
        );
        return [];
      }
    };

    const [testCases, caseRuns, comments] = await Promise.all([
      fetchTestCasesSafe(),
      fetchCaseRunsSafe(),
      this.fetchEntityCommentsSafe(baseUrl, token, testPlanId)
    ]);

    return { testCases, caseRuns, comments };
  }

  /**
   * Consulta en modo solo lectura (`GET`) el detalle completo de un Test Case (`Steps`, `Success`,
   * `Description`, estado y comentarios) para mostrarlo en una pestaña del editor.
   */
  public async getTestCaseDetail(
    instanceUrl: string,
    apiKey: string,
    testCaseId: number
  ): Promise<TpActivityDetail> {
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);

    interface TpRawTestCaseDetail {
      Id?: number;
      Name?: string;
      Description?: string | null;
      Steps?: string | null;
      Success?: string | null;
      LastStatus?: boolean | string | null;
      Project?: TpRawProject | null;
      CreateDate?: string | null;
      ModifyDate?: string | null;
    }

    interface TpRawTestStep {
      Id?: number;
      Description?: string | null;
      Result?: string | null;
      RunOrder?: number | null;
    }

    const fetchTestStepsSafe = async (): Promise<TpRawTestStep[]> => {
      try {
        return await this.fetchCollection<TpRawTestStep>(
          baseUrl,
          '/api/v1/TestSteps',
          `(TestCase.Id eq ${testCaseId})`,
          '[Id,Description,Result,RunOrder]',
          token,
          2
        );
      } catch {
        return [];
      }
    };

    const [raw, testSteps, comments] = await Promise.all([
      this.getJson<TpRawTestCaseDetail>(
        baseUrl,
        `/api/v1/TestCases/${testCaseId}`,
        {
          format: 'json',
          include: '[Id,Name,Description,Steps,Success,LastStatus,Project[Id,Name],CreateDate,ModifyDate]'
        },
        token
      ),
      fetchTestStepsSafe(),
      this.fetchEntityCommentsSafe(baseUrl, token, testCaseId)
    ]);

    const id = typeof raw.Id === 'number' ? raw.Id : testCaseId;
    const title = raw.Name?.trim() || `Test Case #${id}`;
    const normalizedStatus = normalizeTestCaseStatus(raw.LastStatus);
    const rawStage =
      normalizedStatus === 'Passed'
        ? 'Passed'
        : normalizedStatus === 'Failed'
          ? 'Failed'
          : normalizedStatus === 'Blocked'
            ? 'Blocked'
            : 'Sin ejecutar';
    const descHtml = sanitizeTpHtml(raw.Description);
    const stepsHtml = sanitizeTpHtml(raw.Steps);
    const successHtml = sanitizeTpHtml(raw.Success);

    const sections: string[] = [];
    if (descHtml) {
      sections.push(`<h3>Descripción</h3>${descHtml}`);
    }
    if (testSteps.length > 0) {
      const sortedSteps = [...testSteps].sort(
        (a, b) => (toFiniteNumber(a.RunOrder) ?? 0) - (toFiniteNumber(b.RunOrder) ?? 0)
      );
      const stepRowsHtml = sortedSteps
        .map((st, idx) => {
          const stepDesc = sanitizeTpHtml(st.Description) || '—';
          const stepRes = sanitizeTpHtml(st.Result) || '—';
          return `<tr><td><strong>${idx + 1}</strong></td><td>${stepDesc}</td><td>${stepRes}</td></tr>`;
        })
        .join('');
      sections.push(
        `<h3>Pasos y Resultado Esperado (${sortedSteps.length})</h3><table><thead><tr><th>#</th><th>Step</th><th>Expected result</th></tr></thead><tbody>${stepRowsHtml}</tbody></table>`
      );
    } else {
      if (stepsHtml) {
        sections.push(`<h3>Pasos (Steps)</h3>${stepsHtml}`);
      }
      if (successHtml) {
        sections.push(`<h3>Resultado esperado (Success)</h3>${successHtml}`);
      }
    }
    const combinedHtml = sections.join('');

    return {
      id,
      kind: 'Task',
      typeBadge: 'Task',
      title: `TC #${id} — ${title}`,
      rawStage,
      canonicalStage: rawStage,
      project: mapProject(raw.Project),
      assignees: [],
      createDate: parseTpDate(raw.CreateDate),
      modifyDate: parseTpDate(raw.ModifyDate),
      entityUrl: `${baseUrl}/entity/${id}`,
      sanitizedDescriptionHtml: combinedHtml,
      hasDescription: combinedHtml.length > 0,
      relatedTasks: [],
      comments
    };
  }

  private extractSanitizedServerError(bodyText: string, apiKey: string): string | undefined {
    const trimmed = bodyText?.trim();
    if (!trimmed) {
      return undefined;
    }
    let rawDetail = trimmed;
    try {
      const parsed = JSON.parse(trimmed) as { Message?: unknown; Error?: unknown; Status?: unknown };
      if (typeof parsed.Message === 'string' && parsed.Message.trim()) {
        rawDetail = parsed.Message.trim();
      } else if (typeof parsed.Error === 'string' && parsed.Error.trim()) {
        rawDetail = parsed.Error.trim();
      }
    } catch {
      // No es JSON; usar extracto plano sanitizado
    }

    const sanitized = sanitizeErrorMessage(rawDetail, [apiKey]).replace(/\s+/g, ' ').trim();
    return sanitized.length > 260 ? `${sanitized.slice(0, 260)}...` : sanitized;
  }
}
