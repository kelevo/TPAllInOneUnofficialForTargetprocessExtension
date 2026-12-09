# Tasks

## 1. Dominio puro (`src/domain/`)

- [x] 1.1 Extender `src/domain/viewModels.ts` para soportar detalle de `Project` (`TpDetailEntityKind`), `processId?: number` y `entityCharts?: TpEntityDetailCharts` sin importar `vscode`; verificar con `npm run typecheck`.
- [x] 1.2 Crear `src/domain/entityDetailCharts.ts` con `buildEntityDetailCharts(tasks)` para calcular **Top 3 tareas con más horas** y **3 tareas trabajadas más recientemente**; agregar pruebas unitarias en `test/domain/entityDetailCharts.test.ts` cubriendo datos normales, empates, lista vacía y cero dependencia de `vscode`, y verificar con `npx vitest run test/domain/entityDetailCharts.test.ts`.

## 2. Cliente REST Read-Only (`src/client/`) y Auth (`src/auth/`)

- [x] 2.1 Corregir `TargetprocessClient.fetchAvailableStatesSafe` y `getActivityDetail` en `src/client/TargetprocessClient.ts` para incluir `EntityState[Id,Name,Process[Id,Name]]` y `Project[Id,Name,Process[Id,Name]]`, filtrar `EntityStates` por `Process.Id` real de la entidad y garantizar que el estado actual real (`stateId`/`rawStage`) siempre esté presente y seleccionado; verificar con pruebas unitarias en `test/client/TargetprocessClient.test.ts` (incluyendo validación HTTPS y sanitización de errores sin fugas de `access_token`).
- [x] 2.2 Enriquecer `TargetprocessClient.getActivityDetail` y agregar soporte de detalle completo para `Project`, `Feature`, `UserStory` y `Task` (equipo, asignados, esfuerzo/horas, fechas, custom fields, tareas relacionadas para `Project`/`Feature`/`UserStory` y fallback progresivo ante HTTP 400); verificar con pruebas unitarias en `test/client/TargetprocessClient.test.ts` y `test/auth/SecretAuthService.test.ts` confirmando lectura exclusiva de credenciales desde `SecretStorage`.

## 3. Hoja de tiempos y Sidebar (`src/views/`)

- [x] 3.1 Agregar buscador en tiempo real entre la barra de filtros (`Bugs`, `Tasks`, `User Stories`, estado) y el encabezado de la tabla en `src/views/timesheetHtmlBuilder.ts`, con estado vacío sin coincidencias y cero estilos inline; verificar con `npx vitest run test/views/timesheetHtmlBuilder.test.ts` (incluyendo validación sintáctica del `<script>`).
- [x] 3.2 Cambiar la pestaña inicial de `TpSidebarWebviewProvider` a `TIMESHEET` (día actual) y agregar en `src/views/sidebarHtmlBuilder.ts` el estado vacío centrado con ícono relleno (carita triste / sin horas hoy) y buscador `"Busca para agregar"` que filtre `Tasks` en tiempo real y abra la tarea seleccionada; verificar con `npx vitest run test/views/sidebarHtmlBuilder.test.ts test/views/TpSidebarWebviewProvider.test.ts`.
- [x] 3.3 Implementar `preloadNotificationsInBackground()` en `src/views/TpSidebarWebviewProvider.ts`, sincronizar un contador de notificaciones sin leer en `src/views/TpStatusBarAndReminder.ts` e invocarlo al iniciar en `src/extension.ts` para que las notificaciones y el contador sean visibles desde el arranque del IDE (y el `view.badge` se aplique de inmediato al resolver el Sidebar); verificar con pruebas unitarias en `test/views/TpSidebarWebviewProvider.test.ts` y `test/views/TpStatusBarAndReminder.test.ts`.

## 4. Panel de detalle, gráficas embebidas, consistencia de botones e íconos `fill` (`src/views/`)

- [x] 4.1 Agregar captura rápida de horas (`+ Agregar horas` en la fila `Progreso / Horas`) en `src/views/detailHtmlBuilder.ts` y `src/views/TpDetailWebviewPanel.ts` para cualquier `Task` abierta (con descuento automático de `Remain`, envío manual vía `TargetprocessUiWriteClient`, actualización inmediata de detalle/Sidebar/Status Bar y sanitización de errores); verificar con `npx vitest run test/views/TpDetailWebviewPanel.test.ts test/views/detailHtmlBuilder.test.ts`.
- [x] 4.2 Renderizar en `src/views/detailHtmlBuilder.ts` la sección de mini-gráficas SVG temáticas (Top 3 tareas con más horas y 3 tareas trabajadas recientemente) antes de `Tasks relacionadas` en `Project`, `Feature` y `UserStory`, y habilitar apertura de detalle de `Project` desde el árbol/sidebar; verificar con `npx vitest run test/views/detailHtmlBuilder.test.ts`.
- [x] 4.3 Estandarizar la altura y centrado de todos los botones junto a `<select>` o en secciones internas (`Cambiar`, `Generar con IA`, `Guardar campos`, `+ Add comment`, `+ Agregar horas`), renombrar `✨ Generate` a **`Generar con IA`** con ícono SVG monocromático relleno (`fill="currentColor"`), y reemplazar todos los íconos `fill="none"` / `stroke="currentColor"` del proyecto por equivalentes `fill`; verificar con aserciones automáticas de cero `fill="none"` / `stroke="currentColor"` y cero `style=""` en las pruebas de los 4 HTML builders.

## 5. Verificación integral y empaquetado

- [x] 5.1 Ejecutar auditoría completa (`npm run typecheck`, `npm test`, `npm run build:all`, `npx @vscode/vsce package --allow-missing-repository`) y comprobar cero fugas de secretos, cero `vscode` en `src/domain/` y `src/client/`, y cero mutaciones en `src/mcp/`.

## Workflow follow-up

- Archivar el cambio tras validar la implementación y sincronizar las delta specs con `openspec/specs/`.
