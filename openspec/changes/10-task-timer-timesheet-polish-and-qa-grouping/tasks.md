# Tareas de Implementación — `10-task-timer-timesheet-polish-and-qa-grouping`

## 1. Dominio puro (`src/domain/`)

- [x] 1.1 Crear `src/domain/taskTimer.ts` (sin imports de `vscode`) con el modelo puro del cronómetro de tareas (`TaskTimerState`, `startTaskTimer`, `pauseTaskTimer`, `resumeTaskTimer`, `getElapsedMs`, `formatTimerClock`, `elapsedMsToBillableHours` con redondeo a 2 decimales y mínimo `0.01`, y `computeSuggestedRemain` con piso `0` y redondeo a 2 decimales) y agregar pruebas unitarias en `test/domain/taskTimer.test.ts` cubriendo inicio, pausa, reanudación, recálculo tras reinicio de sesión y bordes de redondeo.
  - **Verificación**: `npx vitest run test/domain/taskTimer.test.ts` en verde y sin imports de `vscode`.
- [x] 1.2 Agregar `classifyTestPlanBucket(plan): 'failed' | 'pending' | 'passed'` y agrupación por categoría + proyecto en `src/domain/qaTestPlans.ts`, actualizar `test/domain/qaTestPlans.test.ts`, y ampliar `AddTimeInput` / `validateAddTimeInput` en `src/domain/uiWriteValidators.ts` para aceptar `'Feature'` además de `'Task'`, `'UserStory'` y `'Bug'` (con `remain` opcional `>= 0`), actualizando `test/domain/uiWriteValidators.test.ts`.
  - **Verificación**: `npx vitest run test/domain/qaTestPlans.test.ts test/domain/uiWriteValidators.test.ts` en verde.

## 2. Cliente REST, Auth y MCP Read-Only (`src/client/`, `src/mcp/`, `resources/skills/`)

- [x] 2.1 Endurecer `src/mcp/readOnlyTools.ts` y `src/client/TargetprocessClient.ts`:
  - Aceptar `id` numérico o string con `#` (ej. `"#142121"`) en `tp_get_entity_detail` y soportar resolución automática incluyendo `Project`, `Feature`, `UserStory`, `Task` y `Bug` en `resolveEntityKindById`.
  - Reemplazar el prefijo genérico engañoso `"Error al consultar Targetprocess (solo lectura): ..."` por mensajes claros y sanitizados que distingan credenciales faltantes, `HTTP 401/403`, `HTTP 404` y errores de red sin sugerir que el modo lectura bloquea consultas `GET`.
  - Actualizar `resources/skills/tp-analiza/SKILL.md` y `.agents/skills/tp-analiza/SKILL.md` aclarando explícitamente que `tp-analiza` es 100% lectura (`GET` vía `targetprocess-readonly`) y nunca falla por restricción de escritura.
  - Agregar/actualizar pruebas en `test/mcp/readOnlyTools.test.ts`, `test/client/TargetprocessClient.test.ts` y verificar `test/auth/SecretAuthService.test.ts`.
  - **Verificación**: `npx vitest run test/mcp/readOnlyTools.test.ts test/client/TargetprocessClient.test.ts test/auth/SecretAuthService.test.ts` en verde y cero llamadas mutantes (`POST`/`PUT`/`DELETE`) en `src/mcp/`.

## 3. Hoja de tiempos, Sidebar, Timer y QA (`src/views/`, `src/extension.ts`)

- [x] 3.1 Navegación semanal, filtrado estricto por asignación y resaltado de horas en Hoja de tiempos:
  - En `src/views/sidebarHtmlBuilder.ts`, agregar botones `fill` de semana anterior (`<`) antes de Lunes y semana siguiente (`>`) después de Domingo en `.ts-days-strip` conectados al mensaje `shiftTimesheetWeek` (`deltaWeeks: -1 | +1`), y aplicar clase visual distintiva (`.ts-card-has-hours` con `color-mix` sobre variables del tema) a tarjetas con horas capturadas (`> 0`).
  - En `src/views/TpSidebarWebviewProvider.ts` y `src/views/TpTimesheetWebviewPanel.ts`, aplicar post-filtrado estricto en memoria para mostrar únicamente proyectos, features, user stories, tasks y bugs asignados al usuario autenticado (`assignees` contiene `user.id`) o con horas registradas por el usuario en la semana activa.
  - En `src/views/timesheetHtmlBuilder.ts`, aplicar clase `.row-has-hours` a toda fila/entidad con horas capturadas en la semana (`totalHours > 0`), sin usar `style=""` inline.
  - Actualizar/agregar pruebas en `test/views/sidebarHtmlBuilder.test.ts`, `test/views/TpSidebarWebviewProvider.test.ts`, `test/views/timesheetHtmlBuilder.test.ts` y `test/views/TpTimesheetWebviewPanel.test.ts`.
  - **Verificación**: `npx vitest run test/views/sidebarHtmlBuilder.test.ts test/views/TpSidebarWebviewProvider.test.ts test/views/timesheetHtmlBuilder.test.ts test/views/TpTimesheetWebviewPanel.test.ts` en verde.
- [x] 3.2 Implementar el Cronómetro de Tareas (`task-time-tracker`) en vivo con confirmación de guardado:
  - En `src/views/sidebarHtmlBuilder.ts` y `src/views/TpSidebarWebviewProvider.ts`: agregar botón con ícono `fill` de reloj en cada `Task` visible en `Tiempos`, `Asignaciones` y `Árbol completo`; renderizar el banner compacto fijo del cronómetro activo (ID, título, contador `HH:MM:SS`, botones `Pausar`/`Reanudar`, `Detener y guardar`, `Descartar`) y el panel/modal inline de confirmación al detener con `Spent` prellenado desde el tiempo medido, `Remain` editable precargado con `computeSuggestedRemain`, fecha `DD/MM/AAAA` del día actual y descripción opcional.
  - Persistir `TaskTimerState` (sin secretos ni tokens) en `context.globalState` bajo la clave `tp.activeTaskTimer.v1`, restaurarlo al iniciar la extensión y manejar reemplazo de tarea activa cuando ya exista otro cronómetro corriendo.
  - En `src/views/TpStatusBarAndReminder.ts` y `src/extension.ts`, mostrar el indicador en vivo `$(watch) #ID HH:MM:SS` en la barra de estado con comando para enfocar el sidebar y limpiar el estado al confirmar `POST /api/v1/Times` o descartar.
  - Agregar pruebas unitarias en `test/views/TpSidebarWebviewProvider.test.ts` y `test/views/TpStatusBarAndReminder.test.ts`.
  - **Verificación**: `npx vitest run test/views/TpSidebarWebviewProvider.test.ts test/views/TpStatusBarAndReminder.test.ts` en verde.
- [x] 3.3 Dividir la vista `Mis Test Plans (QA)` en `src/views/sidebarHtmlBuilder.ts` en 3 secciones colapsables de estatus (`Failed`, `Pending`, `Passed`) con contador de planes en cada categoría y sub-agrupación por proyecto contraída por defecto.
  - **Verificación**: `npx vitest run test/views/sidebarHtmlBuilder.test.ts` en verde.

## 4. Panel de detalle (`src/views/`)

- [x] 4.1 Habilitar captura de horas con `Remain` editable en `Task`, `UserStory`, `Bug` y `Feature` y botón de inicio de cronómetro en `Task`:
  - En `src/views/detailHtmlBuilder.ts` y `src/views/TpDetailWebviewPanel.ts`, habilitar el botón `Agregar horas` y su formulario inline (con `Spent`, `Remain` editable y recálculo automático al tipear `Spent`, selector de fecha `DD/MM/AAAA` con calendario español y descripción) para `Task`, `UserStory`, `Bug` y `Feature`.
  - En `Task`, agregar junto a `Agregar horas` el botón con ícono `fill` de reloj (`Iniciar timer` / `Timer activo`) conectado al controlador del cronómetro.
  - Actualizar `test/views/detailHtmlBuilder.test.ts` y `test/views/TpDetailWebviewPanel.test.ts` (incluyendo verificación de llaves CSS balanceadas, cero `style=""` inline y cero íconos no-`fill`).
  - **Verificación**: `npx vitest run test/views/detailHtmlBuilder.test.ts test/views/TpDetailWebviewPanel.test.ts` en verde.

## 5. Verificación integral y empaquetado

- [x] 5.1 Ejecutar la suite completa de validación y empaquetado:
  - `npm run typecheck`
  - `npm test`
  - `npm run build:all`
  - `npx @vscode/vsce package --allow-missing-repository`
  - Verificar ausencia de imports de `vscode` en `src/domain/`, `src/client/` y `src/export/`, ausencia de `style=""` inline en Webviews, 100% íconos `fill`, y que `src/mcp/` permanezca estrictamente solo lectura (`GET`).
  - **Verificación**: Todos los comandos terminan con código de salida `0` y se genera el `.vsix` actualizado sin advertencias de seguridad.
