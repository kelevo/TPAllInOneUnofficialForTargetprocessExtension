import * as path from 'path';
import * as vscode from 'vscode';
import { SecretAuthService } from '../auth/SecretAuthService';
import { SanitizedLogger } from '../client/TargetprocessClient';

export interface McpServerDefinitionLike {
  readonly label: string;
  readonly command: string;
  readonly args: string[];
  readonly env?: Record<string, string | number | null>;
  readonly version?: string;
}

interface VscodeLmMcpNamespace {
  registerMcpServerDefinitionProvider?: (
    id: string,
    provider: {
      onDidChangeMcpServerDefinitions?: vscode.Event<void>;
      provideMcpServerDefinitions: () => Promise<McpServerDefinitionLike[]>;
    }
  ) => vscode.Disposable;
}

type McpStdioCtor = new (
  label: string,
  command: string,
  args?: string[],
  env?: Record<string, string | number | null>,
  version?: string
) => McpServerDefinitionLike;

export const TP_MCP_PROVIDER_ID = 'targetprocess-readonly-mcp';

/**
 * Auto-registra en memoria el MCP Server Read-Only (`dist/mcp-server.js`) mediante
 * `vscode.lm.registerMcpServerDefinitionProvider` inyectando `TP_BASE_URL` y `TP_API_KEY`
 * directamente desde `SecretAuthService` (`vscode.SecretStorage`).
 * Nunca escribe tokens ni archivos `.env` / `.json` en disco.
 */
export class McpServerRegistrar implements vscode.Disposable {
  private readonly authService: SecretAuthService;
  private readonly mcpServerScriptPath: string;
  private readonly logger?: SanitizedLogger;
  private readonly changeEmitter = new vscode.EventEmitter<void>();
  private registration?: vscode.Disposable;
  private supported = false;

  public constructor(
    extensionPath: string,
    authService: SecretAuthService,
    logger?: SanitizedLogger
  ) {
    this.authService = authService;
    this.mcpServerScriptPath = path.join(extensionPath, 'dist', 'mcp-server.js');
    this.logger = logger;
  }

  public isApiSupported(): boolean {
    return this.supported;
  }

  public getMcpServerScriptPath(): string {
    return this.mcpServerScriptPath;
  }

  public register(): boolean {
    const lm = (vscode as unknown as { lm?: VscodeLmMcpNamespace }).lm;
    if (!lm || typeof lm.registerMcpServerDefinitionProvider !== 'function') {
      this.supported = false;
      this.logger?.info(
        'API vscode.lm.registerMcpServerDefinitionProvider no disponible en este host; el servidor MCP embebido permanece disponible en dist/mcp-server.js.'
      );
      return false;
    }

    try {
      this.registration = lm.registerMcpServerDefinitionProvider(TP_MCP_PROVIDER_ID, {
        onDidChangeMcpServerDefinitions: this.changeEmitter.event,
        provideMcpServerDefinitions: () => this.provideDefinitions()
      });
      this.supported = true;
      this.logger?.info('Proveedor MCP Read-Only registrado en memoria (sin secretos en disco).');
      return true;
    } catch (error) {
      this.supported = false;
      this.logger?.info(
        `No se pudo auto-registrar el proveedor MCP en este host (el servidor permanece disponible en dist/mcp-server.js): ${error instanceof Error ? error.message : String(error)}`
      );
      return false;
    }
  }

  public async provideDefinitions(): Promise<McpServerDefinitionLike[]> {
    const credentials = await this.authService.getCredentials();
    if (!credentials) {
      return [];
    }

    const env: Record<string, string> = {
      TP_BASE_URL: credentials.instanceUrl,
      TP_API_KEY: credentials.apiKey
    };

    const Ctor = (vscode as unknown as { McpStdioServerDefinition?: McpStdioCtor })
      .McpStdioServerDefinition;
    if (typeof Ctor === 'function') {
      return [
        new Ctor(
          'Targetprocess (Solo lectura)',
          'node',
          [this.mcpServerScriptPath],
          env,
          '0.1.0'
        )
      ];
    }

    return [
      {
        label: 'Targetprocess (Solo lectura)',
        command: 'node',
        args: [this.mcpServerScriptPath],
        env,
        version: '0.1.0'
      }
    ];
  }

  public notifyCredentialsChanged(): void {
    this.changeEmitter.fire();
  }

  public dispose(): void {
    this.registration?.dispose();
    this.changeEmitter.dispose();
  }
}
