export interface DetailHtmlOptions {
  readonly cspSource: string;
  readonly nonce: string;
}

/**
 * Construye el HTML del panel de detalle de solo lectura en el editor
 * replicando `Tab_asignaciones_detalle.png`, incluyendo:
 * - Lista de `Tasks relacionadas` (clickeables) cuando la entidad es `Feature`
 * - Lista de `Comentarios` con nombre de autor y HTML sanitizado en `Task` / `Bug` / `UserStory`
 * - Color de acento del tema activo en íconos, badges y enlaces
 * - CSP estricta con `nonce` y cero atributos `style=""` inline.
 */
export function buildDetailWebviewHtml(options: DetailHtmlOptions): string {
  const { cspSource, nonce } = options;

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${cspSource} https:; style-src ${cspSource} 'nonce-${nonce}'; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Detalle de Targetprocess</title>
  <style nonce="${nonce}">
    :root {
      --tp-bg: var(--vscode-editor-background);
      --tp-surface: var(--vscode-sideBar-background, var(--vscode-editor-background));
      --tp-fg: var(--vscode-editor-foreground);
      --tp-muted: var(--vscode-descriptionForeground);
      --tp-accent: var(--vscode-activityBarBadge-background, var(--vscode-focusBorder, var(--vscode-textLink-foreground, var(--vscode-button-background))));
      --tp-accent-fg: var(--vscode-activityBarBadge-foreground, var(--vscode-button-foreground, #ffffff));
      --tp-border: var(--vscode-panel-border, rgba(160, 160, 180, 0.28));
      --tp-badge-bg: var(--vscode-badge-background, rgba(140, 140, 165, 0.25));
      --tp-badge-fg: var(--vscode-badge-foreground, var(--tp-fg));
      --tp-link: var(--tp-accent);
      --tp-hover: var(--vscode-list-hoverBackground);
    }

    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 18px 22px 28px;
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size, 13px);
      color: var(--tp-fg);
      background: var(--tp-bg);
      max-width: 820px;
    }

    .detail-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 12px;
      border-bottom: 1px solid color-mix(in srgb, var(--tp-accent) 45%, var(--tp-border));
    }

    .header-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .type-pill {
      font-size: 11px;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: 999px;
      background: var(--tp-badge-bg);
      color: var(--tp-badge-fg);
      flex-shrink: 0;
    }

    .stage-pill {
      font-size: 10.5px;
      font-weight: 600;
      padding: 2px 9px;
      border-radius: 999px;
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      white-space: nowrap;
      flex-shrink: 0;
    }

    .detail-title {
      font-size: 13.5px;
      font-weight: 600;
      word-break: break-word;
    }

    .close-btn {
      background: transparent;
      border: none;
      color: var(--tp-accent);
      cursor: pointer;
      width: 28px;
      height: 28px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      opacity: 0.9;
      flex-shrink: 0;
    }

    .close-btn:hover {
      opacity: 1;
      background: var(--tp-hover);
    }

    .meta-table {
      display: grid;
      grid-template-columns: 125px 1fr;
      gap: 9px 14px;
      padding: 16px 0;
      font-size: 12.5px;
      border-bottom: 1px solid color-mix(in srgb, var(--tp-accent) 45%, var(--tp-border));
    }

    .meta-label {
      color: var(--tp-fg);
      font-weight: 500;
    }

    .meta-value {
      color: var(--tp-muted);
      word-break: break-word;
    }

    .external-row {
      padding: 16px 0 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }

    .copy-md-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: transparent;
      color: var(--tp-fg);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 55%, var(--tp-border));
      border-radius: 999px;
      padding: 4px 11px;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
    }

    .copy-md-btn:hover {
      background: var(--tp-hover);
    }

    .copy-md-icon {
      width: 14px;
      height: 14px;
      color: var(--tp-accent);
      flex-shrink: 0;
    }

    .external-link {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      color: var(--tp-link);
      text-decoration: none;
      font-weight: 500;
      font-size: 12.5px;
    }

    .external-icon {
      width: 15px;
      height: 15px;
      flex-shrink: 0;
    }

    .external-link:hover {
      text-decoration: underline;
    }

    .description-box {
      font-size: 12.5px;
      line-height: 1.55;
      color: var(--tp-fg);
      word-break: break-word;
      padding-bottom: 16px;
    }

    .description-box a {
      color: var(--tp-link);
    }

    .description-box h3 {
      margin: 14px 0 8px;
      font-size: 13.5px;
      font-weight: 700;
      color: var(--tp-fg);
    }

    .description-box table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      margin-top: 8px;
      background: var(--tp-surface);
      border: 1px solid var(--tp-border);
      border-radius: 10px;
      overflow: hidden;
      font-size: 12px;
    }

    .description-box thead {
      background: color-mix(in srgb, var(--tp-accent) 14%, var(--tp-surface));
    }

    .description-box th {
      text-align: left;
      padding: 9px 12px;
      font-weight: 700;
      color: var(--tp-fg);
      border-bottom: 1px solid var(--tp-border);
      border-right: 1px solid color-mix(in srgb, var(--tp-border) 60%, transparent);
    }

    .description-box th:first-child,
    .description-box td:first-child {
      width: 40px;
      text-align: center;
      color: var(--tp-muted);
    }

    .description-box td {
      vertical-align: top;
      padding: 10px 12px;
      border-bottom: 1px solid var(--tp-border);
      border-right: 1px solid color-mix(in srgb, var(--tp-border) 50%, transparent);
      line-height: 1.5;
      word-break: break-word;
    }

    .description-box td p {
      margin: 0 0 6px;
    }

    .description-box td p:last-child {
      margin-bottom: 0;
    }

    .description-box tr:last-child td {
      border-bottom: none;
    }

    .description-box th:last-child,
    .description-box td:last-child {
      border-right: none;
    }

    .tp-media-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin: 6px 4px 6px 0;
      padding: 5px 10px;
      border-radius: 8px;
      background: color-mix(in srgb, var(--tp-accent) 14%, var(--tp-bg));
      border: 1px dashed color-mix(in srgb, var(--tp-accent) 60%, var(--tp-border));
      color: var(--tp-fg);
      font-size: 11.5px;
      font-weight: 600;
      text-decoration: none;
    }

    .tp-media-chip:hover {
      background: color-mix(in srgb, var(--tp-accent) 24%, var(--tp-bg));
      text-decoration: none;
    }

    .tp-media-icon {
      width: 15px;
      height: 15px;
      color: var(--tp-accent);
      flex-shrink: 0;
    }

    .section-block {
      margin-top: 16px;
      padding-top: 14px;
      border-top: 1px solid color-mix(in srgb, var(--tp-accent) 40%, var(--tp-border));
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .section-heading {
      font-size: 13px;
      font-weight: 600;
      color: var(--tp-fg);
      margin: 0;
    }

    .related-tasks-list, .comments-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .related-task-card {
      width: 100%;
      text-align: left;
      background: var(--tp-surface);
      color: var(--tp-fg);
      border: 1px solid color-mix(in srgb, var(--tp-fg) 20%, transparent);
      border-radius: 10px;
      padding: 10px 12px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .related-task-card:hover {
      border-color: var(--tp-accent);
      background: var(--tp-hover);
    }

    .task-card-top {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }

    .task-id {
      font-size: 11px;
      font-weight: 600;
      color: var(--tp-accent);
      flex-shrink: 0;
    }

    .task-title {
      flex: 1;
      min-width: 0;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .task-meta-line {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 11px;
      color: var(--tp-muted);
    }

    .comment-card {
      background: var(--tp-surface);
      border: 1px solid color-mix(in srgb, var(--tp-fg) 18%, transparent);
      border-radius: 10px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .comment-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 11.5px;
    }

    .comment-author-wrap {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }

    .comment-avatar {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: color-mix(in srgb, var(--tp-accent) 24%, var(--tp-badge-bg));
      color: var(--tp-accent);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 55%, var(--tp-border));
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;
      font-weight: 700;
      flex-shrink: 0;
      user-select: none;
    }

    .comments-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }

    .comments-controls {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    .sort-select {
      background: var(--tp-surface);
      color: var(--tp-fg);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 50%, var(--tp-border));
      border-radius: 999px;
      padding: 4px 26px 4px 12px;
      font-family: inherit;
      font-size: 11px;
      cursor: pointer;
    }

    .composer-target-hint {
      font-size: 11px;
      color: var(--tp-muted);
      font-weight: 600;
    }

    .generate-ai-btn {
      margin-left: auto;
      background: color-mix(in srgb, var(--tp-accent) 18%, var(--tp-bg));
      color: var(--tp-accent);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 55%, var(--tp-border));
      border-radius: 999px;
      padding: 3px 10px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }

    .generate-ai-btn:hover {
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
    }

    .generate-ai-btn:disabled {
      opacity: 0.55;
      cursor: wait;
    }

    .state-control-row {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .select-wrap {
      position: relative;
      display: inline-flex;
      align-items: center;
    }

    .select-chevron {
      position: absolute;
      right: 10px;
      width: 14px;
      height: 14px;
      color: var(--tp-accent);
      pointer-events: none;
    }

    .state-select {
      appearance: none;
      -webkit-appearance: none;
      background: var(--tp-surface);
      color: var(--tp-fg);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 55%, var(--tp-border));
      border-radius: 999px;
      font-family: inherit;
      height: 30px;
      padding: 0 32px 0 12px;
      box-sizing: border-box;
      line-height: 28px;
      font-size: 11.5px;
      cursor: pointer;
      outline: none;
    }

    .sort-select {
      appearance: none;
      -webkit-appearance: none;
      background: var(--tp-surface);
      color: var(--tp-fg);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 55%, var(--tp-border));
      border-radius: 999px;
      font-family: inherit;
      height: 30px;
      padding: 0 32px 0 12px;
      box-sizing: border-box;
      line-height: 28px;
      font-size: 11.5px;
      cursor: pointer;
      outline: none;
    }

    .date-mx-wrap {
      position: relative;
      display: flex;
      align-items: center;
      width: 100%;
    }

    .date-mx-input {
      width: 100%;
      padding-right: 32px;
      cursor: pointer;
    }

    .date-mx-btn {
      position: absolute;
      right: 4px;
      width: 24px;
      height: 24px;
      border: none;
      background: transparent;
      color: var(--tp-accent);
      border-radius: 6px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
    }

    .date-mx-btn:hover {
      background: var(--tp-hover);
    }

    .mx-cal-popover {
      position: absolute;
      top: calc(100% + 6px);
      right: 0;
      z-index: 40;
      width: 246px;
      background: var(--tp-surface);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 65%, var(--tp-border));
      border-radius: 10px;
      padding: 10px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.38);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .mx-cal-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }

    .mx-cal-month {
      font-size: 12px;
      font-weight: 700;
      color: var(--tp-fg);
      text-transform: capitalize;
    }

    .mx-cal-nav-btn {
      width: 26px;
      height: 26px;
      border-radius: 6px;
      border: 1px solid var(--tp-border);
      background: var(--tp-bg);
      color: var(--tp-fg);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
    }

    .mx-cal-nav-btn:hover {
      border-color: var(--tp-accent);
      background: var(--tp-hover);
    }

    .mx-cal-grid {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 3px;
      text-align: center;
    }

    .mx-cal-dow {
      font-size: 10px;
      font-weight: 700;
      color: var(--tp-muted);
      padding-bottom: 2px;
    }

    .mx-cal-day {
      height: 26px;
      border-radius: 6px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--tp-fg);
      font-size: 11.5px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0;
    }

    .mx-cal-day:hover {
      background: var(--tp-hover);
      border-color: color-mix(in srgb, var(--tp-accent) 55%, var(--tp-border));
    }

    .mx-cal-day.today {
      border-color: var(--tp-accent);
      font-weight: 700;
    }

    .mx-cal-day.selected {
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      font-weight: 700;
    }

    .mx-cal-footer {
      display: flex;
      justify-content: flex-end;
    }

    .mx-cal-today-btn {
      background: transparent;
      color: var(--tp-accent);
      border: none;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      padding: 2px 6px;
      border-radius: 6px;
    }

    .mx-cal-today-btn:hover {
      background: var(--tp-hover);
    }

    .state-save-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      height: 30px;
      box-sizing: border-box;
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      border: none;
      border-radius: 999px;
      padding: 0 14px;
      font-size: 11.5px;
      font-weight: 600;
      line-height: 1;
      cursor: pointer;
    }

    .state-save-btn:disabled {
      opacity: 0.55;
      cursor: wait;
    }

    .detail-timer-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      height: 30px;
      padding: 0 13px;
      box-sizing: border-box;
      border-radius: 999px;
      border: 1.5px solid var(--tp-accent);
      background: color-mix(in srgb, var(--tp-accent) 18%, transparent);
      color: var(--tp-accent);
      font-family: inherit;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.12s ease, color 0.12s ease;
    }

    .detail-timer-btn:hover {
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
    }

    .progress-control-row {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .quick-time-card {
      margin-top: 8px;
      background: var(--tp-surface);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 55%, var(--tp-border));
      border-radius: 10px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .quick-time-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }

    .quick-time-field {
      display: flex;
      flex-direction: column;
      gap: 3px;
      font-size: 11px;
      color: var(--tp-muted);
    }

    .quick-time-input {
      height: 30px;
      box-sizing: border-box;
      background: var(--tp-bg);
      color: var(--tp-fg);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 45%, var(--tp-border));
      border-radius: 8px;
      padding: 0 9px;
      font-family: inherit;
      font-size: 12px;
      outline: none;
    }

    .quick-time-input:focus {
      border-color: var(--tp-accent);
    }

    .entity-charts-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 10px;
    }

    .entity-chart-card {
      background: var(--tp-surface);
      border: 1px solid var(--tp-border);
      border-radius: 10px;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .entity-chart-title {
      font-size: 12px;
      font-weight: 700;
      color: var(--tp-fg);
    }

    .entity-hbar-item {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .entity-hbar-meta {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: 11px;
    }

    .entity-hbar-label {
      flex: 1;
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--tp-fg);
    }

    .entity-hbar-val {
      color: var(--tp-muted);
      font-weight: 600;
      flex-shrink: 0;
    }

    .entity-progress-bar {
      -webkit-appearance: none;
      appearance: none;
      width: 100%;
      height: 9px;
      border: none;
      border-radius: 999px;
      overflow: hidden;
      background: color-mix(in srgb, var(--tp-fg) 14%, transparent);
      display: block;
    }

    .entity-progress-bar::-webkit-progress-bar {
      background: color-mix(in srgb, var(--tp-fg) 14%, transparent);
      border-radius: 999px;
    }

    .entity-progress-hours::-webkit-progress-value {
      background: var(--vscode-charts-blue, var(--tp-accent));
      border-radius: 999px;
    }

    .entity-progress-recent::-webkit-progress-value {
      background: var(--vscode-charts-green, var(--tp-accent));
      border-radius: 999px;
    }

    .ai-btn-icon {
      width: 14px;
      height: 14px;
      flex-shrink: 0;
    }

    .cf-details {
      margin-top: 16px;
      background: var(--tp-surface);
      border: 1px solid var(--tp-border);
      border-radius: 10px;
      padding: 10px 14px;
    }

    .cf-summary {
      cursor: pointer;
      font-size: 13px;
      font-weight: 700;
      color: var(--tp-fg);
      user-select: none;
    }

    .cf-grid {
      margin-top: 10px;
      display: grid;
      grid-template-columns: 170px minmax(0, 1fr);
      gap: 8px 14px;
      align-items: start;
      font-size: 12px;
    }

    .cf-name {
      color: var(--tp-muted);
      font-weight: 600;
      padding-top: 3px;
    }

    .cf-value {
      color: var(--tp-fg);
      word-break: break-word;
    }

    .cf-textarea {
      width: 100%;
      min-height: 54px;
      background: var(--tp-bg);
      color: var(--tp-fg);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 45%, var(--tp-border));
      border-radius: 8px;
      padding: 6px 9px;
      font-family: inherit;
      font-size: 12px;
      resize: vertical;
      outline: none;
    }

    .cf-textarea:focus {
      border-color: var(--tp-accent);
    }

    .cf-edit-cell {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .cf-edit-toolbar {
      display: flex;
      justify-content: flex-end;
    }

    .cf-gen-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      height: 30px;
      box-sizing: border-box;
      background: color-mix(in srgb, var(--tp-accent) 18%, var(--tp-bg));
      color: var(--tp-accent);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 55%, var(--tp-border));
      border-radius: 999px;
      padding: 0 12px;
      font-size: 11.5px;
      font-weight: 600;
      line-height: 1;
      cursor: pointer;
    }

    .cf-gen-btn:hover {
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
    }

    .cf-gen-btn:disabled {
      opacity: 0.55;
      cursor: wait;
    }

    .cf-actions {
      margin-top: 10px;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 8px;
    }

    .cf-status-msg {
      font-size: 11.5px;
      color: var(--tp-muted);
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

    .add-comment-toggle-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      height: 30px;
      box-sizing: border-box;
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      border: none;
      border-radius: 999px;
      padding: 0 13px;
      font-size: 11.5px;
      font-weight: 600;
      line-height: 1;
      cursor: pointer;
    }

    .add-comment-toggle-btn:hover {
      filter: brightness(1.06);
    }

    .composer-card {
      background: var(--tp-surface);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 50%, var(--tp-border));
      border-radius: 10px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .composer-format-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .fmt-btn {
      background: transparent;
      color: var(--tp-fg);
      border: 1px solid var(--tp-border);
      border-radius: 6px;
      padding: 2px 8px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }

    .fmt-btn:hover {
      background: var(--tp-hover);
      border-color: var(--tp-accent);
    }

    .composer-textarea {
      width: 100%;
      min-height: 78px;
      background: var(--tp-bg);
      color: var(--tp-fg);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 40%, var(--tp-border));
      border-radius: 8px;
      padding: 8px 10px;
      font-family: inherit;
      font-size: 12px;
      resize: vertical;
      outline: none;
    }

    .composer-textarea:focus {
      border-color: var(--tp-accent);
    }

    .composer-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }

    .notify-checks {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-size: 11.5px;
      color: var(--tp-muted);
    }

    .notify-checks label {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      cursor: pointer;
    }

    .notify-checks input[type="checkbox"] {
      accent-color: var(--tp-accent);
      margin: 0;
    }

    .composer-actions {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .secondary-pill-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      height: 30px;
      box-sizing: border-box;
      background: transparent;
      color: var(--tp-fg);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 50%, var(--tp-border));
      border-radius: 999px;
      padding: 0 13px;
      font-size: 11.5px;
      line-height: 1;
      cursor: pointer;
    }

    .secondary-pill-btn:hover {
      background: var(--tp-hover);
    }

    .hidden {
      display: none !important;
    }

    .comment-author {
      font-weight: 600;
      color: var(--tp-accent);
    }

    .comment-date {
      color: var(--tp-muted);
      font-size: 11px;
    }

    .comment-body {
      font-size: 12px;
      line-height: 1.5;
      color: var(--tp-fg);
      word-break: break-word;
    }

    .comment-body a {
      color: var(--tp-link);
    }

    .muted {
      color: var(--tp-muted);
    }

    .error-box {
      padding: 14px;
      border-radius: 8px;
      border: 1px solid var(--tp-border);
      color: var(--vscode-errorForeground, #f48771);
      margin-top: 14px;
    }
  </style>
</head>
<body>
  <div id="root">
    <div class="muted">Cargando detalle...</div>
  </div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const root = document.getElementById('root');
    let commentSortOrder = 'oldest';
    let composerOpen = false;
    let lastRenderState = null;

    function getAuthorInitials(fullName) {
      const clean = String(fullName || '').trim();
      if (!clean) return '?';
      const parts = clean.split(/\\s+/).filter(Boolean);
      if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }

    function sortComments(comments, order) {
      return [...comments].sort((a, b) => {
        const aMs = a.createDate ? Date.parse(a.createDate) : 0;
        const bMs = b.createDate ? Date.parse(b.createDate) : 0;
        const safeA = Number.isFinite(aMs) ? aMs : 0;
        const safeB = Number.isFinite(bMs) ? bMs : 0;
        const diff = safeA !== safeB ? safeA - safeB : a.id - b.id;
        return order === 'oldest' ? diff : -diff;
      });
    }

    const CLOSE_ICON_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M18.3 5.70997C17.91 5.31997 17.28 5.31997 16.89 5.70997L12 10.59L7.10997 5.69997C6.71997 5.30997 6.08997 5.30997 5.69997 5.69997C5.30997 6.08997 5.30997 6.71997 5.69997 7.10997L10.59 12L5.69997 16.89C5.30997 17.28 5.30997 17.91 5.69997 18.3C6.08997 18.69 6.71997 18.69 7.10997 18.3L12 13.41L16.89 18.3C17.28 18.69 17.91 18.69 18.3 18.3C18.69 17.91 18.69 17.28 18.3 16.89L13.41 12L18.3 7.10997C18.68 6.72997 18.68 6.08997 18.3 5.70997V5.70997Z"/></svg>';
    const OPEN_IN_NEW_SVG = '<svg class="external-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 19H5V5h7V3H5a2 2 0 00-2 2v14a2 2 0 002 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/></svg>';
    const COPY_MD_SVG = '<svg class="copy-md-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>';
    const AI_SPARK_SVG = '<svg class="ai-btn-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z"/></svg>';
    const AI_BTN_CONTENT = AI_SPARK_SVG + '<span>Generar con IA</span>';
    const ADD_TIME_ICON_SVG = '<svg class="ai-btn-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM17 13h-4v4h-2v-4H7v-2h4V7h2v4h4v2z"/></svg>';
    const SELECT_CHEVRON_SVG = '<svg class="select-chevron" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6z"/></svg>';
    const CALENDAR_ICON_SVG = '<svg class="ai-btn-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20a2 2 0 002 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2z"/></svg>';
    const CHEVRON_LEFT_SVG = '<svg class="ai-btn-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>';
    const CHEVRON_RIGHT_SVG = '<svg class="ai-btn-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>';
    const IMAGE_MEDIA_SVG = '<svg class="tp-media-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>';
    const FILE_MEDIA_SVG = '<svg class="tp-media-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/></svg>';
    const MX_MONTH_NAMES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
    let quickTimeOpen = false;

    function isoToMxDate(iso) {
      const m = /^(\\d{4})-(\\d{2})-(\\d{2})/.exec(String(iso || '').trim());
      return m ? (m[3] + '/' + m[2] + '/' + m[1]) : '';
    }

    function mxDateToIso(raw) {
      const clean = String(raw || '').trim();
      const mx = /^(\\d{1,2})[\\/\\-](\\d{1,2})[\\/\\-](\\d{4})$/.exec(clean);
      if (mx) {
        const dd = Number(mx[1]);
        const mm = Number(mx[2]);
        const yyyy = Number(mx[3]);
        const dt = new Date(Date.UTC(yyyy, mm - 1, dd));
        if (dt.getUTCFullYear() === yyyy && dt.getUTCMonth() === mm - 1 && dt.getUTCDate() === dd) {
          return String(yyyy) + '-' + String(mm).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
        }
        return null;
      }
      const iso = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(clean);
      return iso ? clean : null;
    }

    function escapeHtml(text) {
      return String(text ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function formatDate(iso) {
      if (!iso) return '—';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '—';
      const dd = String(d.getUTCDate()).padStart(2, '0');
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      return dd + '/' + mm + '/' + d.getUTCFullYear();
    }

    function formatProgress(progress) {
      if (!progress) return '—';
      const hoursPart =
        typeof progress.timeSpentHours === 'number' && typeof progress.effortHours === 'number' && progress.effortHours > 0
          ? progress.timeSpentHours + 'h / ' + progress.effortHours + 'h'
          : typeof progress.timeSpentHours === 'number'
            ? progress.timeSpentHours + 'h'
            : '';
      const pctPart = typeof progress.progressPercent === 'number' ? progress.progressPercent + '%' : '';
      return [hoursPart, pctPart].filter(Boolean).join(' - ') || '—';
    }

    function displayStage(stage) {
      return stage === 'To Do (Abierto)' ? 'Abierto' : stage;
    }

    function renderEntityChartsSection(charts) {
      if (!charts) {
        return '';
      }
      const topHours = Array.isArray(charts.topByHours) ? charts.topByHours : [];
      const recent = Array.isArray(charts.recentlyWorked) ? charts.recentlyWorked : [];

      const renderBars = (items, barClass, valFn) => {
        if (items.length === 0) {
          return '<div class="muted">Sin datos suficientes todavía.</div>';
        }
        return items.map((it) => {
          const pct = Math.max(6, Math.min(100, Math.round(it.percent || 0)));
          return '<div class="entity-hbar-item">' +
            '<div class="entity-hbar-meta">' +
              '<span class="entity-hbar-label" title="' + escapeHtml(it.label) + '">' + escapeHtml(it.label) + '</span>' +
              '<span class="entity-hbar-val">' + escapeHtml(valFn(it)) + '</span>' +
            '</div>' +
            '<progress class="entity-progress-bar ' + barClass + '" max="100" value="' + pct + '" aria-hidden="true"></progress>' +
          '</div>';
        }).join('');
      };

      return '<section class="section-block">' +
        '<h3 class="section-heading">Resumen visual de tareas (' + (charts.totalTasksAnalyzed || 0) + ' tareas · ' + (charts.totalHoursAcrossTasks || 0) + 'h)</h3>' +
        '<div class="entity-charts-grid">' +
          '<div class="entity-chart-card">' +
            '<div class="entity-chart-title">Top 3 tareas con más horas</div>' +
            renderBars(topHours, 'entity-progress-hours', (it) => it.hours + 'h') +
          '</div>' +
          '<div class="entity-chart-card">' +
            '<div class="entity-chart-title">3 tareas trabajadas recientemente</div>' +
            renderBars(recent, 'entity-progress-recent', (it) => (it.modifyDate ? formatDate(it.modifyDate) : '') + (it.hours > 0 ? ' · ' + it.hours + 'h' : '')) +
          '</div>' +
        '</div>' +
      '</section>';
    }

    function renderFeatureTasksSection(tasks) {
      const list = Array.isArray(tasks) ? tasks : [];
      if (list.length === 0) {
        return '<section class="section-block">' +
          '<h3 class="section-heading">Tasks relacionadas (0)</h3>' +
          '<div class="muted">No hay tasks asociadas a esta Feature</div>' +
        '</section>';
      }

      const cards = list.map((t) => {
        const usLine = t.userStory ? 'User Story #' + t.userStory.id + ' ' + t.userStory.name : '';
        const progressLine = formatProgress(t.progress);
        return '<button class="related-task-card" type="button" data-task-id="' + t.id + '">' +
          '<div class="task-card-top">' +
            '<span class="task-id">#' + t.id + '</span>' +
            '<span class="task-title">' + escapeHtml(t.title) + '</span>' +
            '<span class="stage-pill">' + escapeHtml(displayStage(t.stage)) + '</span>' +
          '</div>' +
          '<div class="task-meta-line">' +
            '<span>' + escapeHtml(usLine) + '</span>' +
            '<span>' + escapeHtml(progressLine === '—' ? '' : progressLine) + '</span>' +
          '</div>' +
        '</button>';
      }).join('');

      return '<section class="section-block">' +
        '<h3 class="section-heading">Tasks relacionadas (' + list.length + ')</h3>' +
        '<div class="related-tasks-list">' + cards + '</div>' +
      '</section>';
    }

    function renderCustomFieldsSection(customFields, entityId) {
      const list = Array.isArray(customFields) ? customFields : [];
      if (list.length === 0) {
        return '';
      }
      const hasEditable = list.some((cf) => cf.editable);
      const rows = list.map((cf) => {
        if (cf.editable) {
          return '<span class="cf-name">' + escapeHtml(cf.name) + '</span>' +
            '<div class="cf-edit-cell">' +
              '<textarea class="cf-textarea" data-cf-name="' + escapeHtml(cf.name) + '" placeholder="Escribe ' + escapeHtml(cf.name) + '...">' + escapeHtml(cf.value || '') + '</textarea>' +
              '<div class="cf-edit-toolbar">' +
                '<button class="cf-gen-btn" type="button" data-cf-gen="' + escapeHtml(cf.name) + '" title="Generar borrador automático con IA para ' + escapeHtml(cf.name) + '">' + AI_BTN_CONTENT + '</button>' +
              '</div>' +
            '</div>';
        }
        return '<span class="cf-name">' + escapeHtml(cf.name) + '</span>' +
          '<span class="cf-value">' + (cf.value ? escapeHtml(cf.value) : '<span class="muted">—</span>') + '</span>';
      }).join('');

      const saveBar = hasEditable
        ? '<div class="cf-actions">' +
            '<span id="cfStatusMsg" class="cf-status-msg"></span>' +
            '<button id="saveCustomFieldsBtn" class="state-save-btn" type="button" data-entity-id="' + entityId + '">Guardar campos</button>' +
          '</div>'
        : '';

      return '<details class="cf-details" open>' +
        '<summary class="cf-summary">Custom fields (' + list.length + ')</summary>' +
        '<div class="cf-grid">' + rows + '</div>' +
        saveBar +
      '</details>';
    }

    function renderCommentsSection(comments, entityId, entityTitle, entityKind) {
      const list = sortComments(Array.isArray(comments) ? comments : [], commentSortOrder);
      const cards = list.length > 0
        ? list.map((c) => {
            const author = c.authorName || 'Usuario desconocido';
            const initials = getAuthorInitials(author);
            const dateStr = formatDate(c.createDate);
            return '<article class="comment-card">' +
              '<div class="comment-header">' +
                '<span class="comment-author-wrap">' +
                  '<span class="comment-avatar" aria-hidden="true">' + escapeHtml(initials) + '</span>' +
                  '<span class="comment-author">' + escapeHtml(author) + '</span>' +
                '</span>' +
                '<span class="comment-date">' + escapeHtml(dateStr) + '</span>' +
              '</div>' +
              '<div class="comment-body">' +
                (c.sanitizedHtml || '<span class="muted">(Sin contenido)</span>') +
              '</div>' +
            '</article>';
          }).join('')
        : '<div class="muted">Sin comentarios registrados</div>';

      const composerHtml =
        '<form id="addCommentForm" class="composer-card' + (composerOpen ? '' : ' hidden') + '" data-entity-id="' + entityId + '" data-entity-kind="' + escapeHtml(entityKind || '') + '">' +
          '<div class="composer-target-hint">Destino: #' + entityId + ' ' + escapeHtml(entityTitle || '') + '</div>' +
          '<div class="composer-format-bar">' +
            '<button class="fmt-btn" type="button" data-fmt="bold" title="Negrita">B</button>' +
            '<button class="fmt-btn" type="button" data-fmt="italic" title="Cursiva">I</button>' +
            '<button class="fmt-btn" type="button" data-fmt="code" title="Código">&lt;/&gt;</button>' +
            '<button class="fmt-btn" type="button" data-fmt="list" title="Lista">• Lista</button>' +
            '<button id="generateCommentBtn" class="cf-gen-btn" type="button" title="Generar borrador ejecutivo no técnico basado en título, comentarios previos y cambios de Git">' + AI_BTN_CONTENT + '</button>' +
          '</div>' +
          '<textarea id="commentInput" class="composer-textarea" placeholder="Escribe un comentario..."></textarea>' +
          '<div id="commentFormError" class="error-box hidden"></div>' +
          '<div class="composer-footer">' +
            '<div class="notify-checks">' +
              '<label><input id="notifyCreatorChk" type="checkbox" /><span>Creator</span></label>' +
              '<label><input id="notifyAssignedChk" type="checkbox" /><span>Assigned people</span></label>' +
            '</div>' +
            '<div class="composer-actions">' +
              '<button id="cancelCommentBtn" class="secondary-pill-btn" type="button">Cancel</button>' +
              '<button id="submitCommentBtn" class="add-comment-toggle-btn" type="submit">Add comment</button>' +
            '</div>' +
          '</div>' +
        '</form>';

      return '<section class="section-block">' +
        '<div class="comments-toolbar">' +
          '<h3 class="section-heading">Comentarios (' + list.length + ')</h3>' +
          '<div class="comments-controls">' +
            '<span class="select-wrap">' +
              '<select id="commentSortSelect" class="sort-select" aria-label="Orden de comentarios">' +
                '<option value="oldest"' + (commentSortOrder === 'oldest' ? ' selected' : '') + '>Oldest first</option>' +
                '<option value="newest"' + (commentSortOrder === 'newest' ? ' selected' : '') + '>Newest first</option>' +
              '</select>' +
              SELECT_CHEVRON_SVG +
            '</span>' +
            '<button id="toggleAddCommentBtn" class="add-comment-toggle-btn" type="button">+ Add comment</button>' +
          '</div>' +
        '</div>' +
        composerHtml +
        '<div class="comments-list">' + cards + '</div>' +
      '</section>';
    }

    function render(state) {
      lastRenderState = state;
      if (state.loading) {
        root.innerHTML = '<div class="muted">Cargando detalle de #' + escapeHtml(state.itemId) + '...</div>';
        return;
      }

      if (state.errorMessage) {
        root.innerHTML =
          '<div class="detail-header">' +
            '<div class="header-left"><span class="detail-title">Detalle de Targetprocess</span></div>' +
            '<button id="closeBtn" class="close-btn" type="button" aria-label="Cerrar">' + CLOSE_ICON_SVG + '</button>' +
          '</div>' +
          '<div class="error-box">' + escapeHtml(state.errorMessage) + '</div>';
        document.getElementById('closeBtn')?.addEventListener('click', () => vscode.postMessage({ type: 'close' }));
      document.getElementById('copyMarkdownBtn')?.addEventListener('click', () => vscode.postMessage({ type: 'copyMarkdown' }));

      // Enriquecer marcadores de imagen y enlaces de adjuntos/View Full Size con ícono relleno
      root.querySelectorAll('.tp-media-chip').forEach((chip) => {
        chip.innerHTML = IMAGE_MEDIA_SVG + '<span>Imagen adjunta (ver en Targetprocess)</span>';
      });
      root.querySelectorAll('.description-box a').forEach((link) => {
        const text = (link.textContent || '').trim();
        const href = (link.getAttribute('href') || '').toLowerCase();
        if (/view full size/i.test(text) || href.includes('attachment.aspx') || /\\.(png|jpe?g|gif|webp|bmp)$/i.test(href)) {
          link.classList.add('tp-media-chip');
          link.innerHTML = IMAGE_MEDIA_SVG + '<span>Imagen adjunta — ' + escapeHtml(text || 'Ver en Targetprocess') + '</span>';
        } else if (/\\.(pdf|xlsx?|docx?|sql|zip|csv|txt)$/i.test(href) || /\\.(pdf|xlsx?|docx?|sql|zip|csv|txt)$/i.test(text)) {
          link.classList.add('tp-media-chip');
          link.innerHTML = FILE_MEDIA_SVG + '<span>Archivo adjunto — ' + escapeHtml(text) + '</span>';
        }
      });

      const toggleQtBtn = document.getElementById('toggleQuickTimeBtn');
      const qtForm = document.getElementById('quickTimeForm');
      const qtSpent = document.getElementById('qtSpentInput');
      const qtRemain = document.getElementById('qtRemainInput');
      const qtDateDisplay = document.getElementById('qtDateDisplay');
      const qtDatePickerBtn = document.getElementById('qtDatePickerBtn');
      const qtCalendarPopover = document.getElementById('qtCalendarPopover');
      const qtDesc = document.getElementById('qtDescInput');
      const qtErr = document.getElementById('qtErrorBox');
      let qtRemainManual = false;
      const qtInitialRemain = d.progress && typeof d.progress.timeRemainHours === 'number' ? d.progress.timeRemainHours : null;
      let selectedDateIso = todayIsoLocal;
      let calViewYear = Number(todayIsoLocal.slice(0, 4));
      let calViewMonth = Number(todayIsoLocal.slice(5, 7)) - 1; // 0..11

      const renderCalendar = () => {
        if (!qtCalendarPopover) return;
        const firstDay = new Date(calViewYear, calViewMonth, 1);
        const daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();
        const startOffset = (firstDay.getDay() + 6) % 7; // Lunes = 0 .. Domingo = 6

        let cells = '';
        for (let i = 0; i < startOffset; i += 1) {
          cells += '<span></span>';
        }
        for (let day = 1; day <= daysInMonth; day += 1) {
          const iso = calViewYear + '-' + String(calViewMonth + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
          const cls = ['mx-cal-day', iso === todayIsoLocal ? 'today' : '', iso === selectedDateIso ? 'selected' : ''].filter(Boolean).join(' ');
          cells += '<button class="' + cls + '" type="button" data-cal-iso="' + iso + '">' + day + '</button>';
        }

        qtCalendarPopover.innerHTML =
          '<div class="mx-cal-header">' +
            '<button class="mx-cal-nav-btn" type="button" data-cal-nav="-1" aria-label="Mes anterior">' + CHEVRON_LEFT_SVG + '</button>' +
            '<span class="mx-cal-month">' + escapeHtml(MX_MONTH_NAMES[calViewMonth] + ' ' + calViewYear) + '</span>' +
            '<button class="mx-cal-nav-btn" type="button" data-cal-nav="1" aria-label="Mes siguiente">' + CHEVRON_RIGHT_SVG + '</button>' +
          '</div>' +
          '<div class="mx-cal-grid">' +
            '<span class="mx-cal-dow">Lu</span><span class="mx-cal-dow">Ma</span><span class="mx-cal-dow">Mi</span><span class="mx-cal-dow">Ju</span><span class="mx-cal-dow">Vi</span><span class="mx-cal-dow">Sá</span><span class="mx-cal-dow">Do</span>' +
            cells +
          '</div>' +
          '<div class="mx-cal-footer">' +
            '<button class="mx-cal-today-btn" type="button" data-cal-today="1">Hoy (' + escapeHtml(isoToMxDate(todayIsoLocal)) + ')</button>' +
          '</div>';

        qtCalendarPopover.querySelectorAll('[data-cal-nav]').forEach((navBtn) => {
          navBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const delta = Number(navBtn.getAttribute('data-cal-nav'));
            const next = new Date(calViewYear, calViewMonth + delta, 1);
            calViewYear = next.getFullYear();
            calViewMonth = next.getMonth();
            renderCalendar();
          });
        });

        qtCalendarPopover.querySelectorAll('[data-cal-iso]').forEach((dayBtn) => {
          dayBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const iso = dayBtn.getAttribute('data-cal-iso');
            if (!iso) return;
            selectedDateIso = iso;
            if (qtDateDisplay) qtDateDisplay.value = isoToMxDate(iso);
            qtCalendarPopover.classList.add('hidden');
          });
        });

        qtCalendarPopover.querySelector('[data-cal-today]')?.addEventListener('click', (ev) => {
          ev.stopPropagation();
          selectedDateIso = todayIsoLocal;
          calViewYear = Number(todayIsoLocal.slice(0, 4));
          calViewMonth = Number(todayIsoLocal.slice(5, 7)) - 1;
          if (qtDateDisplay) qtDateDisplay.value = isoToMxDate(todayIsoLocal);
          qtCalendarPopover.classList.add('hidden');
        });
      };

      const toggleCalendar = (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (!qtCalendarPopover) return;
        const willOpen = qtCalendarPopover.classList.contains('hidden');
        if (willOpen) {
          calViewYear = Number(selectedDateIso.slice(0, 4));
          calViewMonth = Number(selectedDateIso.slice(5, 7)) - 1;
          renderCalendar();
          qtCalendarPopover.classList.remove('hidden');
        } else {
          qtCalendarPopover.classList.add('hidden');
        }
      };

      qtDatePickerBtn?.addEventListener('click', toggleCalendar);
      qtDateDisplay?.addEventListener('click', toggleCalendar);
      root.addEventListener('click', (ev) => {
        if (qtCalendarPopover && !qtCalendarPopover.classList.contains('hidden')) {
          const target = ev.target;
          if (target && target.closest && !target.closest('.date-mx-wrap')) {
            qtCalendarPopover.classList.add('hidden');
          }
        }
      });

      document.getElementById('startDetailTimerBtn')?.addEventListener('click', () => {
        vscode.postMessage({
          type: 'startTaskTimer',
          payload: {
            taskId: d.id,
            taskTitle: d.title,
            projectName: d.project ? d.project.name : undefined,
            initialRemainHours: qtInitialRemain !== null ? qtInitialRemain : undefined
          }
        });
      });

      toggleQtBtn?.addEventListener('click', () => {
        quickTimeOpen = !quickTimeOpen;
        qtForm?.classList.toggle('hidden', !quickTimeOpen);
        if (quickTimeOpen) qtSpent?.focus();
      });
      document.getElementById('qtCancelBtn')?.addEventListener('click', () => {
        quickTimeOpen = false;
        qtForm?.classList.add('hidden');
      });
      qtSpent?.addEventListener('input', () => {
        if (qtInitialRemain === null || qtRemainManual || !qtRemain) return;
        const sp = Number(qtSpent.value);
        if (!Number.isFinite(sp) || sp <= 0) {
          qtRemain.value = String(qtInitialRemain);
          return;
        }
        qtRemain.value = String(Math.max(0, Math.round((qtInitialRemain - sp) * 100) / 100));
      });
      qtRemain?.addEventListener('input', () => {
        qtRemainManual = true;
      });
      qtForm?.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const spentHours = Number(qtSpent ? qtSpent.value : 0);
        if (!Number.isFinite(spentHours) || spentHours <= 0) {
          if (qtErr) {
            qtErr.textContent = 'Ingresa horas invertidas mayores a 0.';
            qtErr.classList.remove('hidden');
          }
          return;
        }
        const resolvedDateIso = mxDateToIso(qtDateDisplay ? qtDateDisplay.value : selectedDateIso) || selectedDateIso;
        if (!resolvedDateIso) {
          if (qtErr) {
            qtErr.textContent = 'Ingresa una fecha válida en formato DD/MM/AAAA.';
            qtErr.classList.remove('hidden');
          }
          return;
        }
        qtErr?.classList.add('hidden');
        const submitBtn = document.getElementById('qtSubmitBtn');
        if (submitBtn) submitBtn.disabled = true;
        vscode.postMessage({
          type: 'submitDetailTimeEntry',
          payload: {
            entityId: d.id,
            entityType: d.kind,
            spentHours,
            remainHours: qtRemain && qtRemain.value !== '' ? Number(qtRemain.value) : undefined,
            dateIso: resolvedDateIso,
            description: qtDesc ? qtDesc.value : ''
          }
        });
      });
        return;
      }

      const d = state.detail;
      if (!d) {
        root.innerHTML = '<div class="muted">Selecciona una actividad en el panel izquierdo para ver su detalle.</div>';
        return;
      }

      const stageDisplay = displayStage(d.canonicalStage);
      const statesList = Array.isArray(d.availableStates) ? d.availableStates : [];
      const stageCellHtml = statesList.length > 0 && d.kind !== 'Project'
        ? '<span class="state-control-row">' +
            '<span class="select-wrap">' +
              '<select id="entityStateSelect" class="state-select" aria-label="Cambiar estado">' +
                statesList.map((st) => {
                  const isSelected = (d.stateId && st.id === d.stateId) ||
                    (!d.stateId && st.name.toLowerCase() === String(d.rawStage || '').toLowerCase());
                  return '<option value="' + st.id + '"' + (isSelected ? ' selected' : '') + '>' + escapeHtml(st.name) + '</option>';
                }).join('') +
              '</select>' +
              SELECT_CHEVRON_SVG +
            '</span>' +
            '<button id="saveStateBtn" class="state-save-btn" type="button">Cambiar</button>' +
            '<span id="stateStatusMsg" class="cf-status-msg"></span>' +
          '</span>'
        : '<span class="meta-value">' + escapeHtml(d.rawStage || stageDisplay) + '</span>';
      const parentStr = d.parent ? d.parent.kind + ' #' + d.parent.id + ' ' + d.parent.name : '—';
      const assigneesStr = (d.assignees || []).map((a) => a.fullName).join(', ') || 'Sin asignar';
      const todayIsoLocal = (() => {
        const now = new Date();
        return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
      })();
      const initialRemain = d.progress && typeof d.progress.timeRemainHours === 'number' ? d.progress.timeRemainHours : '';
      const canAddTime = d.kind === 'Task' || d.kind === 'UserStory' || d.kind === 'Bug' || d.kind === 'Feature';
      const DETAIL_TIMER_SVG = '<svg class="ai-btn-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67V7z"/></svg>';
      const startTimerBtnHtml = d.kind === 'Task'
        ? '<button id="startDetailTimerBtn" class="detail-timer-btn" type="button" title="Iniciar cronómetro para esta tarea">' + DETAIL_TIMER_SVG + '<span>Iniciar timer</span></button>'
        : '';
      const progressCellHtml = canAddTime
        ? '<span class="progress-control-row">' +
            '<span class="meta-value">' + escapeHtml(formatProgress(d.progress)) + '</span>' +
            '<button id="toggleQuickTimeBtn" class="state-save-btn" type="button">' + ADD_TIME_ICON_SVG + '<span>Agregar horas</span></button>' +
            startTimerBtnHtml +
          '</span>'
        : '<span class="meta-value">' + escapeHtml(formatProgress(d.progress)) + '</span>';

      const quickTimeFormHtml = canAddTime
        ? '<form id="quickTimeForm" class="quick-time-card' + (quickTimeOpen ? '' : ' hidden') + '" data-entity-id="' + d.id + '" data-entity-kind="' + escapeHtml(d.kind) + '">' +
            '<div class="quick-time-grid">' +
              '<label class="quick-time-field"><span>Spent (horas) *</span><input id="qtSpentInput" class="quick-time-input" type="number" step="0.25" min="0.25" max="24" required /></label>' +
              '<label class="quick-time-field"><span>Remain (horas)</span><input id="qtRemainInput" class="quick-time-input" type="number" step="0.25" min="0" max="1000" value="' + escapeHtml(String(initialRemain)) + '" /></label>' +
              '<label class="quick-time-field"><span>Fecha (DD/MM/AAAA)</span>' +
                '<span class="date-mx-wrap">' +
                  '<input id="qtDateDisplay" class="quick-time-input date-mx-input" type="text" readonly value="' + escapeHtml(isoToMxDate(todayIsoLocal)) + '" aria-label="Seleccionar fecha en calendario" required />' +
                  '<button id="qtDatePickerBtn" class="date-mx-btn" type="button" title="Seleccionar fecha en calendario" aria-label="Abrir calendario">' + CALENDAR_ICON_SVG + '</button>' +
                  '<div id="qtCalendarPopover" class="mx-cal-popover hidden" role="dialog" aria-label="Calendario de fecha"></div>' +
                '</span>' +
              '</label>' +
            '</div>' +
            '<input id="qtDescInput" class="quick-time-input" type="text" placeholder="Descripción opcional del trabajo realizado..." />' +
            '<div id="qtErrorBox" class="error-box hidden"></div>' +
            '<div class="cf-actions">' +
              '<span id="qtStatusMsg" class="cf-status-msg"></span>' +
              '<button id="qtCancelBtn" class="secondary-pill-btn" type="button">Cancelar</button>' +
              '<button id="qtSubmitBtn" class="state-save-btn" type="submit">Guardar horas</button>' +
            '</div>' +
          '</form>'
        : '';

      const plannedDatesHtml = (d.plannedStartDate || d.plannedEndDate)
        ? '<span class="meta-label">Planeado:</span><span class="meta-value">' +
            escapeHtml(formatDate(d.plannedStartDate) + ' → ' + formatDate(d.plannedEndDate)) +
          '</span>'
        : '';
      const extraMetaHtml =
        (d.releaseName ? '<span class="meta-label">Release:</span><span class="meta-value">' + escapeHtml(d.releaseName) + '</span>' : '') +
        (d.businessValue ? '<span class="meta-label">Valor de negocio:</span><span class="meta-value">' + escapeHtml(d.businessValue) + '</span>' : '') +
        (d.tags ? '<span class="meta-label">Tags:</span><span class="meta-value">' + escapeHtml(d.tags) + '</span>' : '');

      const customFieldsHtml = renderCustomFieldsSection(d.customFields, d.id);
      const showRelatedAndCharts = d.kind === 'Project' || d.kind === 'Feature' || d.kind === 'UserStory';
      const chartsHtml = showRelatedAndCharts ? renderEntityChartsSection(d.entityCharts) : '';
      const relatedTasksHtml = showRelatedAndCharts ? renderFeatureTasksSection(d.relatedTasks) : '';
      const extraSection = customFieldsHtml +
        chartsHtml +
        relatedTasksHtml +
        renderCommentsSection(d.comments, d.id, d.title, d.kind);

      root.innerHTML =
        '<header class="detail-header">' +
          '<div class="header-left">' +
            '<span class="type-pill">' + escapeHtml(d.typeBadge) + '</span>' +
            '<span class="detail-title">#' + d.id + ' ' + escapeHtml(d.title) + '</span>' +
          '</div>' +
          '<button id="closeBtn" class="close-btn" type="button" aria-label="Cerrar">' + CLOSE_ICON_SVG + '</button>' +
        '</header>' +
        '<section class="meta-table">' +
          '<span class="meta-label">Etapa:</span>' + stageCellHtml +
          '<span class="meta-label">Proyecto:</span><span class="meta-value">' + escapeHtml(d.project ? d.project.name : '—') + '</span>' +
          '<span class="meta-label">Equipo / Área:</span><span class="meta-value">' + escapeHtml(d.team ? d.team.name : '—') + '</span>' +
          '<span class="meta-label">Entidad padre:</span><span class="meta-value">' + escapeHtml(parentStr) + '</span>' +
          '<span class="meta-label">Asignados:</span><span class="meta-value">' + escapeHtml(assigneesStr) + '</span>' +
          '<span class="meta-label">Progreso / Horas:</span>' + progressCellHtml +
          '<span class="meta-label">Creado:</span><span class="meta-value">' + escapeHtml(formatDate(d.createDate)) + '</span>' +
          '<span class="meta-label">Modificado:</span><span class="meta-value">' + escapeHtml(formatDate(d.modifyDate)) + '</span>' +
          plannedDatesHtml +
          extraMetaHtml +
        '</section>' +
        quickTimeFormHtml +
        '<div class="external-row">' +
          '<a class="external-link" href="' + escapeHtml(d.entityUrl) + '" target="_blank" rel="noopener noreferrer"><span>Abrir en Targetprocess</span>' + OPEN_IN_NEW_SVG + '</a>' +
          '<button id="copyMarkdownBtn" class="copy-md-btn" type="button" title="Copiar detalle en formato Markdown">' + COPY_MD_SVG + '<span>Copiar Markdown</span></button>' +
        '</div>' +
        '<div class="description-box">' +
          (d.hasDescription ? d.sanitizedDescriptionHtml : '<span class="muted">Sin descripción registrada</span>') +
        '</div>' +
        extraSection;

      document.getElementById('closeBtn')?.addEventListener('click', () => vscode.postMessage({ type: 'close' }));
      document.getElementById('copyMarkdownBtn')?.addEventListener('click', () => vscode.postMessage({ type: 'copyMarkdown' }));

      // Enriquecer marcadores de imagen y enlaces de adjuntos/View Full Size con ícono relleno
      root.querySelectorAll('.tp-media-chip').forEach((chip) => {
        chip.innerHTML = IMAGE_MEDIA_SVG + '<span>Imagen adjunta (ver en Targetprocess)</span>';
      });
      root.querySelectorAll('.description-box a').forEach((link) => {
        const text = (link.textContent || '').trim();
        const href = (link.getAttribute('href') || '').toLowerCase();
        if (/view full size/i.test(text) || href.includes('attachment.aspx') || /\\.(png|jpe?g|gif|webp|bmp)$/i.test(href)) {
          link.classList.add('tp-media-chip');
          link.innerHTML = IMAGE_MEDIA_SVG + '<span>Imagen adjunta — ' + escapeHtml(text || 'Ver en Targetprocess') + '</span>';
        } else if (/\\.(pdf|xlsx?|docx?|sql|zip|csv|txt)$/i.test(href) || /\\.(pdf|xlsx?|docx?|sql|zip|csv|txt)$/i.test(text)) {
          link.classList.add('tp-media-chip');
          link.innerHTML = FILE_MEDIA_SVG + '<span>Archivo adjunto — ' + escapeHtml(text) + '</span>';
        }
      });

      const toggleQtBtn = document.getElementById('toggleQuickTimeBtn');
      const qtForm = document.getElementById('quickTimeForm');
      const qtSpent = document.getElementById('qtSpentInput');
      const qtRemain = document.getElementById('qtRemainInput');
      const qtDateDisplay = document.getElementById('qtDateDisplay');
      const qtDatePickerBtn = document.getElementById('qtDatePickerBtn');
      const qtCalendarPopover = document.getElementById('qtCalendarPopover');
      const qtDesc = document.getElementById('qtDescInput');
      const qtErr = document.getElementById('qtErrorBox');
      let qtRemainManual = false;
      const qtInitialRemain = d.progress && typeof d.progress.timeRemainHours === 'number' ? d.progress.timeRemainHours : null;
      let selectedDateIso = todayIsoLocal;
      let calViewYear = Number(todayIsoLocal.slice(0, 4));
      let calViewMonth = Number(todayIsoLocal.slice(5, 7)) - 1; // 0..11

      const renderCalendar = () => {
        if (!qtCalendarPopover) return;
        const firstDay = new Date(calViewYear, calViewMonth, 1);
        const daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();
        const startOffset = (firstDay.getDay() + 6) % 7; // Lunes = 0 .. Domingo = 6

        let cells = '';
        for (let i = 0; i < startOffset; i += 1) {
          cells += '<span></span>';
        }
        for (let day = 1; day <= daysInMonth; day += 1) {
          const iso = calViewYear + '-' + String(calViewMonth + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
          const cls = ['mx-cal-day', iso === todayIsoLocal ? 'today' : '', iso === selectedDateIso ? 'selected' : ''].filter(Boolean).join(' ');
          cells += '<button class="' + cls + '" type="button" data-cal-iso="' + iso + '">' + day + '</button>';
        }

        qtCalendarPopover.innerHTML =
          '<div class="mx-cal-header">' +
            '<button class="mx-cal-nav-btn" type="button" data-cal-nav="-1" aria-label="Mes anterior">' + CHEVRON_LEFT_SVG + '</button>' +
            '<span class="mx-cal-month">' + escapeHtml(MX_MONTH_NAMES[calViewMonth] + ' ' + calViewYear) + '</span>' +
            '<button class="mx-cal-nav-btn" type="button" data-cal-nav="1" aria-label="Mes siguiente">' + CHEVRON_RIGHT_SVG + '</button>' +
          '</div>' +
          '<div class="mx-cal-grid">' +
            '<span class="mx-cal-dow">Lu</span><span class="mx-cal-dow">Ma</span><span class="mx-cal-dow">Mi</span><span class="mx-cal-dow">Ju</span><span class="mx-cal-dow">Vi</span><span class="mx-cal-dow">Sá</span><span class="mx-cal-dow">Do</span>' +
            cells +
          '</div>' +
          '<div class="mx-cal-footer">' +
            '<button class="mx-cal-today-btn" type="button" data-cal-today="1">Hoy (' + escapeHtml(isoToMxDate(todayIsoLocal)) + ')</button>' +
          '</div>';

        qtCalendarPopover.querySelectorAll('[data-cal-nav]').forEach((navBtn) => {
          navBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const delta = Number(navBtn.getAttribute('data-cal-nav'));
            const next = new Date(calViewYear, calViewMonth + delta, 1);
            calViewYear = next.getFullYear();
            calViewMonth = next.getMonth();
            renderCalendar();
          });
        });

        qtCalendarPopover.querySelectorAll('[data-cal-iso]').forEach((dayBtn) => {
          dayBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const iso = dayBtn.getAttribute('data-cal-iso');
            if (!iso) return;
            selectedDateIso = iso;
            if (qtDateDisplay) qtDateDisplay.value = isoToMxDate(iso);
            qtCalendarPopover.classList.add('hidden');
          });
        });

        qtCalendarPopover.querySelector('[data-cal-today]')?.addEventListener('click', (ev) => {
          ev.stopPropagation();
          selectedDateIso = todayIsoLocal;
          calViewYear = Number(todayIsoLocal.slice(0, 4));
          calViewMonth = Number(todayIsoLocal.slice(5, 7)) - 1;
          if (qtDateDisplay) qtDateDisplay.value = isoToMxDate(todayIsoLocal);
          qtCalendarPopover.classList.add('hidden');
        });
      };

      const toggleCalendar = (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (!qtCalendarPopover) return;
        const willOpen = qtCalendarPopover.classList.contains('hidden');
        if (willOpen) {
          calViewYear = Number(selectedDateIso.slice(0, 4));
          calViewMonth = Number(selectedDateIso.slice(5, 7)) - 1;
          renderCalendar();
          qtCalendarPopover.classList.remove('hidden');
        } else {
          qtCalendarPopover.classList.add('hidden');
        }
      };

      qtDatePickerBtn?.addEventListener('click', toggleCalendar);
      qtDateDisplay?.addEventListener('click', toggleCalendar);
      root.addEventListener('click', (ev) => {
        if (qtCalendarPopover && !qtCalendarPopover.classList.contains('hidden')) {
          const target = ev.target;
          if (target && target.closest && !target.closest('.date-mx-wrap')) {
            qtCalendarPopover.classList.add('hidden');
          }
        }
      });

      document.getElementById('startDetailTimerBtn')?.addEventListener('click', () => {
        vscode.postMessage({
          type: 'startTaskTimer',
          payload: {
            taskId: d.id,
            taskTitle: d.title,
            projectName: d.project ? d.project.name : undefined,
            initialRemainHours: qtInitialRemain !== null ? qtInitialRemain : undefined
          }
        });
      });

      toggleQtBtn?.addEventListener('click', () => {
        quickTimeOpen = !quickTimeOpen;
        qtForm?.classList.toggle('hidden', !quickTimeOpen);
        if (quickTimeOpen) qtSpent?.focus();
      });
      document.getElementById('qtCancelBtn')?.addEventListener('click', () => {
        quickTimeOpen = false;
        qtForm?.classList.add('hidden');
      });
      qtSpent?.addEventListener('input', () => {
        if (qtInitialRemain === null || qtRemainManual || !qtRemain) return;
        const sp = Number(qtSpent.value);
        if (!Number.isFinite(sp) || sp <= 0) {
          qtRemain.value = String(qtInitialRemain);
          return;
        }
        qtRemain.value = String(Math.max(0, Math.round((qtInitialRemain - sp) * 100) / 100));
      });
      qtRemain?.addEventListener('input', () => {
        qtRemainManual = true;
      });
      qtForm?.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const spentHours = Number(qtSpent ? qtSpent.value : 0);
        if (!Number.isFinite(spentHours) || spentHours <= 0) {
          if (qtErr) {
            qtErr.textContent = 'Ingresa horas invertidas mayores a 0.';
            qtErr.classList.remove('hidden');
          }
          return;
        }
        const resolvedDateIso = mxDateToIso(qtDateDisplay ? qtDateDisplay.value : selectedDateIso) || selectedDateIso;
        if (!resolvedDateIso) {
          if (qtErr) {
            qtErr.textContent = 'Ingresa una fecha válida en formato DD/MM/AAAA.';
            qtErr.classList.remove('hidden');
          }
          return;
        }
        qtErr?.classList.add('hidden');
        const submitBtn = document.getElementById('qtSubmitBtn');
        if (submitBtn) submitBtn.disabled = true;
        vscode.postMessage({
          type: 'submitDetailTimeEntry',
          payload: {
            entityId: d.id,
            entityType: d.kind,
            spentHours,
            remainHours: qtRemain && qtRemain.value !== '' ? Number(qtRemain.value) : undefined,
            dateIso: resolvedDateIso,
            description: qtDesc ? qtDesc.value : ''
          }
        });
      });
      root.querySelectorAll('.related-task-card').forEach((btn) => {
        btn.addEventListener('click', () => {
          const taskId = Number(btn.getAttribute('data-task-id'));
          if (Number.isFinite(taskId)) {
            vscode.postMessage({ type: 'openTask', payload: { id: taskId } });
          }
        });
      });

      document.getElementById('saveStateBtn')?.addEventListener('click', () => {
        const selectEl = document.getElementById('entityStateSelect');
        const btn = document.getElementById('saveStateBtn');
        const statusEl = document.getElementById('stateStatusMsg');
        const stateId = Number(selectEl ? selectEl.value : 0);
        if (!Number.isInteger(stateId) || stateId <= 0) return;
        if (btn) btn.disabled = true;
        if (statusEl) statusEl.textContent = 'Actualizando...';
        vscode.postMessage({
          type: 'updateEntityState',
          payload: { entityId: d.id, entityType: d.kind, stateId }
        });
      });

      document.getElementById('saveCustomFieldsBtn')?.addEventListener('click', () => {
        const btn = document.getElementById('saveCustomFieldsBtn');
        const statusEl = document.getElementById('cfStatusMsg');
        const fields = [];
        root.querySelectorAll('.cf-textarea').forEach((ta) => {
          const name = ta.getAttribute('data-cf-name');
          if (name) {
            fields.push({ name, value: ta.value });
          }
        });
        if (fields.length === 0) return;
        if (btn) btn.disabled = true;
        if (statusEl) statusEl.textContent = 'Guardando...';
        vscode.postMessage({
          type: 'updateCustomFields',
          payload: { entityId: d.id, entityType: d.kind, fields }
        });
      });

      root.querySelectorAll('.cf-gen-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const fieldName = btn.getAttribute('data-cf-gen');
          if (!fieldName) return;
          btn.disabled = true;
          btn.textContent = 'Generando...';
          vscode.postMessage({
            type: 'generateCustomFieldText',
            payload: { entityId: d.id, fieldName }
          });
        });
      });

      document.getElementById('generateCommentBtn')?.addEventListener('click', () => {
        const genBtn = document.getElementById('generateCommentBtn');
        if (genBtn) {
          genBtn.disabled = true;
          genBtn.textContent = 'Generando...';
        }
        vscode.postMessage({
          type: 'generateExecutiveComment',
          payload: { entityId: d.id }
        });
      });

      const sortSelect = document.getElementById('commentSortSelect');
      sortSelect?.addEventListener('change', () => {
        commentSortOrder = sortSelect.value === 'newest' ? 'newest' : 'oldest';
        if (lastRenderState) render(lastRenderState);
      });

      const toggleBtn = document.getElementById('toggleAddCommentBtn');
      const commentForm = document.getElementById('addCommentForm');
      const commentInput = document.getElementById('commentInput');
      const cancelBtn = document.getElementById('cancelCommentBtn');
      const submitBtn = document.getElementById('submitCommentBtn');
      const commentErr = document.getElementById('commentFormError');

      toggleBtn?.addEventListener('click', () => {
        composerOpen = !composerOpen;
        commentForm?.classList.toggle('hidden', !composerOpen);
        if (composerOpen) commentInput?.focus();
      });

      cancelBtn?.addEventListener('click', () => {
        composerOpen = false;
        if (commentInput) commentInput.value = '';
        commentForm?.classList.add('hidden');
        commentErr?.classList.add('hidden');
      });

      root.querySelectorAll('.fmt-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!commentInput) return;
          const mode = btn.getAttribute('data-fmt');
          const snippet =
            mode === 'bold' ? '**texto**' :
            mode === 'italic' ? '*texto*' :
            mode === 'code' ? '\`codigo\`' :
            '\\n- elemento';
          commentInput.value = (commentInput.value ? commentInput.value + ' ' : '') + snippet;
          commentInput.focus();
        });
      });

      commentForm?.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const rawText = commentInput ? commentInput.value.trim() : '';
        if (!rawText) {
          if (commentErr) {
            commentErr.textContent = 'Escribe un comentario antes de enviar.';
            commentErr.classList.remove('hidden');
          }
          return;
        }
        commentErr?.classList.add('hidden');
        if (submitBtn) submitBtn.disabled = true;
        const notifyCreator = Boolean(document.getElementById('notifyCreatorChk')?.checked);
        const notifyAssigned = Boolean(document.getElementById('notifyAssignedChk')?.checked);
        vscode.postMessage({
          type: 'submitComment',
          payload: {
            entityId: d.id,
            entityType: d.kind,
            text: rawText,
            notifyCreator,
            notifyAssigned
          }
        });
      });
    }

    window.addEventListener('message', (event) => {
      const msg = event.data;
      if (msg && msg.type === 'detailUpdate') {
        render(msg.payload);
      } else if (msg && msg.type === 'commentResult') {
        const submitBtn = document.getElementById('submitCommentBtn');
        const commentErr = document.getElementById('commentFormError');
        const commentInput = document.getElementById('commentInput');
        if (submitBtn) submitBtn.disabled = false;
        if (msg.payload && msg.payload.ok) {
          composerOpen = false;
          if (commentInput) commentInput.value = '';
        } else if (commentErr) {
          commentErr.textContent =
            (msg.payload && msg.payload.errorMessage) || 'No se pudo publicar el comentario.';
          commentErr.classList.remove('hidden');
        }
      } else if (msg && msg.type === 'generatedComment') {
        const genBtn = document.getElementById('generateCommentBtn');
        const commentInput = document.getElementById('commentInput');
        if (genBtn) {
          genBtn.disabled = false;
          genBtn.innerHTML = AI_BTN_CONTENT;
        }
        if (msg.payload && msg.payload.ok && commentInput && typeof msg.payload.text === 'string') {
          commentInput.value = msg.payload.text;
          commentInput.focus();
        }
      } else if (msg && msg.type === 'generatedCustomFieldText') {
        const fieldName = msg.payload && msg.payload.fieldName;
        root.querySelectorAll('.cf-gen-btn').forEach((btn) => {
          if (btn.getAttribute('data-cf-gen') === fieldName) {
            btn.disabled = false;
            btn.innerHTML = AI_BTN_CONTENT;
          }
        });
        if (msg.payload && msg.payload.ok && typeof msg.payload.text === 'string') {
          root.querySelectorAll('.cf-textarea').forEach((ta) => {
            if (ta.getAttribute('data-cf-name') === fieldName) {
              ta.value = msg.payload.text;
              ta.focus();
            }
          });
        }
      } else if (msg && msg.type === 'detailTimeResult') {
        const submitBtn = document.getElementById('qtSubmitBtn');
        const qtErr = document.getElementById('qtErrorBox');
        if (submitBtn) submitBtn.disabled = false;
        if (msg.payload && msg.payload.ok) {
          quickTimeOpen = false;
        } else if (qtErr) {
          qtErr.textContent = (msg.payload && msg.payload.errorMessage) || 'No se pudieron registrar las horas.';
          qtErr.classList.remove('hidden');
        }
      } else if (msg && msg.type === 'customFieldsResult') {
        const btn = document.getElementById('saveCustomFieldsBtn');
        const statusEl = document.getElementById('cfStatusMsg');
        if (btn) btn.disabled = false;
        if (statusEl) {
          statusEl.textContent =
            msg.payload && msg.payload.ok
              ? 'Guardado correctamente.'
              : (msg.payload && msg.payload.errorMessage) || 'Error al guardar campos.';
        }
      } else if (msg && msg.type === 'entityStateResult') {
        const btn = document.getElementById('saveStateBtn');
        const statusEl = document.getElementById('stateStatusMsg');
        if (btn) btn.disabled = false;
        if (statusEl) {
          statusEl.textContent =
            msg.payload && msg.payload.ok
              ? 'Estado actualizado.'
              : (msg.payload && msg.payload.errorMessage) || 'Error al actualizar estado.';
        }
      }
    });

    vscode.postMessage({ type: 'ready' });
  </script>
</body>
</html>`;
}
