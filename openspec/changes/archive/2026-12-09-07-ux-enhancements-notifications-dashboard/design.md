# Design: Fase 7 — Custom Fields, Comentarios Ejecutivos IA, Notificaciones Inteligentes, Cambio de Estado, Filtros de Tiempos, Multi-IDE Skills y Dashboard

## Context

Ver [proposal.md](./proposal.md) para la motivación y las 9 mejoras solicitadas. La arquitectura actual separa estrictamente dominio puro (`src/domain/`, cero `vscode`), autenticación exclusiva en `SecretStorage` (`src/auth/`), cliente `GET` read-only (`src/client/TargetprocessClient.ts` + `HttpTransport.ts`), cliente `POST` manual exclusivo para UI (`src/client/TargetprocessUiWriteClient.ts` + `UiWriteHttpTransport.ts`), MCP Server read-only (`src/mcp/`) y Webviews con CSP estricta (`src/views/`).

## Goals / Non-Goals

**Goals:**
- Mantener 100% intacta la regla de cero imports de `vscode` en `src/domain/`, `src/client/` y `src/export/`.
- Mantener 100% Read-Only (`GET`) en `HttpTransport`, `TargetprocessClient` y `src/mcp/`.
- Usar exclusivamente `POST /api/v1/<Collection>/<id>` sobre `UiWriteHttpTransport` para editar los 2 Custom Fields permitidos (`Comentarios Estatus` y `Objetivo`) y cambiar `EntityState` (conforme a Targetprocess REST API v1, sin habilitar `PUT`/`PATCH`/`DELETE`).
- Garantizar cero atributos `style=""` inline en todos los Webviews, incluyendo las gráficas SVG del Dashboard (usando `width`/`height`/`viewBox` en SVG y variables CSS de VS Code/Antigravity).

**Non-Goals:**
- No instalar bibliotecas externas de gráficas (como Chart.js o D3) para mantener el bundle `.vsix` ligero (~3 MB) y libre de dependencias con problemas de CSP.
- No enviar código fuente ni credenciales a servicios externos de IA fuera del `vscode.lm` del host.

## Decisions

### 1. Custom Fields y Cambio de Estado (`custom-fields-and-state`)
- **Lectura (`TargetprocessClient.ts`, `GET`)**:
  - Ampliar `buildDetailIncludeSpec` para incluir `CustomFields` y `EntityState[Id,Name]`.
  - Mapear `customFields: TpCustomFieldItem[]` (`{ name, value, editable }`) marcando `editable: true` únicamente cuando el nombre normalizado coincide con `Comentarios Estatus` u `Objetivo`.
  - Consultar estados disponibles del tipo de entidad vía `GET /api/v1/EntityStates?where=(EntityType.Name eq '<kind>')` (reutilizando/ordenando por `NumericPriority` y deduplicando por nombre).
- **Escritura manual (`TargetprocessUiWriteClient.ts` + `uiWriteValidators.ts`, `POST`)**:
  - `validateCustomFieldsUpdate`: whitelist estricta `ALLOWED_EDITABLE_CUSTOM_FIELDS = new Set(['Comentarios Estatus', 'Objetivo'])`, rechaza cualquier otro campo y valida longitud máxima (`<= 2000` chars) + `assertSingleEntityTarget`.
  - `updateCustomFields`: envía `POST /api/v1/<Collection>/<id>` con `{ CustomFields: [{ Name, Value }] }`.
  - `validateEntityStateChange`: valida `assertSingleEntityTarget` + `stateId > 0`.
  - `updateEntityState`: envía `POST /api/v1/<Collection>/<id>` con `{ EntityState: { Id: stateId } }`.
  - `TpDetailWebviewPanel`: aplica bloqueo `inFlight` y verificación anti-*stale* (`payload.entityId === this.state.detail?.id`).

### 2. Generador de Comentarios Ejecutivos (`ai-executive-comment`)
- **Dominio puro (`src/domain/executiveCommentSynthesizer.ts`, cero `vscode`)**:
  - Construye el prompt ejecutivo (sin secretos, orientado a directivos/negocio, sin nombres de clases/archivos crudos) y provee un sintetizador determinista local (`synthesizeExecutiveCommentFallback`) que convierte mensajes de commit (`feat:`, `fix:`, `refactor:`) + título + comentarios previos en un resumen ejecutivo claro de 2–4 frases.
- **Integración en `TpDetailWebviewPanel.ts`**:
  - Al recibir `generateExecutiveComment`, obtiene los últimos commits de Git en modo lectura (`git log -n 8 --pretty=format:%s` en el workspace actual vía `child_process.execFile` con timeout corto), intenta invocar `vscode.lm.selectChatModels()` si el host ofrece un modelo, y si no está disponible o falla, usa `synthesizeExecutiveCommentFallback`.
  - Envía `{ type: 'generatedComment', payload: { text } }` al Webview para insertarlo en `#commentInput`; **nunca** publica automáticamente.

### 3. Notificaciones Inteligentes por Niveles + Badge + Dashboard (`smart-notifications-and-dashboard`)
- **Dominio puro (`src/domain/smartNotifications.ts`, cero `vscode`)**:
  - `buildSmartNotifications(input)`:
    - **Nivel 1 (Tasks)**: Tasks asignadas con `canonicalStage !== 'Terminado'` y `progress.timeRemainHours === 0` y `(progress.timeSpentHours ?? 0) > 0` → `id: 'task-finish-<id>'`, título `"Termina la tarea — <title>"`, acción abrir detalle.
    - **Nivel 2 (User Stories)**: User Stories no terminadas cuyas Tasks hijas conocidas estén todas en `Terminado` (o `timeRemainHours === 0` con `timeSpentHours > 0`) → `"Cierra la User Story — <title>"`.
    - **Nivel 3 (Features)**: Features no terminadas cuyas User Stories/Tasks hijas estén todas en `Terminado` → `"Revisa o cierra la Feature — <title>"`.
    - **Nivel 4 (Recordatorio 17:00 hrs)**: si aplica el recordatorio diario (reutilizando `shouldTriggerDailyReminder` de `timesheetStatusTracker.ts`), agrega la notificación `"Actualiza tus horas de hoy en Targetprocess"` con acción abrir Hoja de tiempos.
  - Persiste IDs leídos en `globalState` (`tpExtension.readNotificationIds`) y calcula `unreadCount` para asignarlo a `this.view.badge = unreadCount > 0 ? { value: unreadCount, tooltip: ... } : undefined` en `TpSidebarWebviewProvider`.
- **Dominio puro (`src/domain/dashboardMetrics.ts`, cero `vscode`)**:
  - `buildDashboardMetrics(timesheetModel, assignedItems)`: calcula:
    - `totalWeekHours`, `peakDay` (`{ label, dateIso, hours }`), `dailyBars` (7 días con porcentaje normalizado `0..100`),
    - `topActivities` (top 5 tareas/historias/bugs por horas en la semana),
    - `hoursByFeatureOrProject` (top 5 Features/Proyectos por horas),
    - `stageBreakdown` (conteo por etapa: Terminado, En progreso, Abierto/Otros).
  - En `sidebarHtmlBuilder.ts`, las 5 tabs (`Árbol | Tiempos | Asignaciones | Notificaciones | Dashboard`) usan un `grid-template-columns: repeat(5, minmax(0, 1fr))` con etiquetas compactas/tooltips y gráficas SVG puras coloreadas con `--tp-accent`, `--vscode-charts-blue`, `--vscode-charts-green`, `--vscode-charts-orange` y `--vscode-charts-purple`.

### 4. Mejoras de `Tiempos`, `Add Time` y Créditos Discretos
- **`calculateUpdatedRemain(initialRemain, spentHours)`** en `uiWriteValidators.ts`: retorna `Math.max(0, Math.round((initialRemain - spentHours) * 100) / 100)`; replicado en el listener `input` de `#spentHoursInput` en `timesheetHtmlBuilder.ts` (capturando `initialRemain` al abrir el modal y respetando ediciones manuales posteriores en `#remainHoursInput`).
- **Sidebar `Tiempos` día corriente por defecto**: `selectedDayKey` inicia en `todayIso` (si cae dentro de la semana actual, o la fecha local actual) en lugar de `ALL`, más un selector de filtro por estado (`ALL`, `Abierto`, `En progreso`, `En pruebas`, `Terminado`, etc.).
- **Tabla semanal `Hoja de tiempos`**: añade selector de filtro por estado; la función de filtrado en `timesheetHtmlBuilder.ts` (y helper en `timesheetBuilder.ts`) mantiene visible cualquier fila `Terminado` si `row.totalHours > 0` en la semana seleccionada.
- **Créditos discretos**: en `welcomeHtmlBuilder.ts`, se elimina `.credits-card` y se deja un `<footer class="credits-footer">Créditos: Patrick J. Hernandez</footer>` al final en color blanco sencillo (`#ffffff`) sin bordes ni badges.

### 5. Instalador Multi-IDE / Multi-Tecnología (`multi-ide-skills-installer`)
- Extender `SkillsProvisioner` con perfiles de destino:
  - **IDEs/Agentes**: `antigravity`, `vscode-copilot`, `cursor`, `claude-code`, `windsurf`.
  - **Modalidad**: `openspec` (las 5 Skills `/tp-*`) vs `generic` (reglas/instrucciones portables de Targetprocess Read-Only sin requerir OpenSpec).
  - Generadores puros e idempotentes que escriben solo rutas estándar del IDE seleccionado (`.agents/skills/`, `.github/copilot-instructions.md` + `.vscode/mcp.json`, `.cursor/rules/targetprocess-readonly.mdc` + `.cursor/mcp.json`, `CLAUDE.md` + `.mcp.json`, `.windsurfrules`), **nunca** escribiendo `API_KEY` en disco (solo la URL local `http://127.0.0.1:48731/mcp` del puente en memoria).

## Risks / Trade-offs

- **[Risk] 5 pestañas en un Sidebar angosto pueden truncar texto** → **Mitigation**: usar etiquetas cortas (`Árbol`, `Tiempos`, `Asig.`, `Alertas`, `Panel` o icono + etiqueta adaptable con `title` completo y `text-overflow: ellipsis`) para mantener legibilidad incluso en anchos de 280 px.
- **[Risk] Targetprocess v1 `EntityStates` puede devolver múltiples estados con el mismo nombre para distintos procesos** → **Mitigation**: consultar `EntityState` por `Process.Id` del proyecto de la entidad cuando esté disponible y deduplicar/priorizar por `NumericPriority`.
- **[Risk] Repositorio grande o sin Git al pulsar `Generate`** → **Mitigation**: limitar `git log` a los últimos 8 commits con timeout de 3 segundos y fallback limpio al sintetizador determinista local.
