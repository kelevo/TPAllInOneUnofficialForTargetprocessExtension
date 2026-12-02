import * as crypto from 'crypto';
import * as vscode from 'vscode';
import { GlobalStatePort, SecretAuthService } from '../auth/SecretAuthService';
import { SanitizedLogger, TargetprocessClient } from '../client/TargetprocessClient';
import { ViewsCatalogPort } from '../client/TpViewsCatalogAdapter';
import { sanitizeErrorMessage } from '../domain/errorSanitizer';
import { buildWorkHierarchy } from '../domain/hierarchyBuilder';
import { applyActivityFilters, createDefaultFilterState } from '../domain/itemFilter';
import { TpUser, TpWorkNode } from '../domain/models';
import { countTreeNodes, filterWorkTree } from '../domain/treeFilter';
import {
  TpActivityDetail,
  TpActivityItem,
  TpActivityKind,
  TpFilterCatalogs,
  TpFilterState,
  TpViewDefinition
} from '../domain/viewModels';
import { buildExplorerWebviewHtml } from './webviewHtmlBuilder';

export type MainTabMode = 'TREE' | 'VIEWS';

export const NESTED_STAGE_VIEWS: readonly TpViewDefinition[] = [
  {
    id: 'nested:assigned',
    name: 'Asignadas',
    isFavorite: true,
    isRemoteFavorite: false,
    entityTypes: ['Feature', 'UserStory', 'Task', 'Bug'],
    source: 'fallback-virtual',
    presetFilter: { userId: 'ME' }
  },
  {
    id: 'nested:user-stories',
    name: 'Todas las User Stories',
    isFavorite: false,
    isRemoteFavorite: false,
    entityTypes: ['UserStory'],
    source: 'fallback-virtual'
  },
  {
    id: 'nested:bugs',
    name: 'Seguimiento de bugs',
    isFavorite: false,
    isRemoteFavorite: false,
    entityTypes: ['Bug'],
    source: 'fallback-virtual'
  },
  {
    id: 'nested:tasks',
    name: 'Lista de tasks',
    isFavorite: false,
    isRemoteFavorite: false,
    entityTypes: ['Task'],
    source: 'fallback-virtual'
  },
  {
    id: 'nested:features',
    name: 'Features activas',
    isFavorite: false,
    isRemoteFavorite: false,
    entityTypes: ['Feature'],
    source: 'fallback-virtual'
  }
];

export interface ExplorerDependencies {
  readonly authService: SecretAuthService;
  readonly client: TargetprocessClient;
  readonly viewsAdapter: ViewsCatalogPort;
  readonly globalState: vscode.Memento | GlobalStatePort;
  readonly onRequestConfigure: () => Promise<void>;
  readonly onShowLogs?: () => void;
  readonly logger?: SanitizedLogger;
}

export type WebviewToExtensionMessage =
  | { readonly type: 'ready' }
  | { readonly type: 'refresh' }
  | { readonly type: 'showLogs' }
  | { readonly type: 'configureConnection' }
  | { readonly type: 'switchMainTab'; readonly payload: { readonly tab: MainTabMode } }
  | { readonly type: 'searchTree'; readonly payload: { readonly query: string } }
  | { readonly type: 'selectView'; readonly payload: { readonly viewId: string } }
  | { readonly type: 'updateFilter'; readonly payload: Partial<TpFilterState> }
  | { readonly type: 'clearFilters' }
  | { readonly type: 'selectActivity'; readonly payload: { readonly kind: TpActivityKind; readonly id: number } }
  | { readonly type: 'closeDetail' };

export interface ExplorerViewModelPayload {
  readonly authenticated: boolean;
  readonly loading: boolean;
  readonly user: TpUser | null;
  readonly mainTab: MainTabMode;
  readonly treeNodes: readonly TpWorkNode[];
  readonly treeTotalNodes: number;
  readonly treeSearch: string;
  readonly nestedViews: readonly TpViewDefinition[];
  readonly selectedViewId: string | null;
  readonly errorMessage: string | null;
  readonly catalogs: {
    readonly projects: TpFilterCatalogs['projects'];
    readonly teams: TpFilterCatalogs['teams'];
    readonly users: TpFilterCatalogs['users'];
  };
  readonly filter: TpFilterState;
  readonly stageTabs: ReturnType<typeof applyActivityFilters>['stageTabs'];
  readonly visibleItems: readonly TpActivityItem[];
  readonly totalLoaded: number;
  readonly selectedItemKey: string | null;
  readonly detailLoading: boolean;
  readonly detail: TpActivityDetail | null;
  readonly detailError: string | null;
}

/**
 * Controlador del panel unificado de solo lectura:
 * - Tab por defecto: `Árbol completo` (buscador general + colapsar/expandir + detalle).
 * - Tab secundaria: `Vistas y etapas` (pestañas anidadas + filtros en 3 filas + etapas + detalle).
 * Nunca envía credenciales ni `API_KEY` al Webview.
 */
export class TpExplorerWebviewProvider implements vscode.Disposable {
  private readonly deps: ExplorerDependencies;
  private panel?: vscode.WebviewPanel;
  private panelDisposables: vscode.Disposable[] = [];

  private authenticated = false;
  private loading = false;
  private user: TpUser | null = null;
  private mainTab: MainTabMode = 'TREE';

  private rawTreeNodes: TpWorkNode[] = [];
  private treeSearch = '';

  private viewsLoaded = false;
  private selectedViewId: string = NESTED_STAGE_VIEWS[0].id;
  private errorMessage: string | null = null;
  private catalogs: TpFilterCatalogs = { projects: [], teams: [], users: [], entityStates: [] };
  private rawItems: TpActivityItem[] = [];
  private filter: TpFilterState = {
    ...createDefaultFilterState(),
    ...(NESTED_STAGE_VIEWS[0].presetFilter ?? {})
  };

  private selectedItemKey: string | null = null;
  private detailLoading = false;
  private detail: TpActivityDetail | null = null;
  private detailError: string | null = null;

  public constructor(deps: ExplorerDependencies) {
    this.deps = deps;
  }

  public async open(): Promise<void> {
    if (this.panel) {
      this.panel.reveal(vscode.ViewColumn.One);
      await this.loadCurrentTab();
      return;
    }

    const panel = vscode.window.createWebviewPanel(
      'tpViewsExplorer',
      'Targetprocess — Actividades y Vistas',
      vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true
      }
    );

    this.panel = panel;
    const nonce = crypto.randomBytes(16).toString('hex');
    panel.webview.html = buildExplorerWebviewHtml({
      cspSource: panel.webview.cspSource,
      nonce
    });

    this.panelDisposables = [
      panel.webview.onDidReceiveMessage((message: WebviewToExtensionMessage) => {
        void this.handleMessage(message);
      }),
      panel.onDidDispose(() => {
        this.disposePanelResources();
      })
    ];
  }

  public async handleMessage(message: WebviewToExtensionMessage): Promise<void> {
    switch (message.type) {
      case 'ready':
      case 'refresh':
        await this.loadCurrentTab(true);
        return;

      case 'showLogs':
        this.deps.onShowLogs?.();
        return;

      case 'configureConnection':
        await this.deps.onRequestConfigure();
        this.viewsLoaded = false;
        await this.loadCurrentTab(true);
        return;

      case 'switchMainTab':
        this.mainTab = message.payload.tab;
        this.selectedItemKey = null;
        this.detail = null;
        this.detailError = null;
        if (this.mainTab === 'VIEWS' && !this.viewsLoaded) {
          await this.loadViewsTab(true);
        } else {
          this.pushState();
        }
        return;

      case 'searchTree':
        this.treeSearch = message.payload.query ?? '';
        this.pushState();
        return;

      case 'selectView':
        await this.selectView(message.payload.viewId);
        return;

      case 'updateFilter':
        this.filter = { ...this.filter, ...message.payload };
        this.pushState();
        return;

      case 'clearFilters':
        this.filter = createDefaultFilterState();
        this.pushState();
        return;

      case 'selectActivity':
        await this.loadDetail(message.payload.kind, message.payload.id);
        return;

      case 'closeDetail':
        this.selectedItemKey = null;
        this.detail = null;
        this.detailError = null;
        this.detailLoading = false;
        this.pushState();
        return;
    }
  }

  public async loadAll(): Promise<void> {
    await this.loadCurrentTab(true);
  }

  public async loadCurrentTab(forceReload = false): Promise<void> {
    if (this.mainTab === 'TREE') {
      await this.loadTreeTab();
    } else {
      await this.loadViewsTab(forceReload);
    }
  }

  public buildStatePayload(): ExplorerViewModelPayload {
    const filteredTree = filterWorkTree(this.rawTreeNodes, this.treeSearch);
    const filteredActivities = applyActivityFilters(this.rawItems, this.filter, this.user?.id);

    return {
      authenticated: this.authenticated,
      loading: this.loading,
      user: this.user,
      mainTab: this.mainTab,
      treeNodes: filteredTree,
      treeTotalNodes: countTreeNodes(filteredTree),
      treeSearch: this.treeSearch,
      nestedViews: NESTED_STAGE_VIEWS,
      selectedViewId: this.selectedViewId,
      errorMessage: this.errorMessage,
      catalogs: {
        projects: this.catalogs.projects,
        teams: this.catalogs.teams,
        users: this.catalogs.users
      },
      filter: this.filter,
      stageTabs: filteredActivities.stageTabs,
      visibleItems: filteredActivities.visibleItems,
      totalLoaded: filteredActivities.totalLoaded,
      selectedItemKey: this.selectedItemKey,
      detailLoading: this.detailLoading,
      detail: this.detail,
      detailError: this.detailError
    };
  }

  public dispose(): void {
    this.panel?.dispose();
    this.disposePanelResources();
  }

  private async loadTreeTab(): Promise<void> {
    const credentials = await this.deps.authService.getCredentials();
    if (!credentials) {
      this.resetUnauthenticatedState();
      return;
    }

    this.authenticated = true;
    this.loading = true;
    this.errorMessage = null;
    this.pushState();

    try {
      const user = await this.deps.client.validateConnection(
        credentials.instanceUrl,
        credentials.apiKey
      );
      this.user = user;

      const assignedData = await this.deps.client.getAssignedWorkItems(
        credentials.instanceUrl,
        credentials.apiKey,
        user.id
      );
      this.rawTreeNodes = buildWorkHierarchy(assignedData);
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
      this.errorMessage = `No se pudo cargar el árbol de Targetprocess: ${sanitized}`;
      this.deps.logger?.error(this.errorMessage);
    } finally {
      this.loading = false;
      this.pushState();
    }
  }

  private async loadViewsTab(forceCatalogs: boolean): Promise<void> {
    const credentials = await this.deps.authService.getCredentials();
    if (!credentials) {
      this.resetUnauthenticatedState();
      return;
    }

    this.authenticated = true;
    this.loading = true;
    this.errorMessage = null;
    this.pushState();

    try {
      const user =
        this.user ??
        (await this.deps.client.validateConnection(credentials.instanceUrl, credentials.apiKey));
      this.user = user;

      if (forceCatalogs || !this.viewsLoaded) {
        this.catalogs = await this.deps.client.getFilterCatalogs(
          credentials.instanceUrl,
          credentials.apiKey
        );
      }

      const activeView =
        NESTED_STAGE_VIEWS.find((v) => v.id === this.selectedViewId) ?? NESTED_STAGE_VIEWS[0];
      this.selectedViewId = activeView.id;

      this.rawItems = await this.deps.client.getViewActivities(
        credentials.instanceUrl,
        credentials.apiKey,
        activeView,
        user.id
      );
      this.viewsLoaded = true;
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
      this.errorMessage = `No se pudo cargar Vistas y etapas: ${sanitized}`;
      this.deps.logger?.error(this.errorMessage);
    } finally {
      this.loading = false;
      this.pushState();
    }
  }

  private async selectView(viewId: string): Promise<void> {
    const view = NESTED_STAGE_VIEWS.find((v) => v.id === viewId);
    if (!view) {
      return;
    }

    this.selectedViewId = view.id;
    this.selectedItemKey = null;
    this.detail = null;
    this.detailError = null;
    this.filter = {
      ...createDefaultFilterState(),
      ...(view.presetFilter ?? {})
    };
    await this.loadViewsTab(false);
  }

  private async loadDetail(kind: TpActivityKind, id: number): Promise<void> {
    const credentials = await this.deps.authService.getCredentials();
    if (!credentials) {
      return;
    }

    this.selectedItemKey = `${kind}:${id}`;
    this.detailLoading = true;
    this.detail = null;
    this.detailError = null;
    this.pushState();

    try {
      this.detail = await this.deps.client.getActivityDetail(
        credentials.instanceUrl,
        credentials.apiKey,
        kind,
        id
      );
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
      this.detailError = `No se pudo cargar el detalle del ítem #${id}: ${sanitized}`;
      this.deps.logger?.error(this.detailError);
    } finally {
      this.detailLoading = false;
      this.pushState();
    }
  }

  private resetUnauthenticatedState(): void {
    this.authenticated = false;
    this.loading = false;
    this.user = null;
    this.rawTreeNodes = [];
    this.rawItems = [];
    this.viewsLoaded = false;
    this.selectedItemKey = null;
    this.detail = null;
    this.detailError = null;
    this.errorMessage = null;
    this.pushState();
  }

  private pushState(): void {
    if (!this.panel) {
      return;
    }
    void this.panel.webview.postMessage({
      type: 'stateUpdate',
      payload: this.buildStatePayload()
    });
  }

  private disposePanelResources(): void {
    for (const d of this.panelDisposables) {
      d.dispose();
    }
    this.panelDisposables = [];
    this.panel = undefined;
  }
}
