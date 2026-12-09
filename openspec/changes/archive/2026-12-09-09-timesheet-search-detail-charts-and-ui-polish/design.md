# Design

## Context

Ver `proposal.md` para la motivación y alcance. La extensión mantiene separación estricta de capas (`src/domain/`, `src/auth/`, `src/client/`, `src/views/`, `src/extension.ts`), credenciales exclusivas en `vscode.SecretStorage`, transporte MCP 100% `GET` y Webviews sin estilos inline (`style=""`) con CSP estricta por `nonce`.

Hallazgos técnicos concretos del código actual que guían este diseño:
1. **`EntityState` incorrecto en Features**: `TargetprocessClient.fetchAvailableStatesSafe` consulta `GET /api/v1/EntityStates?where=(EntityType.Name eq 'Feature')` sin filtrar por `Process.Id` y con `maxPages = 1`. En instancias con múltiples procesos, devuelve los estados del proceso por defecto (`Open`, `In Progress`, `Done`), dejando fuera el estado real del proceso en español (`Implementación y Capacitación`).
2. **Notificaciones al arranque del IDE**: `TpSidebarWebviewProvider` solo actualiza `this.view.badge` y despacha notificaciones cuando `resolveWebviewView` ya corrió (al abrir el Activity Bar). La API de VS Code no expone `WebviewView.badge` antes de `resolveWebviewView`, pero sí permite precargar el estado en `activate()`, mostrar un indicador de notificaciones sin leer en la `StatusBar` + emitir notificaciones nativas del IDE desde el arranque, y aplicar `this.view.badge` de forma inmediata en la primera línea de `resolveWebviewView`.
3. **Íconos no-fill existentes**: Se localizaron 5 SVGs con `fill="none"` / `stroke="currentColor"` en `detailHtmlBuilder.ts`, `sidebarHtmlBuilder.ts` y `timesheetHtmlBuilder.ts`, más los emojis `✨` en botones `Generate`.

## Goals / Non-Goals

**Goals:**
- Mantener 100% pura y testeable sin `vscode` la lógica de gráficas de detalle (`src/domain/entityDetailCharts.ts`) y filtros de búsqueda.
- Garantizar exactitud de `EntityState` por `Process.Id` y completitud de campos en `Project`, `Feature`, `UserStory` y `Task`.
- Permitir captura de horas desde el detalle de cualquier `Task` reutilizando `TargetprocessUiWriteClient.createTimeEntry`.
- Hacer visibles las notificaciones desde el arranque del IDE (Status Bar + notificaciones nativas + `view.badge` inmediato al abrir).
- Unificar altura/centrado de botones y estandarizar el 100% de íconos SVG a estilo `fill`.

**Non-Goals:**
- No alterar el protocolo ni permisos del servidor MCP Read-Only (`src/mcp/`).
- No introducir dependencias externas de librerías de gráficas (todo en SVG ligero temático con variables CSS de VS Code).

## Decisions

### 1. Arquitectura por capas y contratos de interfaz
- **Dominio (`src/domain/`)**:
  - `viewModels.ts`: extender `TpActivityKind` (o crear tipo `TpDetailEntityKind = 'Project' | TpActivityKind`) para soportar detalle de `Project`; agregar `processId?: number`, `relatedTasks` enriquecidas con `timeSpentHours`/`modifyDate`, y `entityCharts?: TpEntityDetailCharts` en `TpActivityDetail`.
  - `entityDetailCharts.ts` (nuevo módulo puro sin `vscode`):
    - `buildEntityDetailCharts(tasks: readonly TpRelatedTaskItem[]): TpEntityDetailCharts`
    - Produce `topByHours` (top 3 por `progress.timeSpentHours > 0`, con porcentajes relativos para barras SVG) y `recentlyWorked` (top 3 ordenadas descendentemente por `modifyDate`, con fecha legible y horas invertidas).
- **Auth (`src/auth/SecretAuthService.ts`)**:
  - Sin cambios de contrato; sigue siendo la única fuente de credenciales (`getCredentials()`).
- **Cliente REST Read-Only (`src/client/TargetprocessClient.ts`)**:
  - En `getActivityDetail(instanceUrl, apiKey, kind, id)`:
    - Incluir `EntityState[Id,Name,Process[Id,Name]]` y `Project[Id,Name,Process[Id,Name]]`, más `Effort,EffortCompleted,EffortToDo,TimeSpent,TimeRemain,Progress,PlannedStartDate,PlannedEndDate,CreateDate,ModifyDate,Team[Id,Name],Assignments[GeneralUser[Id,FirstName,LastName,Login]],CustomFields` (con fallback progresivo si algún campo devuelve HTTP 400).
    - Resolver `processId = raw.EntityState?.Process?.Id ?? raw.Project?.Process?.Id`.
    - En `fetchAvailableStatesSafe(baseUrl, apiKey, kind, processId?)`: si `processId` está definido, consultar `(EntityType.Name eq '${kind}') and (Process.Id eq ${processId})`; si falla o viene vacío, degradar a `(EntityType.Name eq '${kind}')`. Además, asegurar siempre que el estado actual `{ id: stateId, name: rawStage }` esté incluido en `availableStates` para que el `<select>` jamás seleccione un estado ajeno.
    - En `fetchRelatedTasksForEntitySafe(baseUrl, apiKey, kind, id)`:
      - `Feature`: `(UserStory.Feature.Id eq ${id}) or (Feature.Id eq ${id})`
      - `UserStory`: `(UserStory.Id eq ${id})`
      - `Project`: `(Project.Id eq ${id})` (ordenado por `ModifyDate` descendente, `take=100`, con `TimeSpent,TimeRemain,Progress,ModifyDate`).
    - Soportar `kind === 'Project'` contra `/api/v1/Projects/${id}` con `include` seguro específico de proyectos.
- **Vistas (`src/views/`)**:
  - **`timesheetHtmlBuilder.ts` + `TpTimesheetWebviewPanel.ts`**:
    - Añadir `<input id="tsSearchInput" type="search" ...>` entre `.toolbar` (filtros `Bugs`/`Tasks`/`User Stories` + etapa) y la tabla semanal; el filtrado en tiempo real corre en el script del Webview por `#id`, título, proyecto, entidad padre y estado, ocultando proyectos que queden sin filas visibles.
  - **`TpSidebarWebviewProvider.ts` + `sidebarHtmlBuilder.ts`**:
    - Cambiar `mainTab` inicial de `'TREE'` a `'TIMESHEET'`.
    - En `Tiempos` (Sidebar), cuando el día seleccionado tiene `0` actividades con horas registradas: renderizar estado vacío centrado (`.ts-empty-center`) con ícono relleno monocromático (carita triste / sin actividad) y un buscador `"Busca para agregar"` que filtra en tiempo real sobre `state.timesheet.assignedItems` / tareas asignadas; al hacer clic en una Task se envía `selectActivity` para abrir su detalle con captura inmediata.
    - Añadir `preloadNotificationsInBackground(): Promise<void>` invocado desde `extension.ts` en `activate()` para precargar `myAssignedActivities` + `qaTestPlans` en segundo plano, emitir notificaciones nativas deduplicadas, notificar a `TpStatusBarAndReminder` el conteo de no leídas (`$(bell) N` clickeable para abrir `Notificaciones`) y aplicar `this.view.badge` en cuanto `resolveWebviewView` se ejecute.
  - **`TpDetailWebviewPanel.ts` + `detailHtmlBuilder.ts`**:
    - Para `kind === 'Task'`, incluir un botón compacto `+ Agregar horas` junto al valor de `Progreso / Horas` que despliega un formulario inline/modal rápido (`Spent`, `Remain` autodescontado, `Fecha` por defecto hoy, `Descripción`) y envía `submitDetailTimeEntry` -> `uiWriteClient.createTimeEntry` + recarga del detalle + refresh del Sidebar y Status Bar.
    - Renderizar sección de gráficas (`Top 3 tareas con más horas` y `3 tareas trabajadas recientemente`) antes de `Tasks relacionadas` para `Project`, `Feature` y `UserStory`.
    - Estandarizar altura (`height: 30px`, `display: inline-flex; align-items: center; justify-content: center;`) para botones junto a `<select>` (`Cambiar`, `+ Add comment`) y en secciones internas (`Generar con IA`, `Guardar campos`, `+ Agregar horas`).
    - Renombrar botones `Generate` a `Generar con IA` con ícono SVG relleno monocromático (`sparkle/auto_awesome` `fill="currentColor"`).
  - **Auditoría global de íconos `fill`**:
    - Reemplazar los 5 SVGs detectados con `fill="none"` / `stroke="currentColor"` en `detailHtmlBuilder.ts`, `sidebarHtmlBuilder.ts` y `timesheetHtmlBuilder.ts` por íconos Material/SVG sólidos (`fill="currentColor"`).

### 2. Estrategia de sanitización, validación HTTPS y resiliencia
- Toda nueva consulta `GET` pasa por `validateHttpsInstanceUrl` y `validateApiKey` en `TargetprocessClient`.
- Las consultas de tareas relacionadas para `Project` / `UserStory` / `Feature` y la precarga de notificaciones en `activate()` son resilientes: si un endpoint auxiliar falla o devuelve HTTP 400/timeout, se captura con `sanitizeErrorMessage(error, [apiKey])`, se loguea sanitizado y nunca bloquea la carga principal ni expone tokens.

## Risks / Trade-offs

- **[Limitación de la API de VS Code en `WebviewView.badge`]** → VS Code no crea la instancia de `WebviewView` hasta que el usuario abre el contenedor del Activity Bar por primera vez. *Mitigación*: precargar notificaciones en `activate()`, mostrar inmediatamente el contador en un `StatusBarItem` (`$(bell) N`) y en el centro de notificaciones nativo del IDE, y aplicar `this.view.badge` instantáneamente al resolverse la vista.
- **[Proyectos grandes con cientos de tareas para las gráficas de detalle]** → Consultar todas las tareas de un proyecto podría ser lento. *Mitigación*: limitar la consulta de `Project` a 1 página ordenada por `ModifyDate` descendente (`take=100`) y ejecutarla en paralelo con `Promise.all` y timeout resiliente.
- **[Diferentes esquemas de `include` entre `Project` y `Assignable`]** → En Targetprocess v1, `Project` no tiene `UserStory`, `Feature` ni `Team` único igual que `Task`. *Mitigación*: usar un `include` dedicado para `Project` (`[Id,Name,Description,EntityState[Id,Name,Process[Id,Name]],Process[Id,Name],Progress,Effort,EffortCompleted,EffortToDo,TimeSpent,TimeRemain,CreateDate,ModifyDate,PlannedStartDate,PlannedEndDate,CustomFields]`) con fallback mínimo seguro ante HTTP 400.
