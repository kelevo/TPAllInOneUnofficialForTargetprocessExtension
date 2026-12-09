import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { describe, expect, it, vi } from 'vitest';
import { TargetprocessClient } from '../../src/client/TargetprocessClient';
import {
  ALLOWED_MCP_TOOL_NAMES,
  READ_ONLY_TOOL_ANNOTATIONS,
  registerReadOnlyMcpTools
} from '../../src/mcp/readOnlyTools';

describe('MCP Server Read-Only — Registro estricto de tools y sanitización', () => {
  it('registra exactamente las 4 tools de solo lectura con anotaciones MCP estándar', () => {
    const server = new McpServer({ name: 'test-tp-mcp', version: '0.1.0' });
    const client = {} as TargetprocessClient;

    const descriptors = registerReadOnlyMcpTools(server, client, () => ({
      baseUrl: 'https://ptxit.tpondemand.com',
      apiKey: 'valid-key'
    }));

    expect(descriptors.map((d) => d.name)).toEqual([...ALLOWED_MCP_TOOL_NAMES]);
    expect(descriptors).toHaveLength(4);
    for (const d of descriptors) {
      expect(d.annotations).toEqual(READ_ONLY_TOOL_ANNOTATIONS);
      expect(d.annotations.readOnlyHint).toBe(true);
      expect(d.annotations.destructiveHint).toBe(false);
      expect(d.annotations.idempotentHint).toBe(true);
    }
  });

  it('sanitiza errores con secretos sin exponer TP_API_KEY y rechaza URLs no HTTPS', async () => {
    const secret = 'mcp-secret-token-never-leaked';
    const capturedHandlers = new Map<string, (args: Record<string, unknown>) => Promise<unknown>>();

    const mockServer = {
      registerTool: vi.fn(
        (
          name: string,
          _config: unknown,
          handler: (args: Record<string, unknown>) => Promise<unknown>
        ) => {
          capturedHandlers.set(name, handler);
        }
      )
    } as unknown as McpServer;

    const client = {
      resolveEntityKindById: vi.fn(async () => 'Task' as const),
      getActivityDetail: vi.fn(async () => {
        throw new Error(`HTTP 500 en /api/v1/Tasks/142234?access_token=${secret}`);
      })
    } as unknown as TargetprocessClient;

    registerReadOnlyMcpTools(mockServer, client, () => ({
      baseUrl: 'https://ptxit.tpondemand.com',
      apiKey: secret
    }));

    const detailHandler = capturedHandlers.get('tp_get_entity_detail')!;
    const errRes = (await detailHandler({ id: 142234 })) as {
      isError?: boolean;
      content: Array<{ text: string }>;
    };

    expect(errRes.isError).toBe(true);
    expect(errRes.content[0].text).toContain('[REDACTED]');
    expect(errRes.content[0].text).not.toContain(secret);

    // Probar rechazo de URL http:// insegura
    const insecureHandlers = new Map<string, (args: Record<string, unknown>) => Promise<unknown>>();
    const mockServer2 = {
      registerTool: vi.fn(
        (
          name: string,
          _config: unknown,
          handler: (args: Record<string, unknown>) => Promise<unknown>
        ) => {
          insecureHandlers.set(name, handler);
        }
      )
    } as unknown as McpServer;

    registerReadOnlyMcpTools(mockServer2, client, () => ({
      baseUrl: 'http://insecure.tpondemand.com',
      apiKey: secret
    }));

    const assignHandler = insecureHandlers.get('tp_get_assignments')!;
    const httpErr = (await assignHandler({})) as {
      isError?: boolean;
      content: Array<{ text: string }>;
    };
    expect(httpErr.isError).toBe(true);
    expect(httpErr.content[0].text).toMatch(/HTTPS/i);
    expect(httpErr.content[0].text).not.toContain(secret);
    expect(httpErr.content[0].text).not.toContain('(solo lectura)');
  });

  it('acepta #ID como cadena y resuelve Project sin marcar error de solo lectura', async () => {
    const capturedHandlers = new Map<string, (args: Record<string, unknown>) => Promise<unknown>>();
    const mockServer = {
      registerTool: vi.fn(
        (
          name: string,
          _config: unknown,
          handler: (args: Record<string, unknown>) => Promise<unknown>
        ) => {
          capturedHandlers.set(name, handler);
        }
      )
    } as unknown as McpServer;

    const getActivityDetail = vi.fn(async () => ({
      id: 141746,
      kind: 'Project',
      typeBadge: 'Project',
      title: 'Cancelación de cargos',
      canonicalStage: 'En progreso',
      rawStage: 'En progreso',
      assignees: [],
      entityUrl: 'https://ptxit.tpondemand.com/entity/141746',
      descriptionHtml: '<p>Desc</p>',
      comments: [],
      relatedTasks: [],
      attachments: [],
      customFields: []
    }));

    const client = {
      resolveEntityKindById: vi.fn(async () => 'Project' as const),
      getActivityDetail
    } as unknown as TargetprocessClient;

    registerReadOnlyMcpTools(mockServer, client, () => ({
      baseUrl: 'https://ptxit.tpondemand.com',
      apiKey: 'valid-key'
    }));

    const detailHandler = capturedHandlers.get('tp_get_entity_detail')!;
    const res = (await detailHandler({ id: '#141746' })) as {
      isError?: boolean;
      content: Array<{ text: string }>;
    };

    expect(res.isError).toBeUndefined();
    expect(getActivityDetail).toHaveBeenCalledWith(
      'https://ptxit.tpondemand.com',
      'valid-key',
      'Project',
      141746
    );
    expect(res.content[0].text).toContain('Cancelación de cargos');
  });
});
