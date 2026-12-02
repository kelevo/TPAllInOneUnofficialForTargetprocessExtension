import * as crypto from 'crypto';
import * as vscode from 'vscode';
import { GlobalStatePort } from '../auth/SecretAuthService';
import { buildWelcomeWebviewHtml } from './welcomeHtmlBuilder';

export const WELCOME_VERSION_STATE_KEY = 'tpExtension.lastSeenWelcomeVersion';

export interface TpWelcomeWebviewPanelDeps {
  readonly globalState: GlobalStatePort;
  readonly version: string;
  readonly onConfigureConnection?: () => Promise<void> | void;
  readonly onOpenTimesheet?: () => Promise<void> | void;
  readonly onInstallSkillsAndMcp?: () => Promise<void> | void;
}

/**
 * Panel Webview de Bienvenida / Onboarding.
 * - Se despliega automáticamente una sola vez por versión instalada (usando `globalState`, sin secretos).
 * - Puede invocarse manualmente en cualquier momento con `TP: Mostrar Pantalla de Bienvenida`.
 */
export class TpWelcomeWebviewPanel implements vscode.Disposable {
  private panel: vscode.WebviewPanel | undefined;
  private disposables: vscode.Disposable[] = [];

  public constructor(private readonly deps: TpWelcomeWebviewPanelDeps) {}

  /**
   * Abre el panel automáticamente solo si es la primera instalación o cambió la versión de la extensión.
   */
  public async showIfNewVersion(): Promise<boolean> {
    const lastSeen = this.deps.globalState.get<string>(WELCOME_VERSION_STATE_KEY);
    if (lastSeen === this.deps.version) {
      return false;
    }
    this.show();
    await this.deps.globalState.update(WELCOME_VERSION_STATE_KEY, this.deps.version);
    return true;
  }

  public show(): void {
    if (this.panel) {
      this.panel.reveal(vscode.ViewColumn.One, false);
      return;
    }

    const panel = vscode.window.createWebviewPanel(
      'tpWelcomeOnboarding',
      'Bienvenida — TP All in one - Unofficial for Targetprocess extension',
      vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true
      }
    );

    this.panel = panel;
    const nonce = crypto.randomBytes(16).toString('hex');
    panel.webview.html = buildWelcomeWebviewHtml({
      cspSource: panel.webview.cspSource,
      nonce,
      version: this.deps.version
    });

    this.disposables = [
      panel.webview.onDidReceiveMessage((msg: { type?: string }) => {
        if (msg?.type === 'configureConnection') {
          void this.deps.onConfigureConnection?.();
        } else if (msg?.type === 'openTimesheet') {
          void this.deps.onOpenTimesheet?.();
        } else if (msg?.type === 'installSkillsAndMcp') {
          void this.deps.onInstallSkillsAndMcp?.();
        }
      }),
      panel.onDidDispose(() => {
        this.cleanup();
      })
    ];
  }

  public dispose(): void {
    this.panel?.dispose();
    this.cleanup();
  }

  private cleanup(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];
    this.panel = undefined;
  }
}
