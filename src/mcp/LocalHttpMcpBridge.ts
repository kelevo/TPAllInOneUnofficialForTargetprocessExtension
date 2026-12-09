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

export type LocalMcpBridgeRole = 'owner' | 'shared' | 'stopped';

export interface LocalMcpHealthStatus {
  readonly healthy: boolean;
  readonly url?: string;
  readonly port?: number;
  readonly role: LocalMcpBridgeRole;
}

/**
 * Puente MCP Streamable HTTP estrictamente local (`127.0.0.1`) que corre dentro del Extension Host.
 * Lee `TP_BASE_URL` y `TP_API_KEY` directamente en memoria desde `SecretAuthService` (`SecretStorage`)
 * y registra únicamente la URL local (`http://127.0.0.1:<port>/mcp`) en `~/.gemini/config/mcp_config.json`
 * sin escribir jamás tokens ni contraseñas en disco.
 *
 * Soporte multi-ventana:
 * - Si otra ventana del IDE ya posee `127.0.0.1:48731` y responde `GET /health` sano,
 *   esta ventana reutiliza esa misma URL sin abrir un puerto efímero ni sobrescribir `mcp_config.json`.
 * - Un watchdog liviano detecta si la ventana dueña se cierra y toma automáticamente el relevo en `48731`.
 */
export class LocalHttpMcpBridge {
  private readonly authService: SecretAuthService;
  private readonly client: TargetprocessClient;
  private readonly logger?: SanitizedLogger;
  private readonly preferredPort: number;
  private readonly failoverIntervalMs: number;
  private readonly healthProbeFn?: (port: number) => Promise<boolean>;
  private server?: http.Server;
  private boundPort?: number;
  private role: LocalMcpBridgeRole = 'stopped';
  private failoverTimer?: NodeJS.Timeout;
  private failoverInFlight = false;

  public constructor(
    authService: SecretAuthService,
    client: TargetprocessClient,
    options: {
      readonly preferredPort?: number;
      readonly failoverIntervalMs?: number;
      readonly healthProbe?: (port: number) => Promise<boolean>;
      readonly logger?: SanitizedLogger;
    } = {}
  ) {
    this.authService = authService;
    this.client = client;
    this.preferredPort = options.preferredPort ?? DEFAULT_LOCAL_MCP_PORT;
    this.failoverIntervalMs = options.failoverIntervalMs ?? 10_000;
    this.healthProbeFn = options.healthProbe;
    this.logger = options.logger;
  }

  public getEndpointUrl(): string | undefined {
    if (!this.boundPort) {
      return undefined;
    }
    return `http://127.0.0.1:${this.boundPort}/mcp`;
  }

  public getRole(): LocalMcpBridgeRole {
    return this.role;
  }

  public async start(): Promise<string> {
    if (this.role === 'owner' && this.server && this.boundPort) {
      return `http://127.0.0.1:${this.boundPort}/mcp`;
    }

    if (this.role === 'shared' && this.boundPort) {
      const stillAlive = await this.probeHealthyBridge(this.boundPort);
      if (stillAlive) {
        return `http://127.0.0.1:${this.boundPort}/mcp`;
      }
      // La ventana dueña murió; intentar tomar el relevo
      this.stopFailoverWatchdog();
      this.role = 'stopped';
      this.boundPort = undefined;
    }

    try {
      const { server, port } = await this.bindHttpServer(this.preferredPort);
      this.server = server;
      this.boundPort = port;
      this.role = 'owner';
      const url = `http://127.0.0.1:${port}/mcp`;
      this.logger?.info(
        `Puente MCP Read-Only (Streamable HTTP) activo en ${url} (solo loopback, sin secretos en disco).`
      );
      return url;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException | undefined)?.code;
      if (code === 'EADDRINUSE' && this.preferredPort !== 0) {
        // Verificar si otra ventana de nuestra propia extensión ya sirve targetprocess-readonly en preferredPort
        const existingHealthy = await this.probeHealthyBridge(this.preferredPort);
        if (existingHealthy) {
          this.boundPort = this.preferredPort;
          this.role = 'shared';
          this.startFailoverWatchdog();
          const sharedUrl = `http://127.0.0.1:${this.preferredPort}/mcp`;
          this.logger?.info(
            `Reutilizando puente MCP Read-Only activo en ${sharedUrl} (compartido multi-ventana con failover automático).`
          );
          return sharedUrl;
        }

        // Puerto ocupado por proceso ajeno: abrir puerto libre
        const { server, port } = await this.bindHttpServer(0);
        this.server = server;
        this.boundPort = port;
        this.role = 'owner';
        const fallbackUrl = `http://127.0.0.1:${port}/mcp`;
        this.logger?.info(
          `Puerto ${this.preferredPort} ocupado por otro proceso; puente MCP Read-Only activo en ${fallbackUrl}.`
        );
        return fallbackUrl;
      }
      throw err;
    }
  }

  /**
   * Comprueba el estado real de salud del puente MCP (`GET /health`).
   * Si el modo `shared` detecta que el dueño original cayó, intenta reclamar el puerto inmediatamente.
   */
  public async checkHealth(): Promise<LocalMcpHealthStatus> {
    if (!this.boundPort) {
      return { healthy: false, role: 'stopped' };
    }
    if (this.role === 'owner') {
      const listening = Boolean(this.server?.listening);
      return {
        healthy: listening,
        url: `http://127.0.0.1:${this.boundPort}/mcp`,
        port: this.boundPort,
        role: this.role
      };
    }
    const ok = await this.probeHealthyBridge(this.boundPort);
    if (ok) {
      return {
        healthy: true,
        url: `http://127.0.0.1:${this.boundPort}/mcp`,
        port: this.boundPort,
        role: this.role
      };
    }

    if (this.role === 'shared') {
      try {
        const url = await this.start();
        const currentRole = this.getRole();
        const healthy =
          currentRole === 'owner'
            ? Boolean(this.server?.listening)
            : this.boundPort
              ? await this.probeHealthyBridge(this.boundPort)
              : false;
        return {
          healthy,
          url,
          port: this.boundPort,
          role: currentRole
        };
      } catch {
        return { healthy: false, role: 'stopped' };
      }
    }

    return {
      healthy: false,
      url: this.getEndpointUrl(),
      port: this.boundPort,
      role: this.role
    };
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
    this.stopFailoverWatchdog();
    if (this.server) {
      this.server.close();
      this.server.closeAllConnections?.();
      this.server = undefined;
    }
    this.boundPort = undefined;
    this.role = 'stopped';
  }

  private bindHttpServer(port: number): Promise<{ readonly server: http.Server; readonly port: number }> {
    const server = http.createServer((req, res) => {
      void this.handleRequest(req, res);
    });

    return new Promise((resolve, reject) => {
      const onError = (err: NodeJS.ErrnoException) => {
        server.removeListener('listening', onListening);
        try {
          server.close();
        } catch {
          // ignore
        }
        reject(err);
      };
      const onListening = () => {
        server.removeListener('error', onError);
        const addr = server.address();
        const actualPort = addr && typeof addr === 'object' ? addr.port : port;
        resolve({ server, port: actualPort });
      };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(port, '127.0.0.1');
    });
  }

  private probeHealthyBridge(port: number, timeoutMs = 800): Promise<boolean> {
    if (this.healthProbeFn) {
      return this.healthProbeFn(port);
    }
    return new Promise((resolve) => {
      let settled = false;
      const done = (value: boolean) => {
        if (!settled) {
          settled = true;
          resolve(value);
        }
      };

      const req = http.get(
        {
          host: '127.0.0.1',
          port,
          path: '/health',
          agent: false,
          headers: { Connection: 'close' },
          timeout: timeoutMs
        },
        (res) => {
          if (res.statusCode !== 200) {
            res.resume();
            done(false);
            return;
          }
          let body = '';
          res.setEncoding('utf8');
          res.on('data', (chunk) => {
            body += chunk;
            if (body.length > 2048) {
              req.destroy();
              done(false);
            }
          });
          res.on('end', () => {
            try {
              const parsed = JSON.parse(body) as { ok?: boolean; server?: string };
              done(parsed.ok === true && parsed.server === ANTIGRAVITY_MCP_SERVER_KEY);
            } catch {
              done(false);
            }
          });
        }
      );

      req.on('timeout', () => {
        req.destroy();
        done(false);
      });
      req.on('error', () => done(false));
    });
  }

  private startFailoverWatchdog(): void {
    this.stopFailoverWatchdog();
    if (this.failoverIntervalMs <= 0) {
      return;
    }
    this.failoverTimer = setInterval(() => {
      if (this.role !== 'shared' || this.failoverInFlight || !this.boundPort) {
        return;
      }
      this.failoverInFlight = true;
      void this.probeHealthyBridge(this.boundPort)
        .then(async (alive) => {
          if (!alive && this.role === 'shared') {
            this.stopFailoverWatchdog();
            this.role = 'stopped';
            this.boundPort = undefined;
            try {
              await this.start();
              await this.syncAntigravityMcpConfig();
            } catch (error) {
              this.logger?.info(
                `Intento de relevo del puente MCP fallido: ${sanitizeErrorMessage(error)}`
              );
            }
          }
        })
        .finally(() => {
          this.failoverInFlight = false;
        });
    }, this.failoverIntervalMs);
    this.failoverTimer.unref?.();
  }

  private stopFailoverWatchdog(): void {
    if (this.failoverTimer) {
      clearInterval(this.failoverTimer);
      this.failoverTimer = undefined;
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
    if (urlPath === '/health' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          ok: true,
          server: ANTIGRAVITY_MCP_SERVER_KEY,
          version: '0.1.0'
        })
      );
      return;
    }

    if (urlPath !== '/mcp') {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Endpoint MCP no encontrado. Usa /mcp.' }));
      return;
    }

    const mcpServer = new McpServer({
      name: ANTIGRAVITY_MCP_SERVER_KEY,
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
