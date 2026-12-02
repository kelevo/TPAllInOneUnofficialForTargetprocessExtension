export interface WelcomeHtmlOptions {
  readonly cspSource: string;
  readonly nonce: string;
  readonly version: string;
}

/**
 * Construye el HTML de la Pantalla de Bienvenida / Onboarding de TP All in one - Unofficial for Targetprocess extension.
 * - CSP estricta con `nonce` (cero atributos `style=""` inline).
 * - Tour visual interactivo por las 5 capacidades del sistema.
 * - Sección destacada de créditos para Patrick J. Hernandez.
 */
export function buildWelcomeWebviewHtml(options: WelcomeHtmlOptions): string {
  const { cspSource, nonce, version } = options;
  const safeVersion = version.replace(/[<>&"]/g, '');

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${cspSource} https: data:; style-src ${cspSource} 'nonce-${nonce}'; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Bienvenida — TP All in one - Unofficial for Targetprocess extension</title>
  <style nonce="${nonce}">
    :root {
      --tp-bg: var(--vscode-editor-background);
      --tp-surface: var(--vscode-sideBar-background, var(--vscode-editorWidget-background));
      --tp-fg: var(--vscode-editor-foreground);
      --tp-muted: var(--vscode-descriptionForeground);
      --tp-border: var(--vscode-panel-border, rgba(160, 160, 180, 0.28));
      --tp-accent: var(--vscode-activityBarBadge-background, var(--vscode-focusBorder, var(--vscode-textLink-foreground, #e879f9)));
      --tp-accent-fg: var(--vscode-activityBarBadge-foreground, var(--vscode-button-foreground, #ffffff));
      --tp-hover: var(--vscode-list-hoverBackground);
    }

    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px 32px 44px;
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size, 13px);
      color: var(--tp-fg);
      background: var(--tp-bg);
      line-height: 1.55;
    }

    .container {
      max-width: 920px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 22px;
    }

    .hero {
      background: var(--tp-surface);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 45%, var(--tp-border));
      border-radius: 14px;
      padding: 24px 26px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .hero-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .brand-row {
      display: inline-flex;
      align-items: center;
      gap: 12px;
    }

    .brand-icon {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: color-mix(in srgb, #ffffff 92%, var(--tp-bg));
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border: 1px solid color-mix(in srgb, var(--tp-accent) 45%, var(--tp-border));
      flex-shrink: 0;
    }

    .brand-logo-svg {
      width: 32px;
      height: 32px;
      display: block;
    }

    .hero-title {
      margin: 0;
      font-size: 20px;
      font-weight: 700;
    }

    .hero-subtitle {
      margin: 2px 0 0;
      color: var(--tp-muted);
      font-size: 13px;
    }

    .version-pill {
      font-size: 11px;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--tp-accent) 18%, var(--tp-bg));
      color: var(--tp-accent);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 50%, var(--tp-border));
      white-space: nowrap;
    }

    .quick-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      padding-top: 4px;
    }

    .primary-btn {
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      border: none;
      border-radius: 999px;
      padding: 7px 16px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .primary-btn:hover {
      filter: brightness(1.08);
    }

    .secondary-btn {
      background: transparent;
      color: var(--tp-fg);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 55%, var(--tp-border));
      border-radius: 999px;
      padding: 7px 14px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .secondary-btn:hover {
      background: var(--tp-hover);
    }

    .tour-section {
      background: var(--tp-surface);
      border: 1px solid var(--tp-border);
      border-radius: 14px;
      padding: 20px 22px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .tour-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .section-title {
      margin: 0;
      font-size: 15px;
      font-weight: 700;
    }

    .step-counter {
      font-size: 11.5px;
      color: var(--tp-muted);
      font-weight: 600;
    }

    .tour-tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .tour-tab-btn {
      background: var(--tp-bg);
      color: var(--tp-fg);
      border: 1px solid var(--tp-border);
      border-radius: 999px;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
    }

    .tour-tab-btn.active {
      background: var(--tp-accent);
      color: var(--tp-accent-fg);
      border-color: var(--tp-accent);
      font-weight: 600;
    }

    .tour-panel {
      background: var(--tp-bg);
      border: 1px solid var(--tp-border);
      border-radius: 10px;
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .tour-panel.hidden {
      display: none;
    }

    .tour-panel h3 {
      margin: 0;
      font-size: 15px;
      color: var(--tp-accent);
    }

    .tour-panel p {
      margin: 0;
      color: var(--tp-fg);
    }

    .tour-list {
      margin: 4px 0 0;
      padding-left: 18px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .skills-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(155px, 1fr));
      gap: 8px;
      margin-top: 6px;
    }

    .skill-chip {
      background: var(--tp-surface);
      border: 1px solid color-mix(in srgb, var(--tp-accent) 40%, var(--tp-border));
      border-radius: 8px;
      padding: 8px 10px;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .skill-chip code {
      color: var(--tp-accent);
      font-weight: 700;
      font-size: 12px;
    }

    .skill-chip span {
      font-size: 11px;
      color: var(--tp-muted);
    }

    .skill-example {
      margin-top: 4px;
      padding: 4px 6px;
      border-radius: 6px;
      background: var(--tp-bg);
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 10.5px;
      color: var(--tp-fg);
      border: 1px solid var(--tp-border);
    }

    .tip-box {
      margin-top: 6px;
      padding: 10px 12px;
      border-radius: 8px;
      background: color-mix(in srgb, var(--tp-accent) 10%, var(--tp-surface));
      border: 1px solid color-mix(in srgb, var(--tp-accent) 40%, var(--tp-border));
      font-size: 12px;
    }

    .tour-nav {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .security-note {
      font-size: 11.5px;
      color: var(--tp-muted);
      border-top: 1px solid var(--tp-border);
      padding-top: 12px;
    }

    .credits-footer {
      text-align: center;
      font-size: 11px;
      color: #ffffff;
      opacity: 0.75;
      padding-top: 4px;
    }
  </style>
</head>
<body>
  <div class="container">
    <section class="hero">
      <div class="hero-top">
        <div class="brand-row">
          <span class="brand-icon" aria-hidden="true">
            <svg class="brand-logo-svg" viewBox="0 0 1920 1920" fill-rule="evenodd" clip-rule="evenodd" stroke-linejoin="round" stroke-miterlimit="2">
              <g transform="matrix(1.604482,0,0,1.604482,-605.048248,-1055.868511)">
                <path fill="rgb(26,25,83)" d="M915.05,692.931C952.409,671.362 998.437,671.362 1035.796,692.931L1433.214,922.38C1470.573,943.949 1493.587,983.811 1493.587,1026.949L1493.587,1485.848C1493.587,1528.986 1470.573,1568.848 1433.214,1590.417L1035.796,1819.866C998.437,1841.435 952.409,1841.435 915.05,1819.866L517.632,1590.417C480.273,1568.848 457.259,1528.986 457.259,1485.848L457.259,1026.949C457.259,983.811 480.273,943.949 517.632,922.38L915.05,692.931ZM951.407,755.902L553.988,985.352C539.127,993.932 529.972,1009.789 529.972,1026.949L529.972,1485.848C529.972,1503.008 539.127,1518.865 553.988,1527.445L951.407,1756.895C966.268,1765.475 984.578,1765.475 999.439,1756.895L1396.857,1527.445C1411.719,1518.865 1420.874,1503.008 1420.874,1485.848L1420.874,1026.949C1420.874,1009.789 1411.719,993.932 1396.857,985.352L999.439,755.902C984.578,747.322 966.268,747.322 951.407,755.902Z"/>
              </g>
              <g transform="matrix(1.140713,0,0,1.181144,-173.627708,-523.987955)">
                <path fill="rgb(22,46,147)" d="M888.278,708.388C941.945,677.403 1008.901,677.403 1062.568,708.388L1410.896,909.495C1462.185,939.106 1493.587,992.57 1493.587,1050.279L1493.587,1462.518C1493.587,1520.227 1462.185,1573.69 1410.896,1603.302L1062.568,1804.409C1008.901,1835.394 941.945,1835.394 888.278,1804.409L539.949,1603.302C488.661,1573.69 457.259,1520.227 457.259,1462.518L457.259,1050.279C457.259,992.57 488.661,939.106 539.949,909.495L888.278,708.388ZM940.757,793.168L592.428,994.275C572.026,1006.054 559.534,1027.322 559.534,1050.279L559.534,1462.518C559.534,1485.475 572.026,1506.742 592.428,1518.522L940.757,1719.629C962.105,1731.955 988.74,1731.955 1010.089,1719.629L1358.417,1518.522C1378.82,1506.743 1391.311,1485.475 1391.311,1462.518L1391.311,1050.279C1391.311,1027.322 1378.82,1006.054 1358.417,994.275L1010.089,793.168C988.74,780.842 962.105,780.842 940.757,793.168Z"/>
              </g>
              <g transform="matrix(0.712619,0,0,0.737877,243.945039,32.932424)">
                <path fill="rgb(47,47,228)" d="M850.928,729.952C927.597,685.687 1023.249,685.687 1099.918,729.952L1375.456,889.034C1448.726,931.336 1493.587,1007.713 1493.587,1090.156L1493.587,1422.641C1493.587,1505.084 1448.726,1581.461 1375.456,1623.763L1099.918,1782.845C1023.249,1827.11 927.597,1827.11 850.928,1782.845L575.39,1623.763C502.12,1581.461 457.259,1505.084 457.259,1422.641L457.259,1090.156C457.259,1007.713 502.12,931.336 575.39,889.034L850.928,729.952ZM934.933,865.662L659.395,1024.744C635.565,1038.502 620.974,1063.342 620.974,1090.156L620.974,1422.641C620.974,1449.455 635.565,1474.295 659.395,1488.053L934.933,1647.135C959.868,1661.532 990.978,1661.532 1015.913,1647.135L1291.451,1488.053C1315.281,1474.295 1329.871,1449.455 1329.871,1422.641L1329.871,1090.156C1329.871,1063.342 1315.281,1038.502 1291.451,1024.744L1015.913,865.662C990.978,851.265 959.868,851.265 934.933,865.662Z"/>
              </g>
            </svg>
          </span>
          <div>
            <h1 class="hero-title">TP All in one - Unofficial for Targetprocess extension</h1>
            <p class="hero-subtitle">Visualización integral de Targetprocess, imputación manual controlada y puente Spec-Driven Development (OpenSpec) para VS Code y Antigravity IDE.</p>
          </div>
        </div>
        <span class="version-pill">v${safeVersion}</span>
      </div>

      <div class="quick-actions">
        <button id="btnConfigure" class="primary-btn" type="button">Configurar Conexión</button>
        <button id="btnTimesheet" class="secondary-btn" type="button">Abrir Hoja de tiempos</button>
        <button id="btnInstallSkills" class="secondary-btn" type="button">Instalar / Actualizar Skills y MCP</button>
      </div>
    </section>

    <section class="tour-section" aria-label="Tour interactivo de capacidades">
      <div class="tour-header">
        <h2 class="section-title">Tour de Capacidades</h2>
        <span id="stepCounter" class="step-counter">Paso 1 de 6</span>
      </div>

      <div class="tour-tabs" role="tablist">
        <button class="tour-tab-btn active" type="button" role="tab" data-step="0">1. Exploración, Alertas y Dashboard</button>
        <button class="tour-tab-btn" type="button" role="tab" data-step="1">2. Hoja de Tiempos y Excel</button>
        <button class="tour-tab-btn" type="button" role="tab" data-step="2">3. Pruebas QA (Test Plans y TCs)</button>
        <button class="tour-tab-btn" type="button" role="tab" data-step="3">4. Comentarios e IA (Generate)</button>
        <button class="tour-tab-btn" type="button" role="tab" data-step="4">5. MCP Read-Only Multi-IDE</button>
        <button class="tour-tab-btn" type="button" role="tab" data-step="5">6. Skills /tp-* con Ejemplos</button>
      </div>

      <article class="tour-panel" data-panel="0">
        <h3>Exploración de Árbol, Asignaciones, Notificaciones y Dashboard</h3>
        <p>Toda tu operación diaria de Targetprocess vive dentro del Activity Bar sin necesidad de cambiar de ventana:</p>
        <ul class="tour-list">
          <li><strong>Árbol completo (ícono de árbol en la cabecera)</strong>: navega Proyectos → Features → User Stories → Tasks/Bugs con búsqueda instantánea y botón <strong>Colapsar / Expandir todo</strong>.</li>
          <li><strong>Asignaciones en árbol jerárquico</strong>: agrupa tus actividades en <em>Proyecto &gt; Features (con Bugs/Tasks) &gt; User Stories &gt; Tasks y Bugs</em>, iniciando contraído por defecto (auto-expande al buscar) y con filtros combinables por Proyecto, Equipo, Usuario, texto y etapa.</li>
          <li><strong>Notificaciones inteligentes (Sidebar + Nativas del IDE)</strong>: globo contador en el ícono y alertas nativas en la campana de VS Code / Antigravity (sin spam) para <strong>Tasks</strong> con 0h restantes abiertas, <strong>User Stories / Features</strong> listas para cerrar, alertas de <strong>Pruebas QA</strong> y recordatorio diario a las <strong>17:00 hrs</strong> (lunes a sábado).</li>
          <li><strong>Dashboard temático</strong>: gráficas SVG adaptadas a los colores de tu tema mostrando horas semanales, día pico, horas por día, top actividades, horas por Feature/Proyecto, resultados de Pruebas QA y avance por estado.</li>
        </ul>
      </article>

      <article class="tour-panel hidden" data-panel="1">
        <h3>Hoja de Tiempos Semanal + Modal Add Time + Campos Personalizados y Estado</h3>
        <p>Lleva el control completo de tus horas, exporta tu reporte mensual y actualiza el estatus de tus entregables en segundos:</p>
        <ul class="tour-list">
          <li><strong>Vista diaria y filtros inteligentes</strong>: la pestaña <strong>Tiempos</strong> del Sidebar inicia filtrada en el <strong>día de hoy</strong> y permite filtrar por estado; en la <strong>Tabla completa</strong> semanal, cualquier tarea <em>Terminado</em> que tenga horas registradas esa semana permanece visible para que tus totales nunca se oculten.</li>
          <li><strong>Modal Add Time con descuento automático</strong>: haz clic en cualquier celda día/actividad para registrar <code>Spent (hours)</code>. Al escribir tus horas, <code>Remain (hours)</code> se descuenta automáticamente (por ejemplo, <code>10h - 5h = 5h</code>) y al pulsar <strong>Save</strong> se actualizan al instante la tabla, el Sidebar y el indicador <code>TP actualizado hasta DD/MM/AAAA</code> en la barra inferior.</li>
          <li><strong>Reporte mensual Excel (.xlsx)</strong>: selecciona un mes en el Sidebar y genera un reporte con sábados laborables (solo domingos inhábiles), <strong>ordenado cronológicamente por día laborado</strong> y con celdas combinadas y centradas automáticamente por Proyecto e ID de Historia de Usuario.</li>
          <li><strong>Custom fields y Cambio de Estado en el detalle</strong>: consulta todos los campos personalizados, edita <strong>Comentarios Estatus</strong> y <strong>Objetivo</strong> (incluso con el botón <strong>✨ Generate</strong> de IA) y cambia el estado de tu Task, User Story, Bug o Feature directamente desde el detalle.</li>
        </ul>
      </article>

      <article class="tour-panel hidden" data-panel="2">
        <h3>Pruebas QA: Mis Test Plans y Detalle de Test Cases</h3>
        <p>Da seguimiento directo a tus pruebas de QA sin abrir el navegador desde el ícono de bicho/QA en la cabecera del Sidebar:</p>
        <ul class="tour-list">
          <li><strong>Test Plans agrupados por Proyecto</strong>: muestra los Test Plans creados por ti agrupados por proyecto (contraídos por defecto), con buscador y filtros rápidos (<em>Todos</em>, <em>Con fallos/bloqueos</em>, <em>100% aprobados</em>, <em>En proceso</em>).</li>
          <li><strong>Métricas reales de ejecución</strong>: visualiza contadores exactos de <code>Passed</code>, <code>Failed</code>, <code>Blocked</code> y <code>Not Run</code>, testers asignados, entidad vinculada y comentarios del equipo de QA.</li>
          <li><strong>Detalle completo de cada Test Case (#TC)</strong>: haz clic en cualquier Test Case dentro de un Test Plan para abrirlo en una pestaña nueva del editor con su descripción, tabla estructurada <strong>Step | Expected result</strong> (con imágenes y tablas sanitizadas) y comentarios.</li>
          <li><strong>Integración con Notificaciones y Dashboard</strong>: los fallos/bloqueos o planes 100% aprobados generan alertas automáticas y se grafican en tu Dashboard.</li>
        </ul>
      </article>

      <article class="tour-panel hidden" data-panel="3">
        <h3>Comentarios Cronológicos y Generación Automática con IA (✨ Generate)</h3>
        <p>Comunica tus avances sin perder tiempo redactando textos técnicos para otras áreas:</p>
        <ul class="tour-list">
          <li><strong>Historial completo y ordenable</strong>: lee todos los comentarios de Tasks, User Stories, Bugs y Features ordenándolos por <em>Oldest first</em> o <em>Newest first</em>, con avatares de iniciales y HTML sanitizado.</li>
          <li><strong>¿Cómo funciona ✨ Generate?</strong> Al pulsar <strong>✨ Generate</strong> dentro de <strong>+ Add comment</strong> (o junto a <strong>Comentarios Estatus</strong> y <strong>Objetivo</strong>), la extensión analiza el título de tu actividad, los comentarios previos y tus últimos commits de Git en el repositorio local.</li>
          <li><strong>Lenguaje claro para directivos y negocio</strong>: traduce tus cambios técnicos en un borrador entendible para personas no técnicas (directivos, PMs y áreas usuarias), sin nombres crudos de clases ni jerga de código.</li>
          <li><strong>Control 100% humano</strong>: el texto generado siempre se coloca en el editor para que lo revises o ajustes antes de enviarlo manualmente con <strong>Add comment</strong> o <strong>Guardar campos</strong>.</li>
        </ul>
        <div class="tip-box">
          <strong>Tip:</strong> También puedes copiar el detalle completo de cualquier historia o tarea en formato Markdown limpio desde el botón <strong>Copiar Markdown</strong>.
        </div>
      </article>

      <article class="tour-panel hidden" data-panel="4">
        <h3>Servidor MCP Read-Only (100% GET) e Instalador Multi-IDE</h3>
        <p>Conecta tus agentes de IA al contexto real de Targetprocess sin ningún riesgo de modificar o borrar datos por accidente:</p>
        <ul class="tour-list">
          <li><strong>Garantía estricta de solo lectura</strong>: el servidor MCP y todas las skills operan exclusivamente con peticiones <code>GET</code>; cualquier intento de <code>POST</code>, <code>PUT</code>, <code>PATCH</code> o <code>DELETE</code> es bloqueado a nivel de transporte.</li>
          <li><strong>4 herramientas MCP disponibles</strong>: <code>tp_get_assignments</code> (tus asignaciones), <code>tp_get_tree</code> (jerarquía completa), <code>tp_get_entity_detail</code> (descripción, comentarios, adjuntos y custom fields por #ID) y <code>tp_search_backlog</code> (búsqueda de historias/tareas).</li>
          <li><strong>Instalador Multi-IDE y Multi-Tecnología</strong>: al pulsar <strong>Instalar / Actualizar Skills y MCP</strong> puedes elegir tu IDE (<strong>Antigravity IDE</strong>, <strong>VS Code + GitHub Copilot</strong>, <strong>Cursor</strong>, <strong>Claude Code</strong> o <strong>Windsurf</strong>) y si deseas instalar las <strong>5 Skills de OpenSpec (/tp-*)</strong> o <strong>reglas portables sin OpenSpec</strong>.</li>
          <li><strong>Cero secretos en disco</strong>: tu <code>API_KEY</code> vive únicamente en <code>vscode.SecretStorage</code>; los archivos <code>mcp.json</code> o reglas generadas jamás contienen tokens.</li>
        </ul>
      </article>

      <article class="tour-panel hidden" data-panel="5">
        <h3>Suite de 5 Skills /tp-* para Flujo SDD (con Ejemplos)</h3>
        <p>Si trabajas con agentes de IA (Antigravity, Copilot, Cursor, etc.), invoca estas skills directamente en el chat usando el <code>#ID</code> de cualquier Feature, User Story o Task:</p>
        <div class="skills-grid">
          <div class="skill-chip">
            <code>/tp-analiza</code>
            <span>Cruza descripción, comentarios y adjuntos de TP contra tu código local para detectar reglas implícitas, ambigüedades y riesgos antes de programar.</span>
            <div class="skill-example">/tp-analiza #142121</div>
          </div>
          <div class="skill-chip">
            <code>/tp-spec</code>
            <span>Genera los artefactos OpenSpec completos (<code>proposal.md</code>, <code>design.md</code>, <code>spec.md</code>, <code>tasks.md</code> y matriz <code>test-cases.md</code>) trazables a TP.</span>
            <div class="skill-example">/tp-spec #142121</div>
          </div>
          <div class="skill-chip">
            <code>/tp-audita</code>
            <span>Audita tu último commit o diff de Git contra los criterios de aceptación y comentarios de TP, entregando veredicto (Cumple / Parcial / Faltante).</span>
            <div class="skill-example">/tp-audita #142125</div>
          </div>
          <div class="skill-chip">
            <code>/tp-drift</code>
            <span>Detecta desfases entre cambios recientes o comentarios nuevos en TP frente a tus specs locales en <code>openspec/</code> y tu código actual.</span>
            <div class="skill-example">/tp-drift #142121</div>
          </div>
          <div class="skill-chip">
            <code>/tp-resumen</code>
            <span>Compara tus commits del día contra tus tareas activas en TP y te propone un borrador listo para imputar tus horas diarias.</span>
            <div class="skill-example">/tp-resumen</div>
          </div>
        </div>
      </article>

      <div class="tour-nav">
        <button id="prevStepBtn" class="secondary-btn" type="button">Anterior</button>
        <button id="nextStepBtn" class="primary-btn" type="button">Siguiente</button>
      </div>
    </section>

    <div class="security-note">
      Seguridad: tu API Key vive exclusivamente en <code>vscode.SecretStorage</code>. El servidor MCP y las Skills <code>/tp-*</code> operan únicamente en modo lectura (<code>GET</code>); las escrituras manuales (horas y comentarios) solo ocurren bajo confirmación explícita en la UI.
    </div>

    <footer class="credits-footer">Créditos: Patrick J. Hernandez</footer>
  </div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const totalSteps = 6;
    let currentStep = 0;

    function updateStep(nextIndex) {
      currentStep = Math.max(0, Math.min(totalSteps - 1, nextIndex));
      const counter = document.getElementById('stepCounter');
      if (counter) {
        counter.textContent = 'Paso ' + (currentStep + 1) + ' de ' + totalSteps;
      }
      document.querySelectorAll('.tour-tab-btn').forEach((btn) => {
        const idx = Number(btn.getAttribute('data-step'));
        btn.classList.toggle('active', idx === currentStep);
      });
      document.querySelectorAll('.tour-panel').forEach((panel) => {
        const idx = Number(panel.getAttribute('data-panel'));
        panel.classList.toggle('hidden', idx !== currentStep);
      });
      const prevBtn = document.getElementById('prevStepBtn');
      const nextBtn = document.getElementById('nextStepBtn');
      if (prevBtn) prevBtn.disabled = currentStep === 0;
      if (nextBtn) nextBtn.textContent = currentStep === totalSteps - 1 ? 'Reiniciar tour' : 'Siguiente';
    }

    document.querySelectorAll('.tour-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-step'));
        if (Number.isFinite(idx)) updateStep(idx);
      });
    });

    document.getElementById('prevStepBtn')?.addEventListener('click', () => updateStep(currentStep - 1));
    document.getElementById('nextStepBtn')?.addEventListener('click', () => {
      if (currentStep >= totalSteps - 1) {
        updateStep(0);
      } else {
        updateStep(currentStep + 1);
      }
    });

    document.getElementById('btnConfigure')?.addEventListener('click', () => {
      vscode.postMessage({ type: 'configureConnection' });
    });
    document.getElementById('btnTimesheet')?.addEventListener('click', () => {
      vscode.postMessage({ type: 'openTimesheet' });
    });
    document.getElementById('btnInstallSkills')?.addEventListener('click', () => {
      vscode.postMessage({ type: 'installSkillsAndMcp' });
    });

    updateStep(0);
  </script>
</body>
</html>`;
}
