export interface SidebarHtmlOptions {
  readonly cspSource: string;
  readonly nonce: string;
}

/**
 * Construye el HTML del Sidebar `TP All in one - Unofficial for Targetprocess extension` con:
 * - Avatar circular del usuario (con fallback automático a `Vector.svg`)
 * - 3 pestañas principales: `Árbol completo` | `Hoja de tiempos` | `Asignaciones`
 * - Cabecera, pestañas y filtros fijos durante el scroll
 * - Vista compacta de `Hoja de tiempos` + botón `Tabla completa` en editor
 * - Acordeones por tipo en `Asignaciones → Asignadas`
 * - CSP estricta con `nonce` (cero atributos `style=""` inline).
 */
export function buildSidebarWebviewHtml(options: SidebarHtmlOptions): string {
  const { cspSource, nonce } = options;

  const EXPAND_MORE_SVG = `<svg class="select-chevron" width="12" height="12" viewBox="0 0 12 12" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M9.61295 4.08997L6.49599 7.20694L3.37903 4.08997C3.06572 3.77667 2.55962 3.77667 2.24631 4.08997C1.93301 4.40328 1.93301 4.90938 2.24631 5.22268L5.93365 8.91002C6.24695 9.22332 6.75306 9.22332 7.06636 8.91002L10.7537 5.22268C11.067 4.90938 11.067 4.40328 10.7537 4.08997C10.4404 3.7847 9.92625 3.77667 9.61295 4.08997V4.08997Z"/></svg>`;

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${cspSource} https: data:; style-src ${cspSource} 'nonce-${nonce}'; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>TP All in one - Unofficial for Targetprocess extension</title>
  <style nonce="${nonce}">
    :root {
      --tp-bg: var(--vscode-sideBar-background);
      --tp-card-bg: var(--vscode-editor-background);
      --tp-fg: var(--vscode-sideBar-foreground, var(--vscode-editor-foreground));
      --tp-muted: var(--vscode-descriptionForeground);
      --tp-border: var(--vscode-panel-border, rgba(160, 160, 180, 0.28));
      --tp-accent: var(--vscode-activityBarBadge-background, var(--vscode-focusBorder, var(--vscode-textLink-foreground, var(--vscode-button-background))));
      --tp-accent-fg: var(--vscode-activityBarBadge-foreground, var(--vscode-button-foreground, #ffffff));
      --tp-hover: var(--vscode-list-hoverBackground);
      --tp-input-bg: var(--vscode-input-background, transparent);
      --tp-input-fg: var(--vscode-input-foreground, var(--tp-fg));
      --tp-badge-bg: var(--vscode-badge-background, rgba(140, 140, 165, 0.25));
      --tp-badge-fg: var(--vscode-badge-foreground, var(--tp-fg));
      --tp-color-feature: #E4B007;
      --tp-color-us: #4DE407;
      --tp-color-task: #02FDFD;
      --tp-color-bug: #F14C4C;
      --tp-color-qa: #FF08D6;
    }

    * { box-sizing: border-box; }
    html, body {
      width: 100%;
      height: 100%;
      margin: 0;
      padding: 0;
      overflow: hidden;
    }

    body {
      padding: 12px 12px 0;
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size, 13px);
      color: var(--tp-fg);
      background: var(--tp-bg);
      display: flex;
      flex-direction: column;
      height: 100vh;
      overflow: hidden;
    }

    .hidden {
      display: none !important;
    }

    .auth-container {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
    }

    .fixed-header {
      display: flex;
      flex-direction: column;
      gap: 10px;
      flex-shrink: 0;
      width: 100%;
    }

    .tab-section {
      width: 100%;
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
    }

    .fixed-controls {
      display: flex;
      flex-direction: column;
      gap: 10px;
      flex-shrink: 0;
      width: 100%;
    }

    .scroll-body {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding-bottom: 16px;
      padding-right: 2px;
    }

    .welcome-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      width: 100%;
    }

    .welcome-left {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }

    .welcome-icon {
      width: 26px;
      height: 26px;
      color: var(--tp-accent);
      flex-shrink: 0;
    }

    .user-avatar {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      object-fit: cover;
      border: 1.5px solid var(--tp-accent);
      flex-shrink: 0;
    }

    .welcome-text {
      font-size: 14px;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .welcome-right {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }

    .info-tooltip-wrap {
      position: relative;
      display: inline-flex;
      align-items: center;
      flex-shrink: 0;
    }

    .info-icon-btn {
      background: transparent;
      border: none;
      color: var(--tp-muted);
      cursor: help;
      width: 26px;
      height: 26px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      opacity: 0.9;
      flex-shrink: 0;
    }

    .info-icon-btn:hover,
    .info-icon-btn:focus-visible {
      background: var(--tp-hover);
      color: var(--tp-accent);
      opacity: 1;
      outline: none;
    }

    .info-tooltip {
      position: absolute;
      top: calc(100% + 6px);
      right: -8px;
      width: 240px;
      padding: 8px 10px;
      border-radius: 8px;
      border: 1px solid color-mix(in srgb, var(--tp-accent) 45%, var(--tp-border));
      background: var(--tp-card-bg);
      color: var(--tp-fg);
      font-size: 11px;
      line-height: 1.45;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
      z-index: 40;
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
      transition: opacity 120ms ease, visibility 120ms ease;
    }

    .info-tooltip-wrap:hover .info-tooltip,
    .info-tooltip-wrap:focus-within .info-tooltip {
      opacity: 1;
      visibility: visible;
    }

    .tree-icon-btn {
      background: transparent;
      border: 1px solid transparent;
      color: var(--tp-muted);
      cursor: pointer;
      width: 26px;
      height: 26px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      opacity: 0.92;
      flex-shrink: 0;
    }

    .tree-icon-btn:hover {
      background: var(--tp-hover);
      color: var(--tp-accent);
      opacity: 1;
    }

    .tree-icon-btn.active {
      background: color-mix(in srgb, var(--tp-accent) 22%, transparent);
      border-color: color-mix(in srgb, var(--tp-accent) 65%, var(--tp-border));
      color: var(--tp-accent);
      opacity: 1;
    }

    .gear-btn {
      background: transparent;
      border: none;
      color: var(--tp-accent);
      cursor: pointer;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      opacity: 0.9;
      flex-shrink: 0;
    }

    .gear-btn:hover {
      background: var(--tp-hover);
      opacity: 1;
    }

    .notice-banner {
      width: 100%;
      padding: 8px 10px;
      border-radius: 8px;
      font-size: 12px;
      border: 1px solid var(--tp-border);
      background: var(--tp-card-bg);
      color: var(--vscode-errorForeground, #f48771);
    }

    /* Primary 4-tab segmented pill toggle: Tiempos | Asignaciones | Notificaciones | Dashboard */
    .primary-segment {
      display: flex;
      width: 100%;
      border: 1px solid color-mix(in srgb, var(--tp-accent) 60%, var(--tp-border));
      border-radius: 999px;
      overflow: hidden;
      background: transparent;
      flex-shrink: 0;
    }

    .primary-seg-btn {
      flex: 1 1 auto;
      background: transparent;
      color: var(--tp-fg);
      border: none;
      border-right: 1px solid color-mix(in srgb, var(--tp-accent) 30%, var(--tp-border));
      padding: 6px 5px;
      font-size: 10.5px;
      font-weight: 500;
      cursor: pointer;
      white-space: nowrap;
      transition: background 120ms ease;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 3px;
    }

    .notif-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-bottom: 10px;
    }

    .notif-group-heading {
      font-size: 11px;
      font-weight: 700;
      color: var(--tp-accent);
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 2px 2px 0;
    }

    .notif-group-body {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding-left: 8px;
      margin-left: 2px;
      border-left: 2px solid var(--tp-accent);
    }

    .notif-group-feature .notif-group-heading { color: var(--tp-color-feature); }
    .notif-group-feature .notif-group-body { border-left-color: var(--tp-color-feature); }

    .notif-group-userStory .notif-group-heading { color: var(--tp-color-us); }
    .notif-group-userStory .notif-group-body { border-left-color: var(--tp-color-us); }

    .notif-group-task .notif-group-heading { color: var(--tp-color-task); }
    .notif-group-task .notif-group-body { border-left-color: var(--tp-color-task); }

    .notif-group-qa .notif-group-heading { color: var(--tp-color-qa); }
    .notif-group-qa .notif-group-body { border-left-color: var(--tp-color-qa); }

    .notif-group-dailyReminder .notif-group-heading { color: var(--tp-accent); }
    .notif-group-dailyReminder .notif-group-body { border-left-color: var(--tp-accent); }

    .search-stage-row {
      display: grid;
      grid-template-columns: 2fr 1fr;
      gap: 6px;
      align-items: center;
      width: 100%;
    }

    .kind-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      height: 21px;
      padding: 0 8px;
      border-radius: 999px;
      border: 1.5px solid var(--tp-border);
      background: transparent;
      color: var(--tp-fg);
      font-family: inherit;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.25px;
      text-transform: uppercase;
      white-space: nowrap;
      flex-shrink: 0;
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
      background: color-mix(in srgb, var(--tp-color-feature) 12%, transparent);
    }

    .kind-pill-us {
      border-color: var(--tp-color-us);
      background: color-mix(in srgb, var(--tp-color-us) 12%, transparent);
    }

    .kind-pill-task {
      border-color: var(--tp-color-task);
      background: color-mix(in srgb, var(--tp-color-task) 12%, transparent);
    }

    .kind-pill-bug {
      border-color: var(--tp-color-bug);
      background: color-mix(in srgb, var(--tp-color-bug) 12%, transparent);
    }

    .kind-pill-qa {
      border-color: var(--tp-color-qa);
      background: color-mix(in srgb, var(--tp-color-qa) 12%, transparent);
    }

    .kind-pill-daily {
      border-color: var(--tp-accent);
      background: color-mix(in srgb, var(--tp-accent) 12%, transparent);
    }

    .kind-pill-icon {
      width: 11px;
      height: 11px;
      flex-shrink: 0;
    }

    .kind-pill-chevron {
      width: 12px;
      height: 12px;
      flex-shrink: 0;
      transition: transform 0.14s ease;
    }

    .kind-pill.collapsed .kind-pill-chevron {
      transform: rotate(-90deg);
    }

    .accordion-body.proj-scope-body {
      padding-left: 8px;
      margin-left: 4px;
      border-left: 2px solid var(--tp-accent);
    }

    .notif-badge-dot {
      font-size: 9px;
      font-weight: 700;
      padding: 1px 4px;
      border-radius: 999px;
      background: var(--vscode-notificationsErrorIcon-foreground, #f14c4c);
      color: #ffffff;
      line-height: 1.1;
    }

    .notif-header-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .notif-card {
      width: 100%;
      text-align: left;
      background: var(--tp-card-bg);
      color: var(--tp-fg);
      border: 1px solid var(--tp-border);
      border-radius: 10px;
      padding: 9px 11px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .notif-card.unread {
      border-color: color-mix(in srgb, var(--tp-accent) 75%, var(--tp-border));
      background: color-mix(in srgb, var(--tp-accent) 8%, var(--tp-card-bg));
    }

    .notif-card:hover {
      background: var(--tp-hover);
    }

    .notif-title-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 12px;
      font-weight: 600;
    }

    .notif-desc {
      font-size: 11px;
      color: var(--tp-muted);
      line-height: 1.4;
    }

    .dash-kpi-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }

    .dash-kpi-card {
      background: var(--tp-card-bg);
      border: 1px solid var(--tp-border);
      border-radius: 10px;
      padding: 8px 10px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .dash-kpi-label {
      font-size: 10px;
      color: var(--tp-muted);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .dash-kpi-val {
      font-size: 14px;
      font-weight: 700;
      color: var(--tp-accent);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .dash-card {
      background: var(--tp-card-bg);
      border: 1px solid var(--tp-border);
      border-radius: 10px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .dash-card-title {
      font-size: 12px;
      font-weight: 700;
      color: var(--tp-fg);
    }

    .dash-svg {
      width: 100%;
      height: auto;
      display: block;
    }

    .chart-bar-default {
      fill: var(--vscode-charts-blue, #3794ff);
    }

    .chart-bar-peak {
      fill: var(--tp-accent);
    }

    .chart-bar-task {
      fill: var(--vscode-charts-purple, #b180d7);
    }

    .chart-bar-feature {
      fill: var(--vscode-charts-green, #89d185);
    }

    .chart-bar-passed {
      fill: var(--vscode-charts-green, #89d185);
    }

    .chart-bar-failed {
      fill: var(--vscode-charts-red, #f14c4c);
    }

    .chart-bar-blocked {
      fill: var(--vscode-charts-orange, #cca700);
    }

    .chart-bar-notrun {
      fill: var(--tp-muted);
    }

    .qa-pills-row {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
      margin-top: 4px;
    }

    .qa-pill {
      font-size: 10.5px;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 999px;
      border: 1px solid var(--tp-border);
      background: var(--tp-bg);
    }

    .qa-pill-pass {
      color: var(--vscode-charts-green, #89d185);
      border-color: color-mix(in srgb, var(--vscode-charts-green, #89d185) 55%, var(--tp-border));
    }

    .qa-pill-fail {
      color: var(--vscode-charts-red, #f14c4c);
      border-color: color-mix(in srgb, var(--vscode-charts-red, #f14c4c) 55%, var(--tp-border));
    }

    .qa-pill-block {
      color: var(--vscode-charts-orange, #cca700);
      border-color: color-mix(in srgb, var(--vscode-charts-orange, #cca700) 55%, var(--tp-border));
    }

    .qa-pill-notrun {
      color: var(--tp-muted);
    }

    .qa-link-btn {
      background: transparent;
      border: none;
      padding: 0;
      color: var(--tp-accent);
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      text-align: left;
    }

    .qa-link-btn:hover {
      text-decoration: underline;
    }

    .qa-details-box {
      margin-top: 8px;
      padding-top: 8px;
      border-top: 1px solid var(--tp-border);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .qa-case-row {
      padding: 6px 8px;
      border-radius: 8px;
      background: var(--tp-bg);
      border: 1px solid var(--tp-border);
      display: flex;
      flex-direction: column;
      gap: 3px;
      font-size: 11px;
    }

    .qa-case-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
      font-weight: 600;
    }

    .qa-case-comment {
      color: var(--tp-muted);
      font-size: 11px;
      line-height: 1.4;
      word-break: break-word;
    }

    .chart-bar-track {
      fill: color-mix(in srgb, var(--tp-fg) 10%, transparent);
    }

    .chart-axis-text {
      fill: var(--tp-muted);
      font-size: 10px;
      font-family: var(--vscode-font-family);
    }

    .chart-val-text {
      fill: var(--tp-fg);
      font-size: 10px;
      font-weight: 600;
      font-family: var(--vscode-font-family);
    }

    .dash-hbar-item {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .dash-hbar-meta {
      display: flex;
      justify-content: space-between;
      gap: 6px;
      font-size: 11px;
    }

    .dash-hbar-label {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--tp-fg);
    }

    .dash-hbar-val {
      color: var(--tp-accent);
      font-weight: 600;
      flex-shrink: 0;
    }

    .dash-stage-row {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      padding: 3px 0;
      border-bottom: 1px solid var(--tp-border);
    }

    .dash-stage-row:last-child {
      border-bottom: none;
    }

    .primary-seg-btn:last-child {
      border-right: none;
    }

    .primary-seg-btn.active {
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      font-weight: 600;
    }

    .accent-divider {
      width: 100%;
      height: 1px;
      background: color-mix(in srgb, var(--tp-accent) 45%, var(--tp-border));
      border: none;
      margin: 0;
      flex-shrink: 0;
    }

    /* Tree search + collapse toggle row */
    .tree-search-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 6px;
      align-items: center;
      width: 100%;
    }

    .collapse-pill-btn {
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      border: none;
      border-radius: 999px;
      padding: 6px 11px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }

    .collapse-pill-btn:hover {
      filter: brightness(1.06);
    }

    /* Timesheet sidebar controls */
    .ts-header-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      width: 100%;
    }

    .ts-toolbar-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      width: 100%;
      flex-wrap: wrap;
    }

    .ts-export-group {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      min-width: 0;
    }

    .ts-month-wrap {
      width: auto;
      max-width: 158px;
    }

    .ts-month-select {
      appearance: none;
      -webkit-appearance: none;
      background: var(--tp-input-bg);
      color: var(--tp-input-fg);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 55%, var(--tp-border));
      border-radius: 999px;
      padding: 4px 30px 4px 12px;
      font-family: inherit;
      font-size: 11px;
      outline: none;
      cursor: pointer;
      max-width: 158px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .ts-month-wrap .select-chevron {
      right: 10px;
      width: 14px;
      height: 14px;
    }

    .ts-month-select:focus {
      border-color: var(--tp-accent);
    }

    .ts-month-select option {
      background: var(--tp-card-bg);
      color: var(--tp-fg);
    }

    .excel-icon-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      padding: 0;
      border: none;
      border-radius: 50%;
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      cursor: pointer;
      flex-shrink: 0;
    }

    .excel-icon-btn:hover {
      filter: brightness(1.08);
    }

    .excel-icon-btn svg {
      width: 16px;
      height: 16px;
    }

    .ts-week-label {
      font-size: 12px;
      font-weight: 600;
      text-align: left;
      flex: 1;
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .ts-days-strip {
      display: grid;
      grid-template-columns: auto repeat(7, minmax(0, 1fr)) auto;
      gap: 4px;
      width: 100%;
      align-items: stretch;
    }

    .ts-week-nav-btn {
      background: var(--tp-card-bg);
      color: var(--tp-fg);
      border: 1px solid var(--tp-border);
      border-radius: 8px;
      padding: 0 5px;
      min-width: 24px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .ts-week-nav-btn:hover {
      border-color: var(--tp-accent);
      color: var(--tp-accent);
    }

    .ts-week-nav-btn svg {
      width: 14px;
      height: 14px;
    }

    .activity-card.card-has-hours {
      background: color-mix(in srgb, var(--vscode-charts-green, var(--tp-accent)) 12%, var(--tp-card-bg));
      border-left: 3px solid var(--vscode-charts-green, var(--tp-accent));
    }

    .qa-bucket-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-bottom: 6px;
    }

    .qa-bucket-header {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 6px 10px;
      border-radius: 10px;
      border: 1px solid var(--tp-border);
      background: var(--tp-card-bg);
      color: var(--tp-fg);
      font-family: inherit;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
    }

    .qa-bucket-header.bucket-failed {
      border-left: 3px solid var(--vscode-charts-red, #f14c4c);
    }

    .qa-bucket-header.bucket-pending {
      border-left: 3px solid var(--vscode-charts-yellow, #cca700);
    }

    .qa-bucket-header.bucket-passed {
      border-left: 3px solid var(--vscode-charts-green, #3fb950);
    }

    .qa-bucket-header.collapsed .accordion-chevron {
      transform: rotate(-90deg);
    }

    .qa-bucket-body {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding-left: 6px;
    }

    .active-timer-banner {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 8px 10px;
      border-radius: 10px;
      border: 1px solid var(--tp-accent);
      background: color-mix(in srgb, var(--tp-accent) 12%, var(--tp-card-bg));
      margin-top: 2px;
    }

    .timer-banner-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }

    .timer-banner-info {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      flex: 1;
    }

    .timer-banner-icon {
      width: 15px;
      height: 15px;
      color: var(--tp-accent);
      flex-shrink: 0;
    }

    .timer-banner-title {
      font-size: 11px;
      font-weight: 600;
      color: var(--tp-fg);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .timer-banner-clock {
      font-size: 13px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      color: var(--tp-accent);
      flex-shrink: 0;
    }

    .timer-banner-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .timer-action-btn {
      height: 24px;
      padding: 0 9px;
      border-radius: 999px;
      border: 1px solid var(--tp-border);
      background: var(--tp-card-bg);
      color: var(--tp-fg);
      font-family: inherit;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
    }

    .timer-action-btn:hover {
      border-color: var(--tp-accent);
    }

    .timer-action-btn.primary {
      background: var(--tp-accent);
      border-color: var(--tp-accent);
      color: var(--tp-accent-fg);
    }

    .timer-confirm-box {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding-top: 6px;
      border-top: 1px solid var(--tp-border);
    }

    .timer-confirm-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
    }

    .timer-confirm-field {
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-size: 10px;
      color: var(--tp-muted);
    }

    .timer-confirm-input {
      width: 100%;
      height: 26px;
      padding: 0 8px;
      border-radius: 6px;
      border: 1px solid var(--tp-border);
      background: var(--tp-bg);
      color: var(--tp-fg);
      font-family: inherit;
      font-size: 11px;
      outline: none;
    }

    .timer-confirm-input:focus {
      border-color: var(--tp-accent);
    }

    .timer-confirm-error {
      font-size: 11px;
      color: var(--vscode-errorForeground, #f48771);
    }

    .task-timer-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      padding: 0;
      border-radius: 999px;
      border: 1.5px solid var(--tp-accent);
      background: color-mix(in srgb, var(--tp-accent) 18%, transparent);
      color: var(--tp-accent);
      cursor: pointer;
      flex-shrink: 0;
      transition: background 0.12s ease, color 0.12s ease;
    }

    .task-timer-btn:hover,
    .task-timer-btn.active {
      background: var(--tp-accent);
      border-color: var(--tp-accent);
      color: var(--tp-accent-fg);
    }

    .task-timer-btn svg {
      width: 14px;
      height: 14px;
    }

    .ts-quick-card-bottom {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-top: 2px;
    }

    .ts-day-cell {
      background: var(--tp-card-bg);
      color: var(--tp-fg);
      border: 1px solid var(--tp-border);
      border-radius: 8px;
      padding: 5px 2px;
      text-align: center;
      font-size: 10.5px;
      cursor: pointer;
      font-family: inherit;
    }

    .ts-day-cell:hover {
      border-color: color-mix(in srgb, var(--tp-accent) 70%, var(--tp-border));
      background: var(--tp-hover);
    }

    .ts-day-cell.today {
      border-color: var(--tp-accent);
    }

    .ts-day-cell.selected {
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      border-color: var(--tp-accent);
    }

    .ts-empty-center {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 10px;
      padding: 26px 12px 14px;
      min-height: 180px;
    }

    .ts-empty-icon {
      width: 42px;
      height: 42px;
      color: var(--tp-muted);
      opacity: 0.78;
    }

    .ts-empty-title {
      font-size: 13px;
      font-weight: 600;
      color: var(--tp-fg);
    }

    .ts-empty-subtitle {
      font-size: 11.5px;
      color: var(--tp-muted);
      max-width: 260px;
      line-height: 1.4;
    }

    .ts-quick-search-wrap {
      width: 100%;
      margin-top: 6px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      text-align: left;
    }

    .ts-quick-results {
      display: flex;
      flex-direction: column;
      gap: 6px;
      width: 100%;
    }

    .ts-day-cell.selected .ts-day-name {
      color: var(--tp-accent-fg);
      opacity: 0.9;
    }

    .ts-day-name {
      display: block;
      color: var(--tp-muted);
      font-size: 9px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .ts-day-hours {
      display: block;
      font-weight: 700;
      margin-top: 2px;
    }

    .ts-fixed-footer {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 11.5px;
      color: var(--tp-muted);
      padding: 8px 4px 2px;
      margin-top: 6px;
      border-top: 1px solid color-mix(in srgb, var(--tp-accent) 45%, var(--tp-border));
      background: var(--tp-bg);
    }

    .ts-summary-strong {
      color: var(--tp-accent);
      font-weight: 700;
    }

    .ts-card-meta {
      display: flex;
      flex-direction: column;
      gap: 2px;
      margin-top: 6px;
    }

    .ts-card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-width: 0;
    }

    .ts-card-header-left,
    .ts-card-header-right {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }

    .ts-task-title {
      font-size: 13px;
      font-weight: 700;
      line-height: 1.3;
      color: var(--vscode-editor-foreground, var(--tp-fg));
      margin-top: 4px;
      word-break: break-word;
    }

    .ts-card-submeta {
      font-size: 11px;
      color: var(--tp-muted);
      opacity: 0.78;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .ts-card-hours {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 6px;
      font-size: 10.5px;
      color: var(--tp-muted);
      padding-top: 2px;
      border-top: 1px solid color-mix(in srgb, var(--tp-border) 60%, transparent);
    }

    .ts-hours-highlight {
      color: var(--tp-accent);
      font-weight: 700;
    }

    .ts-day-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }

    .ts-chip {
      font-size: 10px;
      padding: 2px 6px;
      border-radius: 6px;
      border: 1px solid color-mix(in srgb, var(--tp-accent) 45%, var(--tp-border));
      color: var(--tp-fg);
    }

    /* Nested 5-tab pill bar: Asignadas | Todas | Bugs | Tasks | Features */
    .nested-segment {
      width: 100%;
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      border: 1px solid color-mix(in srgb, var(--tp-accent) 55%, var(--tp-border));
      border-radius: 999px;
      overflow: hidden;
      background: transparent;
      flex-shrink: 0;
    }

    .nested-seg-btn {
      background: transparent;
      color: var(--tp-fg);
      border: none;
      border-right: 1px solid color-mix(in srgb, var(--tp-accent) 30%, var(--tp-border));
      padding: 6px 4px;
      font-size: 11px;
      font-weight: 500;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .nested-seg-btn:last-child {
      border-right: none;
    }

    .nested-seg-btn.active {
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      font-weight: 600;
    }

    /* Pill inputs & custom selects with expand_more.svg */
    .pill-input {
      width: 100%;
      min-width: 0;
      background: var(--tp-input-bg);
      color: var(--tp-input-fg);
      border: 1px solid color-mix(in srgb, var(--tp-fg) 38%, transparent);
      border-radius: 999px;
      padding: 6px 12px;
      font-size: 12px;
      outline: none;
    }

    .pill-input:focus {
      border-color: var(--tp-accent);
    }

    .select-wrap {
      position: relative;
      width: 100%;
      min-width: 0;
      display: flex;
      align-items: center;
    }

    .pill-select {
      width: 100%;
      min-width: 0;
      appearance: none;
      -webkit-appearance: none;
      background: var(--tp-input-bg);
      color: var(--tp-input-fg);
      border: 1px solid color-mix(in srgb, var(--tp-fg) 38%, transparent);
      border-radius: 999px;
      padding: 6px 34px 6px 12px;
      font-size: 12px;
      outline: none;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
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

    input[type="search"]::-webkit-search-cancel-button {
      -webkit-appearance: none;
      appearance: none;
    }

    .ts-quick-input-box {
      position: relative;
      display: flex;
      align-items: center;
      width: 100%;
    }

    .ts-quick-input-box .pill-input {
      padding-right: 32px;
    }

    .ts-quick-clear-btn {
      position: absolute;
      right: 6px;
      width: 22px;
      height: 22px;
      border: none;
      border-radius: 50%;
      background: transparent;
      color: var(--tp-accent);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
    }

    .ts-quick-clear-btn:hover {
      background: var(--tp-hover);
    }

    .ts-quick-clear-icon {
      width: 14px;
      height: 14px;
    }

    .pill-select:focus {
      border-color: var(--tp-accent);
    }

    .pill-select option {
      background: var(--tp-card-bg);
      color: var(--tp-fg);
    }

    .select-chevron {
      position: absolute;
      right: 12px;
      pointer-events: none;
      color: var(--tp-accent);
      opacity: 0.95;
    }

    .filters-stack {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .filter-row-2 {
      width: 100%;
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
      gap: 6px;
      align-items: center;
    }

    .clear-pill-btn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      border: none;
      border-radius: 999px;
      padding: 6px 12px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }

    .pill-btn-icon {
      width: 14px;
      height: 14px;
      flex-shrink: 0;
    }

    .clear-pill-btn:hover {
      filter: brightness(1.06);
    }

    /* Stage pills */
    .stages-wrap {
      width: 100%;
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: 6px;
    }

    .stage-pill {
      background: transparent;
      color: var(--tp-fg);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 55%, var(--tp-border));
      border-radius: 999px;
      padding: 4px 10px;
      font-size: 11px;
      line-height: 1.3;
      cursor: pointer;
      white-space: nowrap;
    }

    .stage-pill.active {
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      border-color: transparent;
      font-weight: 600;
    }

    /* Accordion groups for Asignaciones -> Asignadas */
    .accordion-group {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 10px;
    }

    .accordion-header {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 7px 12px;
      border-radius: 8px;
      border: 1px solid color-mix(in srgb, var(--tp-accent) 40%, var(--tp-border));
      background: color-mix(in srgb, var(--tp-card-bg) 75%, transparent);
      color: var(--tp-fg);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }

    .accordion-header:hover {
      background: var(--tp-hover);
    }

    .accordion-chevron {
      width: 12px;
      height: 12px;
      color: var(--tp-accent);
      transition: transform 140ms ease;
    }

    .accordion-header.collapsed .accordion-chevron {
      transform: rotate(-90deg);
    }

    .accordion-body {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    /* Hierarchical tree inside Asignaciones */
    .assign-tree-children {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding-left: 10px;
      margin-left: 6px;
      border-left: 2px solid color-mix(in srgb, var(--tp-accent) 45%, var(--tp-border));
    }

    .assign-tree-children.children-feature {
      border-left-color: var(--tp-color-feature);
    }

    .assign-tree-children.children-us {
      border-left-color: var(--tp-color-us);
    }

    .assign-tree-node {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .assign-tree-branch-header {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 6px 8px;
      border-radius: 8px;
      border: 1px solid color-mix(in srgb, var(--tp-fg) 20%, transparent);
      background: var(--tp-card-bg);
      color: var(--tp-fg);
      font-size: 11.5px;
      min-width: 0;
    }

    .assign-tree-branch-header:hover {
      background: var(--tp-hover);
      border-color: color-mix(in srgb, var(--tp-accent) 60%, var(--tp-border));
    }

    .assign-tree-branch-header.selected {
      border-color: var(--tp-accent);
      background: color-mix(in srgb, var(--tp-accent) 10%, var(--tp-card-bg));
    }

    .assign-tree-toggle {
      background: transparent;
      border: none;
      color: var(--tp-accent);
      padding: 2px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      border-radius: 4px;
    }

    .assign-tree-toggle:hover {
      background: var(--tp-hover);
    }

    .assign-tree-toggle.collapsed .accordion-chevron {
      transform: rotate(-90deg);
    }

    .assign-tree-main {
      flex: 1;
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 5px;
      background: transparent;
      border: none;
      color: inherit;
      font: inherit;
      text-align: left;
      padding: 0;
      cursor: pointer;
    }

    .assign-tree-title {
      flex: 1;
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-weight: 600;
    }

    .assign-tree-count {
      font-size: 10px;
      color: var(--tp-muted);
      flex-shrink: 0;
    }

    /* Compact tree rows */
    .tree-list {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 1px;
    }

    .tree-row {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 4px 6px;
      border-radius: 4px;
      cursor: pointer;
      font-size: 12px;
      min-width: 0;
    }

    .tree-row.depth-0 { padding-left: 4px; }
    .tree-row.depth-1 { padding-left: 18px; }
    .tree-row.depth-2 { padding-left: 32px; }
    .tree-row.depth-3 { padding-left: 46px; }
    .tree-row.depth-4 { padding-left: 60px; }
    .tree-row.depth-5 { padding-left: 74px; }

    .tree-row:hover { background: var(--tp-hover); }
    .tree-row.selected {
      background: var(--tp-hover);
      outline: 1px solid color-mix(in srgb, var(--tp-accent) 60%, transparent);
    }

    .tree-chevron {
      width: 14px;
      height: 14px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--tp-muted);
      flex-shrink: 0;
      user-select: none;
    }

    .tree-chevron-svg {
      width: 14px;
      height: 14px;
      transition: transform 120ms ease;
    }

    .tree-chevron-svg.collapsed {
      transform: rotate(-90deg);
    }

    .tree-icon {
      width: 14px;
      height: 14px;
      color: var(--tp-accent);
      flex-shrink: 0;
    }

    .tree-text {
      flex: 1;
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .tree-id {
      font-weight: 600;
      margin-right: 4px;
    }

    .tree-meta {
      color: var(--tp-muted);
      margin-left: 5px;
      font-size: 11px;
    }

    /* Compact activity cards */
    .cards-list {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .activity-card {
      width: 100%;
      min-width: 0;
      background: var(--tp-card-bg);
      border: 1px solid color-mix(in srgb, var(--tp-fg) 22%, transparent);
      border-radius: 10px;
      padding: 10px 12px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .activity-card:hover {
      border-color: color-mix(in srgb, var(--tp-accent) 70%, transparent);
    }

    .activity-card.selected {
      border-color: var(--tp-accent);
    }

    .card-top {
      display: flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
    }

    .card-id {
      font-size: 11px;
      font-weight: 600;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .type-pill {
      font-size: 10px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      background: var(--tp-badge-bg);
      color: var(--tp-badge-fg);
      white-space: nowrap;
      flex-shrink: 0;
    }

    .card-title {
      flex: 1;
      min-width: 0;
      font-size: 11.5px;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .stage-badge {
      font-size: 10px;
      font-weight: 600;
      padding: 2px 9px;
      border-radius: 999px;
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      white-space: nowrap;
      flex-shrink: 0;
    }

    .card-parent {
      font-size: 11px;
      color: var(--tp-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .card-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 10.5px;
      color: var(--tp-muted);
    }

    .empty-state {
      width: 100%;
      padding: 24px 10px;
      text-align: center;
      color: var(--tp-muted);
      font-size: 12px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
    }

    .cta-btn {
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      border: none;
      border-radius: 999px;
      padding: 7px 16px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <div id="unconfiguredBox" class="empty-state hidden">
    <div>No hay una conexión configurada con Targetprocess.</div>
    <button id="configureCtaBtn" class="cta-btn" type="button">TP: Configurar Conexión</button>
  </div>

  <div id="authenticatedBox" class="auth-container hidden">
    <div class="fixed-header">
      <header class="welcome-row">
        <div class="welcome-left">
          <img id="userAvatarImg" class="user-avatar hidden" alt="Avatar de usuario" />
          <svg id="userAvatarFallback" class="welcome-icon" width="30" height="30" viewBox="0 0 30 30" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M14.9875 2.5C8.0875 2.5 2.5 8.1 2.5 15C2.5 21.9 8.0875 27.5 14.9875 27.5C21.9 27.5 27.5 21.9 27.5 15C27.5 8.1 21.9 2.5 14.9875 2.5ZM15 25C9.475 25 5 20.525 5 15C5 9.475 9.475 5 15 5C20.525 5 25 9.475 25 15C25 20.525 20.525 25 15 25ZM19.375 13.75C20.4125 13.75 21.25 12.9125 21.25 11.875C21.25 10.8375 20.4125 10 19.375 10C18.3375 10 17.5 10.8375 17.5 11.875C17.5 12.9125 18.3375 13.75 19.375 13.75ZM10.625 13.75C11.6625 13.75 12.5 12.9125 12.5 11.875C12.5 10.8375 11.6625 10 10.625 10C9.5875 10 8.75 10.8375 8.75 11.875C8.75 12.9125 9.5875 13.75 10.625 13.75ZM15 21.875C17.5375 21.875 19.75 20.4875 20.9375 18.4375C21.175 18.025 20.875 17.5 20.3875 17.5H9.6125C9.1375 17.5 8.825 18.025 9.0625 18.4375C10.25 20.4875 12.4625 21.875 15 21.875Z"/>
          </svg>
          <span id="welcomeText" class="welcome-text">Bienvenid@</span>
        </div>
        <div class="welcome-right">
          <span class="info-tooltip-wrap">
            <button id="modeInfoBtn" class="info-icon-btn" type="button" title="El MCP y sus skills (/tp-*) son solo lectura (GET). Dentro de la extensión sí puedes agregar horas y comentarios manualmente." aria-label="Información sobre modo solo lectura del MCP y escritura manual en la extensión" aria-describedby="modeInfoTooltip">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/>
              </svg>
            </button>
            <span id="modeInfoTooltip" class="info-tooltip" role="tooltip">El servidor MCP y sus skills (<code>/tp-*</code>) son estrictamente de solo lectura (GET), pero dentro de esta extensión sí puedes agregar horas y publicar comentarios manualmente.</span>
          </span>
          <button id="tabTree" class="tree-icon-btn" type="button" title="Abrir Árbol completo" aria-label="Árbol completo">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2L6 10h3.5L5 17h5v5h4v-5h5l-4.5-7H18L12 2z"/>
            </svg>
          </button>
          <button id="tabQaTests" class="tree-icon-btn" type="button" title="Mis Test Plans (Pruebas QA)" aria-label="Mis Test Plans QA">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M20 8h-2.81c-.45-.78-1.07-1.45-1.82-1.96L17 4.41 15.59 3l-2.17 2.17C12.96 5.06 12.49 5 12 5s-.96.06-1.41.17L8.41 3 7 4.41l1.62 1.63C7.88 6.55 7.26 7.22 6.81 8H4v2h2.09c-.05.33-.09.66-.09 1v1H4v2h2v1c0 .34.04.67.09 1H4v2h2.81c1.04 1.79 2.97 3 5.19 3s4.15-1.21 5.19-3H20v-2h-2.09c.05-.33.09-.66.09-1v-1h2v-2h-2v-1c0-.34-.04-.67-.09-1H20V8zm-6 8h-4v-2h4v2zm0-4h-4v-2h4v2z"/>
            </svg>
          </button>
          <button id="gearBtn" class="gear-btn" type="button" title="Opciones de Targetprocess" aria-label="Opciones">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M14.5725 9.735C14.6025 9.495 14.625 9.255 14.625 9C14.625 8.745 14.6025 8.505 14.5725 8.265L16.155 7.0275C16.2975 6.915 16.335 6.7125 16.245 6.5475L14.745 3.9525C14.655 3.7875 14.4525 3.7275 14.2875 3.7875L12.42 4.5375C12.03 4.2375 11.61 3.99 11.1525 3.8025L10.8675 1.815C10.845 1.635 10.6875 1.5 10.5 1.5H7.5C7.3125 1.5 7.155 1.635 7.1325 1.815L6.8475 3.8025C6.39 3.99 5.97 4.245 5.58 4.5375L3.7125 3.7875C3.54 3.72 3.345 3.7875 3.255 3.9525L1.755 6.5475C1.6575 6.7125 1.7025 6.915 1.845 7.0275L3.4275 8.265C3.3975 8.505 3.375 8.7525 3.375 9C3.375 9.2475 3.3975 9.495 3.4275 9.735L1.845 10.9725C1.7025 11.085 1.665 11.2875 1.755 11.4525L3.255 14.0475C3.345 14.2125 3.5475 14.2725 3.7125 14.2125L5.58 13.4625C5.97 13.7625 6.39 14.01 6.8475 14.1975L7.1325 16.185C7.155 16.365 7.3125 16.5 7.5 16.5H10.5C10.6875 16.5 10.845 16.365 10.8675 16.185L11.1525 14.1975C11.61 14.01 12.03 13.755 12.42 13.4625L14.2875 14.2125C14.46 14.28 14.655 14.2125 14.745 14.0475L16.245 11.4525C16.335 11.2875 16.2975 11.085 16.155 10.9725L14.5725 9.735V9.735ZM9 11.625C7.5525 11.625 6.375 10.4475 6.375 9C6.375 7.5525 7.5525 6.375 9 6.375C10.4475 6.375 11.625 7.5525 11.625 9C11.625 10.4475 10.4475 11.625 9 11.625Z"/>
            </svg>
          </button>
        </div>
      </header>

      <div id="noticeBanner" class="notice-banner hidden"></div>

      <div class="primary-segment" role="tablist" aria-label="Modo de vista">
        <button id="tabTimesheet" class="primary-seg-btn" type="button" role="tab" title="Hoja de tiempos">Tiempos</button>
        <button id="tabAssignments" class="primary-seg-btn" type="button" role="tab" title="Asignaciones">Asignaciones</button>
        <button id="tabNotifications" class="primary-seg-btn" type="button" role="tab" title="Notificaciones"><span>Notificaciones</span><span id="notifTabCount" class="notif-badge-dot hidden">0</span></button>
        <button id="tabDashboard" class="primary-seg-btn" type="button" role="tab" title="Dashboard">Dashboard</button>
      </div>

      <div id="activeTimerBanner" class="active-timer-banner hidden" aria-live="polite"></div>
    </div>

    <!-- TAB 1: Árbol completo -->
    <section id="treeSection" class="tab-section">
      <div class="fixed-controls">
        <div class="tree-search-row">
          <input id="treeSearchInput" class="pill-input" type="search" placeholder="Buscar" />
          <button id="treeCollapseBtn" class="clear-pill-btn" type="button">
            <svg class="pill-btn-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7.41 18.59L8.83 20 12 16.83 15.17 20l1.41-1.41L12 14l-4.59 4.59zm9.18-13.18L15.17 4 12 7.17 8.83 4 7.41 5.41 12 10l4.59-4.59z"/></svg>
            <span>Colapsar todo</span>
          </button>
        </div>
      </div>
      <div class="scroll-body">
        <div id="treeList" class="tree-list"></div>
      </div>
    </section>

    <!-- TAB 2: Hoja de tiempos -->
    <section id="timesheetSection" class="tab-section hidden">
      <div class="fixed-controls">
        <hr class="accent-divider" />
        <div class="ts-header-row">
          <span id="tsWeekLabel" class="ts-week-label">—</span>
        </div>
        <div class="ts-toolbar-row">
          <button id="openFullTimesheetBtn" class="clear-pill-btn" type="button">
            <svg class="pill-btn-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M10 10.02h5V21h-5zM17 21h3c1.1 0 2-.9 2-2v-9h-5v11zm3-18H5c-1.1 0-2 .9-2 2v3h19V5c0-1.1-.9-2-2-2zM3 19c0 1.1.9 2 2 2h3V10H3v9z"/></svg>
            <span>Tabla completa</span>
          </button>
          <div class="ts-export-group">
            <div class="select-wrap ts-month-wrap">
              <select id="tsExportMonthSelect" class="ts-month-select" aria-label="Seleccionar mes para exportar reporte Excel" title="Seleccionar mes a exportar"></select>
              ${EXPAND_MORE_SVG}
            </div>
            <button id="tsExportExcelBtn" class="excel-icon-btn" type="button" title="Exportar reporte mensual a Excel (.xlsx)" aria-label="Exportar reporte mensual a Excel">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm1.8 18h-1.9l-1.9-3.2L10.1 20H8.2l2.8-4.5L8.4 11h1.9l1.7 3 1.7-3h1.9l-2.6 4.5 2.8 4.5zM13 9V3.5L18.5 9H13z"/></svg>
            </button>
          </div>
        </div>

        <div id="tsDaysStrip" class="ts-days-strip" role="tablist" aria-label="Filtrar por día"></div>
        <div class="select-wrap">
          <select id="tsSidebarStageSelect" class="pill-select" aria-label="Filtrar tiempos por estado">
            <option value="ALL">Estado: Todos</option>
            <option value="Abierto">Abierto</option>
            <option value="Planeado">Planeado</option>
            <option value="En progreso">En progreso</option>
            <option value="En Pruebas">En Pruebas</option>
            <option value="Terminado">Terminado</option>
          </select>
          ${EXPAND_MORE_SVG}
        </div>
      </div>

      <div class="scroll-body">
        <div id="tsCardsList" class="cards-list"></div>
      </div>

      <footer id="tsSummaryBar" class="ts-fixed-footer"></footer>
    </section>

    <!-- TAB 3: Asignaciones -->
    <section id="assignmentsSection" class="tab-section hidden">
      <div class="fixed-controls">
        <hr class="accent-divider" />
        <div id="nestedTabs" class="nested-segment" role="tablist"></div>

        <div class="filters-stack">
          <div class="select-wrap">
            <select id="projectSelect" class="pill-select" aria-label="Proyecto">
              <option value="ALL">Proyecto</option>
            </select>
            ${EXPAND_MORE_SVG}
          </div>

          <div class="filter-row-2">
            <div class="select-wrap">
              <select id="teamSelect" class="pill-select" aria-label="Equipo / Área">
                <option value="ALL">Equipo / Área</option>
              </select>
              ${EXPAND_MORE_SVG}
            </div>
            <div class="select-wrap">
              <select id="userSelect" class="pill-select" aria-label="Usuario">
                <option value="ALL">Usuario</option>
              </select>
              ${EXPAND_MORE_SVG}
            </div>
            <button id="clearFiltersBtn" class="clear-pill-btn" type="button">
              <svg class="pill-btn-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.79 5.61C20.3 4.95 19.83 4 19 4H6.83l7.97 7.97 4.99-6.36zM2.81 2.81L1.39 4.22 10 13v6c0 .55.45 1 1 1h2c.55 0 1-.45 1-1v-2.17l5.78 5.78 1.41-1.41L2.81 2.81z"/></svg>
              <span>Limpiar filtros</span>
            </button>
          </div>

          <div class="search-stage-row">
            <input id="textSearchInput" class="pill-input" type="search" placeholder="Buscar" />
            <div class="select-wrap">
              <select id="stageFilterSelect" class="pill-select" aria-label="Filtrar por etapa">
                <option value="Todas">Todas</option>
              </select>
              ${EXPAND_MORE_SVG}
            </div>
          </div>
        </div>
      </div>

      <div class="scroll-body">
        <div id="cardsList" class="cards-list"></div>
      </div>
    </section>

    <!-- TAB 4: Notificaciones -->
    <section id="notificationsSection" class="tab-section hidden">
      <div class="fixed-controls">
        <hr class="accent-divider" />
        <div class="notif-header-row">
          <span class="ts-week-label">Notificaciones inteligentes</span>
          <button id="markAllReadBtn" class="clear-pill-btn" type="button">Marcar todo leído</button>
        </div>
      </div>
      <div class="scroll-body">
        <div id="notificationsList" class="cards-list"></div>
      </div>
    </section>

    <!-- TAB 5: Dashboard -->
    <section id="dashboardSection" class="tab-section hidden">
      <div class="fixed-controls">
        <hr class="accent-divider" />
        <div class="notif-header-row">
          <span class="ts-week-label">Dashboard de horas y avance</span>
        </div>
      </div>
      <div class="scroll-body">
        <div id="dashboardRoot" class="cards-list"></div>
      </div>
    </section>

    <!-- VISTA QA: Mis Test Plans -->
    <section id="qaSection" class="tab-section hidden">
      <div class="fixed-controls">
        <hr class="accent-divider" />
        <div class="notif-header-row">
          <span class="ts-week-label">Mis Test Plans (QA)</span>
        </div>
        <div class="tree-search-row">
          <input id="qaSearchInput" class="pill-input" type="search" placeholder="Buscar Test Plan..." />
          <div class="select-wrap">
            <select id="qaStatusFilter" class="pill-select" aria-label="Filtrar Test Plans">
              <option value="ALL">Todos</option>
              <option value="FAILED">Con fallos</option>
              <option value="PROCESS">En proceso</option>
              <option value="PASSED">Aprobados</option>
            </select>
            ${EXPAND_MORE_SVG}
          </div>
        </div>
      </div>
      <div class="scroll-body">
        <div id="qaPlansList" class="cards-list"></div>
      </div>
    </section>
  </div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();

    let collapsedKeys = new Set();
    let expandedAccordions = new Set();
    let expandedQaPlanIds = new Set();
    let expandedQaProjects = new Set();
    let collapsedQaBuckets = new Set();
    let timerStopConfirmOpen = false;
    let timerStopError = '';
    let timerStopSaving = false;
    let timerTickHandle = null;
    let qaSearchText = '';
    let qaStatusFilter = 'ALL';
    let selectedTimesheetDayIdx = null;
    let hasInitializedTodayDay = false;
    let selectedTimesheetStage = 'ALL';
    let tsQuickAddSearch = '';
    let state = {
      authenticated: false,
      loading: false,
      user: null,
      mainTab: 'TIMESHEET',
      treeNodes: [],
      treeSearch: '',
      timesheet: null,
      timesheetKinds: ['Task', 'UserStory', 'Bug'],
      timesheetSearchTasks: [],
      exportMonths: [],
      nestedViews: [],
      selectedViewId: null,
      errorMessage: null,
      catalogs: { projects: [], teams: [], users: [] },
      filter: { projectId: 'ALL', teamId: 'ALL', userId: 'ALL', searchText: '', stageKey: 'Todas' },
      stageTabs: [],
      visibleItems: [],
      totalLoaded: 0,
      selectedItemKey: null,
      notifications: [],
      unreadNotifications: 0,
      dashboard: null,
      qaTestPlans: [],
      qaLoaded: false
    };

    const els = {
      unconfiguredBox: document.getElementById('unconfiguredBox'),
      authenticatedBox: document.getElementById('authenticatedBox'),
      configureCtaBtn: document.getElementById('configureCtaBtn'),
      userAvatarImg: document.getElementById('userAvatarImg'),
      userAvatarFallback: document.getElementById('userAvatarFallback'),
      welcomeText: document.getElementById('welcomeText'),
      gearBtn: document.getElementById('gearBtn'),
      noticeBanner: document.getElementById('noticeBanner'),
      activeTimerBanner: document.getElementById('activeTimerBanner'),
      tabTree: document.getElementById('tabTree'),
      tabQaTests: document.getElementById('tabQaTests'),
      tabTimesheet: document.getElementById('tabTimesheet'),
      tabAssignments: document.getElementById('tabAssignments'),
      tabNotifications: document.getElementById('tabNotifications'),
      notifTabCount: document.getElementById('notifTabCount'),
      tabDashboard: document.getElementById('tabDashboard'),
      treeSection: document.getElementById('treeSection'),
      qaSection: document.getElementById('qaSection'),
      qaSearchInput: document.getElementById('qaSearchInput'),
      qaStatusFilter: document.getElementById('qaStatusFilter'),
      qaPlansList: document.getElementById('qaPlansList'),
      timesheetSection: document.getElementById('timesheetSection'),
      assignmentsSection: document.getElementById('assignmentsSection'),
      notificationsSection: document.getElementById('notificationsSection'),
      dashboardSection: document.getElementById('dashboardSection'),
      markAllReadBtn: document.getElementById('markAllReadBtn'),
      notificationsList: document.getElementById('notificationsList'),
      dashboardRoot: document.getElementById('dashboardRoot'),
      treeSearchInput: document.getElementById('treeSearchInput'),
      treeCollapseBtn: document.getElementById('treeCollapseBtn'),
      treeList: document.getElementById('treeList'),
      tsWeekLabel: document.getElementById('tsWeekLabel'),
      openFullTimesheetBtn: document.getElementById('openFullTimesheetBtn'),
      tsExportMonthSelect: document.getElementById('tsExportMonthSelect'),
      tsExportExcelBtn: document.getElementById('tsExportExcelBtn'),
      tsDaysStrip: document.getElementById('tsDaysStrip'),
      tsSidebarStageSelect: document.getElementById('tsSidebarStageSelect'),
      tsSummaryBar: document.getElementById('tsSummaryBar'),
      tsCardsList: document.getElementById('tsCardsList'),
      nestedTabs: document.getElementById('nestedTabs'),
      projectSelect: document.getElementById('projectSelect'),
      teamSelect: document.getElementById('teamSelect'),
      userSelect: document.getElementById('userSelect'),
      clearFiltersBtn: document.getElementById('clearFiltersBtn'),
      textSearchInput: document.getElementById('textSearchInput'),
      stageFilterSelect: document.getElementById('stageFilterSelect'),
      cardsList: document.getElementById('cardsList')
    };

    function escapeHtml(text) {
      return String(text ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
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

    function toggleCollapseAllTree() {
      const parentKeys = collectParentKeys(state.treeNodes, []);
      const allCollapsed = parentKeys.length > 0 && parentKeys.every((k) => collapsedKeys.has(k));
      collapsedKeys = allCollapsed ? new Set() : new Set(parentKeys);
      renderTree();
    }

    function fmtHours(h) {
      if (typeof h !== 'number' || !Number.isFinite(h) || h <= 0) return '-';
      return Number.isInteger(h) ? h + 'h' : Number(h.toFixed(1)) + 'h';
    }

    function formatProgressCard(progress) {
      if (!progress) return '';
      const hoursPart =
        typeof progress.timeSpentHours === 'number' && typeof progress.effortHours === 'number' && progress.effortHours > 0
          ? progress.timeSpentHours + 'h / ' + progress.effortHours + 'h'
          : typeof progress.timeSpentHours === 'number'
            ? progress.timeSpentHours + 'h'
            : '';
      const pctPart = typeof progress.progressPercent === 'number' ? progress.progressPercent + '%' : '';
      return [hoursPart, pctPart].filter(Boolean).join(' - ');
    }

    function formatProgressTree(progress) {
      if (!progress) return '';
      const parts = [];
      if (typeof progress.timeSpentHours === 'number' && typeof progress.effortHours === 'number' && progress.effortHours > 0) {
        parts.push(progress.timeSpentHours + 'h / ' + progress.effortHours + 'h');
      } else if (typeof progress.timeSpentHours === 'number' && typeof progress.timeRemainHours === 'number') {
        parts.push(progress.timeSpentHours + 'h (rest. ' + progress.timeRemainHours + 'h)');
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

    function displayStageLabel(stageKey) {
      return stageKey === 'To Do (Abierto)' ? 'Abierto' : stageKey;
    }

    const ICON_UNFOLD_LESS = '<svg class="pill-btn-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7.41 18.59L8.83 20 12 16.83 15.17 20l1.41-1.41L12 14l-4.59 4.59zm9.18-13.18L15.17 4 12 7.17 8.83 4 7.41 5.41 12 10l4.59-4.59z"/></svg>';
    const ICON_UNFOLD_MORE = '<svg class="pill-btn-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 5.83L15.17 9l1.41-1.41L12 3 7.41 7.59 8.83 9 12 5.83zm0 12.34L8.83 15l-1.41 1.41L12 21l4.59-4.59L15.17 15 12 18.17z"/></svg>';

    function treeIconSvg(kind) {
      if (kind === 'Project' || kind === 'Group') {
        return '<svg class="tree-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"/></svg>';
      }
      if (kind === 'Feature') {
        return '<svg class="tree-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11.99 18.54l-7.37-5.73L3 14.07l9 7 9-7-1.63-1.27-7.38 5.74zM12 16l7.36-5.73L21 9l-9-7-9 7 1.63 1.27L12 16z"/></svg>';
      }
      if (kind === 'UserStory') {
        return '<svg class="tree-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z"/></svg>';
      }
      if (kind === 'Bug') {
        return '<svg class="tree-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 8h-2.81c-.45-.78-1.07-1.45-1.82-1.96L17 4.41 15.59 3l-2.17 2.17C12.96 5.06 12.49 5 12 5c-.49 0-.96.06-1.41.17L8.41 3 7 4.41l1.62 1.63C7.88 6.55 7.26 7.22 6.81 8H4v2h2.09c-.05.33-.09.66-.09 1v1H4v2h2v1c0 .34.04.67.09 1H4v2h2.81c1.04 1.79 2.97 3 5.19 3s4.15-1.21 5.19-3H20v-2h-2.09c.05-.33.09-.66.09-1v-1h2v-2h-2v-1c0-.34-.04-.67-.09-1H20V8zm-6 8h-4v-2h4v2zm0-4h-4v-2h4v2z"/></svg>';
      }
      return '<svg class="tree-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.11 0 2-.9 2-2V5c0-1.1-.89-2-2-2zm-9 14l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>';
    }

    function accordionChevronSvg() {
      return '<svg class="accordion-chevron" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6z"/></svg>';
    }

    const TIMER_CLOCK_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67V7z"/></svg>';

    function formatClockMs(ms) {
      const totalSec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
      const h = Math.floor(totalSec / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;
      const pad = (n) => String(n).padStart(2, '0');
      return pad(h) + ':' + pad(m) + ':' + pad(s);
    }

    function getActiveTimerElapsedMs(t) {
      if (!t) return 0;
      const base = Math.max(0, Number(t.accumulatedMs) || 0);
      if (t.paused) return base;
      return base + Math.max(0, Date.now() - Number(t.startedAtMs || 0));
    }

    function computeBillableHoursFromMs(ms) {
      if (!ms || ms <= 0) return 0.01;
      const rounded = Math.round((ms / 3600000) * 100) / 100;
      return Math.max(0.01, Math.min(24, rounded));
    }

    function renderTaskTimerBtn(taskId, taskTitle, projectName, remainHours) {
      const isRunning = Boolean(state.activeTimer && state.activeTimer.taskId === taskId);
      const remainAttr = typeof remainHours === 'number' && Number.isFinite(remainHours) ? String(remainHours) : '';
      return '<button class="task-timer-btn' + (isRunning ? ' active' : '') + '" type="button" ' +
        'data-start-timer="1" ' +
        'data-timer-id="' + taskId + '" ' +
        'data-timer-title="' + escapeHtml(taskTitle || '') + '" ' +
        'data-timer-project="' + escapeHtml(projectName || '') + '" ' +
        'data-timer-remain="' + escapeHtml(remainAttr) + '" ' +
        'title="' + (isRunning ? 'Cronómetro activo en #' + taskId : 'Iniciar cronómetro en #' + taskId) + '" ' +
        'aria-label="Iniciar cronómetro en Task #' + taskId + '">' +
        TIMER_CLOCK_SVG +
      '</button>';
    }

    function renderActiveTimerBanner() {
      const banner = els.activeTimerBanner;
      if (!banner) return;
      if (timerTickHandle) {
        clearInterval(timerTickHandle);
        timerTickHandle = null;
      }

      const t = state.activeTimer;
      if (!t) {
        timerStopConfirmOpen = false;
        timerStopError = '';
        timerStopSaving = false;
        banner.classList.add('hidden');
        banner.innerHTML = '';
        return;
      }

      banner.classList.remove('hidden');
      const elapsedMs = getActiveTimerElapsedMs(t);
      const clockText = formatClockMs(elapsedMs);
      const suggestedSpent = computeBillableHoursFromMs(elapsedMs);
      const hasInitRemain = typeof t.initialRemainHours === 'number' && Number.isFinite(t.initialRemainHours);
      const suggestedRemain = hasInitRemain
        ? Math.max(0, Math.round((t.initialRemainHours - suggestedSpent) * 100) / 100)
        : '';

      const confirmHtml = timerStopConfirmOpen
        ? '<div class="timer-confirm-box">' +
            '<div class="timer-confirm-grid">' +
              '<label class="timer-confirm-field">Spent (horas) *<input id="timerSpentInput" class="timer-confirm-input" type="number" step="0.01" min="0.01" max="24" value="' + escapeHtml(String(suggestedSpent)) + '" /></label>' +
              '<label class="timer-confirm-field">Remain (horas)<input id="timerRemainInput" class="timer-confirm-input" type="number" step="0.01" min="0" max="1000" value="' + escapeHtml(String(suggestedRemain)) + '" placeholder="Opcional" /></label>' +
            '</div>' +
            '<input id="timerDescInput" class="timer-confirm-input" type="text" placeholder="Descripción opcional del trabajo..." />' +
            (timerStopError ? '<div class="timer-confirm-error">' + escapeHtml(timerStopError) + '</div>' : '') +
            '<div class="timer-banner-actions">' +
              '<button id="timerConfirmSaveBtn" class="timer-action-btn primary" type="button"' + (timerStopSaving ? ' disabled' : '') + '>' + (timerStopSaving ? 'Guardando...' : 'Confirmar y guardar') + '</button>' +
              '<button id="timerCancelStopBtn" class="timer-action-btn" type="button">Cancelar</button>' +
            '</div>' +
          '</div>'
        : '';

      banner.innerHTML =
        '<div class="timer-banner-top">' +
          '<div class="timer-banner-info">' +
            '<span class="timer-banner-icon">' + TIMER_CLOCK_SVG + '</span>' +
            '<span class="timer-banner-title" title="#' + t.taskId + ' ' + escapeHtml(t.taskTitle) + '">#' + t.taskId + ' ' + escapeHtml(t.taskTitle) + '</span>' +
          '</div>' +
          '<span id="activeTimerClock" class="timer-banner-clock">' + escapeHtml(clockText) + '</span>' +
        '</div>' +
        '<div class="timer-banner-actions">' +
          '<button id="timerPauseResumeBtn" class="timer-action-btn" type="button">' + (t.paused ? 'Reanudar' : 'Pausar') + '</button>' +
          '<button id="timerStopBtn" class="timer-action-btn primary" type="button">Detener y guardar</button>' +
          '<button id="timerDiscardBtn" class="timer-action-btn" type="button">Descartar</button>' +
        '</div>' +
        confirmHtml;

      document.getElementById('timerPauseResumeBtn')?.addEventListener('click', () => {
        post(t.paused ? 'resumeTaskTimer' : 'pauseTaskTimer');
      });
      document.getElementById('timerStopBtn')?.addEventListener('click', () => {
        if (!t.paused) {
          post('pauseTaskTimer');
        }
        timerStopConfirmOpen = true;
        timerStopError = '';
        renderActiveTimerBanner();
      });
      document.getElementById('timerDiscardBtn')?.addEventListener('click', () => {
        timerStopConfirmOpen = false;
        timerStopError = '';
        post('discardTaskTimer');
      });
      document.getElementById('timerCancelStopBtn')?.addEventListener('click', () => {
        timerStopConfirmOpen = false;
        timerStopError = '';
        renderActiveTimerBanner();
      });

      const spentInput = document.getElementById('timerSpentInput');
      const remainInput = document.getElementById('timerRemainInput');
      let remainManuallyEdited = false;
      remainInput?.addEventListener('input', () => { remainManuallyEdited = true; });
      spentInput?.addEventListener('input', () => {
        if (remainManuallyEdited || !hasInitRemain || !remainInput) return;
        const sp = Number(spentInput.value);
        if (Number.isFinite(sp) && sp >= 0) {
          remainInput.value = String(Math.max(0, Math.round((t.initialRemainHours - sp) * 100) / 100));
        }
      });

      document.getElementById('timerConfirmSaveBtn')?.addEventListener('click', () => {
        const sp = Number(spentInput ? spentInput.value : suggestedSpent);
        if (!Number.isFinite(sp) || sp <= 0) {
          timerStopError = 'Las horas invertidas (Spent) deben ser mayores a 0.';
          renderActiveTimerBanner();
          return;
        }
        const rawRem = remainInput ? remainInput.value.trim() : '';
        const rem = rawRem === '' ? undefined : Number(rawRem);
        if (rem !== undefined && (!Number.isFinite(rem) || rem < 0)) {
          timerStopError = 'Remain debe ser mayor o igual a 0.';
          renderActiveTimerBanner();
          return;
        }
        const descEl = document.getElementById('timerDescInput');
        const now = new Date();
        const todayIso = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
        timerStopSaving = true;
        timerStopError = '';
        renderActiveTimerBanner();
        post('confirmStopTaskTimer', {
          taskId: t.taskId,
          spentHours: sp,
          remainHours: rem,
          dateIso: todayIso,
          description: descEl ? descEl.value.trim() : undefined
        });
      });

      if (!t.paused) {
        timerTickHandle = setInterval(() => {
          const clockEl = document.getElementById('activeTimerClock');
          if (clockEl && state.activeTimer) {
            clockEl.textContent = formatClockMs(getActiveTimerElapsedMs(state.activeTimer));
          }
        }, 1000);
      }
    }

    function render() {
      els.unconfiguredBox.classList.toggle('hidden', state.authenticated);
      els.authenticatedBox.classList.toggle('hidden', !state.authenticated);

      if (!state.authenticated) {
        return;
      }

      els.welcomeText.textContent = state.user
        ? 'Bienvenid@ ' + state.user.fullName
        : 'Bienvenid@';

      const avatarUri = state.user && state.user.avatarDataUri;
      if (avatarUri && avatarUri.startsWith('data:image/')) {
        els.userAvatarImg.src = avatarUri;
        els.userAvatarImg.classList.remove('hidden');
        els.userAvatarFallback.classList.add('hidden');
      } else {
        els.userAvatarImg.classList.add('hidden');
        els.userAvatarFallback.classList.remove('hidden');
      }

      if (state.errorMessage) {
        els.noticeBanner.classList.remove('hidden');
        els.noticeBanner.textContent = state.errorMessage;
      } else {
        els.noticeBanner.classList.add('hidden');
      }

      renderActiveTimerBanner();

      const unread = Number(state.unreadNotifications || 0);
      if (els.notifTabCount) {
        els.notifTabCount.textContent = unread > 99 ? '99+' : String(unread);
        els.notifTabCount.classList.toggle('hidden', unread <= 0);
      }

      const isTree = state.mainTab === 'TREE';
      const isQa = state.mainTab === 'QA_TESTS';
      const isTimesheet = state.mainTab === 'TIMESHEET';
      const isViews = state.mainTab === 'VIEWS';
      const isNotifications = state.mainTab === 'NOTIFICATIONS';
      const isDashboard = state.mainTab === 'DASHBOARD';

      els.tabTree.classList.toggle('active', isTree);
      els.tabQaTests?.classList.toggle('active', isQa);
      els.tabTimesheet.classList.toggle('active', isTimesheet);
      els.tabAssignments.classList.toggle('active', isViews);
      els.tabNotifications?.classList.toggle('active', isNotifications);
      els.tabDashboard?.classList.toggle('active', isDashboard);

      els.treeSection.classList.toggle('hidden', !isTree);
      els.qaSection?.classList.toggle('hidden', !isQa);
      els.timesheetSection.classList.toggle('hidden', !isTimesheet);
      els.assignmentsSection.classList.toggle('hidden', !isViews);
      els.notificationsSection?.classList.toggle('hidden', !isNotifications);
      els.dashboardSection?.classList.toggle('hidden', !isDashboard);

      if (isTree) {
        renderTree();
      } else if (isQa) {
        renderQaPlans();
      } else if (isTimesheet) {
        renderTimesheet();
      } else if (isNotifications) {
        renderNotifications();
      } else if (isDashboard) {
        renderDashboard();
      } else {
        renderNestedTabs();
        renderFilters();
        renderStages();
        renderCards();
      }
    }

    function renderTree() {
      if (els.treeSearchInput.value !== state.treeSearch) {
        els.treeSearchInput.value = state.treeSearch;
      }

      const parentKeys = collectParentKeys(state.treeNodes, []);
      const allCollapsed = parentKeys.length > 0 && parentKeys.every((k) => collapsedKeys.has(k));
      els.treeCollapseBtn.innerHTML = allCollapsed
        ? ICON_UNFOLD_MORE + '<span>Expandir todo</span>'
        : ICON_UNFOLD_LESS + '<span>Colapsar todo</span>';
      els.treeCollapseBtn.disabled = parentKeys.length === 0;

      if (state.loading) {
        els.treeList.innerHTML = '<div class="empty-state">Cargando árbol completo...</div>';
        return;
      }

      if (state.treeNodes.length === 0) {
        const msg = state.treeSearch
          ? 'No se encontraron coincidencias para "' + state.treeSearch + '".'
          : 'No tienes actividades asignadas actualmente.';
        els.treeList.innerHTML = '<div class="empty-state">' + escapeHtml(msg) + '</div>';
        return;
      }

      const forceExpand = Boolean(state.treeSearch && state.treeSearch.trim());
      let html = '';

      const renderNode = (node, depth) => {
        const hasChildren = node.children && node.children.length > 0;
        const isCollapsed = !forceExpand && hasChildren && collapsedKeys.has(node.key);
        const chevron = hasChildren
          ? '<svg class="tree-chevron-svg' + (isCollapsed ? ' collapsed' : '') + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6z"/></svg>'
          : '';
        const isSelectable = ['Project', 'Feature', 'UserStory', 'Task', 'Bug'].includes(node.kind) && typeof node.id === 'number';
        const itemKey = isSelectable ? node.kind + ':' + node.id : '';
        const selectedClass = itemKey && state.selectedItemKey === itemKey ? ' selected' : '';
        const depthClass = 'depth-' + Math.min(depth, 5);
        const metaText = [node.state ? displayStageLabel(node.state) : '', formatProgressTree(node.progress)]
          .filter(Boolean)
          .join(' · ');

        const timerBtnHtml = node.kind === 'Task' && typeof node.id === 'number'
          ? renderTaskTimerBtn(node.id, node.title, '', node.progress && node.progress.timeRemainHours)
          : '';

        html += '<div class="tree-row ' + depthClass + selectedClass + '" ' +
          'data-node-key="' + escapeHtml(node.key) + '" ' +
          'data-has-children="' + (hasChildren ? '1' : '0') + '" ' +
          (isSelectable ? 'data-kind="' + escapeHtml(node.kind) + '" data-id="' + node.id + '"' : '') + '>' +
          '<span class="tree-chevron">' + chevron + '</span>' +
          treeIconSvg(node.kind) +
          '<span class="tree-text">' +
            (typeof node.id === 'number' ? '<span class="tree-id">#' + node.id + '</span>' : '') +
            '<span>' + escapeHtml(node.title) + '</span>' +
            (metaText ? '<span class="tree-meta">' + escapeHtml(metaText) + '</span>' : '') +
          '</span>' +
          timerBtnHtml +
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
      els.treeList.innerHTML = html;

      els.treeList.querySelectorAll('.tree-row').forEach((row) => {
        row.addEventListener('click', (ev) => {
          const key = row.getAttribute('data-node-key');
          const hasChildren = row.getAttribute('data-has-children') === '1';
          const clickedChevron = Boolean(ev.target && ev.target.closest && ev.target.closest('.tree-chevron'));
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

    function renderTimesheet() {
      const months = Array.isArray(state.exportMonths) ? state.exportMonths : [];
      if (months.length > 0 && els.tsExportMonthSelect.options.length === 0) {
        els.tsExportMonthSelect.innerHTML = months
          .map((m) => '<option value="' + escapeHtml(m.value) + '">' + escapeHtml(m.label) + '</option>')
          .join('');
      }

      const ts = state.timesheet;
      if (!ts) {
        els.tsWeekLabel.textContent = '—';
        els.tsDaysStrip.innerHTML = '';
        els.tsSummaryBar.innerHTML = '';
        els.tsCardsList.innerHTML = state.loading
          ? '<div class="empty-state">Cargando hoja de tiempos...</div>'
          : '<div class="empty-state">Sin datos de hoja de tiempos.</div>';
        return;
      }

      els.tsWeekLabel.textContent = ts.weekRangeLongLabel || ts.weekRangeLabel;

      if (!hasInitializedTodayDay && Array.isArray(ts.days)) {
        const todayIndex = ts.days.findIndex((d) => d.isToday);
        if (todayIndex >= 0) {
          selectedTimesheetDayIdx = todayIndex;
        }
        hasInitializedTodayDay = true;
      }

      const prevWeekSvg = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>';
      const nextWeekSvg = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/></svg>';

      els.tsDaysStrip.innerHTML =
        '<button class="ts-week-nav-btn" type="button" data-shift-week="-1" title="Semana anterior" aria-label="Semana anterior">' + prevWeekSvg + '</button>' +
        ts.days.map((d, idx) => {
          const isSelected = selectedTimesheetDayIdx === idx;
          const cls = ['ts-day-cell', d.isToday ? 'today' : '', isSelected ? 'selected' : ''].filter(Boolean).join(' ');
          const dayLabel = d.dayFull || d.dayShort;
          return '<button class="' + cls + '" type="button" role="tab" aria-selected="' + (isSelected ? 'true' : 'false') + '" data-day-idx="' + idx + '" title="Filtrar tareas del ' + escapeHtml(dayLabel + ' ' + d.dateLabel) + '">' +
            '<span class="ts-day-name">' + escapeHtml(dayLabel) + '</span>' +
            '<span class="ts-day-hours">' + escapeHtml(fmtHours(ts.dailyTotals[idx])) + '</span>' +
          '</button>';
        }).join('') +
        '<button class="ts-week-nav-btn" type="button" data-shift-week="1" title="Semana siguiente" aria-label="Semana siguiente">' + nextWeekSvg + '</button>';

      els.tsDaysStrip.querySelectorAll('[data-shift-week]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const deltaWeeks = Number(btn.getAttribute('data-shift-week'));
          if (deltaWeeks === -1 || deltaWeeks === 1) {
            selectedTimesheetDayIdx = null;
            post('shiftTimesheetWeek', { deltaWeeks });
          }
        });
      });

      els.tsDaysStrip.querySelectorAll('.ts-day-cell').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-day-idx'));
          selectedTimesheetDayIdx = selectedTimesheetDayIdx === idx ? null : idx;
          renderTimesheet();
        });
      });

      els.tsSummaryBar.innerHTML =
        '<span>Total semana: <span class="ts-summary-strong">' + escapeHtml(fmtHours(ts.weeklyTotalHours)) + '</span></span>' +
        '<span>Restante: <span class="ts-summary-strong">' + escapeHtml(fmtHours(ts.totalRemainHours)) + '</span></span>';

      if (state.loading) {
        els.tsCardsList.innerHTML = '<div class="empty-state">Cargando horas registradas...</div>';
        return;
      }

      const allRows = ts.rows || [];
      const dayFilteredRows = selectedTimesheetDayIdx === null
        ? allRows
        : allRows.filter((r) => (r.dailyHours[selectedTimesheetDayIdx] || 0) > 0);
      const visibleRows = selectedTimesheetStage === 'ALL'
        ? dayFilteredRows
        : dayFilteredRows.filter((r) => {
            const st = String(r.state || '').trim().toLowerCase();
            return st === selectedTimesheetStage.toLowerCase();
          });

      if (visibleRows.length === 0) {
        const dayObj = selectedTimesheetDayIdx !== null ? ts.days[selectedTimesheetDayIdx] : null;
        const emptyTitle = dayObj
          ? (dayObj.isToday ? 'Aún no hay horas capturadas hoy' : 'Sin horas registradas el ' + dayObj.dayShort + ' ' + dayObj.dateLabel)
          : 'Sin actividades con este filtro';
        const emptySub = 'Busca una tarea abajo para abrirla y capturar horas inmediatamente.';
        const sadFaceSvg = '<svg class="ts-empty-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM15.5 8c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5-1.5-.67-1.5-1.5.67-1.5 1.5-1.5zm-7 0c.83 0 1.5.67 1.5 1.5S9.33 11 8.5 11 7 10.33 7 9.5 7.67 8 8.5 8zm3.5 6c2.33 0 4.32 1.45 5.12 3.5h-1.67c-.69-1.19-1.97-2-3.45-2s-2.75.81-3.45 2H6.88c.8-2.05 2.79-3.5 5.12-3.5z"/></svg>';

        const clearIconSvg = '<svg class="ts-quick-clear-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.3 5.71a1 1 0 00-1.41 0L12 10.59 7.11 5.7A1 1 0 105.7 7.11L10.59 12 5.7 16.89a1 1 0 101.41 1.41L12 13.41l4.89 4.89a1 1 0 001.41-1.41L13.41 12l4.89-4.89a1 1 0 000-1.4z"/></svg>';

        els.tsCardsList.innerHTML =
          '<div class="ts-empty-center">' +
            sadFaceSvg +
            '<div class="ts-empty-title">' + escapeHtml(emptyTitle) + '</div>' +
            '<div class="ts-empty-subtitle">' + escapeHtml(emptySub) + '</div>' +
            '<div class="ts-quick-search-wrap">' +
              '<div class="ts-quick-input-box">' +
                '<input id="tsQuickAddSearchInput" class="pill-input" type="search" placeholder="Busca para agregar" value="' + escapeHtml(tsQuickAddSearch) + '" aria-label="Busca para agregar horas a una task" />' +
                '<button id="tsQuickAddClearBtn" class="ts-quick-clear-btn' + (tsQuickAddSearch ? '' : ' hidden') + '" type="button" title="Limpiar búsqueda" aria-label="Limpiar búsqueda">' + clearIconSvg + '</button>' +
              '</div>' +
              '<div id="tsQuickAddResults" class="ts-quick-results"></div>' +
            '</div>' +
          '</div>';

        const renderQuickResults = () => {
          const resultsEl = document.getElementById('tsQuickAddResults');
          if (!resultsEl) return;
          const q = tsQuickAddSearch.trim().toLowerCase();
          if (!q) {
            resultsEl.innerHTML = '';
            return;
          }
          const pool = Array.isArray(state.timesheetSearchTasks) && state.timesheetSearchTasks.length > 0
            ? state.timesheetSearchTasks
            : allRows.map((r) => ({
                id: r.entityId,
                kind: r.entityKind,
                typeBadge: r.typeBadge,
                title: r.title,
                canonicalStage: r.state,
                project: r.projectName ? { id: 0, name: r.projectName } : undefined,
                progress: { timeSpentHours: r.rowTotalHours, timeRemainHours: r.remainHours }
              }));
          const matches = pool
            .filter((t) => {
              const hay = ('#' + t.id + ' ' + (t.title || '') + ' ' + (t.project ? t.project.name : '') + ' ' + (t.canonicalStage || '')).toLowerCase();
              return hay.includes(q);
            })
            .slice(0, 12);

          if (matches.length === 0) {
            resultsEl.innerHTML = '<div class="empty-state">No se encontraron tasks con "' + escapeHtml(tsQuickAddSearch) + '".</div>';
            return;
          }

          resultsEl.innerHTML = matches.map((t) => {
            const tKind = t.kind || 'Task';
            const timerBtn = tKind === 'Task'
              ? renderTaskTimerBtn(t.id, t.title, t.project ? t.project.name : '', t.progress && t.progress.timeRemainHours)
              : '';
            const usLine = t.parent
              ? (t.parent.kind === 'UserStory' ? 'User Story' : t.parent.kind) + ': #' + t.parent.id + ' ' + t.parent.name
              : '';
            const featLine = t.feature ? 'Feature: #' + t.feature.id + ' ' + t.feature.name : '';
            const projLine = t.project ? 'Proyecto: ' + t.project.name : '';
            return '<article class="activity-card" data-kind="' + escapeHtml(tKind) + '" data-id="' + t.id + '">' +
              '<div class="ts-card-header">' +
                '<div class="ts-card-header-left">' +
                  '<span class="card-id">#' + t.id + '</span>' +
                  '<span class="type-pill">' + escapeHtml(t.typeBadge || 'Task') + '</span>' +
                '</div>' +
                '<div class="ts-card-header-right">' +
                  timerBtn +
                  '<span class="stage-badge">' + escapeHtml(displayStageLabel(t.canonicalStage)) + '</span>' +
                '</div>' +
              '</div>' +
              '<div class="ts-task-title">' + escapeHtml(t.title) + '</div>' +
              '<div class="ts-card-meta">' +
                (usLine ? '<div class="ts-card-submeta">' + escapeHtml(usLine) + '</div>' : '') +
                (featLine ? '<div class="ts-card-submeta">' + escapeHtml(featLine) + '</div>' : '') +
                (projLine ? '<div class="ts-card-submeta">' + escapeHtml(projLine) + '</div>' : '') +
              '</div>' +
            '</article>';
          }).join('');

          resultsEl.querySelectorAll('.activity-card').forEach((card) => {
            card.addEventListener('click', () => {
              post('selectActivity', {
                kind: card.getAttribute('data-kind') || 'Task',
                id: Number(card.getAttribute('data-id'))
              });
            });
          });
        };

        const quickInput = document.getElementById('tsQuickAddSearchInput');
        const quickClearBtn = document.getElementById('tsQuickAddClearBtn');
        if (quickInput) {
          quickInput.addEventListener('input', () => {
            tsQuickAddSearch = quickInput.value || '';
            quickClearBtn?.classList.toggle('hidden', !tsQuickAddSearch);
            renderQuickResults();
          });
        }
        quickClearBtn?.addEventListener('click', () => {
          tsQuickAddSearch = '';
          if (quickInput) {
            quickInput.value = '';
            quickInput.focus();
          }
          quickClearBtn.classList.add('hidden');
          renderQuickResults();
        });
        renderQuickResults();
        return;
      }

      els.tsCardsList.innerHTML = visibleRows.map((r) => {
        const chips = selectedTimesheetDayIdx === null
          ? r.dailyHours
              .map((h, idx) => (h > 0 ? '<span class="ts-chip">' + escapeHtml(ts.days[idx].dayShort + ' ' + fmtHours(h)) + '</span>' : ''))
              .filter(Boolean)
              .join('')
          : '';
        const selected = state.selectedItemKey === r.key ? ' selected' : '';
        const hasHoursCls = (r.rowTotalHours || 0) > 0 ? ' card-has-hours' : '';
        const selectedDay = selectedTimesheetDayIdx !== null ? ts.days[selectedTimesheetDayIdx] : null;
        const selectedDayHours = selectedTimesheetDayIdx !== null ? r.dailyHours[selectedTimesheetDayIdx] : 0;

        return '<article class="activity-card' + selected + hasHoursCls + '" data-kind="' + escapeHtml(r.entityKind) + '" data-id="' + r.entityId + '">' +
          '<div class="ts-card-header">' +
            '<div class="ts-card-header-left">' +
              '<span class="card-id">#' + r.entityId + '</span>' +
              '<span class="type-pill">' + escapeHtml(r.typeBadge) + '</span>' +
            '</div>' +
            '<div class="ts-card-header-right">' +
              (r.entityKind === 'Task' ? renderTaskTimerBtn(r.entityId, r.title, r.projectName, r.remainHours) : '') +
              '<span class="stage-badge">' + escapeHtml(displayStageLabel(r.state)) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="ts-task-title">' + escapeHtml(r.title) + '</div>' +
          '<div class="ts-card-meta">' +
            (r.parentLabel ? '<div class="ts-card-submeta">' + escapeHtml(r.parentLabel) + '</div>' : '') +
            (r.featureLabel ? '<div class="ts-card-submeta">' + escapeHtml(r.featureLabel) + '</div>' : '') +
            '<div class="ts-card-submeta">Proyecto: ' + escapeHtml(r.projectName) + '</div>' +
          '</div>' +
          (chips ? '<div class="ts-day-chips">' + chips + '</div>' : '') +
          '<div class="ts-card-hours">' +
            (selectedDay ? '<span>' + escapeHtml(selectedDay.dayShort) + ': <span class="ts-hours-highlight">' + escapeHtml(fmtHours(selectedDayHours)) + '</span></span>' : '') +
            '<span>Total: <span class="ts-hours-highlight">' + escapeHtml(fmtHours(r.rowTotalHours)) + '</span></span>' +
            '<span>Restante: ' + escapeHtml(fmtHours(r.remainHours)) + '</span>' +
          '</div>' +
        '</article>';
      }).join('');

      els.tsCardsList.querySelectorAll('.activity-card').forEach((card) => {
        card.addEventListener('click', () => {
          post('selectActivity', {
            kind: card.getAttribute('data-kind'),
            id: Number(card.getAttribute('data-id'))
          });
        });
      });
    }

    function renderNestedTabs() {
      let html = '';
      for (const view of state.nestedViews) {
        const active = view.id === state.selectedViewId ? ' active' : '';
        html += '<button class="nested-seg-btn' + active + '" type="button" data-view-id="' + escapeHtml(view.id) + '">' +
          escapeHtml(view.name) +
        '</button>';
      }
      els.nestedTabs.innerHTML = html;
      els.nestedTabs.querySelectorAll('.nested-seg-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          post('selectView', { viewId: btn.getAttribute('data-view-id') });
        });
      });
    }

    function renderFilters() {
      const syncSelect = (el, items, currentValue, placeholder) => {
        const currentStr = String(currentValue);
        let html = '<option value="ALL">' + escapeHtml(placeholder) + '</option>';
        for (const item of items) {
          const selected = String(item.id) === currentStr ? ' selected' : '';
          html += '<option value="' + escapeHtml(item.id) + '"' + selected + '>' + escapeHtml(item.label) + '</option>';
        }
        el.innerHTML = html;
      };

      syncSelect(
        els.projectSelect,
        (state.catalogs.projects || []).map((p) => ({ id: p.id, label: p.name })),
        state.filter.projectId,
        'Proyecto'
      );

      syncSelect(
        els.teamSelect,
        (state.catalogs.teams || []).map((t) => ({ id: t.id, label: t.name })),
        state.filter.teamId,
        'Equipo / Área'
      );

      const userValue = state.filter.userId === 'ME' && state.user ? state.user.id : state.filter.userId;
      syncSelect(
        els.userSelect,
        (state.catalogs.users || []).map((u) => ({ id: u.id, label: u.fullName })),
        userValue,
        'Usuario'
      );

      if (els.textSearchInput.value !== state.filter.searchText) {
        els.textSearchInput.value = state.filter.searchText;
      }
    }

    function renderStages() {
      const sel = els.stageFilterSelect;
      if (!sel) return;
      let html = '';
      for (const tab of state.stageTabs || []) {
        const label = displayStageLabel(tab.label);
        const isSelected = tab.key === state.filter.stageKey ? ' selected' : '';
        html += '<option value="' + escapeHtml(tab.key) + '"' + isSelected + '>' +
          escapeHtml(label) + ' (' + tab.count + ')' +
        '</option>';
      }
      if (!html) {
        html = '<option value="Todas">Todas (0)</option>';
      }
      sel.innerHTML = html;
      sel.value = state.filter.stageKey || 'Todas';
    }

    const SIDEBAR_TASK_LEAF_SVG = '<svg class="kind-pill-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 00.12-.64l-1.92-3.32a.5.5 0 00-.6-.22l-2.39.96a7.04 7.04 0 00-1.62-.94l-.36-2.54a.48.48 0 00-.48-.41h-3.84a.48.48 0 00-.48.41l-.36 2.54c-.59.24-1.13.56-1.62.94l-2.39-.96a.5.5 0 00-.6.22L2.71 8.84a.5.5 0 00.12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.5.5 0 00-.12.64l1.92 3.32a.5.5 0 00.6.22l2.39-.96c.49.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.48-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96a.5.5 0 00.6-.22l1.92-3.32a.5.5 0 00-.12-.64l-2.03-1.58zM12 15.6A3.6 3.6 0 1115.6 12 3.6 3.6 0 0112 15.6z"/></svg>';
    const SIDEBAR_BUG_LEAF_SVG = '<svg class="kind-pill-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 8h-2.81a5.98 5.98 0 00-1.82-1.96L17 4.41 15.59 3l-2.17 2.17C12.96 5.06 12.49 5 12 5s-.96.06-1.41.17L8.41 3 7 4.41l1.62 1.63C7.88 6.55 7.26 7.22 6.81 8H4v2h2.09c-.05.33-.09.66-.09 1v1H4v2h2v1c0 .34.04.67.09 1H4v2h2.81c1.04 1.79 2.97 3 5.19 3s4.15-1.21 5.19-3H20v-2h-2.09c.05-.33.09-.66.09-1v-1h2v-2h-2v-1c0-.34-.04-.67-.09-1H20V8zm-6 8h-4v-2h4v2zm0-4h-4v-2h4v2z"/></svg>';
    const SIDEBAR_PILL_CHEVRON_SVG = '<svg class="kind-pill-chevron" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6z"/></svg>';

    function renderSidebarKindPill(kind, badge, opts) {
      const cls =
        kind === 'Feature' || kind === 'feature' ? 'kind-pill-feature' :
        kind === 'UserStory' || kind === 'userStory' ? 'kind-pill-us' :
        kind === 'Task' || kind === 'task' ? 'kind-pill-task' :
        kind === 'Bug' || kind === 'bug' ? 'kind-pill-bug' :
        kind === 'qa' ? 'kind-pill-qa' :
        'kind-pill-daily';
      if (opts && opts.accKey) {
        const countPart = typeof opts.count === 'number' ? '<span>(' + opts.count + ')</span>' : '';
        return '<button class="kind-pill ' + cls + (opts.isCollapsed ? ' collapsed' : '') + '" type="button" data-acc-key="' + escapeHtml(opts.accKey) + '" aria-label="Expandir o contraer ' + escapeHtml(badge) + '">' +
          '<span>' + escapeHtml(badge) + '</span>' +
          countPart +
          SIDEBAR_PILL_CHEVRON_SVG +
        '</button>';
      }
      const icon = (kind === 'Task' || kind === 'task')
        ? SIDEBAR_TASK_LEAF_SVG
        : ((kind === 'Bug' || kind === 'bug') ? SIDEBAR_BUG_LEAF_SVG : '');
      return '<span class="kind-pill ' + cls + '">' + icon + '<span>' + escapeHtml(badge) + '</span></span>';
    }

    function buildCardHtml(item, hideParentLabel) {
      const itemKey = item.kind + ':' + item.id;
      const selected = state.selectedItemKey === itemKey ? ' selected' : '';
      const parentLine = hideParentLabel
        ? ''
        : (item.parent
            ? (item.parent.kind === 'UserStory' ? 'User Story' : item.parent.kind) + ': #' + item.parent.id + ' ' + item.parent.name
            : (item.project ? 'Proyecto: ' + item.project.name : ''));
      const progressText = formatProgressCard(item.progress);
      const dateText = formatDate(item.modifyDate || item.createDate);
      const stageLabel = displayStageLabel(item.canonicalStage);

      return '<article class="activity-card' + selected + '" data-kind="' + escapeHtml(item.kind) + '" data-id="' + item.id + '">' +
        '<div class="card-top">' +
          renderSidebarKindPill(item.kind, item.typeBadge) +
          '<span class="card-id">#' + item.id + '</span>' +
          '<span class="card-title">' + escapeHtml(item.title) + '</span>' +
          (item.kind === 'Task' ? renderTaskTimerBtn(item.id, item.title, item.project ? item.project.name : '', item.progress && item.progress.timeRemainHours) : '') +
          '<span class="stage-badge">' + escapeHtml(stageLabel) + '</span>' +
        '</div>' +
        (parentLine ? '<div class="card-parent">' + escapeHtml(parentLine) + '</div>' : '') +
        '<div class="card-footer">' +
          '<span>' + escapeHtml(progressText) + '</span>' +
          '<span>' + escapeHtml(dateText) + '</span>' +
        '</div>' +
      '</article>';
    }

    function renderCards() {
      if (state.loading) {
        els.cardsList.innerHTML = '<div class="empty-state">Cargando actividades...</div>';
        return;
      }

      if (state.visibleItems.length === 0) {
        const msg = state.totalLoaded === 0
          ? 'No se encontraron actividades en esta vista.'
          : 'No hay actividades que coincidan con los filtros actuales.';
        els.cardsList.innerHTML = '<div class="empty-state">' + escapeHtml(msg) + '</div>';
        return;
      }

      const autoExpandAll = Boolean(state.filter && state.filter.searchText && state.filter.searchText.trim().length > 0);

      // Construir jerarquía: Proyecto > Features (+ Bugs/Tasks) > User Stories (+ Bugs/Tasks) > Tasks (+ Bugs)
      const projectMap = new Map();
      const ensureProject = (proj) => {
        const key = proj ? 'proj:' + proj.id : 'proj:none';
        let node = projectMap.get(key);
        if (!node) {
          node = {
            key,
            label: proj ? '#' + proj.id + ' ' + proj.name : 'Sin proyecto',
            features: new Map(),
            directStories: new Map(),
            directLeaves: []
          };
          projectMap.set(key, node);
        }
        return node;
      };
      const ensureFeature = (projNode, featId, featName, entity) => {
        const key = projNode.key + '|feat:' + featId;
        let node = projNode.features.get(featId);
        if (!node) {
          node = {
            key,
            id: featId,
            kind: 'Feature',
            typeBadge: 'Feature',
            title: featName || ('Feature #' + featId),
            entity: entity || null,
            stories: new Map(),
            directLeaves: []
          };
          projNode.features.set(featId, node);
        } else if (entity) {
          node.entity = entity;
          node.title = entity.title;
        }
        return node;
      };
      const ensureStory = (storyMap, parentKey, usId, usName, entity) => {
        const key = parentKey + '|us:' + usId;
        let node = storyMap.get(usId);
        if (!node) {
          node = {
            key,
            id: usId,
            kind: 'UserStory',
            typeBadge: 'US',
            title: usName || ('User Story #' + usId),
            entity: entity || null,
            leaves: []
          };
          storyMap.set(usId, node);
        } else if (entity) {
          node.entity = entity;
          node.title = entity.title;
        }
        return node;
      };

      // Pasada 1: Features y User Stories reales primero para conservar sus entidades completas
      const orderedItems = [
        ...state.visibleItems.filter((i) => i.kind === 'Feature'),
        ...state.visibleItems.filter((i) => i.kind === 'UserStory'),
        ...state.visibleItems.filter((i) => i.kind === 'Task'),
        ...state.visibleItems.filter((i) => i.kind === 'Bug')
      ];

      for (const item of orderedItems) {
        const projNode = ensureProject(item.project);
        const featRef = item.kind === 'Feature'
          ? { id: item.id, name: item.title }
          : (item.feature || (item.parent && item.parent.kind === 'Feature' ? { id: item.parent.id, name: item.parent.name } : null));

        if (item.kind === 'Feature') {
          ensureFeature(projNode, item.id, item.title, item);
          continue;
        }

        if (item.kind === 'UserStory') {
          if (featRef) {
            const featNode = ensureFeature(projNode, featRef.id, featRef.name, null);
            ensureStory(featNode.stories, featNode.key, item.id, item.title, item);
          } else {
            ensureStory(projNode.directStories, projNode.key, item.id, item.title, item);
          }
          continue;
        }

        // Task o Bug
        const usRef = item.parent && item.parent.kind === 'UserStory'
          ? { id: item.parent.id, name: item.parent.name }
          : null;

        if (featRef) {
          const featNode = ensureFeature(projNode, featRef.id, featRef.name, null);
          if (usRef) {
            const usNode = ensureStory(featNode.stories, featNode.key, usRef.id, usRef.name, null);
            usNode.leaves.push(item);
          } else {
            featNode.directLeaves.push(item);
          }
        } else if (usRef) {
          // Intentar acoplar a una US existente dentro de algún Feature del mismo proyecto
          let matchedUs = null;
          for (const fNode of projNode.features.values()) {
            if (fNode.stories.has(usRef.id)) {
              matchedUs = fNode.stories.get(usRef.id);
              break;
            }
          }
          if (matchedUs) {
            matchedUs.leaves.push(item);
          } else {
            const usNode = ensureStory(projNode.directStories, projNode.key, usRef.id, usRef.name, null);
            usNode.leaves.push(item);
          }
        } else {
          projNode.directLeaves.push(item);
        }
      }

      const countStoryItems = (usNode) => (usNode.entity ? 1 : 0) + usNode.leaves.length;
      const countFeatureItems = (fNode) => {
        let total = (fNode.entity ? 1 : 0) + fNode.directLeaves.length;
        for (const us of fNode.stories.values()) total += countStoryItems(us);
        return total;
      };
      const countProjectItems = (pNode) => {
        let total = pNode.directLeaves.length;
        for (const f of pNode.features.values()) total += countFeatureItems(f);
        for (const us of pNode.directStories.values()) total += countStoryItems(us);
        return total;
      };

      const renderStoryNode = (usNode, insideFeature) => {
        const hasChildren = usNode.leaves.length > 0;
        if (!hasChildren && usNode.entity) {
          return buildCardHtml(usNode.entity, Boolean(insideFeature));
        }
        const isCollapsed = !autoExpandAll && !expandedAccordions.has(usNode.key);
        const itemKey = 'UserStory:' + usNode.id;
        const selected = state.selectedItemKey === itemKey ? ' selected' : '';
        const stageBadge = usNode.entity
          ? '<span class="stage-badge">' + escapeHtml(displayStageLabel(usNode.entity.canonicalStage)) + '</span>'
          : '';
        return '<div class="assign-tree-node">' +
          '<div class="assign-tree-branch-header' + selected + '">' +
            renderSidebarKindPill('UserStory', 'US', { accKey: usNode.key, count: usNode.leaves.length, isCollapsed }) +
            '<button class="assign-tree-main" type="button" data-open-kind="UserStory" data-open-id="' + usNode.id + '" title="' + escapeHtml(usNode.title) + '">' +
              '<span class="card-id">#' + usNode.id + '</span>' +
              '<span class="assign-tree-title">' + escapeHtml(usNode.title) + '</span>' +
              stageBadge +
            '</button>' +
          '</div>' +
          '<div class="assign-tree-children children-us' + (isCollapsed ? ' hidden' : '') + '">' +
            usNode.leaves.map((l) => buildCardHtml(l, true)).join('') +
          '</div>' +
        '</div>';
      };

      const renderFeatureNode = (fNode) => {
        const stories = Array.from(fNode.stories.values());
        const childCount = stories.length + fNode.directLeaves.length;
        if (childCount === 0 && fNode.entity) {
          return buildCardHtml(fNode.entity, true);
        }
        const isCollapsed = !autoExpandAll && !expandedAccordions.has(fNode.key);
        const itemKey = 'Feature:' + fNode.id;
        const selected = state.selectedItemKey === itemKey ? ' selected' : '';
        const stageBadge = fNode.entity
          ? '<span class="stage-badge">' + escapeHtml(displayStageLabel(fNode.entity.canonicalStage)) + '</span>'
          : '';
        const innerCount = countFeatureItems(fNode) - (fNode.entity ? 1 : 0);
        return '<div class="assign-tree-node">' +
          '<div class="assign-tree-branch-header' + selected + '">' +
            renderSidebarKindPill('Feature', 'Feature', { accKey: fNode.key, count: innerCount, isCollapsed }) +
            '<button class="assign-tree-main" type="button" data-open-kind="Feature" data-open-id="' + fNode.id + '" title="' + escapeHtml(fNode.title) + '">' +
              '<span class="card-id">#' + fNode.id + '</span>' +
              '<span class="assign-tree-title">' + escapeHtml(fNode.title) + '</span>' +
              stageBadge +
            '</button>' +
          '</div>' +
          '<div class="assign-tree-children children-feature' + (isCollapsed ? ' hidden' : '') + '">' +
            stories.map((s) => renderStoryNode(s, true)).join('') +
            fNode.directLeaves.map((l) => buildCardHtml(l, true)).join('') +
          '</div>' +
        '</div>';
      };

      const sortedProjects = Array.from(projectMap.values()).sort((a, b) =>
        a.label.localeCompare(b.label, 'es', { sensitivity: 'base' })
      );

      let html = '';
      for (const projNode of sortedProjects) {
        const isCollapsed = !autoExpandAll && !expandedAccordions.has(projNode.key);
        const totalInProj = countProjectItems(projNode);
        const featuresHtml = Array.from(projNode.features.values()).map(renderFeatureNode).join('');
        const directStoriesHtml = Array.from(projNode.directStories.values()).map((s) => renderStoryNode(s, false)).join('');
        const directLeavesHtml = projNode.directLeaves.map((l) => buildCardHtml(l, true)).join('');

        html += '<div class="accordion-group">' +
          '<button class="accordion-header' + (isCollapsed ? ' collapsed' : '') + '" type="button" data-acc-key="' + escapeHtml(projNode.key) + '">' +
            '<span>' + escapeHtml(projNode.label) + ' (' + totalInProj + ')</span>' +
            accordionChevronSvg() +
          '</button>' +
          '<div class="accordion-body proj-scope-body' + (isCollapsed ? ' hidden' : '') + '">' +
            featuresHtml +
            directStoriesHtml +
            directLeavesHtml +
          '</div>' +
        '</div>';
      }

      els.cardsList.innerHTML = html;

      els.cardsList.querySelectorAll('[data-acc-key]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const key = btn.getAttribute('data-acc-key');
          if (!key) return;
          if (expandedAccordions.has(key)) expandedAccordions.delete(key);
          else expandedAccordions.add(key);
          renderCards();
        });
      });

      els.cardsList.querySelectorAll('[data-open-kind][data-open-id]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const kind = btn.getAttribute('data-open-kind');
          const id = Number(btn.getAttribute('data-open-id'));
          if (kind && Number.isFinite(id)) {
            post('selectActivity', { kind, id });
          }
        });
      });

      els.cardsList.querySelectorAll('.activity-card').forEach((card) => {
        card.addEventListener('click', () => {
          post('selectActivity', {
            kind: card.getAttribute('data-kind'),
            id: Number(card.getAttribute('data-id'))
          });
        });
      });
    }

    function renderNotifications() {
      if (!els.notificationsList) return;
      const items = Array.isArray(state.notifications) ? state.notifications : [];
      if (state.loading) {
        els.notificationsList.innerHTML = '<div class="empty-state">Analizando actividades asignadas y notificaciones...</div>';
        return;
      }
      if (items.length === 0) {
        els.notificationsList.innerHTML = '<div class="empty-state">Todo al día. No tienes notificaciones pendientes.</div>';
        return;
      }

      const groups = [
        { level: 'dailyReminder', heading: 'Recordatorio diario', badge: 'Horas' },
        { level: 'qa', heading: 'Pruebas QA', badge: 'QA' },
        { level: 'task', heading: 'Tasks', badge: 'Task' },
        { level: 'userStory', heading: 'User Stories', badge: 'User Story' },
        { level: 'feature', heading: 'Features', badge: 'Feature' }
      ];

      let html = '';
      for (const g of groups) {
        const subset = items.filter((n) => n.level === g.level);
        if (subset.length === 0) continue;
        html += '<div class="notif-group notif-group-' + escapeHtml(g.level) + '">' +
          '<div class="notif-group-heading">' + escapeHtml(g.heading) + ' (' + subset.length + ')</div>' +
          '<div class="notif-group-body">' +
          subset.map((n) =>
            '<button class="notif-card' + (n.read ? '' : ' unread') + '" type="button" ' +
              'data-notif-id="' + escapeHtml(n.id) + '" ' +
              'data-notif-action="' + escapeHtml(n.action) + '" ' +
              (n.entityKind ? 'data-kind="' + escapeHtml(n.entityKind) + '" ' : '') +
              (n.entityId ? 'data-id="' + n.entityId + '"' : '') + '>' +
              '<div class="notif-title-row">' +
                '<span>' + escapeHtml(n.title) + '</span>' +
                renderSidebarKindPill(g.level, g.badge) +
              '</div>' +
              '<div class="notif-desc">' + escapeHtml(n.description) + '</div>' +
            '</button>'
          ).join('') +
          '</div>' +
        '</div>';
      }
      els.notificationsList.innerHTML = html;

      els.notificationsList.querySelectorAll('.notif-card').forEach((card) => {
        card.addEventListener('click', () => {
          const id = card.getAttribute('data-notif-id');
          const action = card.getAttribute('data-notif-action');
          if (id) post('markNotificationRead', { id });
          if (action === 'openTimesheet') {
            post('openFullTimesheet');
          } else if (action === 'openQa') {
            post('switchMainTab', { tab: 'QA_TESTS' });
          } else {
            const kind = card.getAttribute('data-kind');
            const entityId = Number(card.getAttribute('data-id'));
            if (kind && Number.isFinite(entityId)) {
              post('selectActivity', { kind, id: entityId });
            }
          }
        });
      });
    }

    function renderHorizontalSvgBars(items, barClass) {
      if (!items || items.length === 0) {
        return '<div class="empty-state">Sin horas registradas en esta semana.</div>';
      }
      return items.map((item) => {
        const w = Math.max(4, Math.min(200, Math.round((item.percent / 100) * 200)));
        return '<div class="dash-hbar-item">' +
          '<div class="dash-hbar-meta">' +
            '<span class="dash-hbar-label" title="' + escapeHtml(item.label) + '">' + escapeHtml(item.label) + '</span>' +
            '<span class="dash-hbar-val">' + escapeHtml(fmtHours(item.hours)) + '</span>' +
          '</div>' +
          '<svg class="dash-svg" viewBox="0 0 200 10" aria-hidden="true">' +
            '<rect class="chart-bar-track" x="0" y="1" width="200" height="8" rx="4" />' +
            '<rect class="' + barClass + '" x="0" y="1" width="' + w + '" height="8" rx="4" />' +
          '</svg>' +
        '</div>';
      }).join('');
    }

    function renderDashboard() {
      if (!els.dashboardRoot) return;
      const d = state.dashboard;
      if (state.loading || !d) {
        els.dashboardRoot.innerHTML = '<div class="empty-state">Calculando métricas semanales...</div>';
        return;
      }

      const dailyBars = Array.isArray(d.dailyBars) ? d.dailyBars : [];
      const barCols = dailyBars.map((bar, idx) => {
        const x = idx * 34 + 6;
        const h = Math.max(2, Math.round((bar.percent / 100) * 62));
        const y = 72 - h;
        const cls = bar.isPeak ? 'chart-bar-peak' : 'chart-bar-default';
        return '<rect class="' + cls + '" x="' + x + '" y="' + y + '" width="22" height="' + h + '" rx="4" />' +
          '<text class="chart-val-text" x="' + (x + 11) + '" y="' + (y - 3) + '" text-anchor="middle">' + escapeHtml(bar.hours > 0 ? String(bar.hours) : '') + '</text>' +
          '<text class="chart-axis-text" x="' + (x + 11) + '" y="86" text-anchor="middle">' + escapeHtml(bar.label) + '</text>';
      }).join('');

      const dailySvg = dailyBars.length > 0
        ? '<svg class="dash-svg" viewBox="0 0 244 92" role="img" aria-label="Horas por día de la semana">' + barCols + '</svg>'
        : '<div class="empty-state">Sin datos diarios en esta semana.</div>';

      const stageRows = (d.stageBreakdown || []).map((st) =>
        '<div class="dash-stage-row">' +
          '<span>' + escapeHtml(st.label) + '</span>' +
          '<span>' + st.count + ' (' + st.percent + '%)</span>' +
        '</div>'
      ).join('');

      const qa = d.qaSummary;
      const qaChartHtml = qa && qa.totalPlans > 0
        ? '<div class="dash-card">' +
            '<div class="dash-card-title">Pruebas QA (Mis Test Plans: ' + qa.totalPlans + ' · Pass rate ' + qa.passRatePercent + '%)</div>' +
            (qa.statusBars || []).map((sb) => {
              const w = Math.max(sb.count > 0 ? 6 : 0, Math.min(200, Math.round((sb.percent / 100) * 200)));
              const barCls =
                sb.tone === 'passed' ? 'chart-bar-passed' :
                sb.tone === 'failed' ? 'chart-bar-failed' :
                sb.tone === 'blocked' ? 'chart-bar-blocked' :
                'chart-bar-notrun';
              return '<div class="dash-hbar-item">' +
                '<div class="dash-hbar-meta">' +
                  '<span class="dash-hbar-label">' + escapeHtml(sb.label) + '</span>' +
                  '<span class="dash-hbar-val">' + sb.count + ' (' + sb.percent + '%)</span>' +
                '</div>' +
                '<svg class="dash-svg" viewBox="0 0 200 10" aria-hidden="true">' +
                  '<rect class="chart-bar-track" x="0" y="1" width="200" height="8" rx="4" />' +
                  (w > 0 ? '<rect class="' + barCls + '" x="0" y="1" width="' + w + '" height="8" rx="4" />' : '') +
                '</svg>' +
              '</div>';
            }).join('') +
          '</div>'
        : '';

      els.dashboardRoot.innerHTML =
        '<div class="dash-kpi-grid">' +
          '<div class="dash-kpi-card">' +
            '<span class="dash-kpi-label">Total semana</span>' +
            '<span class="dash-kpi-val">' + escapeHtml(fmtHours(d.totalWeekHours)) + '</span>' +
          '</div>' +
          '<div class="dash-kpi-card">' +
            '<span class="dash-kpi-label">Día con más horas</span>' +
            '<span class="dash-kpi-val">' + escapeHtml(d.peakDay ? d.peakDay.label + ' (' + fmtHours(d.peakDay.hours) + ')' : '—') + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="dash-card">' +
          '<div class="dash-card-title">Horas por día</div>' +
          dailySvg +
        '</div>' +
        '<div class="dash-card">' +
          '<div class="dash-card-title">Top actividades con más horas</div>' +
          renderHorizontalSvgBars(d.topActivities, 'chart-bar-task') +
        '</div>' +
        '<div class="dash-card">' +
          '<div class="dash-card-title">Horas por Feature / Proyecto</div>' +
          renderHorizontalSvgBars(d.hoursByFeatureOrProject, 'chart-bar-feature') +
        '</div>' +
        qaChartHtml +
        '<div class="dash-card">' +
          '<div class="dash-card-title">Avance por estado</div>' +
          stageRows +
        '</div>';
    }

    function renderQaPlans() {
      if (!els.qaPlansList) return;
      if (state.loading) {
        els.qaPlansList.innerHTML = '<div class="empty-state">Cargando tus Test Plans de QA...</div>';
        return;
      }
      const allPlans = Array.isArray(state.qaTestPlans) ? state.qaTestPlans : [];
      const q = qaSearchText.trim().toLowerCase();
      const filtered = allPlans.filter((p) => {
        if (q) {
          const hay = (String(p.id) + ' ' + p.name + ' ' + (p.project ? p.project.name : '')).toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (qaStatusFilter === 'FAILED') {
          return (p.failedCount || 0) > 0 || (p.blockedCount || 0) > 0;
        }
        if (qaStatusFilter === 'PASSED') {
          return (p.passedCount || 0) > 0 && (p.failedCount || 0) === 0 && (p.blockedCount || 0) === 0 && (p.notRunCount || 0) === 0;
        }
        if (qaStatusFilter === 'PROCESS') {
          return String(p.state || '').toLowerCase() !== 'terminado';
        }
        return true;
      });

      if (filtered.length === 0) {
        els.qaPlansList.innerHTML = '<div class="empty-state">No se encontraron Test Plans creados por ti con este filtro.</div>';
        return;
      }

      const renderQaPlanCard = (p) => {
        const assigneesStr = (p.assignees || []).map((a) => a.fullName).join(', ') || 'Sin tester asignado';
        const isExpanded = expandedQaPlanIds.has(p.id);
        const linkedBtn = p.linkedEntity
          ? '<button class="qa-link-btn" type="button" data-open-kind="' + escapeHtml(p.linkedEntity.kind) + '" data-open-id="' + p.linkedEntity.id + '">Vinculado: ' + escapeHtml(p.linkedEntity.kind) + ' #' + p.linkedEntity.id + ' ' + escapeHtml(p.linkedEntity.name) + '</button>'
          : '';

        let detailsHtml = '';
        if (isExpanded) {
          if (!p.detailsLoaded) {
            detailsHtml = '<div class="qa-details-box"><div class="muted">Cargando Test Cases, ejecuciones y comentarios del tester...</div></div>';
          } else {
            const statusPill = (st) => {
              const cls =
                st === 'Passed' ? 'qa-pill qa-pill-pass' :
                st === 'Failed' ? 'qa-pill qa-pill-fail' :
                st === 'Blocked' ? 'qa-pill qa-pill-block' :
                'qa-pill qa-pill-notrun';
              return '<span class="' + cls + '">' + escapeHtml(st) + '</span>';
            };

            const testCasesHtml = (p.testCases || []).length > 0
              ? '<div class="notif-group-heading">Test Cases del Plan (' + p.testCases.length + ')</div>' +
                p.testCases.map((tc) =>
                  '<div class="qa-case-row">' +
                    '<div class="qa-case-top">' +
                      '<button class="qa-link-btn" type="button" data-open-tc="' + tc.id + '">#' + tc.id + ' ' + escapeHtml(tc.name) + '</button>' +
                      statusPill(tc.lastStatus) +
                    '</div>' +
                  '</div>'
                ).join('')
              : '';

            const caseRows = (p.caseRuns || []).length > 0
              ? '<div class="notif-group-heading">Último Run — Casos probados (' + p.caseRuns.length + ')</div>' +
                p.caseRuns.map((cr) =>
                  '<div class="qa-case-row">' +
                    '<div class="qa-case-top">' +
                      (cr.testCaseId
                        ? '<button class="qa-link-btn" type="button" data-open-tc="' + cr.testCaseId + '">#' + cr.testCaseId + ' ' + escapeHtml(cr.name) + '</button>'
                        : '<span>' + escapeHtml(cr.name) + '</span>') +
                      statusPill(cr.status) +
                    '</div>' +
                    (cr.sanitizedCommentHtml ? '<div class="qa-case-comment">' + cr.sanitizedCommentHtml + '</div>' : '') +
                  '</div>'
                ).join('')
              : '<div class="muted">Sin ejecuciones registradas en el último run.</div>';

            const planComments = (p.comments || []).length > 0
              ? '<div class="notif-group-heading">Comentarios del Test Plan</div>' +
                p.comments.map((cm) =>
                  '<div class="qa-case-row">' +
                    '<div class="qa-case-top"><span>' + escapeHtml(cm.authorName) + '</span></div>' +
                    '<div class="qa-case-comment">' + (cm.sanitizedHtml || '') + '</div>' +
                  '</div>'
                ).join('')
              : '';

            detailsHtml = '<div class="qa-details-box">' + testCasesHtml + caseRows + planComments + '</div>';
          }
        }

        return '<article class="activity-card">' +
          '<div class="card-top">' +
            '<span class="card-id">#' + p.id + '</span>' +
            '<span class="type-pill">Test Plan</span>' +
            '<span class="card-title">' + escapeHtml(p.name) + '</span>' +
            '<span class="stage-badge">' + escapeHtml(p.state) + '</span>' +
          '</div>' +
          '<div class="ts-card-meta">' +
            '<div class="card-parent">Tester / Asignados: ' + escapeHtml(assigneesStr) + '</div>' +
            (p.totalRuns > 0 ? '<div class="card-parent">Runs ejecutados: ' + p.totalRuns + (p.lastRun && p.lastRun.bugsCount > 0 ? ' · Bugs: ' + p.lastRun.bugsCount : '') + '</div>' : '') +
            linkedBtn +
          '</div>' +
          '<div class="qa-pills-row">' +
            '<span class="qa-pill qa-pill-pass">✓ ' + (p.passedCount || 0) + ' Passed</span>' +
            '<span class="qa-pill qa-pill-fail">✕ ' + (p.failedCount || 0) + ' Failed</span>' +
            ((p.blockedCount || 0) > 0 ? '<span class="qa-pill qa-pill-block">⊘ ' + p.blockedCount + ' Blocked</span>' : '') +
            '<span class="qa-pill qa-pill-notrun">○ ' + (p.notRunCount || 0) + ' Not Run</span>' +
          '</div>' +
          '<div class="qa-pills-row">' +
            '<button class="qa-link-btn" type="button" data-toggle-qa="' + p.id + '" data-last-run="' + (p.lastRun ? p.lastRun.id : '') + '">' +
              (isExpanded ? 'Ocultar Test Cases y comentarios ▲' : 'Ver Test Cases y comentarios ▼') +
            '</button>' +
          '</div>' +
          detailsHtml +
        '</article>';
      };

      // Clasificar Test Plans en 3 categorías de estatus (Failed, Pending, Passed) y sub-agrupar por proyecto
      const classifyBucket = (p) => {
        const passed = p.lastRun ? (p.lastRun.passedCount || 0) : (p.passedCount || 0);
        const failed = p.lastRun ? (p.lastRun.failedCount || 0) : (p.failedCount || 0);
        const blocked = p.lastRun ? (p.lastRun.blockedCount || 0) : (p.blockedCount || 0);
        const notRun = p.lastRun ? (p.lastRun.notRunCount || 0) : (p.notRunCount || 0);
        if (failed > 0 || blocked > 0) return 'failed';
        if (passed > 0 && notRun === 0) return 'passed';
        return 'pending';
      };

      const buckets = [
        { key: 'failed', label: 'Fallidos / Bloqueados (Failed)', plans: [] },
        { key: 'pending', label: 'Pendientes / En proceso (Pending)', plans: [] },
        { key: 'passed', label: 'Aprobados (Passed)', plans: [] }
      ];
      for (const p of filtered) {
        const bKey = classifyBucket(p);
        const target = buckets.find((b) => b.key === bKey);
        if (target) target.plans.push(p);
      }

      const forceExpandQa = Boolean(qaSearchText.trim());
      els.qaPlansList.innerHTML = buckets.map((bucket) => {
        const isBucketCollapsed = !forceExpandQa && collapsedQaBuckets.has(bucket.key);
        const projectGroups = [];
        const groupMap = new Map();
        for (const p of bucket.plans) {
          const projName = (p.project && p.project.name) ? p.project.name : 'Sin Proyecto';
          let grp = groupMap.get(projName);
          if (!grp) {
            grp = { projectName: projName, plans: [] };
            groupMap.set(projName, grp);
            projectGroups.push(grp);
          }
          grp.plans.push(p);
        }
        projectGroups.sort((a, b) => a.projectName.localeCompare(b.projectName, 'es', { sensitivity: 'base' }));

        const bodyContent = projectGroups.length === 0
          ? '<div class="muted">Sin Test Plans en esta categoría.</div>'
          : projectGroups.map((grp) => {
              const projKey = bucket.key + '::' + grp.projectName;
              const isCollapsed = !forceExpandQa && !expandedQaProjects.has(projKey);
              return '<div class="accordion-group">' +
                '<button class="accordion-header' + (isCollapsed ? ' collapsed' : '') + '" type="button" data-qa-proj="' + escapeHtml(projKey) + '">' +
                  '<span>' + escapeHtml(grp.projectName) + ' (' + grp.plans.length + ')</span>' +
                  accordionChevronSvg() +
                '</button>' +
                '<div class="accordion-body' + (isCollapsed ? ' hidden' : '') + '">' +
                  grp.plans.map(renderQaPlanCard).join('') +
                '</div>' +
              '</div>';
            }).join('');

        return '<div class="qa-bucket-group">' +
          '<button class="qa-bucket-header bucket-' + bucket.key + (isBucketCollapsed ? ' collapsed' : '') + '" type="button" data-qa-bucket="' + bucket.key + '">' +
            '<span>' + escapeHtml(bucket.label) + ' (' + bucket.plans.length + ')</span>' +
            accordionChevronSvg() +
          '</button>' +
          '<div class="qa-bucket-body' + (isBucketCollapsed ? ' hidden' : '') + '">' +
            bodyContent +
          '</div>' +
        '</div>';
      }).join('');

      els.qaPlansList.querySelectorAll('[data-qa-bucket]').forEach((hdr) => {
        hdr.addEventListener('click', () => {
          const key = hdr.getAttribute('data-qa-bucket');
          if (!key) return;
          if (collapsedQaBuckets.has(key)) {
            collapsedQaBuckets.delete(key);
          } else {
            collapsedQaBuckets.add(key);
          }
          renderQaPlans();
        });
      });

      els.qaPlansList.querySelectorAll('[data-qa-proj]').forEach((hdr) => {
        hdr.addEventListener('click', () => {
          const proj = hdr.getAttribute('data-qa-proj');
          if (!proj) return;
          if (expandedQaProjects.has(proj)) expandedQaProjects.delete(proj);
          else expandedQaProjects.add(proj);
          renderQaPlans();
        });
      });

      els.qaPlansList.querySelectorAll('[data-open-tc]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tcId = Number(btn.getAttribute('data-open-tc'));
          if (Number.isFinite(tcId)) {
            post('selectTestCase', { id: tcId });
          }
        });
      });

      els.qaPlansList.querySelectorAll('[data-open-kind]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const kind = btn.getAttribute('data-open-kind');
          const id = Number(btn.getAttribute('data-open-id'));
          if (kind && Number.isFinite(id)) {
            post('selectActivity', { kind, id });
          }
        });
      });

      els.qaPlansList.querySelectorAll('[data-toggle-qa]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const planId = Number(btn.getAttribute('data-toggle-qa'));
          const rawRun = btn.getAttribute('data-last-run');
          const lastRunId = rawRun ? Number(rawRun) : undefined;
          if (!Number.isFinite(planId)) return;
          if (expandedQaPlanIds.has(planId)) {
            expandedQaPlanIds.delete(planId);
            renderQaPlans();
          } else {
            expandedQaPlanIds.add(planId);
            renderQaPlans();
            const plan = allPlans.find((item) => item.id === planId);
            if (plan && !plan.detailsLoaded) {
              post('loadTestPlanDetails', { testPlanId: planId, lastRunId });
            }
          }
        });
      });
    }

    els.configureCtaBtn.addEventListener('click', () => post('configureConnection'));
    els.gearBtn.addEventListener('click', () => post('openSettingsMenu'));
    els.tabTree.addEventListener('click', () => post('switchMainTab', { tab: 'TREE' }));
    els.tabQaTests?.addEventListener('click', () => post('switchMainTab', { tab: 'QA_TESTS' }));
    els.qaSearchInput?.addEventListener('input', (e) => {
      qaSearchText = e.target.value || '';
      renderQaPlans();
    });
    els.qaStatusFilter?.addEventListener('change', (e) => {
      qaStatusFilter = e.target.value || 'ALL';
      renderQaPlans();
    });
    els.tabTimesheet.addEventListener('click', () => post('switchMainTab', { tab: 'TIMESHEET' }));
    els.tabAssignments.addEventListener('click', () => post('switchMainTab', { tab: 'VIEWS' }));
    els.tabNotifications?.addEventListener('click', () => post('switchMainTab', { tab: 'NOTIFICATIONS' }));
    els.tabDashboard?.addEventListener('click', () => post('switchMainTab', { tab: 'DASHBOARD' }));
    els.markAllReadBtn?.addEventListener('click', () => post('markAllNotificationsRead'));
    els.tsSidebarStageSelect?.addEventListener('change', (e) => {
      selectedTimesheetStage = e.target.value || 'ALL';
      renderTimesheet();
    });
    els.treeSearchInput.addEventListener('input', (e) => post('searchTree', { query: e.target.value }));
    els.treeCollapseBtn.addEventListener('click', toggleCollapseAllTree);
    els.openFullTimesheetBtn.addEventListener('click', () => post('openFullTimesheet'));
    els.tsExportExcelBtn.addEventListener('click', () => {
      if (els.tsExportMonthSelect.value) {
        post('exportMonthlyTimesheet', { yearMonth: els.tsExportMonthSelect.value });
      }
    });
    els.projectSelect.addEventListener('change', (e) => {
      const v = e.target.value;
      post('updateFilter', { projectId: v === 'ALL' ? 'ALL' : Number(v) });
    });
    els.teamSelect.addEventListener('change', (e) => {
      const v = e.target.value;
      post('updateFilter', { teamId: v === 'ALL' ? 'ALL' : Number(v) });
    });
    els.userSelect.addEventListener('change', (e) => {
      const v = e.target.value;
      post('updateFilter', { userId: v === 'ALL' ? 'ALL' : Number(v) });
    });
    els.textSearchInput.addEventListener('input', (e) => post('updateFilter', { searchText: e.target.value }));
    els.stageFilterSelect?.addEventListener('change', (e) => post('updateFilter', { stageKey: e.target.value || 'Todas' }));
    els.clearFiltersBtn.addEventListener('click', () => post('clearFilters'));

    document.addEventListener('click', (ev) => {
      const btn = ev.target && ev.target.closest ? ev.target.closest('[data-start-timer="1"]') : null;
      if (!btn) return;
      ev.preventDefault();
      ev.stopPropagation();
      const taskId = Number(btn.getAttribute('data-timer-id'));
      if (!taskId) return;
      const rawRem = btn.getAttribute('data-timer-remain');
      const initialRemainHours = rawRem !== null && rawRem !== '' ? Number(rawRem) : undefined;
      post('startTaskTimer', {
        taskId,
        taskTitle: btn.getAttribute('data-timer-title') || ('Task #' + taskId),
        projectName: btn.getAttribute('data-timer-project') || undefined,
        initialRemainHours: Number.isFinite(initialRemainHours) ? initialRemainHours : undefined
      });
    }, true);

    window.addEventListener('message', (event) => {
      const msg = event.data;
      if (!msg) return;
      if (msg.type === 'stateUpdate') {
        state = msg.payload;
        render();
      } else if (msg.type === 'toggleCollapseAll') {
        toggleCollapseAllTree();
      } else if (msg.type === 'timerSaveResult') {
        timerStopSaving = false;
        if (msg.payload && msg.payload.ok) {
          timerStopConfirmOpen = false;
          timerStopError = '';
        } else {
          timerStopError = (msg.payload && msg.payload.errorMessage) || 'No se pudo guardar el tiempo.';
        }
        renderActiveTimerBanner();
      }
    });

    post('ready');
  </script>
</body>
</html>`;
}
