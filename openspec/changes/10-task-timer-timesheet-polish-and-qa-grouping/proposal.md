# Proposal

## Why

Para completar el flujo diario de trabajo del desarrollador dentro de **TP All in one - Unofficial for Targetprocess extension**, faltan controles clave de productividad y organización: navegar entre semanas directamente desde la barra de días del Sidebar `Tiempos`, asegurar que la `Hoja de tiempos` muestre únicamente las entidades asignadas al usuario y resalte visualmente las que ya tienen horas capturadas, permitir editar `Remain` al registrar horas en cualquier entidad (`Task`, `UserStory`, `Bug`, `Feature`), incorporar un **cronómetro (Timer)** en vivo por `Task` con confirmación y ajuste de `Remain` al detenerlo, corregir el bloqueo/error de solo lectura reportado al ejecutar `/tp-analiza`, y clasificar los `Test Plans` de QA en categorías claras (`Failed`, `Pending`, `Passed`) para evitar listas amontonadas.

## What Changes

1. **Navegación semanal directa en `Tiempos` del Sidebar**:
   - Agregar botones `<` (semana anterior) antes de **Lunes** y `>` (semana siguiente) después de **Domingo** en la tira de días de `Tiempos` para consultar semanas pasadas/futuras y registrar horas más rápido.
2. **Edición de `Remain` al agregar horas en Tasks, User Stories, Bugs y Features**:
   - Habilitar la captura de horas (`+ Agregar horas` con campos `Spent`, `Remain` editable con autodescuento, `Fecha DD/MM/AAAA` y `Descripción`) en el panel de detalle de `Task`, `UserStory`, `Bug` y `Feature`, garantizando envío explícito de `Remain` hacia Targetprocess cuando el usuario lo modifica.
3. **Filtrado estricto a entidades asignadas al usuario en `Hoja de tiempos`**:
   - Filtrar tanto la tabla semanal (`TpTimesheetWebviewPanel`) como la pestaña `Tiempos` del Sidebar para incluir únicamente los Proyectos, Features, User Stories, Tasks y Bugs donde el usuario autenticado esté asignado (`assignees` contiene `user.id`) o haya registrado horas en esa semana.
4. **Resaltado visual de actividades con horas registradas en `Hoja de tiempos`**:
   - Aplicar un color de fondo distintivo (derivado del tema activo de VS Code / Antigravity, sin estilos inline) en las filas de la tabla semanal y tarjetas del Sidebar `Tiempos` que ya cuenten con horas registradas (`> 0`).
5. **Nueva funcionalidad: Cronómetro / Timer de trabajo por `Task` (`task-time-tracker`)**:
   - Agregar un botón con ícono relleno de reloj (`fill="currentColor"`) en cada `Task` en **Tiempos**, **Asignaciones**, **Árbol completo** y detalle de `Task`.
   - Al iniciar el timer sobre una `Task`, mostrar un reloj contador en vivo en un banner fijo del Sidebar y en la barra de estado del IDE (`$(watch) #ID HH:MM:SS`), con acciones **Pausar/Reanudar**, **Detener y guardar** y **Descartar**, persistido en `globalState` (sin secretos).
   - Al detener el timer, abrir un formulario de confirmación con las horas calculadas automáticamente (`Spent`), un input editable de **`Remain (hours)`** (pre-calculado por descuento automático), fecha de hoy y descripción opcional; solo persiste en Targetprocess tras confirmación explícita del usuario.
6. **Corrección de la skill `/tp-analiza` y diagnósticos MCP Read-Only**:
   - Revisar `resources/skills/tp-analiza/SKILL.md`, `.agents/skills/tp-analiza/SKILL.md` y `src/mcp/readOnlyTools.ts` para eliminar mensajes ambiguos de `"solo lectura"` que provocan falsos bloqueos al analizar una entidad, asegurar soporte de `#ID` resiliente en `tp_get_entity_detail` y aclarar explícitamente que el modo solo lectura prohíbe mutar Targetprocess pero autoriza totalmente ejecutar las consultas `GET` y generar el reporte de análisis.
7. **División de `Test Plans` de QA por categoría de estado (`Failed`, `Pending`, `Passed`)**:
   - Reorganizar la vista `Mis Test Plans (QA)` dividiendo los Test Plans en secciones claramente separadas (**Fallidos / Bloqueados**, **Pendientes / En proceso**, **Aprobados (Passed)**) con contadores por categoría (iniciando contraídas o navegables por pestaña/acordeón) para evitar acumulación.

## Capabilities

### New Capabilities
- `task-time-tracker`: Cronómetro de trabajo en vivo por `Task` con inicio desde Tiempos/Asignaciones/Árbol, persistencia en `globalState`, indicador en Sidebar + Status Bar, pausa/reanudación y flujo de detención con confirmación obligatoria y edición de `Remain`.

### Modified Capabilities
- `tp-weekly-timesheet`: Agrega botones `<` / `>` de navegación semanal flanqueando Lunes–Domingo en el Sidebar, filtrado estricto a entidades asignadas al usuario autenticado y resaltado de fondo distintivo para filas/tarjetas con horas registradas.
- `tp-editor-detail-panel`: Habilita captura rápida de horas con edición de `Remain` en `Task`, `UserStory`, `Bug` y `Feature`.
- `qa-test-plans`: Divide los Test Plans de la vista QA en grupos claros por resultado (`Failed`, `Pending`, `Passed`) en lugar de mostrarlos todos juntos.
- `mcp`: Endurece el manejo de errores y resolución de `#ID` en `tp_get_entity_detail` y aclara las instrucciones de `/tp-analiza` para evitar falsos rechazos por modo solo lectura.

## Fuera de alcance (Non-goals)

- Habilitar escrituras o mutaciones desde el servidor MCP (`src/mcp/` sigue siendo 100% `GET` solo lectura).
- Imputación automática silenciosa al detener el timer sin confirmación manual explícita del usuario.
- Ejecutar múltiples timers simultáneos en paralelo (un solo timer activo a la vez; iniciar uno nuevo requiere pausar/detener o confirmar el reemplazo del anterior).

## Garantías de Seguridad

- El `API_KEY` permanece exclusivamente en `vscode.SecretStorage`; el estado persistido del timer en `globalState` almacena únicamente `taskId`, `taskTitle`, `startedAtMs`, `accumulatedMs`, `paused` y `initialRemainHours` (cero credenciales).
- El guardado de horas al confirmar el timer o desde el detalle de entidad usa únicamente el transporte manual `TargetprocessUiWriteClient` tras clic explícito del usuario, con validación de rangos y sanitización de errores.
- Todas las consultas `GET` de tiempos, QA y MCP validan `HTTPS` estricto y sanitizan errores sin exponer `access_token`.
- Todos los Webviews mantienen CSP estricta con `nonce`, cero `style=""` inline e íconos 100% `fill`.

## Impact

- **Dominio (`src/domain/`)**: nuevo módulo puro `taskTimer.ts` (estado del cronómetro, cálculo de milisegundos → horas redondeadas y cálculo de `Remain` sugerido); actualización de `qaTestPlans.ts` (clasificación en `failed` / `pending` / `passed`) y `uiWriteValidators.ts` (permitir `Feature` en `AddTimeInput` si Targetprocess lo admite).
- **Cliente REST y MCP (`src/client/`, `src/mcp/`, `resources/skills/`)**: endurecimiento de `resolveEntityKindById`, mensajes de error claros en `readOnlyTools.ts` y actualización de `tp-analiza/SKILL.md`.
- **Vistas (`src/views/`)**: `sidebarHtmlBuilder.ts`, `TpSidebarWebviewProvider.ts`, `timesheetHtmlBuilder.ts`, `TpTimesheetWebviewPanel.ts`, `detailHtmlBuilder.ts`, `TpDetailWebviewPanel.ts`, `TpStatusBarAndReminder.ts` y `extension.ts`.
- **Pruebas (`test/`)**: pruebas unitarias para `taskTimer`, clasificación QA (`failed`/`pending`/`passed`), filtrado estricto de asignados en `Hoja de tiempos`, validación de `Remain` en `AddTime`, y pruebas de `tp_get_entity_detail` + `/tp-analiza`.
