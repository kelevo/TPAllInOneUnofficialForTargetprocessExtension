import * as fs from 'fs/promises';
import * as http from 'http';
import * as os from 'os';
import * as path from 'path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { SecretAuthService } from '../auth/SecretAuthService';
import { SanitizedLogger, TargetprocessClient } from '../client/TargetprocessClient';
import { sanitizeErrorMessage } from '../domain/errorSanitizer';
import { registerReadOnlyMcpTools } from './readOnlyTools';

export const DEFAULT_LOCAL_MCP_PORT = 48731;
export const ANTIGRAVITY_MCP_SERVER_KEY = 'targetprocess-readonly';

/**
 * Puente MCP Streamable HTTP estrictamente local (`127.0.0.1`) que corre dentro del Extension Host.
 * Lee `TP_BASE_URL` y `TP_API_KEY` directamente en memoria desde `SecretAuthService` (`SecretStorage`)
 * y registra únicamente la URL local (`http://127.0.0.1:<port>/mcp`) en `~/.gemini/config/mcp_config.json`
 * sin escribir jamás tokens ni contraseñas en disco.
 */
export class LocalHttpMcpBridge {
  private readonly authService: SecretAuthService;
  private readonly client: TargetprocessClient;
  private readonly logger?: SanitizedLogger;
  private readonly preferredPort: number;
  private server?: http.Server;
  private boundPort?: number;

  public constructor(
    authService: SecretAuthService,
    client: TargetprocessClient,
    options: { readonly preferredPort?: number; readonly logger?: SanitizedLogger } = {}
  ) {
    this.authService = authService;
    this.client = client;
    this.preferredPort = options.preferredPort ?? DEFAULT_LOCAL_MCP_PORT;
    this.logger = options.logger;
  }

  public getEndpointUrl(): string | undefined {
    if (!this.boundPort) {
      return undefined;
    }
    return `http://127.0.0.1:${this.boundPort}/mcp`;
  }

  public async start(): Promise<string> {
    if (this.server && this.boundPort) {
      return `http://127.0.0.1:${this.boundPort}/mcp`;
    }

    const server = http.createServer((req, res) => {
      void this.handleRequest(req, res);
    });

    const listenOn = (port: number): Promise<number> =>
      new Promise((resolve, reject) => {
        const onError = (err: NodeJS.ErrnoException) => {
          server.removeListener('listening', onListening);
          reject(err);
        };
        const onListening = () => {
          server.removeListener('error', onError);
          const addr = server.address();
          if (addr && typeof addr === 'object') {
            resolve(addr.port);
          } else {
            resolve(port);
          }
        };
        server.once('error', onError);
        server.once('listening', onListening);
        server.listen(port, '127.0.0.1');
      });

    try {
      this.boundPort = await listenOn(this.preferredPort);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException | undefined)?.code;
      if (code === 'EADDRINUSE' && this.preferredPort !== 0) {
        this.boundPort = await listenOn(0);
      } else {
        throw err;
      }
    }

    this.server = server;
    const url = `http://127.0.0.1:${this.boundPort}/mcp`;
    this.logger?.info(`Puente MCP Read-Only (Streamable HTTP) activo en ${url} (solo loopback, sin secretos en disco).`);
    return url;
  }

  /**
   * Registra o actualiza únicamente la URL local (`http://127.0.0.1:<port>/mcp`) en
   * `~/.gemini/config/mcp_config.json` preservando todos los demás servidores MCP existentes.
   * Nunca escribe `TP_API_KEY`, tokens ni credenciales en el archivo.
   */
  public async syncAntigravityMcpConfig(
    configPath: string = path.join(os.homedir(), '.gemini', 'config', 'mcp_config.json')
  ): Promise<boolean> {
    const url = this.getEndpointUrl();
    if (!url) {
      return false;
    }

    let parsed: { mcpServers?: Record<string, unknown>; [key: string]: unknown } = {};
    try {
      const raw = await fs.readFile(configPath, 'utf8');
      const candidate = JSON.parse(raw) as unknown;
      if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
        parsed = candidate as { mcpServers?: Record<string, unknown>; [key: string]: unknown };
      }
    } catch {
      parsed = {};
    }

    const currentServers =
      parsed.mcpServers && typeof parsed.mcpServers === 'object' && !Array.isArray(parsed.mcpServers)
        ? { ...parsed.mcpServers }
        : {};

    const existingEntry = currentServers[ANTIGRAVITY_MCP_SERVER_KEY] as { url?: string } | undefined;
    if (existingEntry && existingEntry.url === url && Object.keys(existingEntry).length === 1) {
      return false; // Idempotente: ya está sincronizado
    }

    currentServers[ANTIGRAVITY_MCP_SERVER_KEY] = { url };
    const nextConfig = {
      ...parsed,
      mcpServers: currentServers
    };

    await fs.mkdir(path.dirname(configPath), { recursive: true });
    await fs.writeFile(configPath, `${JSON.stringify(nextConfig, null, 2)}\n`, 'utf8');
    this.logger?.info(`Servidor MCP "${ANTIGRAVITY_MCP_SERVER_KEY}" registrado en ${configPath} (${url}).`);
    return true;
  }

  public dispose(): void {
    if (this.server) {
      this.server.close();
      this.server = undefined;
      this.boundPort = undefined;
    }
  }

  private async handleRequest(
    req: http.IncomingMessage,
    res: http.ServerResponse
  ): Promise<void> {
    // Protección contra DNS rebinding: aceptar únicamente Host loopback
    const hostHeader = (req.headers.host ?? '').toLowerCase();
    if (
      hostHeader &&
      !hostHeader.startsWith('127.0.0.1') &&
      !hostHeader.startsWith('localhost') &&
      !hostHeader.startsWith('[::1]')
    ) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Host no permitido.' }));
      return;
    }

    const urlPath = (req.url ?? '').split('?')[0];
    if (urlPath !== '/mcp') {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Endpoint MCP no encontrado. Usa /mcp.' }));
      return;
    }

    const mcpServer = new McpServer({
      name: 'targetprocess-readonly',
      version: '0.1.0'
    });

    registerReadOnlyMcpTools(mcpServer, this.client, async () => {
      const creds = await this.authService.getCredentials();
      return {
        baseUrl: creds?.instanceUrl ?? '',
        apiKey: creds?.apiKey ?? ''
      };
    });

    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined
    });

    res.on('close', () => {
      void transport.close();
      void mcpServer.close();
    });

    try {
      await mcpServer.connect(transport);
      await transport.handleRequest(req, res);
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error);
      this.logger?.error(`Error en puente MCP local: ${sanitized}`);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: `Error interno MCP: ${sanitized}` }));
      }
    }
  }
}
