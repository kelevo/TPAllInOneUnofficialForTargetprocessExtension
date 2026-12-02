import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { FetchHttpTransport } from '../client/HttpTransport';
import { TargetprocessClient } from '../client/TargetprocessClient';
import { sanitizeErrorMessage } from '../domain/errorSanitizer';
import { registerReadOnlyMcpTools } from './readOnlyTools';

/**
 * Punto de entrada del MCP Server Read-Only (`dist/mcp-server.js`).
 * Lee `TP_BASE_URL` y `TP_API_KEY` exclusivamente en memoria desde variables de entorno.
 * Nunca escribe tokens en disco ni registra tools de mutación.
 */
async function main(): Promise<void> {
  const server = new McpServer({
    name: 'targetprocess-readonly',
    version: '0.1.0'
  });

  const transportHttp = new FetchHttpTransport();
  const client = new TargetprocessClient(transportHttp);

  registerReadOnlyMcpTools(server, client, () => ({
    baseUrl: process.env.TP_BASE_URL ?? '',
    apiKey: process.env.TP_API_KEY ?? ''
  }));

  const stdioTransport = new StdioServerTransport();
  await server.connect(stdioTransport);
}

main().catch((error) => {
  const secret = process.env.TP_API_KEY;
  const sanitized = sanitizeErrorMessage(error, secret ? [secret] : []);
  process.stderr.write(`[targetprocess-readonly-mcp] Error fatal: ${sanitized}\n`);
  process.exit(1);
});
