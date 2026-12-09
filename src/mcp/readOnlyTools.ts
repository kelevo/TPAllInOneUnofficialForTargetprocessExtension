import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { TargetprocessClient } from '../client/TargetprocessClient';
import { sanitizeErrorMessage } from '../domain/errorSanitizer';
import { buildWorkHierarchy } from '../domain/hierarchyBuilder';
import { formatEntityDetailAsMarkdown } from '../domain/htmlToMarkdown';
import { TpWorkNode } from '../domain/models';
import { filterWorkTree } from '../domain/treeFilter';
import { validateApiKey, validateHttpsInstanceUrl } from '../domain/urlValidator';
import { TpActivityItem, TpActivityKind } from '../domain/viewModels';

export interface McpRuntimeCredentials {
  readonly baseUrl: string;
  readonly apiKey: string;
}

export type CredentialsProvider = () => McpRuntimeCredentials | Promise<McpRuntimeCredentials>;

/**
 * Anotaciones MCP estándar obligatorias para todas las tools del servidor (Read-Only Strict).
 */
export const READ_ONLY_TOOL_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true
} as const;

export const ALLOWED_MCP_TOOL_NAMES = [
  'tp_get_assignments',
  'tp_get_entity_detail',
  'tp_get_tree',
  'tp_search_backlog'
] as const;

export type AllowedMcpToolName = (typeof ALLOWED_MCP_TOOL_NAMES)[number];

export interface RegisteredMcpToolDescriptor {
  readonly name: AllowedMcpToolName;
  readonly annotations: typeof READ_ONLY_TOOL_ANNOTATIONS;
}

async function resolveValidatedCredentials(
  getCredentials: CredentialsProvider
): Promise<McpRuntimeCredentials> {
  const raw = await getCredentials();
  const baseUrl = validateHttpsInstanceUrl(raw.baseUrl);
  const apiKey = validateApiKey(raw.apiKey);
  return { baseUrl, apiKey };
}

function formatActivityListAsMarkdown(
  title: string,
  items: readonly TpActivityItem[]
): string {
  const lines: string[] = [`# ${title} (${items.length})`, ''];
  if (items.length === 0) {
    lines.push('_No se encontraron actividades que coincidan con los criterios._');
    return lines.join('\n');
  }

  lines.push('| ID | Tipo | Título | Etapa | Proyecto | Entidad padre |');
  lines.push('| --- | --- | --- | --- | --- | --- |');
  for (const item of items) {
    const project = item.project ? `#${item.project.id} ${item.project.name}` : '—';
    const parent = item.parent ? `${item.parent.kind} #${item.parent.id}` : '—';
    const cleanTitle = item.title.replace(/\|/g, '\\|');
    lines.push(
      `| #${item.id} | ${item.typeBadge} | ${cleanTitle} | ${item.canonicalStage} | ${project.replace(/\|/g, '\\|')} | ${parent} |`
    );
  }
  return lines.join('\n');
}

function formatTreeNodesAsMarkdown(nodes: readonly TpWorkNode[], depth = 0): string {
  const lines: string[] = [];
  const indent = '  '.repeat(depth);
  for (const node of nodes) {
    const idPart = typeof node.id === 'number' ? `#${node.id} ` : '';
    const statePart = node.state ? ` — \`${node.state}\`` : '';
    lines.push(`${indent}- **[${node.kind}]** ${idPart}${node.title}${statePart}`);
    if (node.children.length > 0) {
      lines.push(formatTreeNodesAsMarkdown(node.children, depth + 1));
    }
  }
  return lines.join('\n');
}

function buildErrorResult(error: unknown, secretToRedact?: string) {
  const sanitized = sanitizeErrorMessage(error, secretToRedact ? [secretToRedact] : []);
  const lower = sanitized.toLowerCase();
  let detail = sanitized;
  if (lower.includes('api_key') || lower.includes('credencial') || lower.includes('no puede estar vací')) {
    detail = `Faltan credenciales de Targetprocess: ejecuta "TP: Configurar Conexión" en el IDE. (${sanitized})`;
  } else if (lower.includes('http 401') || lower.includes('http 403')) {
    detail = `Acceso denegado por Targetprocess (HTTP 401/403). Verifica tu API_KEY y permisos sobre la entidad. (${sanitized})`;
  } else if (lower.includes('http 404') || lower.includes('no se encontró')) {
    detail = `Entidad no encontrada en Targetprocess. Verifica el #ID o tus permisos de visibilidad. (${sanitized})`;
  }

  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: `Error al consultar Targetprocess: ${detail}`
      }
    ]
  };
}

/**
 * Registra exclusivamente las 4 tools de solo lectura (`GET`) en el servidor MCP.
 * Prohibido registrar tools de escritura/mutación.
 */
export function registerReadOnlyMcpTools(
  server: McpServer,
  client: TargetprocessClient,
  getCredentials: CredentialsProvider
): readonly RegisteredMcpToolDescriptor[] {
  const registered: RegisteredMcpToolDescriptor[] = [];

  // 1. tp_get_assignments
  server.registerTool(
    'tp_get_assignments',
    {
      title: 'Obtener asignaciones de Targetprocess (Solo lectura)',
      description:
        'Consulta en modo solo lectura (GET) las actividades asignadas al usuario autenticado en Targetprocess, con filtros opcionales por tipo, etapa y proyecto.',
      inputSchema: {
        kinds: z
          .array(z.enum(['Feature', 'UserStory', 'Task', 'Bug']))
          .optional()
          .describe('Tipos de entidad a incluir (por defecto todos).'),
        stage: z.string().optional().describe('Filtro opcional por nombre de etapa (ej. En progreso, En pruebas).'),
        projectName: z.string().optional().describe('Filtro opcional por nombre parcial de proyecto.'),
        limit: z.number().int().min(1).max(100).optional().describe('Máximo de elementos a retornar (por defecto 50).')
      },
      annotations: READ_ONLY_TOOL_ANNOTATIONS
    },
    async ({ kinds, stage, projectName, limit }) => {
      let apiKey: string | undefined;
      try {
        const creds = await resolveValidatedCredentials(getCredentials);
        apiKey = creds.apiKey;
        const user = await client.validateConnection(creds.baseUrl, creds.apiKey);
        const entityTypes: TpActivityKind[] =
          kinds && kinds.length > 0 ? kinds : ['Feature', 'UserStory', 'Task', 'Bug'];

        let items = await client.getViewActivities(
          creds.baseUrl,
          creds.apiKey,
          {
            id: 'mcp:assignments',
            name: 'Asignadas',
            isFavorite: false,
            isRemoteFavorite: false,
            entityTypes,
            source: 'fallback-virtual',
            presetFilter: { userId: 'ME' }
          },
          user.id
        );

        if (stage && stage.trim()) {
          const q = stage.trim().toLowerCase();
          items = items.filter(
            (i) => i.canonicalStage.toLowerCase().includes(q) || i.rawStage.toLowerCase().includes(q)
          );
        }
        if (projectName && projectName.trim()) {
          const q = projectName.trim().toLowerCase();
          items = items.filter((i) => (i.project?.name ?? '').toLowerCase().includes(q));
        }

        const sliced = items.slice(0, limit ?? 50);
        return {
          content: [
            {
              type: 'text' as const,
              text: formatActivityListAsMarkdown(`Asignaciones de ${user.fullName}`, sliced)
            }
          ]
        };
      } catch (error) {
        return buildErrorResult(error, apiKey);
      }
    }
  );
  registered.push({ name: 'tp_get_assignments', annotations: READ_ONLY_TOOL_ANNOTATIONS });

  // 2. tp_get_entity_detail
  server.registerTool(
    'tp_get_entity_detail',
    {
      title: 'Obtener detalle de entidad en Markdown (Solo lectura)',
      description:
        'Consulta vía GET el detalle completo de un Project, Feature, UserStory, Task o Bug por su #ID (acepta número o "#ID"), convirtiendo automáticamente la descripción y comentarios HTML a Markdown limpio y sanitizado.',
      inputSchema: {
        id: z
          .union([
            z.number().int().positive(),
            z
              .string()
              .trim()
              .regex(/^#?\d+$/, 'Debe ser un ID numérico positivo (ej. 142121 o "#142121").')
          ])
          .describe('ID de la entidad en Targetprocess (número o cadena "#ID").'),
        kind: z
          .enum(['Project', 'Feature', 'UserStory', 'Task', 'Bug'])
          .optional()
          .describe('Tipo de entidad opcional; si se omite se resuelve automáticamente vía GET.')
      },
      annotations: READ_ONLY_TOOL_ANNOTATIONS
    },
    async ({ id, kind }) => {
      let apiKey: string | undefined;
      try {
        const numericId =
          typeof id === 'number' ? id : Number.parseInt(String(id).trim().replace(/^#/, ''), 10);
        if (!Number.isInteger(numericId) || numericId <= 0) {
          throw new Error('El ID de la entidad debe ser un entero positivo.');
        }
        const creds = await resolveValidatedCredentials(getCredentials);
        apiKey = creds.apiKey;
        const resolvedKind =
          kind ?? (await client.resolveEntityKindById(creds.baseUrl, creds.apiKey, numericId));
        const detail = await client.getActivityDetail(
          creds.baseUrl,
          creds.apiKey,
          resolvedKind,
          numericId
        );
        return {
          content: [
            {
              type: 'text' as const,
              text: formatEntityDetailAsMarkdown(detail)
            }
          ]
        };
      } catch (error) {
        return buildErrorResult(error, apiKey);
      }
    }
  );
  registered.push({ name: 'tp_get_entity_detail', annotations: READ_ONLY_TOOL_ANNOTATIONS });

  // 3. tp_get_tree
  server.registerTool(
    'tp_get_tree',
    {
      title: 'Obtener árbol jerárquico de trabajo (Solo lectura)',
      description:
        'Consulta vía GET la jerarquía completa Proyecto -> Feature -> User Story -> Task/Bug del usuario autenticado en Targetprocess, con filtro opcional por texto.',
      inputSchema: {
        search: z.string().optional().describe('Texto opcional para filtrar nodos del árbol.')
      },
      annotations: READ_ONLY_TOOL_ANNOTATIONS
    },
    async ({ search }) => {
      let apiKey: string | undefined;
      try {
        const creds = await resolveValidatedCredentials(getCredentials);
        apiKey = creds.apiKey;
        const user = await client.validateConnection(creds.baseUrl, creds.apiKey);
        const rawData = await client.getAssignedWorkItems(creds.baseUrl, creds.apiKey, user.id);
        const tree = buildWorkHierarchy(rawData);
        const visible = search && search.trim() ? filterWorkTree(tree, search) : tree;
        const md =
          visible.length > 0
            ? `# Árbol de trabajo de ${user.fullName}\n\n${formatTreeNodesAsMarkdown(visible)}`
            : `# Árbol de trabajo de ${user.fullName}\n\n_No se encontraron nodos coincidentes._`;

        return {
          content: [{ type: 'text' as const, text: md }]
        };
      } catch (error) {
        return buildErrorResult(error, apiKey);
      }
    }
  );
  registered.push({ name: 'tp_get_tree', annotations: READ_ONLY_TOOL_ANNOTATIONS });

  // 4. tp_search_backlog
  server.registerTool(
    'tp_search_backlog',
    {
      title: 'Buscar en el backlog de Targetprocess (Solo lectura)',
      description:
        'Busca actividades (Features, User Stories, Tasks, Bugs) en el backlog de Targetprocess vía GET por texto, proyecto o etapa.',
      inputSchema: {
        query: z.string().optional().describe('Texto libre o #ID a buscar en el título o proyecto.'),
        kinds: z
          .array(z.enum(['Feature', 'UserStory', 'Task', 'Bug']))
          .optional()
          .describe('Tipos de entidad a consultar (por defecto UserStory, Task, Bug).'),
        projectId: z.number().int().positive().optional().describe('ID numérico de proyecto opcional.'),
        stage: z.string().optional().describe('Filtro opcional por etapa.'),
        limit: z.number().int().min(1).max(50).optional().describe('Máximo de resultados (por defecto 25).')
      },
      annotations: READ_ONLY_TOOL_ANNOTATIONS
    },
    async ({ query, kinds, projectId, stage, limit }) => {
      let apiKey: string | undefined;
      try {
        const creds = await resolveValidatedCredentials(getCredentials);
        apiKey = creds.apiKey;
        const items = await client.searchBacklog(creds.baseUrl, creds.apiKey, {
          query,
          entityTypes: kinds,
          projectId,
          stage,
          limit
        });
        return {
          content: [
            {
              type: 'text' as const,
              text: formatActivityListAsMarkdown('Resultados de búsqueda en Backlog', items)
            }
          ]
        };
      } catch (error) {
        return buildErrorResult(error, apiKey);
      }
    }
  );
  registered.push({ name: 'tp_search_backlog', annotations: READ_ONLY_TOOL_ANNOTATIONS });

  return registered;
}
