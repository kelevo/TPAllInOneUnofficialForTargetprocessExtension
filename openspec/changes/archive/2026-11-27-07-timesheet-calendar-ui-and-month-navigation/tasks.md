# Tasks

## 1. Capa de Dominio (`src/domain/timesheetBuilder.ts`)

- [x] 1.1 Agregar `dateInputToWeekMondayIso()` y `shiftMonthToMondayIso()` en `src/domain/timesheetBuilder.ts` sin dependencias de `vscode`, junto con pruebas unitarias en `test/domain/timesheetBuilder.test.ts` cubriendo salto a fechas específicas, meses anteriores/siguientes y fin de mes (ej. 31 → febrero); verificar ejecutando `npm test` sobre `timesheetBuilder`.

## 2. Calendario en Editor con Días Fijos y Navegación Mensual (`src/views/`)

- [x] 2.1 Actualizar `src/views/timesheetHtmlBuilder.ts` y `src/views/TpTimesheetWebviewPanel.ts` con layout de altura fija `100vh`, fila de días fija (`position: sticky; top: 0`) con botones inline `< Prev` y `Next >`, fila de totales fija (`position: sticky; bottom: 0`), scroll exclusivo sobre las filas de actividades (`US`, `Tasks`, `Bugs`), checkboxes (`Bugs`, `Tasks`, `User Stories`), navegación de meses (`« Mes ant.` / `Mes sig. »`) y selector `<input type="date">`, manteniendo CSP estricta con `nonce` y cero atributos `style=""` inline; verificar actualizando `test/views/timesheetHtmlBuilder.test.ts` y `test/views/TpTimesheetWebviewPanel.test.ts`.

## 3. Navegación Mensual y Selector de Fecha en Sidebar (`src/views/`)

- [x] 3.1 Actualizar `src/views/sidebarHtmlBuilder.ts` y `src/views/TpSidebarWebviewProvider.ts` para añadir navegación de meses (`« Mes` / `Mes »`) y selector `<input type="date">` dentro de los controles fijos de `Hoja de tiempos`, manteniendo la tira de días fija y el scroll exclusivo en las tarjetas; verificar actualizando `test/views/sidebarHtmlBuilder.test.ts` y `test/views/TpSidebarWebviewProvider.test.ts`.

## 4. Verificación Integral

- [x] 4.1 Ejecutar `npm run typecheck`, `npm run compile`, suite completa `npm test` y auditoría estática confirmando `0` mutaciones HTTP (`POST`/`PUT`/`PATCH`/`DELETE`), `0` imports de `vscode` en `src/domain/` y `src/client/`, y `0` atributos `style=""` inline bloqueables por CSP.

## Workflow follow-up

- Validar visualmente en Extension Development Host (`F5`): hacer scroll en la Hoja de tiempos confirmando que la fila de días permanece fija y navegar a semanas/meses anteriores mediante botones y selector de fecha.
- Archivar el cambio (`openspec archive`) una vez validado.
