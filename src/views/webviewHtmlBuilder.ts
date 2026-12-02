export interface WebviewHtmlOptions {
  readonly cspSource: string;
  readonly nonce: string;
}

/**
 * Construye el HTML de la interfaz unificada de solo lectura:
 * - Encabezado `Bienvenido "<Nombre del usuario>"`
 * - Pestañas principales: `Árbol completo` (por defecto) | `Vistas y etapas`
 * - En `Árbol completo`: buscador general + botón `Colapsar todo` / `Expandir todo` + árbol interactivo
 * - En `Vistas y etapas`: pestañas anidadas (`Asignadas`, `Todas las User Stories`, `Seguimiento de bugs`,
 *   `Lista de tasks`, `Features activas`), filtros en 3 filas y pestañas de etapas.
 */
export function buildExplorerWebviewHtml(options: WebviewHtmlOptions): string {
  const { cspSource, nonce } = options;

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${cspSource} https:; style-src ${cspSource} 'nonce-${nonce}'; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Targetprocess — Actividades y Vistas</title>
  <style nonce="${nonce}">
    :root {
      --tp-border: var(--vscode-panel-border, rgba(128,128,128,0.28));
      --tp-bg: var(--vscode-editor-background);
      --tp-fg: var(--vscode-editor-foreground);
      --tp-muted: var(--vscode-descriptionForeground);
      --tp-surface: var(--vscode-sideBar-background);
      --tp-hover: var(--vscode-list-hoverBackground);
      --tp-active: var(--vscode-list-activeSelectionBackground);
      --tp-active-fg: var(--vscode-list-activeSelectionForeground);
      --tp-accent: var(--vscode-button-background);
      --tp-accent-fg: var(--vscode-button-foreground);
      --tp-input-bg: var(--vscode-input-background);
      --tp-input-fg: var(--vscode-input-foreground);
      --tp-input-border: var(--vscode-input-border, var(--tp-border));
      --tp-badge-bg: var(--vscode-badge-background);
      --tp-badge-fg: var(--vscode-badge-foreground);
    }

    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size, 13px);
      color: var(--tp-fg);
      background: var(--tp-bg);
      height: 100vh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 14px;
      border-bottom: 1px solid var(--tp-border);
      background: var(--tp-surface);
      flex-shrink: 0;
    }

    .welcome-group {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .welcome-title {
      font-size: 14px;
      font-weight: 600;
    }

    .readonly-pill {
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 10px;
      background: var(--tp-badge-bg);
      color: var(--tp-badge-fg);
      font-weight: 500;
    }

    .btn {
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      border: none;
      border-radius: 3px;
      padding: 5px 10px;
      cursor: pointer;
      font-size: 12px;
      white-space: nowrap;
    }

    .btn.secondary {
      background: transparent;
      color: var(--tp-fg);
      border: 1px solid var(--tp-border);
    }

    .btn.secondary.active {
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      border-color: transparent;
    }

    .notice-banner {
      padding: 6px 14px;
      font-size: 12px;
      border-bottom: 1px solid var(--tp-border);
      background: var(--vscode-editorWidget-background, var(--tp-surface));
      color: var(--tp-muted);
      display: none;
      flex-shrink: 0;
    }

    .notice-banner.error {
      color: var(--vscode-errorForeground, #f48771);
    }

    .main-tabs {
      display: grid;
      grid-template-columns: 1fr 1fr;
      border-bottom: 1px solid var(--tp-border);
      background: var(--tp-surface);
      flex-shrink: 0;
    }

    .main-tab-btn {
      background: transparent;
      color: var(--tp-muted);
      border: none;
      border-bottom: 2px solid transparent;
      padding: 10px 12px;
      cursor: pointer;
      font-size: 13px;
      font-weight: 600;
      text-align: center;
    }

    .main-tab-btn:first-child {
      border-right: 1px solid var(--tp-border);
    }

    .main-tab-btn.active {
      color: var(--tp-fg);
      border-bottom-color: var(--tp-accent);
      background: var(--tp-bg);
    }

    .nested-tabs {
      display: flex;
      flex-wrap: wrap;
      border-bottom: 1px solid var(--tp-border);
      background: var(--tp-surface);
      padding: 0 10px;
      gap: 2px;
      flex-shrink: 0;
    }

    .nested-tab-btn {
      background: transparent;
      color: var(--tp-muted);
      border: none;
      border-bottom: 2px solid transparent;
      padding: 8px 12px;
      cursor: pointer;
      font-size: 12px;
      font-weight: 500;
      white-space: nowrap;
    }

    .nested-tab-btn:hover {
      color: var(--tp-fg);
    }

    .nested-tab-btn.active {
      color: var(--tp-fg);
      font-weight: 600;
      border-bottom-color: var(--tp-accent);
    }

    .workspace-section {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-height: 0;
      overflow: hidden;
    }

    input, select {
      background: var(--tp-input-bg);
      color: var(--tp-input-fg);
      border: 1px solid var(--tp-input-border);
      border-radius: 3px;
      padding: 5px 8px;
      font-size: 12px;
    }

    .tree-toolbar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 14px;
      border-bottom: 1px solid var(--tp-border);
      background: var(--tp-surface);
      flex-shrink: 0;
    }

    .tree-toolbar input {
      flex: 1;
      min-width: 180px;
    }

    .filters-stack {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 10px 14px;
      border-bottom: 1px solid var(--tp-border);
      background: var(--tp-surface);
      flex-shrink: 0;
    }

    .filter-row {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .filter-row-1 select {
      flex: 1;
      min-width: 240px;
    }

    .filter-row-2 .filter-field {
      flex: 1;
      min-width: 180px;
    }

    .filter-row-2 select {
      flex: 1;
      min-width: 120px;
    }

    .filter-row-3 input {
      width: 100%;
    }

    .filter-field {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
    }

    .filter-field label {
      color: var(--tp-muted);
      font-size: 11px;
      white-space: nowrap;
    }

    .results-counter {
      font-size: 12px;
      color: var(--tp-muted);
      white-space: nowrap;
      margin-left: auto;
    }

    .stages-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      padding: 8px 14px;
      border-bottom: 1px solid var(--tp-border);
      background: var(--tp-bg);
      flex-shrink: 0;
    }

    .stage-tab {
      background: transparent;
      color: var(--tp-fg);
      border: 1px solid var(--tp-border);
      border-radius: 14px;
      padding: 4px 10px;
      cursor: pointer;
      font-size: 12px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }

    .stage-tab.active {
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      border-color: transparent;
    }

    .content-split {
      flex: 1;
      display: grid;
      grid-template-columns: 1fr 390px;
      min-height: 0;
      overflow: hidden;
    }

    .content-split.no-detail {
      grid-template-columns: 1fr;
    }

    .list-container {
      overflow-y: auto;
      padding: 10px 14px;
    }

    .tree-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 8px;
      border-radius: 4px;
      cursor: pointer;
      border: 1px solid transparent;
    }

    .tree-row:hover {
      background: var(--tp-hover);
    }

    .tree-row.selected {
      border-color: var(--tp-accent);
      background: var(--tp-hover);
    }

    .tree-chevron {
      width: 16px;
      text-align: center;
      color: var(--tp-muted);
      user-select: none;
      flex-shrink: 0;
    }

    .tree-title {
      flex: 1;
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .tree-meta {
      font-size: 11px;
      color: var(--tp-muted);
      white-space: nowrap;
    }

    .activity-row {
      display: grid;
      grid-template-columns: 76px 56px 1fr auto;
      gap: 8px;
      align-items: center;
      padding: 8px 10px;
      border: 1px solid var(--tp-border);
      border-radius: 4px;
      margin-bottom: 6px;
      cursor: pointer;
    }

    .activity-row:hover { background: var(--tp-hover); }
    .activity-row.selected {
      border-color: var(--tp-accent);
      background: var(--tp-hover);
    }

    .activity-id {
      font-family: var(--vscode-editor-font-family, monospace);
      font-weight: 600;
      font-size: 12px;
    }

    .type-badge {
      font-size: 11px;
      font-weight: 600;
      text-align: center;
      padding: 2px 6px;
      border-radius: 3px;
      background: var(--tp-badge-bg);
      color: var(--tp-badge-fg);
      flex-shrink: 0;
    }

    .activity-main { min-width: 0; }
    .activity-title {
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .activity-sub {
      font-size: 11px;
      color: var(--tp-muted);
      margin-top: 2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .activity-meta {
      text-align: right;
      font-size: 11px;
      color: var(--tp-muted);
      white-space: nowrap;
    }

    .detail-pane {
      border-left: 1px solid var(--tp-border);
      background: var(--tp-surface);
      padding: 12px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .detail-pane.hidden { display: none; }

    .detail-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 8px;
    }

    .detail-meta-grid {
      display: grid;
      grid-template-columns: 105px 1fr;
      gap: 4px 8px;
      font-size: 12px;
      border-top: 1px solid var(--tp-border);
      border-bottom: 1px solid var(--tp-border);
      padding: 8px 0;
    }

    .detail-meta-label { color: var(--tp-muted); }

    .detail-description {
      font-size: 12px;
      line-height: 1.5;
      word-break: break-word;
    }

    .detail-description a { color: var(--vscode-textLink-foreground); }

    .empty-state {
      padding: 28px 16px;
      text-align: center;
      color: var(--tp-muted);
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="welcome-group">
      <span id="welcomeTitle" class="welcome-title">Bienvenido</span>
    </div>
    <div style="display:flex;gap:6px;">
      <button id="logsBtn" class="btn secondary" type="button">Ver logs</button>
      <button id="refreshBtn" class="btn secondary" type="button">Actualizar</button>
      <button id="configureBtn" class="btn secondary" type="button">Configurar Conexión</button>
    </div>
  </header>

  <div id="noticeBanner" class="notice-banner"></div>

  <div id="unconfiguredState" class="empty-state" style="display:none;">
    <p>No hay una conexión configurada con Targetprocess.</p>
    <button id="configureCtaBtn" class="btn" type="button">TP: Configurar Conexión</button>
  </div>

  <div id="authenticatedContainer" class="workspace-section" style="display:none;">
    <nav class="main-tabs" aria-label="Navegación principal">
      <button id="tabTree" class="main-tab-btn active" type="button">Árbol completo</button>
      <button id="tabViews" class="main-tab-btn" type="button">Vistas y etapas</button>
    </nav>

    <!-- TAB 1: Árbol completo -->
    <section id="treeSection" class="workspace-section">
      <div class="tree-toolbar">
        <input id="treeSearchInput" type="search" placeholder="Buscar en el árbol por #ID, título, estado o tipo..." />
        <button id="toggleCollapseAllBtn" class="btn secondary" type="button">Colapsar todo</button>
        <span id="treeCounter" class="results-counter">0 nodos</span>
      </div>
      <div id="treeSplit" class="content-split no-detail">
        <div id="treeContainer" class="list-container"></div>
        <aside id="treeDetailPane" class="detail-pane hidden"></aside>
      </div>
    </section>

    <!-- TAB 2: Vistas y etapas -->
    <section id="viewsSection" class="workspace-section" style="display:none;">
      <nav id="nestedTabsBar" class="nested-tabs" aria-label="Vistas disponibles"></nav>

      <div class="filters-stack">
        <!-- Fila 1: Proyecto -->
        <div class="filter-row filter-row-1">
          <div class="filter-field" style="flex:1;">
            <label for="projectSelect">Proyecto</label>
            <select id="projectSelect"><option value="ALL">Todos</option></select>
          </div>
        </div>

        <!-- Fila 2: Equipo/Área | Usuario | Botón Mis actividades -->
        <div class="filter-row filter-row-2">
          <div class="filter-field">
            <label for="teamSelect">Equipo / Área</label>
            <select id="teamSelect"><option value="ALL">Todos</option></select>
          </div>
          <div class="filter-field">
            <label for="userSelect">Usuario</label>
            <select id="userSelect"><option value="ALL">Todos</option></select>
          </div>
          <button id="myActivitiesBtn" class="btn secondary" type="button">Mis actividades</button>
          <button id="clearFiltersBtn" class="btn secondary" type="button">Limpiar filtros</button>
          <span id="resultsCounter" class="results-counter">Mostrando 0 de 0 actividades</span>
        </div>

        <!-- Fila 3: Buscador general -->
        <div class="filter-row filter-row-3">
          <input id="textSearchInput" type="search" placeholder="Buscador general por #ID, US-..., T-... o palabra clave..." />
        </div>
      </div>

      <!-- Fila 4: Tabs de etapas -->
      <div id="stagesBar" class="stages-bar"></div>

      <div id="viewsSplit" class="content-split no-detail">
        <div id="activitiesList" class="list-container"></div>
        <aside id="viewsDetailPane" class="detail-pane hidden"></aside>
      </div>
    </section>
  </div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();

    let collapsedKeys = new Set();
    let state = {
      authenticated: false,
      loading: false,
      user: null,
      mainTab: 'TREE',
      treeNodes: [],
      treeTotalNodes: 0,
      treeSearch: '',
      nestedViews: [],
      selectedViewId: null,
      errorMessage: null,
      catalogs: { projects: [], teams: [], users: [] },
      filter: { projectId: 'ALL', teamId: 'ALL', userId: 'ALL', searchText: '', stageKey: 'Todas' },
      stageTabs: [],
      visibleItems: [],
      totalLoaded: 0,
      selectedItemKey: null,
      detailLoading: false,
      detail: null,
      detailError: null
    };

    const els = {
      welcomeTitle: document.getElementById('welcomeTitle'),
      noticeBanner: document.getElementById('noticeBanner'),
      unconfiguredState: document.getElementById('unconfiguredState'),
      authenticatedContainer: document.getElementById('authenticatedContainer'),
      tabTree: document.getElementById('tabTree'),
      tabViews: document.getElementById('tabViews'),
      treeSection: document.getElementById('treeSection'),
      viewsSection: document.getElementById('viewsSection'),
      treeSearchInput: document.getElementById('treeSearchInput'),
      toggleCollapseAllBtn: document.getElementById('toggleCollapseAllBtn'),
      treeCounter: document.getElementById('treeCounter'),
      treeSplit: document.getElementById('treeSplit'),
      treeContainer: document.getElementById('treeContainer'),
      treeDetailPane: document.getElementById('treeDetailPane'),
      nestedTabsBar: document.getElementById('nestedTabsBar'),
      projectSelect: document.getElementById('projectSelect'),
      teamSelect: document.getElementById('teamSelect'),
      userSelect: document.getElementById('userSelect'),
      myActivitiesBtn: document.getElementById('myActivitiesBtn'),
      clearFiltersBtn: document.getElementById('clearFiltersBtn'),
      resultsCounter: document.getElementById('resultsCounter'),
      textSearchInput: document.getElementById('textSearchInput'),
      stagesBar: document.getElementById('stagesBar'),
      viewsSplit: document.getElementById('viewsSplit'),
      activitiesList: document.getElementById('activitiesList'),
      viewsDetailPane: document.getElementById('viewsDetailPane'),
      logsBtn: document.getElementById('logsBtn'),
      refreshBtn: document.getElementById('refreshBtn'),
      configureBtn: document.getElementById('configureBtn'),
      configureCtaBtn: document.getElementById('configureCtaBtn')
    };

    function escapeHtml(text) {
      return String(text ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function formatProgress(progress) {
      if (!progress) return '';
      const parts = [];
      if (typeof progress.timeSpentHours === 'number' && typeof progress.effortHours === 'number' && progress.effortHours > 0) {
        parts.push(progress.timeSpentHours + 'h / ' + progress.effortHours + 'h');
      } else if (typeof progress.timeSpentHours === 'number') {
        parts.push(progress.timeSpentHours + 'h');
      }
      if (typeof progress.progressPercent === 'number') {
        parts.push(progress.progressPercent + '%');
      }
      return parts.join(' · ');
    }

    function formatDate(iso) {
      if (!iso) return '';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      const dd = String(d.getUTCDate()).padStart(2, '0');
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      return dd + '/' + mm + '/' + d.getUTCFullYear();
    }

    function post(type, payload) {
      vscode.postMessage({ type, payload });
    }

    function collectParentKeys(nodes, acc) {
      for (const n of nodes) {
        if (n.children && n.children.length > 0) {
          acc.push(n.key);
          collectParentKeys(n.children, acc);
        }
      }
      return acc;
    }

    function kindToBadge(kind) {
      if (kind === 'UserStory') return 'US';
      if (kind === 'Project') return 'Proyecto';
      if (kind === 'Group') return 'Grupo';
      return kind;
    }

    function render() {
      els.welcomeTitle.textContent = state.user
        ? 'Bienvenido "' + state.user.fullName + '"'
        : 'Targetprocess';

      if (state.errorMessage) {
        els.noticeBanner.style.display = 'block';
        els.noticeBanner.className = 'notice-banner error';
        els.noticeBanner.textContent = state.errorMessage;
      } else {
        els.noticeBanner.style.display = 'none';
      }

      if (!state.authenticated) {
        els.unconfiguredState.style.display = 'block';
        els.authenticatedContainer.style.display = 'none';
        return;
      }

      els.unconfiguredState.style.display = 'none';
      els.authenticatedContainer.style.display = 'flex';

      const isTree = state.mainTab === 'TREE';
      els.tabTree.classList.toggle('active', isTree);
      els.tabViews.classList.toggle('active', !isTree);
      els.treeSection.style.display = isTree ? 'flex' : 'none';
      els.viewsSection.style.display = isTree ? 'none' : 'flex';

      if (isTree) {
        renderTree();
        renderDetailInto(els.treeSplit, els.treeDetailPane);
      } else {
        renderNestedTabs();
        renderFilterSelects();
        renderStages();
        renderActivities();
        renderDetailInto(els.viewsSplit, els.viewsDetailPane);
      }
    }

    function renderTree() {
      if (els.treeSearchInput.value !== state.treeSearch) {
        els.treeSearchInput.value = state.treeSearch;
      }

      const parentKeys = collectParentKeys(state.treeNodes, []);
      const allCollapsed = parentKeys.length > 0 && parentKeys.every((k) => collapsedKeys.has(k));
      els.toggleCollapseAllBtn.textContent = allCollapsed ? 'Expandir todo' : 'Colapsar todo';
      els.toggleCollapseAllBtn.disabled = parentKeys.length === 0;
      els.treeCounter.textContent = state.treeTotalNodes + ' nodos visibles';

      if (state.loading) {
        els.treeContainer.innerHTML = '<div class="empty-state">Cargando árbol completo de actividades asignadas...</div>';
        return;
      }

      if (state.treeNodes.length === 0) {
        const msg = state.treeSearch
          ? 'No se encontraron nodos coincidentes para "' + state.treeSearch + '".'
          : 'No tienes actividades asignadas actualmente en Targetprocess.';
        els.treeContainer.innerHTML = '<div class="empty-state">' + escapeHtml(msg) + '</div>';
        return;
      }

      const forceExpand = Boolean(state.treeSearch && state.treeSearch.trim());
      let html = '';

      const renderNode = (node, depth) => {
        const hasChildren = node.children && node.children.length > 0;
        const isCollapsed = !forceExpand && hasChildren && collapsedKeys.has(node.key);
        const chevron = hasChildren ? (isCollapsed ? '▸' : '▾') : '·';
        const isEntitySelectable = ['Feature', 'UserStory', 'Task', 'Bug'].includes(node.kind) && typeof node.id === 'number';
        const itemKey = isEntitySelectable ? node.kind + ':' + node.id : '';
        const selectedClass = itemKey && state.selectedItemKey === itemKey ? ' selected' : '';
        const idLabel = typeof node.id === 'number' ? '#' + node.id + ' ' : '';
        const metaParts = [node.state, formatProgress(node.progress)].filter(Boolean).join(' · ');

        html += '<div class="tree-row' + selectedClass + '" style="padding-left:' + (8 + depth * 18) + 'px;" ' +
          'data-node-key="' + escapeHtml(node.key) + '" ' +
          'data-has-children="' + (hasChildren ? '1' : '0') + '" ' +
          (isEntitySelectable ? 'data-kind="' + escapeHtml(node.kind) + '" data-id="' + node.id + '"' : '') + '>' +
          '<span class="tree-chevron" data-toggle-key="' + escapeHtml(node.key) + '">' + chevron + '</span>' +
          '<span class="type-badge">' + escapeHtml(kindToBadge(node.kind)) + '</span>' +
          '<span class="tree-title"><strong>' + escapeHtml(idLabel) + '</strong>' + escapeHtml(node.title) + '</span>' +
          '<span class="tree-meta">' + escapeHtml(metaParts) + '</span>' +
        '</div>';

        if (hasChildren && !isCollapsed) {
          for (const child of node.children) {
            renderNode(child, depth + 1);
          }
        }
      };

      for (const root of state.treeNodes) {
        renderNode(root, 0);
      }

      els.treeContainer.innerHTML = html;

      els.treeContainer.querySelectorAll('.tree-row').forEach((row) => {
        row.addEventListener('click', (ev) => {
          const key = row.getAttribute('data-node-key');
          const hasChildren = row.getAttribute('data-has-children') === '1';
          const clickedChevron = ev.target && ev.target.classList && ev.target.classList.contains('tree-chevron');
          const kind = row.getAttribute('data-kind');
          const id = row.getAttribute('data-id');

          if ((clickedChevron || !kind) && hasChildren && key) {
            if (collapsedKeys.has(key)) collapsedKeys.delete(key);
            else collapsedKeys.add(key);
            renderTree();
            return;
          }

          if (kind && id) {
            post('selectActivity', { kind, id: Number(id) });
          }
        });
      });
    }

    function renderNestedTabs() {
      let html = '';
      for (const view of state.nestedViews) {
        const activeClass = view.id === state.selectedViewId ? ' active' : '';
        html += '<button class="nested-tab-btn' + activeClass + '" type="button" data-view-id="' + escapeHtml(view.id) + '">' +
          escapeHtml(view.name) +
        '</button>';
      }
      els.nestedTabsBar.innerHTML = html;
      els.nestedTabsBar.querySelectorAll('.nested-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          post('selectView', { viewId: btn.getAttribute('data-view-id') });
        });
      });
    }

    function renderFilterSelects() {
      const syncSelect = (selectEl, items, currentValue, emptyLabel) => {
        const currentStr = String(currentValue);
        let optionsHtml = '<option value="ALL">' + escapeHtml(emptyLabel) + '</option>';
        for (const item of items) {
          const selected = String(item.id) === currentStr ? ' selected' : '';
          optionsHtml += '<option value="' + escapeHtml(item.id) + '"' + selected + '>' + escapeHtml(item.label) + '</option>';
        }
        selectEl.innerHTML = optionsHtml;
      };

      syncSelect(
        els.projectSelect,
        (state.catalogs.projects || []).map((p) => ({ id: p.id, label: p.name })),
        state.filter.projectId,
        'Todos los proyectos'
      );

      const teams = (state.catalogs.teams || []).map((t) => ({ id: t.id, label: t.name }));
      syncSelect(
        els.teamSelect,
        teams,
        state.filter.teamId,
        teams.length > 0 ? 'Todos' : 'Todos (sin equipos)'
      );

      const users = (state.catalogs.users || []).map((u) => ({ id: u.id, label: u.fullName }));
      const userSelectValue = state.filter.userId === 'ME' && state.user ? state.user.id : state.filter.userId;
      syncSelect(els.userSelect, users, userSelectValue, 'Todos');

      els.myActivitiesBtn.classList.toggle('active', state.filter.userId === 'ME');
      if (els.textSearchInput.value !== state.filter.searchText) {
        els.textSearchInput.value = state.filter.searchText;
      }

      els.resultsCounter.textContent =
        'Mostrando ' + state.visibleItems.length + ' de ' + state.totalLoaded + ' actividades';
    }

    function renderStages() {
      let html = '';
      for (const tab of state.stageTabs) {
        const activeClass = tab.key === state.filter.stageKey ? ' active' : '';
        html += '<button class="stage-tab' + activeClass + '" type="button" data-stage="' + escapeHtml(tab.key) + '">' +
          '<span>' + escapeHtml(tab.label) + '</span>' +
          '<span>(' + tab.count + ')</span>' +
        '</button>';
      }
      els.stagesBar.innerHTML = html;
      els.stagesBar.querySelectorAll('.stage-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          post('updateFilter', { stageKey: btn.getAttribute('data-stage') });
        });
      });
    }

    function renderActivities() {
      if (state.loading) {
        els.activitiesList.innerHTML = '<div class="empty-state">Cargando actividades de Targetprocess...</div>';
        return;
      }

      if (state.visibleItems.length === 0) {
        const msg = state.totalLoaded === 0
          ? 'No se encontraron actividades en la vista seleccionada.'
          : 'No hay actividades en la etapa "' + state.filter.stageKey + '" con los filtros actuales.';
        els.activitiesList.innerHTML = '<div class="empty-state">' + escapeHtml(msg) + '</div>';
        return;
      }

      let html = '';
      for (const item of state.visibleItems) {
        const itemKey = item.kind + ':' + item.id;
        const selectedClass = state.selectedItemKey === itemKey ? ' selected' : '';
        const parentText = item.parent ? item.parent.kind + ' #' + item.parent.id + ' ' + item.parent.name : (item.project ? item.project.name : '');
        const teamText = item.team ? ' · ' + item.team.name : '';
        const assigneesText = item.assignees && item.assignees.length > 0
          ? ' · ' + item.assignees.map((a) => a.fullName).join(', ')
          : '';
        const progressText = formatProgress(item.progress);
        const modDate = formatDate(item.modifyDate || item.createDate);

        html += '<div class="activity-row' + selectedClass + '" data-kind="' + escapeHtml(item.kind) + '" data-id="' + item.id + '">' +
          '<div class="activity-id">#' + item.id + '</div>' +
          '<div class="type-badge">' + escapeHtml(item.typeBadge) + '</div>' +
          '<div class="activity-main">' +
            '<div class="activity-title">' + escapeHtml(item.title) + '</div>' +
            '<div class="activity-sub">' + escapeHtml(parentText + teamText + assigneesText) + '</div>' +
          '</div>' +
          '<div class="activity-meta">' +
            '<div>' + escapeHtml(item.canonicalStage) + '</div>' +
            '<div>' + escapeHtml([progressText, modDate].filter(Boolean).join(' · ')) + '</div>' +
          '</div>' +
        '</div>';
      }
      els.activitiesList.innerHTML = html;

      els.activitiesList.querySelectorAll('.activity-row').forEach((row) => {
        row.addEventListener('click', () => {
          post('selectActivity', {
            kind: row.getAttribute('data-kind'),
            id: Number(row.getAttribute('data-id'))
          });
        });
      });
    }

    function renderDetailInto(splitEl, paneEl) {
      const hasDetailPanel = Boolean(state.selectedItemKey);
      splitEl.classList.toggle('no-detail', !hasDetailPanel);
      paneEl.classList.toggle('hidden', !hasDetailPanel);
      if (!hasDetailPanel) {
        paneEl.innerHTML = '';
        return;
      }

      if (state.detailLoading) {
        paneEl.innerHTML = '<div class="empty-state">Cargando detalle de solo lectura...</div>';
        return;
      }

      if (state.detailError) {
        paneEl.innerHTML =
          '<div class="detail-header"><strong>Detalle</strong><button class="btn secondary close-detail-btn" type="button">Cerrar</button></div>' +
          '<div class="empty-state" style="color:var(--vscode-errorForeground);">' + escapeHtml(state.detailError) + '</div>';
        paneEl.querySelector('.close-detail-btn')?.addEventListener('click', () => post('closeDetail'));
        return;
      }

      const d = state.detail;
      if (!d) return;

      const assignees = (d.assignees || []).map((a) => a.fullName).join(', ') || 'Sin asignar';
      const parentStr = d.parent ? d.parent.kind + ' #' + d.parent.id + ' ' + d.parent.name : '—';
      const progressStr = formatProgress(d.progress) || '—';
      const created = formatDate(d.createDate) || '—';
      const modified = formatDate(d.modifyDate) || '—';

      paneEl.innerHTML =
        '<div class="detail-header">' +
          '<div><span class="type-badge">' + escapeHtml(d.typeBadge) + '</span> <strong>#' + d.id + ' ' + escapeHtml(d.title) + '</strong></div>' +
          '<button class="btn secondary close-detail-btn" type="button">Cerrar</button>' +
        '</div>' +
        '<div class="detail-meta-grid">' +
          '<span class="detail-meta-label">Etapa</span><span>' + escapeHtml(d.canonicalStage + (d.rawStage !== d.canonicalStage ? ' (' + d.rawStage + ')' : '')) + '</span>' +
          '<span class="detail-meta-label">Proyecto</span><span>' + escapeHtml(d.project ? d.project.name : '—') + '</span>' +
          '<span class="detail-meta-label">Equipo / Área</span><span>' + escapeHtml(d.team ? d.team.name : '—') + '</span>' +
          '<span class="detail-meta-label">Entidad padre</span><span>' + escapeHtml(parentStr) + '</span>' +
          '<span class="detail-meta-label">Asignados</span><span>' + escapeHtml(assignees) + '</span>' +
          '<span class="detail-meta-label">Progreso/Horas</span><span>' + escapeHtml(progressStr) + '</span>' +
          '<span class="detail-meta-label">Fechas</span><span>Creado: ' + escapeHtml(created) + ' · Modif.: ' + escapeHtml(modified) + '</span>' +
        '</div>' +
        '<div><a href="' + escapeHtml(d.entityUrl) + '" target="_blank" rel="noopener noreferrer">Abrir en Targetprocess (solo lectura) ↗</a></div>' +
        '<div class="detail-description">' +
          (d.hasDescription ? d.sanitizedDescriptionHtml : '<em style="color:var(--tp-muted);">Sin descripción registrada.</em>') +
        '</div>';

      paneEl.querySelector('.close-detail-btn')?.addEventListener('click', () => post('closeDetail'));
    }

    els.tabTree.addEventListener('click', () => post('switchMainTab', { tab: 'TREE' }));
    els.tabViews.addEventListener('click', () => post('switchMainTab', { tab: 'VIEWS' }));
    els.treeSearchInput.addEventListener('input', (e) => post('searchTree', { query: e.target.value }));
    els.toggleCollapseAllBtn.addEventListener('click', () => {
      const parentKeys = collectParentKeys(state.treeNodes, []);
      const allCollapsed = parentKeys.length > 0 && parentKeys.every((k) => collapsedKeys.has(k));
      if (allCollapsed) {
        collapsedKeys = new Set();
      } else {
        collapsedKeys = new Set(parentKeys);
      }
      renderTree();
    });

    els.projectSelect.addEventListener('change', (e) => {
      const val = e.target.value;
      post('updateFilter', { projectId: val === 'ALL' ? 'ALL' : Number(val) });
    });
    els.teamSelect.addEventListener('change', (e) => {
      const val = e.target.value;
      post('updateFilter', { teamId: val === 'ALL' ? 'ALL' : Number(val) });
    });
    els.userSelect.addEventListener('change', (e) => {
      const val = e.target.value;
      post('updateFilter', { userId: val === 'ALL' ? 'ALL' : Number(val) });
    });
    els.myActivitiesBtn.addEventListener('click', () => {
      post('updateFilter', { userId: state.filter.userId === 'ME' ? 'ALL' : 'ME' });
    });
    els.textSearchInput.addEventListener('input', (e) => post('updateFilter', { searchText: e.target.value }));
    els.clearFiltersBtn.addEventListener('click', () => post('clearFilters'));
    els.logsBtn.addEventListener('click', () => post('showLogs'));
    els.refreshBtn.addEventListener('click', () => post('refresh'));
    els.configureBtn.addEventListener('click', () => post('configureConnection'));
    els.configureCtaBtn.addEventListener('click', () => post('configureConnection'));

    window.addEventListener('message', (event) => {
      const msg = event.data;
      if (msg && msg.type === 'stateUpdate') {
        state = msg.payload;
        render();
      }
    });

    post('ready');
  </script>
</body>
</html>`;
}
