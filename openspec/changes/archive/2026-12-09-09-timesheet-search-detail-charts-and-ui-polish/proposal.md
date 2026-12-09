# Proposal

## Why

La experiencia diaria en **TP All in one - Unofficial for Targetprocess extension** presenta fricciones concretas que reducen la velocidad y confiabilidad operativa del desarrollador: la tabla semanal de `Hoja de tiempos` carece de buscador en tiempo real, el Sidebar abre por defecto en `Árbol completo` en lugar de `Tiempos` en el día actual (sin un flujo rápido para buscar una tarea y capturar horas cuando aún no hay horas registradas hoy), el detalle de `Feature` muestra una etapa incorrecta (`Open`) al consultar estados de procesos equivocados y omite campos y contexto visual de avance en Proyectos, Features, User Stories y Tasks, la inconsistencia visual entre botones/selects e íconos mezclados (outline vs. fill) resta pulido a la interfaz, y el contador/alerta de notificaciones no aparece al abrir el IDE hasta abrir manualmente el panel de la extensión.

## What Changes

1. **Buscador en tiempo real en `Hoja de tiempos` (Editor)**:
   - Agregar un campo de búsqueda en tiempo real entre la barra de filtros (`Bugs`, `Tasks`, `User Stories`, selector de etapa) y el encabezado de la tabla semanal, filtrando dinámicamente las filas que coincidan por `#ID`, título, proyecto, padre o estado.
2. **Inicio por defecto en `Tiempos` (día actual) + Estado vacío accionable + Captura directa desde el detalle de Task**:
   - Cambiar la pestaña inicial del Sidebar de `TREE` a `TIMESHEET` enfocada en el día corriente.
   - Cuando el día seleccionado en `Tiempos` aún no tenga horas registradas, mostrar un estado vacío centrado con ícono relleno (carita triste / sin actividad) y un buscador **"Busca para agregar"** que filtre en tiempo real sobre las `Tasks` asignadas/disponibles.
   - Al hacer clic en una Task (tanto desde "Busca para agregar" como desde cualquier otra vista), habilitar siempre la acción rápida **+ Agregar horas** en la fila `Progreso / Horas` del panel de detalle de la Task para registrar tiempo inmediatamente sin salir de la pestaña.
3. **Corrección de etapa actual (`EntityState`) y completitud de datos en Proyectos, Features, User Stories y Tasks**:
   - Resolver los estados disponibles (`EntityStates`) filtrando por el `Process.Id` real del proyecto/entidad y garantizar siempre que el estado actual real (`EntityState.Id` / `EntityState.Name`, ej. `Implementación y Capacitación`) esté seleccionado en el `<select>` de etapa.
   - Enriquecer las consultas `GET` de detalle (`include` y fallbacks seguros) para traer la información completa de **Proyectos**, **Features**, **User Stories** y **Tasks** (equipo/área, fechas creadas/modificadas/planeadas, esfuerzo, tiempo invertido/restante, progreso, asignados, padre, descripción, custom fields y entidades hijas), incluyendo soporte de vista de detalle para **Proyectos**.
4. **Sección de gráficas embebidas en detalle de Proyectos, Features y User Stories**:
   - Antes de la sección `Tasks relacionadas` (o entregables hijos), renderizar un bloque compacto de gráficas SVG temáticas (heredando colores del tema activo de VS Code / Antigravity) que muestre:
     - **Top 3 tareas con más horas invertidas**.
     - **3 tareas trabajadas más recientemente** (por fecha de modificación / último registro).
5. **Consistencia visual de botones, etiquetas IA e íconos 100% `fill`**:
   - Igualar la altura de todos los botones junto a `<select>` o dentro de secciones internas (`Cambiar`, `Generar con IA`, `Guardar campos`, `+ Add comment`, etc.) con la altura de los `<select>` y asegurar texto perfectamente centrado vertical y horizontalmente.
   - Renombrar todos los botones `✨ Generate` a **`Generar con IA`** y reemplazar el emoji `✨` por un ícono SVG monocromático relleno (`fill="currentColor"`).
   - Auditar y reemplazar todos los íconos del proyecto que usen contorno (`fill="none"` / `stroke="currentColor"`) por equivalentes sólidos `fill="currentColor"`.
6. **Notificaciones visibles desde el arranque del IDE**:
   - Precargar las notificaciones inteligentes en segundo plano durante `activate()` sin esperar a que el usuario abra el Sidebar, mostrando de inmediato el indicador/badge de notificaciones en la barra de estado y las notificaciones nativas del IDE (deduplicadas), y aplicando el `view.badge` al instante cuando el panel del Activity Bar se resuelva.

## Capabilities

### New Capabilities
- `detail-entity-analytics`: Cálculo puro en dominio y renderizado de mini-gráficas SVG temáticas (Top 3 tareas por horas y 3 tareas trabajadas recientemente) en los paneles de detalle de Proyectos, Features y User Stories.

### Modified Capabilities
- `tp-weekly-timesheet`: Agrega buscador en tiempo real en la tabla semanal de `Hoja de tiempos`, vista inicial por defecto en `Tiempos` (día actual), estado vacío centrado con ícono + buscador "Busca para agregar" para abrir Tasks y capturar horas.
- `tp-editor-detail-panel`: Agrega captura rápida de horas en la fila `Progreso / Horas` del detalle de `Task`, corrige la resolución de `EntityState` por `Process.Id`, amplía completitud de datos para Proyectos/Features/User Stories/Tasks, estandariza altura/centrado de botones, cambia `✨ Generate` a `Generar con IA` con ícono monocromático `fill` e integra `detail-entity-analytics`.
- `tp-sidebar-all-in-one-ui`: Cambia la pestaña inicial a `TIMESHEET`, unifica todos los íconos SVG a estilo `fill` monocromático y habilita precarga en segundo plano de notificaciones al iniciar el IDE para reflejar alertas/badge desde el arranque.

## Fuera de alcance (Non-goals)

- Modificar el servidor MCP Read-Only (`src/mcp/`) o habilitar mutaciones desde agentes de IA (sigue 100% `GET`).
- Crear nuevas entidades (`POST /api/v1/Tasks`, `UserStories`, `Features`, `Projects`) desde la extensión; solo se mantienen las escrituras manuales ya autorizadas en UI (imputación de horas, comentarios, campos personalizados editables y cambio de estado).
- Cambiar el formato de almacenamiento de credenciales (`vscode.SecretStorage` exclusivo).

## Garantías de Seguridad

- El `API_KEY` permanece exclusivamente en `vscode.SecretStorage` y nunca se envía a Webviews, logs ni disco.
- Todas las consultas adicionales de `EntityStates`, detalles de Proyectos/Features/US/Tasks y precarga de notificaciones en segundo plano usan únicamente `GET` sobre `HTTPS` validado y sanitizan cualquier error con `sanitizeErrorMessage`.
- Los Webviews mantienen CSP estricta con `nonce`, HTML sanitizado y cero atributos `style=""` inline.

## Impact

- **Dominio (`src/domain/`)**: nuevo módulo puro `entityDetailCharts.ts`; actualización de tipos en `viewModels.ts` (soporte para detalle de `Project`, `processId`, `entityCharts` y metadatos completos).
- **Cliente REST (`src/client/`)**: actualización de `TargetprocessClient.ts` (`fetchAvailableStatesSafe` filtrado por `Process.Id`, `getActivityDetail` enriquecido + soporte para `Project` y tareas relacionadas de `Project`/`UserStory`/`Feature`).
- **Vistas (`src/views/`)**: `timesheetHtmlBuilder.ts`, `TpTimesheetWebviewPanel.ts`, `sidebarHtmlBuilder.ts`, `TpSidebarWebviewProvider.ts`, `detailHtmlBuilder.ts`, `TpDetailWebviewPanel.ts`, `TpStatusBarAndReminder.ts` y `extension.ts`.
- **Pruebas (`test/`)**: pruebas unitarias para filtros de búsqueda en tiempos, resolución de `EntityState` por `Process.Id`, `entityDetailCharts`, precarga de notificaciones al arranque y validación de cero íconos stroke / cero `style=""` inline / JS sintácticamente válido en todos los Webviews.
