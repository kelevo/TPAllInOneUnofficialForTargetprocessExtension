import { TpAuthError } from '../domain/errors';
import { sanitizeErrorMessage } from '../domain/errorSanitizer';
import { validateApiKey, validateHttpsInstanceUrl } from '../domain/urlValidator';
import {
  TpActivityKind,
  TpViewDefinition,
  TpViewsCatalogResult,
  TpViewSource
} from '../domain/viewModels';
import { FetchHttpTransport, HttpTransport } from './HttpTransport';
import { SanitizedLogger } from './TargetprocessClient';

export interface ViewsCatalogPort {
  getViewsCatalog(
    instanceUrl: string,
    apiKey: string,
    localFavoriteIds?: ReadonlySet<string>
  ): Promise<TpViewsCatalogResult>;
}

export interface TpViewsCatalogAdapterOptions {
  readonly timeoutMs?: number;
  readonly logger?: SanitizedLogger;
}

const ALL_ACTIVITY_KINDS: readonly TpActivityKind[] = ['Feature', 'UserStory', 'Task', 'Bug'];

function inferEntityTypes(rawType: string | undefined, viewName: string): readonly TpActivityKind[] {
  const combined = `${rawType ?? ''} ${viewName}`.toLowerCase();
  const matched: TpActivityKind[] = [];

  if (/\b(bug|bugs|defecto|defectos)\b/.test(combined)) {
    matched.push('Bug');
  }
  if (/\b(story|stories|userstory|user story|historia|historias)\b/.test(combined)) {
    matched.push('UserStory');
  }
  if (/\b(task|tasks|tarea|tareas)\b/.test(combined)) {
    matched.push('Task');
  }
  if (/\b(feature|features|caracteristica)\b/.test(combined)) {
    matched.push('Feature');
  }

  return matched.length > 0 ? matched : ALL_ACTIVITY_KINDS;
}

interface RawViewLike {
  id?: string | number;
  Id?: string | number;
  key?: string;
  name?: string;
  Name?: string;
  title?: string;
  folder?: string;
  Folder?: string;
  groupName?: string;
  isFavorite?: boolean;
  IsFavorite?: boolean;
  favorite?: boolean;
  isPinned?: boolean;
  resourceType?: string;
  ResourceType?: string;
  items?: RawViewLike[];
  Items?: RawViewLike[];
  children?: RawViewLike[];
  views?: RawViewLike[];
}

function extractViewsFromPayload(
  payload: unknown,
  source: TpViewSource,
  localFavoriteIds: ReadonlySet<string>
): TpViewDefinition[] {
  const results: TpViewDefinition[] = [];
  const seen = new Set<string>();

  const walk = (node: unknown, currentFolder?: string): void => {
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, currentFolder);
      }
      return;
    }

    if (!node || typeof node !== 'object') {
      return;
    }

    const record = node as RawViewLike;
    const nested = record.items ?? record.Items ?? record.children ?? record.views;
    const rawName = (record.name ?? record.Name ?? record.title)?.trim();

    if (Array.isArray(nested) && nested.length > 0) {
      const nextFolder = rawName || record.folder || record.Folder || currentFolder;
      for (const child of nested) {
        walk(child, nextFolder);
      }
      return;
    }

    const rawId = record.id ?? record.Id ?? record.key;
    if (!rawName || rawId === undefined || rawId === null) {
      return;
    }

    const viewId = `${source}:${String(rawId)}`;
    if (seen.has(viewId)) {
      return;
    }
    seen.add(viewId);

    const isRemoteFavorite = Boolean(
      record.isFavorite ?? record.IsFavorite ?? record.favorite ?? record.isPinned
    );
    const folder = (record.folder ?? record.Folder ?? record.groupName ?? currentFolder)?.trim() || undefined;
    const rawType = record.resourceType ?? record.ResourceType;

    results.push({
      id: viewId,
      name: rawName,
      folder,
      isFavorite: isRemoteFavorite || localFavoriteIds.has(viewId),
      isRemoteFavorite,
      entityTypes: inferEntityTypes(rawType, rawName),
      source
    });
  };

  walk(payload);
  return results;
}

export function buildFallbackVirtualViews(
  localFavoriteIds: ReadonlySet<string>
): TpViewDefinition[] {
  const presets: Array<Omit<TpViewDefinition, 'isFavorite' | 'isRemoteFavorite' | 'source'>> = [
    {
      id: 'virtual:my-activities',
      name: 'Mis actividades asignadas',
      folder: 'Acceso rápido',
      entityTypes: ALL_ACTIVITY_KINDS,
      presetFilter: { userId: 'ME' }
    },
    {
      id: 'virtual:story-board',
      name: 'Todas las User Stories',
      folder: 'Vistas estándar',
      entityTypes: ['UserStory']
    },
    {
      id: 'virtual:bugs-tracking',
      name: 'Seguimiento de BUGs',
      folder: 'Vistas estándar',
      entityTypes: ['Bug']
    },
    {
      id: 'virtual:tasks-list',
      name: 'Lista de Tasks',
      folder: 'Vistas estándar',
      entityTypes: ['Task']
    },
    {
      id: 'virtual:features-list',
      name: 'Features activas',
      folder: 'Vistas estándar',
      entityTypes: ['Feature']
    }
  ];

  return presets.map((preset) => ({
    ...preset,
    isFavorite: localFavoriteIds.has(preset.id),
    isRemoteFavorite: false,
    source: 'fallback-virtual'
  }));
}

/**
 * Adaptador desacoplado multi-endpoint (100% solo lectura `GET`) para descubrir
 * vistas y favoritos de Targetprocess con degradación resiliente.
 */
export class TpViewsCatalogAdapter implements ViewsCatalogPort {
  private readonly transport: HttpTransport;
  private readonly timeoutMs?: number;
  private readonly logger?: SanitizedLogger;

  public constructor(
    transport: HttpTransport = new FetchHttpTransport(),
    options: TpViewsCatalogAdapterOptions = {}
  ) {
    this.transport = transport;
    this.timeoutMs = options.timeoutMs;
    this.logger = options.logger;
  }

  public async getViewsCatalog(
    instanceUrl: string,
    apiKey: string,
    localFavoriteIds: ReadonlySet<string> = new Set()
  ): Promise<TpViewsCatalogResult> {
    const baseUrl = validateHttpsInstanceUrl(instanceUrl);
    const token = validateApiKey(apiKey);

    const strategies: ReadonlyArray<{
      readonly source: Exclude<TpViewSource, 'fallback-virtual'>;
      readonly logicalPath: string;
      readonly query: Record<string, string>;
    }> = [
      {
        source: 'views-api',
        logicalPath: '/api/views/v1/menu',
        query: {}
      },
      {
        source: 'views-api',
        logicalPath: '/api/views/v1/views',
        query: {}
      },
      {
        source: 'v1-views',
        logicalPath: '/api/v1/Views',
        query: { format: 'json', take: '200' }
      },
      {
        source: 'v2-view',
        logicalPath: '/api/v2/View',
        query: { select: '{Id,Name,ResourceType}', take: '200' }
      }
    ];

    for (const strategy of strategies) {
      const views = await this.tryStrategy(
        baseUrl,
        strategy.logicalPath,
        strategy.query,
        strategy.source,
        token,
        localFavoriteIds
      );
      if (views.length > 0) {
        return {
          views,
          source: strategy.source
        };
      }
    }

    this.logger?.info('Ningún endpoint remoto de vistas devolvió datos; activando vistas predefinidas.');
    return {
      views: buildFallbackVirtualViews(localFavoriteIds),
      source: 'fallback-virtual',
      fallbackNotice:
        'La instancia no expuso vistas remotas vía REST API; mostrando vistas predefinidas de solo lectura sobre /api/v1/.'
    };
  }

  private async tryStrategy(
    baseUrl: string,
    logicalPath: string,
    query: Record<string, string>,
    source: Exclude<TpViewSource, 'fallback-virtual'>,
    apiKey: string,
    localFavoriteIds: ReadonlySet<string>
  ): Promise<TpViewDefinition[]> {
    const url = new URL(`${baseUrl}${logicalPath}`);
    for (const [key, value] of Object.entries(query)) {
      url.searchParams.set(key, value);
    }
    url.searchParams.set('access_token', apiKey);

    try {
      const response = await this.transport.get(url.toString(), {
        timeoutMs: this.timeoutMs
      });

      this.logger?.info(`GET ${logicalPath} -> HTTP ${response.status}`);

      if (response.status === 401) {
        throw new TpAuthError(
          'Credenciales inválidas o expiradas en Targetprocess. Verifica tu API Key.',
          401
        );
      }

      if (response.status < 200 || response.status >= 300) {
        return [];
      }

      const payload: unknown = JSON.parse(response.bodyText);
      return extractViewsFromPayload(payload, source, localFavoriteIds);
    } catch (error) {
      if (error instanceof TpAuthError) {
        throw error;
      }
      const sanitized = sanitizeErrorMessage(error, [apiKey]);
      this.logger?.error(`GET ${logicalPath} (fallback disponible) -> ${sanitized}`);
      return [];
    }
  }
}
