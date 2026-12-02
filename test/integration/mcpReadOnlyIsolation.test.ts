import * as fs from 'fs/promises';
import * as path from 'path';
import { describe, expect, it } from 'vitest';
import { ALLOWED_HTTP_METHODS, assertReadOnlyHttpMethod } from '../../src/client/HttpTransport';
import { TpReadOnlyViolationError } from '../../src/domain/errors';
import {
  ALLOWED_MCP_TOOL_NAMES,
  READ_ONLY_TOOL_ANNOTATIONS
} from '../../src/mcp/readOnlyTools';

describe('Aislamiento Estricto Fase 5 — MCP Server 100% Read-Only (GET)', () => {
  it('mantiene inalterable la whitelist GET en HttpTransport y las 4 tools read-only en MCP', () => {
    expect(Array.from(ALLOWED_HTTP_METHODS)).toEqual(['GET']);
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(() => assertReadOnlyHttpMethod(method)).toThrow(TpReadOnlyViolationError);
    }

    expect(ALLOWED_MCP_TOOL_NAMES).toEqual([
      'tp_get_assignments',
      'tp_get_entity_detail',
      'tp_get_tree',
      'tp_search_backlog'
    ]);
    expect(READ_ONLY_TOOL_ANNOTATIONS).toEqual({
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true
    });
  });

  it('garantiza que ningún archivo bajo src/mcp/ importa el cliente o transporte de escritura UI', async () => {
    const mcpDir = path.join(process.cwd(), 'src', 'mcp');
    const files = await fs.readdir(mcpDir);
    for (const file of files) {
      if (!file.endsWith('.ts')) continue;
      const content = await fs.readFile(path.join(mcpDir, file), 'utf8');
      expect(content).not.toContain('UiWriteHttpTransport');
      expect(content).not.toContain('TargetprocessUiWriteClient');
    }
  });
});
