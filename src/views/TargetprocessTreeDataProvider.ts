import * as vscode from 'vscode';
import { SecretAuthService } from '../auth/SecretAuthService';
import { SanitizedLogger, TargetprocessClient } from '../client/TargetprocessClient';
import { TpAuthError } from '../domain/errors';
import { sanitizeErrorMessage } from '../domain/errorSanitizer';
import { buildWorkHierarchy } from '../domain/hierarchyBuilder';
import { TpUser, TpWorkNode } from '../domain/models';
import { TpTreeItem } from './TpTreeItem';

export type TreeViewState = 'unconfigured' | 'loading' | 'ready' | 'empty' | 'error';

export type ContextSetter = (key: string, value: boolean) => Thenable<unknown>;
export type ErrorNotifier = (message: string) => Thenable<unknown>;

export interface TreeDataProviderDependencies {
  readonly authService: SecretAuthService;
  readonly client: TargetprocessClient;
  readonly setContext?: ContextSetter;
  readonly notifyError?: ErrorNotifier;
  readonly logger?: SanitizedLogger;
}

export class TargetprocessTreeDataProvider implements vscode.TreeDataProvider<TpTreeItem> {
  private readonly onDidChangeTreeDataEmitter = new vscode.EventEmitter<TpTreeItem | undefined | void>();
  public readonly onDidChangeTreeData: vscode.Event<TpTreeItem | undefined | void> =
    this.onDidChangeTreeDataEmitter.event;

  private readonly authService: SecretAuthService;
  private readonly client: TargetprocessClient;
  private readonly setContext: ContextSetter;
  private readonly notifyError: ErrorNotifier;
  private readonly logger?: SanitizedLogger;

  private state: TreeViewState = 'unconfigured';
  private rootNodes: TpWorkNode[] = [];
  private currentUser?: TpUser;
  private lastErrorMessage?: string;
  private hasLoadedOnce = false;

  public constructor(deps: TreeDataProviderDependencies) {
    this.authService = deps.authService;
    this.client = deps.client;
    this.setContext =
      deps.setContext ?? ((key, value) => vscode.commands.executeCommand('setContext', key, value));
    this.notifyError =
      deps.notifyError ?? ((message) => vscode.window.showErrorMessage(message));
    this.logger = deps.logger;
  }

  public getState(): TreeViewState {
    return this.state;
  }

  public getCurrentUser(): TpUser | undefined {
    return this.currentUser;
  }

  public getLastErrorMessage(): string | undefined {
    return this.lastErrorMessage;
  }

  public getTreeItem(element: TpTreeItem): vscode.TreeItem {
    return element;
  }

  public async getChildren(element?: TpTreeItem): Promise<TpTreeItem[]> {
    if (element) {
      return element.node.children.map((child) => new TpTreeItem(child));
    }

    if (!this.hasLoadedOnce) {
      await this.loadHierarchy(false);
    }

    if (this.state !== 'ready') {
      return [];
    }

    return this.rootNodes.map((node) => new TpTreeItem(node));
  }

  public async refresh(): Promise<void> {
    await this.loadHierarchy(true);
    this.onDidChangeTreeDataEmitter.fire();
  }

  public async reset(): Promise<void> {
    this.rootNodes = [];
    this.currentUser = undefined;
    this.lastErrorMessage = undefined;
    this.hasLoadedOnce = true;
    await this.updateState('unconfigured');
    this.onDidChangeTreeDataEmitter.fire();
  }

  public dispose(): void {
    this.onDidChangeTreeDataEmitter.dispose();
  }

  private async loadHierarchy(notifyOnFailure: boolean): Promise<void> {
    this.hasLoadedOnce = true;
    this.lastErrorMessage = undefined;

    const credentials = await this.authService.getCredentials();
    if (!credentials) {
      this.rootNodes = [];
      this.currentUser = undefined;
      await this.updateState('unconfigured');
      return;
    }

    await this.updateState('loading');

    try {
      const user = await this.client.validateConnection(
        credentials.instanceUrl,
        credentials.apiKey
      );
      this.currentUser = user;

      const rawData = await this.client.getAssignedWorkItems(
        credentials.instanceUrl,
        credentials.apiKey,
        user.id
      );

      this.rootNodes = buildWorkHierarchy(rawData);
      await this.updateState(this.rootNodes.length > 0 ? 'ready' : 'empty');
    } catch (error) {
      this.rootNodes = [];
      const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
      this.lastErrorMessage =
        error instanceof TpAuthError
          ? `Error de autenticación con Targetprocess: ${sanitized}`
          : `Error al cargar actividades de Targetprocess: ${sanitized}`;

      this.logger?.error(this.lastErrorMessage);
      await this.updateState('error');

      if (notifyOnFailure) {
        await this.notifyError(this.lastErrorMessage);
      }
    }
  }

  private async updateState(nextState: TreeViewState): Promise<void> {
    this.state = nextState;
    await Promise.all([
      this.setContext('tpExtension.isAuthenticated', nextState !== 'unconfigured'),
      this.setContext('tpExtension.isEmpty', nextState === 'empty'),
      this.setContext('tpExtension.hasError', nextState === 'error')
    ]);
  }
}
