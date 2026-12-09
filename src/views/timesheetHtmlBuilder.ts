export interface TimesheetHtmlOptions {
  readonly cspSource: string;
  readonly nonce: string;
}

/**
 * Construye el HTML de la tabla calendario semanal (7 días: Lun..Dom) de la Hoja de Tiempos
 * en el área del editor, con fila de días fija (`position: sticky`), scroll exclusivo en filas
 * de actividades, navegación por semanas/meses y selector de fecha.
 * Modo 100% solo lectura (`GET`), CSP estricta y cero `style=""` inline.
 */
export function buildTimesheetWebviewHtml(options: TimesheetHtmlOptions): string {
  const { cspSource, nonce } = options;

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${cspSource} https: data:; style-src ${cspSource} 'nonce-${nonce}'; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Hoja de tiempos — Targetprocess</title>
  <style nonce="${nonce}">
    :root {
      --tp-bg: var(--vscode-editor-background);
      --tp-surface: var(--vscode-sideBar-background, var(--vscode-editor-background));
      --tp-fg: var(--vscode-editor-foreground);
      --tp-muted: var(--vscode-descriptionForeground);
      --tp-accent: var(--vscode-activityBarBadge-background, var(--vscode-focusBorder, var(--vscode-textLink-foreground, var(--vscode-button-background))));
      --tp-accent-fg: var(--vscode-activityBarBadge-foreground, var(--vscode-button-foreground, #ffffff));
      --tp-border: var(--vscode-panel-border, rgba(160, 160, 180, 0.28));
      --tp-hover: var(--vscode-list-hoverBackground);
      --tp-badge-bg: var(--vscode-badge-background, rgba(140, 140, 165, 0.25));
      --tp-badge-fg: var(--vscode-badge-foreground, var(--tp-fg));
      --tp-input-bg: var(--vscode-input-background, var(--tp-bg));
      --tp-input-fg: var(--vscode-input-foreground, var(--tp-fg));
      --tp-input-border: var(--vscode-input-border, var(--tp-border));
      --tp-color-feature: #E4B007;
      --tp-color-us: #4DE407;
      --tp-color-task: #02FDFD;
      --tp-color-bug: #F14C4C;
    }

    * { box-sizing: border-box; }

    html, body {
      height: 100%;
      margin: 0;
      padding: 0;
      overflow: hidden;
    }

    body {
      height: 100vh;
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size, 12.5px);
      color: var(--tp-fg);
      background: var(--tp-bg);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .toolbar {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      padding: 12px 18px;
      background: var(--tp-surface);
      border-bottom: 1px solid color-mix(in srgb, var(--tp-accent) 45%, var(--tp-border));
    }

    .toolbar-left {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }

    .title {
      font-size: 14.5px;
      font-weight: 600;
    }

    .readonly-pill {
      font-size: 10.5px;
      padding: 2px 9px;
      border-radius: 999px;
      background: var(--tp-badge-bg);
      color: var(--tp-badge-fg);
      font-weight: 600;
    }

    .kind-filters {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .kind-check {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      cursor: pointer;
      font-size: 12px;
      user-select: none;
    }

    .kind-check input[type="checkbox"] {
      accent-color: var(--tp-accent);
      cursor: pointer;
      margin: 0;
    }

    .calendar-nav {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ts-search-bar {
      display: flex;
      align-items: center;
      padding: 8px 18px;
      background: var(--tp-surface);
      border-bottom: 1px solid var(--tp-border);
    }

    .ts-search-wrap {
      position: relative;
      display: flex;
      align-items: center;
      width: 100%;
      max-width: 480px;
    }

    .ts-search-icon {
      position: absolute;
      left: 11px;
      width: 15px;
      height: 15px;
      color: var(--tp-muted);
      pointer-events: none;
    }

    .ts-search-input {
      width: 100%;
      height: 30px;
      padding: 0 12px 0 32px;
      border-radius: 999px;
      border: 1px solid color-mix(in srgb, var(--tp-accent) 45%, var(--tp-border));
      background: var(--tp-bg);
      color: var(--tp-fg);
      font-family: inherit;
      font-size: 12px;
      outline: none;
    }

    .ts-search-input:focus {
      border-color: var(--tp-accent);
    }

    input[type="search"]::-webkit-search-cancel-button {
      -webkit-appearance: none;
      appearance: none;
    }

    .pill-btn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: transparent;
      color: var(--tp-fg);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 55%, var(--tp-border));
      border-radius: 999px;
      padding: 4px 10px;
      font-size: 11.5px;
      cursor: pointer;
      white-space: nowrap;
    }

    .pill-btn:hover {
      background: var(--tp-hover);
    }

    .btn-icon {
      width: 15px;
      height: 15px;
      color: var(--tp-accent);
      flex-shrink: 0;
    }

    .week-label {
      font-weight: 600;
      font-size: 12px;
      min-width: 150px;
      text-align: center;
      color: var(--tp-fg);
    }

    .project-group-row {
      cursor: pointer;
    }

    .project-group-row td {
      background: color-mix(in srgb, var(--tp-accent) 14%, var(--tp-surface));
      border-top: 1px solid color-mix(in srgb, var(--tp-accent) 45%, var(--tp-border));
      border-bottom: 1px solid color-mix(in srgb, var(--tp-accent) 35%, var(--tp-border));
      padding: 6px 12px;
      font-weight: 700;
      color: var(--tp-fg);
      user-select: none;
    }

    .project-group-row:hover td {
      background: color-mix(in srgb, var(--tp-accent) 22%, var(--tp-surface));
    }

    .project-group-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .project-group-left {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
    }

    .project-chevron {
      width: 12px;
      height: 12px;
      color: var(--tp-accent);
      flex-shrink: 0;
      transition: transform 140ms ease;
    }

    .project-group-row.collapsed .project-chevron {
      transform: rotate(-90deg);
    }

    .project-group-name {
      font-size: 12px;
      color: var(--tp-accent);
    }

    .project-group-meta {
      font-size: 11px;
      font-weight: 500;
      color: var(--tp-muted);
      white-space: nowrap;
    }

    th.col-state, td.col-state {
      white-space: nowrap;
      min-width: 118px;
    }

    .error-banner {
      flex-shrink: 0;
      margin: 10px 18px 0;
      padding: 10px 12px;
      border-radius: 8px;
      border: 1px solid var(--tp-border);
      color: var(--vscode-errorForeground, #f48771);
      background: var(--tp-surface);
    }

    .hidden {
      display: none !important;
    }

    .calendar-main {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
      padding: 12px 18px 16px;
      overflow: hidden;
    }

    .table-scroll {
      flex: 1;
      min-height: 0;
      width: 100%;
      overflow: auto;
      border: 1px solid var(--tp-border);
      border-radius: 8px;
      background: var(--tp-bg);
    }

    table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      font-size: 12px;
    }

    th, td {
      padding: 8px 10px;
      border-bottom: 1px solid var(--tp-border);
      vertical-align: middle;
    }

    thead th {
      position: sticky;
      top: 0;
      z-index: 3;
      background: var(--tp-surface);
      font-weight: 600;
      text-align: left;
      white-space: nowrap;
      border-bottom: 2px solid color-mix(in srgb, var(--tp-accent) 45%, var(--tp-border));
    }

    th.num, td.num {
      text-align: center;
      min-width: 68px;
      white-space: nowrap;
    }

    th.nav-col, td.nav-col {
      text-align: center;
      width: 58px;
      min-width: 54px;
      padding: 6px 4px;
      white-space: nowrap;
    }

    .inline-nav-btn {
      background: transparent;
      border: none;
      color: var(--tp-accent);
      font-weight: 600;
      font-size: 11.5px;
      cursor: pointer;
      padding: 3px 5px;
      border-radius: 6px;
      white-space: nowrap;
    }

    .inline-nav-btn:hover {
      background: var(--tp-hover);
      text-decoration: underline;
    }

    thead th.day-today {
      background: color-mix(in srgb, var(--tp-accent) 18%, var(--tp-surface));
    }

    thead th.day-weekend {
      background: color-mix(in srgb, var(--tp-muted) 14%, var(--tp-surface));
    }

    thead th.col-total {
      background: color-mix(in srgb, var(--tp-accent) 20%, var(--tp-surface));
      font-weight: 700;
    }

    tbody td.day-today {
      background: color-mix(in srgb, var(--tp-accent) 10%, transparent);
    }

    tbody td.day-weekend {
      background: color-mix(in srgb, var(--tp-muted) 10%, transparent);
    }

    tbody td.col-total {
      background: color-mix(in srgb, var(--tp-accent) 14%, transparent);
      font-weight: 600;
    }

    tbody tr:nth-child(even) {
      background: color-mix(in srgb, var(--tp-surface) 40%, transparent);
    }

    tbody tr:hover {
      background: var(--tp-hover);
    }

    tbody tr.row-has-hours {
      background: color-mix(in srgb, var(--vscode-charts-green, var(--tp-accent)) 12%, transparent);
    }

    tbody tr.row-has-hours td:first-child {
      box-shadow: inset 3px 0 0 var(--vscode-charts-green, var(--tp-accent));
    }

    tbody tr.row-has-hours:hover {
      background: color-mix(in srgb, var(--vscode-charts-green, var(--tp-accent)) 18%, transparent);
    }

    .ts-rails-cell {
      position: relative;
      padding-left: 28px !important;
      white-space: nowrap;
      vertical-align: middle;
    }

    .ts-rail {
      position: absolute;
      top: 0;
      bottom: 0;
      width: 1.5px;
      pointer-events: none;
    }

    .ts-rail-project {
      left: 5px;
      background: color-mix(in srgb, var(--tp-accent) 70%, transparent);
    }

    .ts-rail-feature {
      left: 12px;
      background: color-mix(in srgb, var(--tp-color-feature) 80%, transparent);
    }

    .ts-rail-us {
      left: 19px;
      background: color-mix(in srgb, var(--tp-color-us) 80%, transparent);
    }

    .kind-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      height: 22px;
      padding: 0 9px;
      border-radius: 999px;
      border: 1.5px solid var(--tp-border);
      background: transparent;
      color: var(--tp-fg);
      font-family: inherit;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.3px;
      text-transform: uppercase;
      white-space: nowrap;
      line-height: 1;
    }

    button.kind-pill {
      cursor: pointer;
      transition: background 0.12s ease;
    }

    button.kind-pill:hover {
      background: var(--tp-hover);
    }

    .kind-pill-feature {
      border-color: var(--tp-color-feature);
      background: color-mix(in srgb, var(--tp-color-feature) 10%, transparent);
    }

    .kind-pill-us {
      border-color: var(--tp-color-us);
      background: color-mix(in srgb, var(--tp-color-us) 10%, transparent);
    }

    .kind-pill-task {
      border-color: var(--tp-color-task);
      background: color-mix(in srgb, var(--tp-color-task) 10%, transparent);
    }

    .kind-pill-bug {
      border-color: var(--tp-color-bug);
      background: color-mix(in srgb, var(--tp-color-bug) 10%, transparent);
    }

    .kind-pill-count {
      font-weight: 600;
      opacity: 0.9;
    }

    .kind-pill-icon {
      width: 12px;
      height: 12px;
      flex-shrink: 0;
    }

    .kind-pill-chevron {
      width: 13px;
      height: 13px;
      flex-shrink: 0;
      transition: transform 0.14s ease;
    }

    .kind-pill.collapsed .kind-pill-chevron {
      transform: rotate(-90deg);
    }

    .ts-branch-cell {
      display: flex;
      align-items: flex-start;
      gap: 6px;
    }

    .ts-branch-content {
      display: flex;
      flex-direction: column;
      min-width: 0;
      flex: 1;
    }

    tr.ts-subgroup-row {
      background: color-mix(in srgb, var(--tp-accent) 6%, transparent);
    }

    .day-head-date {
      display: block;
      font-size: 11px;
    }

    .day-head-short {
      display: block;
      font-size: 10px;
      color: var(--tp-muted);
      font-weight: 500;
    }

    thead th.day-today .day-head-date,
    thead th.day-today .day-head-short {
      color: var(--tp-accent);
      font-weight: 700;
    }

    .type-badge {
      font-size: 10px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 999px;
      border: 1px solid color-mix(in srgb, var(--tp-accent) 45%, var(--tp-border));
      background: color-mix(in srgb, var(--tp-accent) 14%, transparent);
      color: var(--tp-fg);
      display: inline-block;
      text-transform: uppercase;
    }

    .activity-link {
      background: transparent;
      border: none;
      color: var(--tp-accent);
      cursor: pointer;
      padding: 0;
      text-align: left;
      font-size: 12px;
      font-weight: 600;
    }

    .activity-link:hover {
      text-decoration: underline;
    }

    .parent-sub {
      display: block;
      font-size: 11px;
      color: var(--tp-muted);
      margin-top: 2px;
      font-style: italic;
    }

    .day-box {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 42px;
      height: 24px;
      padding: 0 6px;
      border-radius: 5px;
      border: 1px solid color-mix(in srgb, var(--tp-accent) 50%, var(--tp-border));
      background: color-mix(in srgb, var(--tp-accent) 14%, var(--tp-bg));
      color: var(--tp-fg);
      font-weight: 600;
      font-size: 11.5px;
      cursor: pointer;
      font-family: inherit;
    }

    .day-box:hover {
      border-color: var(--tp-accent);
      background: color-mix(in srgb, var(--tp-accent) 26%, var(--tp-bg));
    }

    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.56);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 50;
      padding: 16px;
    }

    .modal-card {
      width: 100%;
      max-width: 440px;
      background: var(--tp-surface);
      color: var(--tp-fg);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 55%, var(--tp-border));
      border-radius: 12px;
      padding: 16px 18px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.4);
    }

    .modal-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
      border-bottom: 1px solid var(--tp-border);
      padding-bottom: 10px;
    }

    .modal-title {
      font-size: 14px;
      font-weight: 700;
    }

    .modal-subtitle {
      font-size: 11.5px;
      color: var(--tp-muted);
      margin-top: 3px;
      word-break: break-word;
    }

    .modal-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }

    .field-group {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .field-label {
      font-size: 11.5px;
      font-weight: 600;
      color: var(--tp-fg);
    }

    .field-input, .field-textarea {
      width: 100%;
      background: var(--tp-input-bg);
      color: var(--tp-input-fg);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 45%, var(--tp-input-border));
      border-radius: 8px;
      padding: 6px 10px;
      font-family: inherit;
      font-size: 12px;
      outline: none;
    }

    .field-input:focus, .field-textarea:focus {
      border-color: var(--tp-accent);
    }

    input[type="number"]::-webkit-inner-spin-button,
    input[type="number"]::-webkit-outer-spin-button {
      -webkit-appearance: none;
      margin: 0;
    }

    input[type="number"] {
      -moz-appearance: textfield;
      appearance: textfield;
    }

    select {
      padding-right: 32px;
    }

    .modal-close-btn {
      background: transparent;
      border: 1px solid var(--tp-border);
      color: var(--tp-fg);
      border-radius: 50%;
      width: 28px;
      height: 28px;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
    }

    .modal-close-btn:hover {
      background: var(--tp-hover);
      border-color: var(--tp-accent);
      color: var(--tp-accent);
    }

    .field-textarea {
      min-height: 72px;
      resize: vertical;
    }

    .modal-error {
      font-size: 11.5px;
      color: var(--vscode-errorForeground, #f48771);
      padding: 6px 8px;
      border-radius: 6px;
      border: 1px solid var(--tp-border);
      background: var(--tp-bg);
    }

    .modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 6px;
      border-top: 1px solid var(--tp-border);
    }

    .primary-btn {
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      border: none;
      border-radius: 999px;
      padding: 6px 16px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }

    .primary-btn:hover {
      filter: brightness(1.06);
    }

    .primary-btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .day-box-empty {
      border-color: var(--tp-border);
      background: var(--tp-bg);
      color: var(--tp-muted);
      font-weight: 400;
    }

    .day-box-today {
      border-color: color-mix(in srgb, var(--tp-accent) 70%, var(--tp-border));
      background: color-mix(in srgb, var(--tp-accent) 22%, var(--tp-bg));
    }

    tfoot td {
      position: sticky;
      bottom: 0;
      z-index: 3;
      background: var(--tp-surface);
      font-weight: 700;
      border-top: 2px solid color-mix(in srgb, var(--tp-accent) 50%, var(--tp-border));
      border-bottom: none;
    }

    tfoot td.day-today {
      background: color-mix(in srgb, var(--tp-accent) 18%, var(--tp-surface));
    }

    tfoot td.day-weekend {
      background: color-mix(in srgb, var(--tp-muted) 14%, var(--tp-surface));
    }

    tfoot td.col-total {
      background: color-mix(in srgb, var(--tp-accent) 22%, var(--tp-surface));
    }

    .empty-state {
      padding: 28px 16px;
      text-align: center;
      color: var(--tp-muted);
    }
  </style>
</head>
<body>
  <header class="toolbar">
    <div class="toolbar-left">
      <span class="title">Hoja de tiempos semanal</span>
      <div id="kindFilters" class="kind-filters"></div>
      <select id="tsStageFilterSelect" class="pill-btn" aria-label="Filtrar por estado">
        <option value="ALL">Todos los estados</option>
        <option value="Abierto">Abierto</option>
        <option value="Planeado">Planeado</option>
        <option value="En progreso">En progreso</option>
        <option value="En Pruebas">En Pruebas</option>
        <option value="Terminado">Terminado</option>
      </select>
    </div>
    <div class="calendar-nav">
      <button id="prevWeekBtn" class="pill-btn" type="button" title="Ir a la semana anterior">
        <svg class="btn-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>
        <span>Previo</span>
      </button>
      <span id="weekRangeLabel" class="week-label">—</span>
      <button id="nextWeekBtn" class="pill-btn" type="button" title="Ir a la semana siguiente">
        <span>Siguiente</span>
        <svg class="btn-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>
      </button>
      <button id="toggleAllProjectsBtn" class="pill-btn" type="button">
        <svg class="btn-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7.41 18.59L8.83 20 12 16.83 15.17 20l1.41-1.41L12 14l-4.59 4.59zm9.18-13.18L15.17 4 12 7.17 8.83 4 7.41 5.41 12 10l4.59-4.59z"/></svg>
        <span>Contraer todo</span>
      </button>
      <button id="refreshBtn" class="pill-btn" type="button">
        <svg class="btn-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.65 6.35A7.958 7.958 0 0012 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0112 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>
        <span>Actualizar</span>
      </button>
    </div>
  </header>

  <div class="ts-search-bar">
    <div class="ts-search-wrap">
      <svg class="ts-search-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
      </svg>
      <input id="tsSearchInput" class="ts-search-input" type="search" placeholder="Buscar por #ID, actividad, proyecto, padre o estado..." aria-label="Buscar en hoja de tiempos" />
    </div>
  </div>

  <div id="errorBanner" class="error-banner hidden"></div>
  <main id="contentRoot" class="calendar-main">
    <div class="empty-state">Cargando hoja de tiempos semanal...</div>
  </main>

  <div id="addTimeModal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="addTimeTitle">
    <form id="addTimeForm" class="modal-card">
      <div class="modal-header">
        <div>
          <div id="addTimeTitle" class="modal-title">Add Time</div>
          <div id="addTimeMeta" class="modal-subtitle">—</div>
        </div>
        <button id="addTimeCloseBtn" class="modal-close-btn" type="button" aria-label="Cerrar">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M18.3 5.70997C17.91 5.31997 17.28 5.31997 16.89 5.70997L12 10.59L7.10997 5.69997C6.71997 5.30997 6.08997 5.30997 5.69997 5.69997C5.30997 6.08997 5.30997 6.71997 5.69997 7.10997L10.59 12L5.69997 16.89C5.30997 17.28 5.30997 17.91 5.69997 18.3C6.08997 18.69 6.71997 18.69 7.10997 18.3L12 13.41L16.89 18.3C17.28 18.69 17.91 18.69 18.3 18.3C18.69 17.91 18.69 17.28 18.3 16.89L13.41 12L18.3 7.10997C18.68 6.72997 18.68 6.08997 18.3 5.70997V5.70997Z"/>
          </svg>
        </button>
      </div>
      <div class="modal-grid">
        <label class="field-group">
          <span class="field-label">Spent (hours) *</span>
          <input id="spentHoursInput" class="field-input" type="number" step="0.25" min="0.25" max="24" required />
        </label>
        <label class="field-group">
          <span class="field-label">Remain (hours)</span>
          <input id="remainHoursInput" class="field-input" type="number" step="0.25" min="0" max="1000" />
        </label>
      </div>
      <label class="field-group">
        <span class="field-label">Description</span>
        <textarea id="timeDescInput" class="field-textarea" placeholder="Detalle opcional del trabajo realizado..."></textarea>
      </label>
      <div id="addTimeError" class="modal-error hidden"></div>
      <div class="modal-actions">
        <button id="addTimeCancelBtn" class="pill-btn" type="button">Cancel</button>
        <button id="addTimeSaveBtn" class="primary-btn" type="submit">Save</button>
      </div>
    </form>
  </div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    let collapsedProjects = new Set();
    const collapsedSubGroups = new Set();
    let lastState = null;
    let activeTimeTarget = null;
    let initialRemainValue = null;
    let remainEditedManually = false;
    let selectedStageFilter = 'ALL';
    let searchQueryText = '';

    const els = {
      kindFilters: document.getElementById('kindFilters'),
      stageFilterSelect: document.getElementById('tsStageFilterSelect'),
      searchInput: document.getElementById('tsSearchInput'),
      weekRangeLabel: document.getElementById('weekRangeLabel'),
      prevWeekBtn: document.getElementById('prevWeekBtn'),
      nextWeekBtn: document.getElementById('nextWeekBtn'),
      toggleAllProjectsBtn: document.getElementById('toggleAllProjectsBtn'),
      refreshBtn: document.getElementById('refreshBtn'),
      errorBanner: document.getElementById('errorBanner'),
      contentRoot: document.getElementById('contentRoot'),
      addTimeModal: document.getElementById('addTimeModal'),
      addTimeForm: document.getElementById('addTimeForm'),
      addTimeMeta: document.getElementById('addTimeMeta'),
      spentHoursInput: document.getElementById('spentHoursInput'),
      remainHoursInput: document.getElementById('remainHoursInput'),
      timeDescInput: document.getElementById('timeDescInput'),
      addTimeError: document.getElementById('addTimeError'),
      addTimeCloseBtn: document.getElementById('addTimeCloseBtn'),
      addTimeCancelBtn: document.getElementById('addTimeCancelBtn'),
      addTimeSaveBtn: document.getElementById('addTimeSaveBtn')
    };

    function openAddTimeModal(target) {
      activeTimeTarget = target;
      const parsedRemain = target.remainHours !== '' && target.remainHours !== undefined
        ? Number(target.remainHours)
        : NaN;
      initialRemainValue = Number.isFinite(parsedRemain) && parsedRemain >= 0 ? parsedRemain : null;
      remainEditedManually = false;
      els.addTimeMeta.textContent =
        '#' + target.entityId + ' ' + target.title + ' · ' + target.projectName + ' · ' + target.dateLabel + ' (' + target.dateIso + ')';
      els.spentHoursInput.value = '';
      els.remainHoursInput.value = initialRemainValue !== null ? String(initialRemainValue) : '';
      els.timeDescInput.value = '';
      els.addTimeError.classList.add('hidden');
      els.addTimeError.textContent = '';
      els.addTimeSaveBtn.disabled = false;
      els.addTimeModal.classList.remove('hidden');
      els.spentHoursInput.focus();
    }

    function closeAddTimeModal() {
      activeTimeTarget = null;
      initialRemainValue = null;
      remainEditedManually = false;
      els.addTimeModal.classList.add('hidden');
    }

    els.spentHoursInput.addEventListener('input', () => {
      if (initialRemainValue === null || remainEditedManually) return;
      const spent = Number(els.spentHoursInput.value);
      if (!Number.isFinite(spent) || spent <= 0) {
        els.remainHoursInput.value = String(initialRemainValue);
        return;
      }
      const nextRemain = Math.max(0, Math.round((initialRemainValue - spent) * 100) / 100);
      els.remainHoursInput.value = String(nextRemain);
    });

    els.remainHoursInput.addEventListener('input', () => {
      remainEditedManually = true;
    });

    els.stageFilterSelect?.addEventListener('change', () => {
      selectedStageFilter = els.stageFilterSelect.value || 'ALL';
      if (lastState) render(lastState);
    });

    els.searchInput?.addEventListener('input', () => {
      searchQueryText = els.searchInput.value || '';
      if (lastState) render(lastState);
    });

    function escapeHtml(text) {
      return String(text ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function fmtHours(h) {
      if (typeof h !== 'number' || !Number.isFinite(h) || h <= 0) return '-';
      return Number.isInteger(h) ? String(h) : String(Number(h.toFixed(2)));
    }

    const ICON_UNFOLD_LESS = '<svg class="btn-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7.41 18.59L8.83 20 12 16.83 15.17 20l1.41-1.41L12 14l-4.59 4.59zm9.18-13.18L15.17 4 12 7.17 8.83 4 7.41 5.41 12 10l4.59-4.59z"/></svg>';
    const ICON_UNFOLD_MORE = '<svg class="btn-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 5.83L15.17 9l1.41-1.41L12 3 7.41 7.59 8.83 9 12 5.83zm0 12.34L8.83 15l-1.41 1.41L12 21l4.59-4.59L15.17 15 12 18.17z"/></svg>';

    function chevronSvg() {
      return '<svg class="project-chevron" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6z"/></svg>';
    }

    function collectProjectNames(rows) {
      const names = new Set();
      for (const r of rows || []) {
        names.add(r.projectName || 'Sin Proyecto');
      }
      return Array.from(names);
    }

    function render(state) {
      lastState = state;
      const allKinds = [
        { kind: 'Bug', label: 'Bugs' },
        { kind: 'Task', label: 'Tasks' },
        { kind: 'UserStory', label: 'User Stories' },
        { kind: 'Feature', label: 'Features' }
      ];
      const enabled = new Set(state.enabledKinds || ['Task', 'Bug', 'UserStory', 'Feature']);
      els.kindFilters.innerHTML = allKinds.map((k) =>
        '<label class="kind-check">' +
          '<input type="checkbox" data-kind="' + k.kind + '"' + (enabled.has(k.kind) ? ' checked' : '') + ' />' +
          '<span>' + escapeHtml(k.label) + '</span>' +
        '</label>'
      ).join('');
      els.kindFilters.querySelectorAll('input[type="checkbox"]').forEach((input) => {
        input.addEventListener('change', () => {
          vscode.postMessage({ type: 'toggleKind', payload: { kind: input.getAttribute('data-kind') } });
        });
      });

      if (state.errorMessage) {
        els.errorBanner.classList.remove('hidden');
        els.errorBanner.textContent = state.errorMessage;
      } else {
        els.errorBanner.classList.add('hidden');
      }

      if (state.loading) {
        els.contentRoot.innerHTML = '<div class="empty-state">Cargando horas registradas...</div>';
        return;
      }

      const m = state.model;
      if (!m) {
        els.contentRoot.innerHTML = '<div class="empty-state">No hay datos de hoja de tiempos disponibles.</div>';
        return;
      }

      els.weekRangeLabel.textContent = m.weekRangeLongLabel || m.weekRangeLabel;

      const stageFilteredRows = selectedStageFilter === 'ALL'
        ? m.rows
        : m.rows.filter((r) => {
            const st = String(r.state || '').trim().toLowerCase();
            if (st === selectedStageFilter.toLowerCase()) return true;
            // Si está Terminado pero tiene horas registradas en la semana seleccionada, NO se oculta
            if ((st === 'terminado' || st === 'done') && (r.rowTotalHours || 0) > 0) return true;
            return false;
          });

      const q = searchQueryText.trim().toLowerCase();
      const visibleRows = !q
        ? stageFilteredRows
        : stageFilteredRows.filter((r) => {
            const haystack = [
              '#' + r.entityId,
              String(r.entityId),
              r.title || '',
              r.projectName || '',
              r.parentLabel || '',
              r.state || '',
              r.typeBadge || ''
            ].join(' ').toLowerCase();
            return haystack.includes(q);
          });

      const projectNames = collectProjectNames(visibleRows);
      const allCollapsed = projectNames.length > 0 && projectNames.every((p) => collapsedProjects.has(p));
      els.toggleAllProjectsBtn.innerHTML = allCollapsed
        ? ICON_UNFOLD_MORE + '<span>Expandir todo</span>'
        : ICON_UNFOLD_LESS + '<span>Contraer todo</span>';
      els.toggleAllProjectsBtn.disabled = projectNames.length === 0;

      const dayHeaders = m.days.map((d) => {
        const cls = ['num', d.isToday ? 'day-today' : '', d.isWeekend ? 'day-weekend' : ''].filter(Boolean).join(' ');
        return '<th class="' + cls + '"><span class="day-head-date">' + escapeHtml(d.dateLabel) + '</span><span class="day-head-short">' + escapeHtml(d.dayShort) + '</span></th>';
      }).join('');

      let rowsHtml = '';
      if (visibleRows.length > 0) {
        const groups = [];
        const groupMap = new Map();
        for (const r of visibleRows) {
          const proj = r.projectName || 'Sin Proyecto';
          let grp = groupMap.get(proj);
          if (!grp) {
            grp = { projectName: proj, rows: [], totalHours: 0 };
            groupMap.set(proj, grp);
            groups.push(grp);
          }
          grp.rows.push(r);
          grp.totalHours += r.rowTotalHours || 0;
        }
        groups.sort((a, b) => a.projectName.localeCompare(b.projectName, 'es', { sensitivity: 'base' }));

        const groupByFeatures = enabled.has('Feature');
        const groupByStories = enabled.has('UserStory');

        const TASK_LEAF_SVG = '<svg class="kind-pill-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 00.12-.64l-1.92-3.32a.5.5 0 00-.6-.22l-2.39.96a7.04 7.04 0 00-1.62-.94l-.36-2.54a.48.48 0 00-.48-.41h-3.84a.48.48 0 00-.48.41l-.36 2.54c-.59.24-1.13.56-1.62.94l-2.39-.96a.5.5 0 00-.6.22L2.71 8.84a.5.5 0 00.12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.5.5 0 00-.12.64l1.92 3.32a.5.5 0 00.6.22l2.39-.96c.49.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.48-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96a.5.5 0 00.6-.22l1.92-3.32a.5.5 0 00-.12-.64l-2.03-1.58zM12 15.6A3.6 3.6 0 1115.6 12 3.6 3.6 0 0112 15.6z"/></svg>';
        const BUG_LEAF_SVG = '<svg class="kind-pill-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 8h-2.81a5.98 5.98 0 00-1.82-1.96L17 4.41 15.59 3l-2.17 2.17C12.96 5.06 12.49 5 12 5s-.96.06-1.41.17L8.41 3 7 4.41l1.62 1.63C7.88 6.55 7.26 7.22 6.81 8H4v2h2.09c-.05.33-.09.66-.09 1v1H4v2h2v1c0 .34.04.67.09 1H4v2h2.81c1.04 1.79 2.97 3 5.19 3s4.15-1.21 5.19-3H20v-2h-2.09c.05-.33.09-.66.09-1v-1h2v-2h-2v-1c0-.34-.04-.67-.09-1H20V8zm-6 8h-4v-2h4v2zm0-4h-4v-2h4v2z"/></svg>';
        const PILL_CHEVRON_SVG = '<svg class="kind-pill-chevron" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6z"/></svg>';

        const renderRailsHtml = (rails) => {
          let html = '';
          if (rails && rails.project) html += '<span class="ts-rail ts-rail-project" aria-hidden="true"></span>';
          if (rails && rails.feature) html += '<span class="ts-rail ts-rail-feature" aria-hidden="true"></span>';
          if (rails && rails.us) html += '<span class="ts-rail ts-rail-us" aria-hidden="true"></span>';
          return html;
        };

        const renderKindPill = (kind, badge, opts) => {
          const kindCls =
            kind === 'Feature' ? 'kind-pill-feature' :
            kind === 'UserStory' ? 'kind-pill-us' :
            kind === 'Task' ? 'kind-pill-task' :
            'kind-pill-bug';
          if (opts && opts.subKey) {
            const countText = typeof opts.childCount === 'number' && opts.childCount > 0 ? '<span class="kind-pill-count">(' + opts.childCount + ')</span>' : '';
            return '<button class="kind-pill ' + kindCls + (opts.isCollapsed ? ' collapsed' : '') + '" type="button" data-sub-group="' + escapeHtml(opts.subKey) + '" aria-label="Expandir o contraer ' + escapeHtml(badge) + '">' +
              '<span>' + escapeHtml(badge) + '</span>' +
              countText +
              PILL_CHEVRON_SVG +
            '</button>';
          }
          const leafIcon = kind === 'Task' ? TASK_LEAF_SVG : (kind === 'Bug' ? BUG_LEAF_SVG : '');
          return '<span class="kind-pill ' + kindCls + '">' + leafIcon + '<span>' + escapeHtml(badge) + '</span></span>';
        };

        const renderDataRow = (r, rails, opts) => {
          const dayCells = r.dailyHours.map((h, idx) => {
            const d = m.days[idx];
            const tdCls = ['num', d.isToday ? 'day-today' : '', d.isWeekend ? 'day-weekend' : ''].filter(Boolean).join(' ');
            const boxCls = [
              'day-box',
              h <= 0 ? 'day-box-empty' : '',
              d.isToday ? 'day-box-today' : ''
            ].filter(Boolean).join(' ');
            const remainAttr = typeof r.remainHours === 'number' ? String(r.remainHours) : '';
            return '<td class="' + tdCls + '">' +
              '<button class="' + boxCls + '" type="button" ' +
                'data-add-time="1" ' +
                'data-entity-id="' + r.entityId + '" ' +
                'data-entity-title="' + escapeHtml(r.title) + '" ' +
                'data-project-name="' + escapeHtml(r.projectName) + '" ' +
                'data-date-iso="' + escapeHtml(d.dateKey) + '" ' +
                'data-date-label="' + escapeHtml(d.dateLabel + ' ' + d.dayShort) + '" ' +
                'data-remain="' + escapeHtml(remainAttr) + '" ' +
                'title="Registrar tiempo en #' + r.entityId + ' (' + escapeHtml(d.dateLabel) + ')">' +
                escapeHtml(fmtHours(h)) +
              '</button>' +
            '</td>';
          }).join('');

          const trClasses = [];
          if ((r.rowTotalHours || 0) > 0) trClasses.push('row-has-hours');
          const hideParent = Boolean(opts && opts.hideParent);

          return '<tr' + (trClasses.length ? ' class="' + trClasses.join(' ') + '"' : '') + '>' +
            '<td class="ts-rails-cell">' +
              renderRailsHtml(rails) +
              renderKindPill(r.entityKind, r.typeBadge, opts) +
            '</td>' +
            '<td>' +
              '<div class="ts-branch-cell">' +
                '<div class="ts-branch-content">' +
                  '<div><button class="activity-link" type="button" data-open-kind="' + escapeHtml(r.entityKind) + '" data-open-id="' + r.entityId + '">#' + r.entityId + ' ' + escapeHtml(r.title) + '</button></div>' +
                  (!hideParent && r.parentLabel ? '<span class="parent-sub">' + escapeHtml(r.parentLabel) + '</span>' : '') +
                '</div>' +
              '</div>' +
            '</td>' +
            '<td class="col-state">' + escapeHtml(r.state === 'To Do (Abierto)' ? 'Abierto' : r.state) + '</td>' +
            dayCells +
            '<td class="num col-total">' + escapeHtml(fmtHours(r.rowTotalHours)) + '</td>' +
            '<td class="num col-total">' + escapeHtml(fmtHours(r.remainHours)) + '</td>' +
          '</tr>';
        };

        const renderVirtualGroupRow = (subKey, kind, badge, id, title, childCount, totalHrs, rails, isCollapsed) => {
          const hrsTag = totalHrs > 0 ? ' · ' + fmtHours(totalHrs) + 'h' : '';
          return '<tr class="ts-subgroup-row">' +
            '<td class="ts-rails-cell">' +
              renderRailsHtml(rails) +
              renderKindPill(kind, badge, { subKey, childCount, isCollapsed }) +
            '</td>' +
            '<td colspan="11">' +
              '<div class="ts-branch-cell">' +
                '<div class="ts-branch-content">' +
                  '<div><button class="activity-link" type="button" data-open-kind="' + escapeHtml(kind) + '" data-open-id="' + id + '">#' + id + ' ' + escapeHtml(title) + '</button>' +
                  (hrsTag ? '<span class="parent-sub">' + escapeHtml(hrsTag.trim()) + '</span>' : '') + '</div>' +
                '</div>' +
              '</div>' +
            '</td>' +
          '</tr>';
        };

        const renderStoryList = (rowsList, parentKey, baseRails, hideParentOnStory) => {
          if (!groupByStories) {
            return rowsList.map((r) => renderDataRow(r, baseRails, { hideParent: hideParentOnStory })).join('');
          }
          const storyMap = new Map();
          const directLeaves = [];
          const ordered = [
            ...rowsList.filter((r) => r.entityKind === 'UserStory'),
            ...rowsList.filter((r) => r.entityKind !== 'UserStory')
          ];
          for (const r of ordered) {
            if (r.entityKind === 'UserStory') {
              let node = storyMap.get(r.entityId);
              if (!node) {
                node = { id: r.entityId, title: r.title, row: r, children: [] };
                storyMap.set(r.entityId, node);
              } else {
                node.row = r;
                node.title = r.title;
              }
            } else if (r.parentKind === 'UserStory' && r.parentId) {
              let node = storyMap.get(r.parentId);
              if (!node) {
                node = { id: r.parentId, title: r.parentName || ('User Story #' + r.parentId), row: null, children: [] };
                storyMap.set(r.parentId, node);
              }
              node.children.push(r);
            } else {
              directLeaves.push(r);
            }
          }

          let out = '';
          const stories = Array.from(storyMap.values()).sort((a, b) => a.title.localeCompare(b.title, 'es', { sensitivity: 'base', numeric: true }));
          for (const st of stories) {
            const subKey = parentKey + '|us:' + st.id;
            const hasKids = st.children.length > 0;
            const isSubCollapsed = hasKids && collapsedSubGroups.has(subKey);
            if (st.row) {
              out += renderDataRow(st.row, baseRails, {
                subKey: hasKids ? subKey : null,
                isCollapsed: isSubCollapsed,
                childCount: st.children.length,
                hideParent: hideParentOnStory
              });
            } else {
              const sumH = st.children.reduce((acc, c) => acc + (c.rowTotalHours || 0), 0);
              out += renderVirtualGroupRow(subKey, 'UserStory', 'US', st.id, st.title, st.children.length, sumH, baseRails, isSubCollapsed);
            }
            if (!isSubCollapsed && hasKids) {
              const childRails = { project: baseRails.project, feature: baseRails.feature, us: true };
              out += st.children.map((c) => renderDataRow(c, childRails, { hideParent: true })).join('');
            }
          }
          out += directLeaves.map((r) => renderDataRow(r, baseRails, { hideParent: hideParentOnStory })).join('');
          return out;
        };

        rowsHtml = groups.map((grp) => {
          const isCollapsed = collapsedProjects.has(grp.projectName);
          const countLabel = grp.rows.length === 1 ? '1 actividad' : grp.rows.length + ' actividades';
          const hoursLabel = grp.totalHours > 0 ? ' · ' + fmtHours(grp.totalHours) + 'h' : '';
          const headerRow =
            '<tr class="project-group-row' + (isCollapsed ? ' collapsed' : '') + '" data-project-group="' + escapeHtml(grp.projectName) + '">' +
              '<td colspan="12">' +
                '<div class="project-group-inner">' +
                  '<span class="project-group-left">' +
                    chevronSvg() +
                    '<span class="project-group-name">' + escapeHtml(grp.projectName) + '</span>' +
                  '</span>' +
                  '<span class="project-group-meta">' + escapeHtml(countLabel + hoursLabel) + '</span>' +
                '</div>' +
              '</td>' +
            '</tr>';

          if (isCollapsed) {
            return headerRow;
          }

          const projKey = 'proj:' + grp.projectName;
          const projRails = { project: true, feature: false, us: false };
          if (!groupByFeatures) {
            return headerRow + renderStoryList(grp.rows, projKey, projRails, false);
          }

          const featureMap = new Map();
          const noFeatureRows = [];
          const orderedProjRows = [
            ...grp.rows.filter((r) => r.entityKind === 'Feature'),
            ...grp.rows.filter((r) => r.entityKind !== 'Feature')
          ];
          for (const r of orderedProjRows) {
            if (r.entityKind === 'Feature') {
              let fNode = featureMap.get(r.entityId);
              if (!fNode) {
                fNode = { id: r.entityId, title: r.title, row: r, children: [] };
                featureMap.set(r.entityId, fNode);
              } else {
                fNode.row = r;
                fNode.title = r.title;
              }
            } else if (r.featureId) {
              let fNode = featureMap.get(r.featureId);
              if (!fNode) {
                fNode = { id: r.featureId, title: r.featureName || ('Feature #' + r.featureId), row: null, children: [] };
                featureMap.set(r.featureId, fNode);
              }
              fNode.children.push(r);
            } else {
              noFeatureRows.push(r);
            }
          }

          let innerHtml = '';
          const features = Array.from(featureMap.values()).sort((a, b) => a.title.localeCompare(b.title, 'es', { sensitivity: 'base', numeric: true }));
          for (const fNode of features) {
            const fKey = projKey + '|feat:' + fNode.id;
            const hasKids = fNode.children.length > 0;
            const isFCollapsed = hasKids && collapsedSubGroups.has(fKey);
            if (fNode.row) {
              innerHtml += renderDataRow(fNode.row, projRails, {
                subKey: hasKids ? fKey : null,
                isCollapsed: isFCollapsed,
                childCount: fNode.children.length,
                hideParent: true
              });
            } else {
              const sumH = fNode.children.reduce((acc, c) => acc + (c.rowTotalHours || 0), 0);
              innerHtml += renderVirtualGroupRow(fKey, 'Feature', 'Feature', fNode.id, fNode.title, fNode.children.length, sumH, projRails, isFCollapsed);
            }
            if (!isFCollapsed && hasKids) {
              const featRails = { project: true, feature: true, us: false };
              innerHtml += renderStoryList(fNode.children, fKey, featRails, true);
            }
          }
          if (noFeatureRows.length > 0) {
            innerHtml += renderStoryList(noFeatureRows, projKey + '|nofeat', projRails, false);
          }

          return headerRow + innerHtml;
        }).join('');
      } else {
        rowsHtml = '<tr><td colspan="12" class="empty-state">No hay actividades ni horas registradas para los filtros seleccionados en esta semana.</td></tr>';
      }

      const totalDayCells = m.dailyTotals.map((t, idx) => {
        const d = m.days[idx];
        const cls = ['num', d.isToday ? 'day-today' : '', d.isWeekend ? 'day-weekend' : ''].filter(Boolean).join(' ');
        return '<td class="' + cls + '">' + escapeHtml(fmtHours(t)) + '</td>';
      }).join('');

      els.contentRoot.innerHTML =
        '<div class="table-scroll"><table>' +
          '<thead><tr>' +
            '<th>Tipo</th><th>Actividad</th><th class="col-state">Estado</th>' +
            dayHeaders +
            '<th class="num col-total">Total</th><th class="num col-total">Restante</th>' +
          '</tr></thead>' +
          '<tbody>' + rowsHtml + '</tbody>' +
          '<tfoot><tr>' +
            '<td colspan="3">Totales diarios</td>' +
            totalDayCells +
            '<td class="num col-total">' + escapeHtml(fmtHours(m.weeklyTotalHours)) + 'h</td>' +
            '<td class="num col-total">' + escapeHtml(fmtHours(m.totalRemainHours)) + 'h</td>' +
          '</tr></tfoot>' +
        '</table></div>';

      els.contentRoot.querySelectorAll('.project-group-row').forEach((row) => {
        row.addEventListener('click', () => {
          const proj = row.getAttribute('data-project-group');
          if (!proj) return;
          if (collapsedProjects.has(proj)) collapsedProjects.delete(proj);
          else collapsedProjects.add(proj);
          if (lastState) render(lastState);
        });
      });

      els.contentRoot.querySelectorAll('[data-sub-group]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const key = btn.getAttribute('data-sub-group');
          if (!key) return;
          if (collapsedSubGroups.has(key)) collapsedSubGroups.delete(key);
          else collapsedSubGroups.add(key);
          if (lastState) render(lastState);
        });
      });

      els.contentRoot.querySelectorAll('.activity-link').forEach((btn) => {
        btn.addEventListener('click', () => {
          vscode.postMessage({
            type: 'selectActivity',
            payload: {
              kind: btn.getAttribute('data-open-kind'),
              id: Number(btn.getAttribute('data-open-id'))
            }
          });
        });
      });

      els.contentRoot.querySelectorAll('button[data-add-time="1"]').forEach((btn) => {
        btn.addEventListener('click', () => {
          openAddTimeModal({
            entityId: Number(btn.getAttribute('data-entity-id')),
            title: btn.getAttribute('data-entity-title') || '',
            projectName: btn.getAttribute('data-project-name') || '',
            dateIso: btn.getAttribute('data-date-iso') || '',
            dateLabel: btn.getAttribute('data-date-label') || '',
            remainHours: btn.getAttribute('data-remain') || ''
          });
        });
      });
    }

    let isSubmittingTime = false;
    els.addTimeCloseBtn.addEventListener('click', closeAddTimeModal);
    els.addTimeCancelBtn.addEventListener('click', closeAddTimeModal);
    els.addTimeForm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!activeTimeTarget || isSubmittingTime) return;
      const spentHours = Number(els.spentHoursInput.value);
      if (!Number.isFinite(spentHours) || spentHours <= 0) {
        els.addTimeError.textContent = 'Ingresa un valor válido mayor a 0 en Spent (hours).';
        els.addTimeError.classList.remove('hidden');
        return;
      }
      const rawRemain = els.remainHoursInput.value.trim();
      const remainHours = rawRemain === '' ? undefined : Number(rawRemain);
      if (remainHours !== undefined && (!Number.isFinite(remainHours) || remainHours < 0)) {
        els.addTimeError.textContent = 'Remain (hours) debe ser mayor o igual a 0.';
        els.addTimeError.classList.remove('hidden');
        return;
      }

      isSubmittingTime = true;
      els.addTimeError.classList.add('hidden');
      els.addTimeSaveBtn.disabled = true;
      vscode.postMessage({
        type: 'submitAddTime',
        payload: {
          entityId: activeTimeTarget.entityId,
          dateIso: activeTimeTarget.dateIso,
          spentHours,
          remainHours,
          description: els.timeDescInput.value
        }
      });
    });

    window.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && !els.addTimeModal.classList.contains('hidden')) {
        closeAddTimeModal();
      }
    });

    els.prevWeekBtn.addEventListener('click', () => vscode.postMessage({ type: 'shiftWeek', payload: { deltaWeeks: -1 } }));
    els.nextWeekBtn.addEventListener('click', () => vscode.postMessage({ type: 'shiftWeek', payload: { deltaWeeks: 1 } }));
    els.toggleAllProjectsBtn.addEventListener('click', () => {
      const rows = lastState && lastState.model ? lastState.model.rows : [];
      const projectNames = collectProjectNames(rows);
      const allCollapsed = projectNames.length > 0 && projectNames.every((p) => collapsedProjects.has(p));
      collapsedProjects = allCollapsed ? new Set() : new Set(projectNames);
      if (lastState) render(lastState);
    });
    els.refreshBtn.addEventListener('click', () => vscode.postMessage({ type: 'refresh' }));

    window.addEventListener('message', (event) => {
      const msg = event.data;
      if (msg && msg.type === 'timesheetUpdate') {
        render(msg.payload);
      } else if (msg && msg.type === 'addTimeResult') {
        isSubmittingTime = false;
        els.addTimeSaveBtn.disabled = false;
        if (msg.payload && msg.payload.ok) {
          closeAddTimeModal();
        } else {
          els.addTimeError.textContent =
            (msg.payload && msg.payload.errorMessage) || 'No se pudo registrar el tiempo.';
          els.addTimeError.classList.remove('hidden');
        }
      }
    });

    vscode.postMessage({ type: 'ready' });
  </script>
</body>
</html>`;
}
