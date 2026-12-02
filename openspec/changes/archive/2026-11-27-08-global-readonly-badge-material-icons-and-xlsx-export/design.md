# Design: Badge Global "Solo lectura", Material Icons en Comandos y Exportación Mensual a .xlsx

## Context

La extensión ya cuenta con Material Icons Filled en los Webviews (`sidebarHtmlBuilder.ts`, `timesheetHtmlBuilder.ts`, `detailHtmlBuilder.ts`), el cliente REST solo lectura (`TargetprocessClient.ts`) y la Hoja de tiempos semanal. Este cambio consolida el badge `Solo lectura` a nivel global, migra los íconos remanentes de `package.json` a Material Icons Filled y añade la exportación mensual a Excel (`.xlsx`).

## Goals / Non-Goals

**Goals:**
- Mover el badge `Solo lectura` a una única posición global en el encabezado del Sidebar (`Bienvenid@ <Usuario>  [Solo lectura] [⚙]`) y eliminarlo de `timesheetHtmlBuilder.ts` y `webviewHtmlBuilder.ts`.
- Proveer íconos SVG locales de **Material Icons (Filled)** en `resources/icons/light/` y `resources/icons/dark/` para todos los comandos declarados en `package.json`, conservando `resources/LogoTP.svg` en el Activity Bar.
- Implementar la exportación mensual `.xlsx` desde el Sidebar `Hoja de tiempos`:
  - Selector de mes compacto (últimos 12 meses, valor `YYYY-MM`, etiqueta en español `Noviembre 2026`, etc.) + botón icon-only de Excel (SVG Material/Excel limpio sin texto) junto a `Tabla completa`.
  - Consulta mensual `GET /api/v1/Times` con paginación y resolución de `UserStory` padre (`GET /api/v1/Tasks` / `GET /api/v1/Bugs` solo para los IDs con horas registradas si `Times` no trae el `UserStory` directo).
  - Construcción de datos en dominio puro (`src/domain/monthlyTimesheetExport.ts`) y escritura de `.xlsx` con `exceljs` en `src/export/xlsxReportWriter.ts` (desacoplado de `vscode`).

**Non-Goals:**
- Exportación de otros colaboradores o de actividades con `0` horas en el mes.
- Mutaciones HTTP hacia Targetprocess.

## Contratos y Cambios por Capa

1. **Recursos e Íconos (`resources/icons/` y `package.json`)**:
   - Crear pares `light` (`#424242`) y `dark` (`#C5C5C5`) de Material Icons Filled SVG (`24x24`) para:
     - `refresh.svg` (`tpExtension.refreshActivities`)
     - `power.svg` (`tpExtension.configureConnection`)
     - `unfold_less.svg` (`tpExtension.toggleCollapseTree`)
     - `description.svg` (`tpExtension.showLogs`)
     - `logout.svg` (`tpExtension.signOut`)
   - Actualizar `"icon": { "light": "...", "dark": "..." }` en cada comando de `package.json`.
   - Conservar `"icon": "resources/LogoTP.svg"` en `viewsContainers.activitybar`.

2. **Dominio puro (`src/domain/monthlyTimesheetExport.ts`)**:
   - Sin imports de `vscode` ni de `exceljs`.
   - `getAvailableExportMonths(referenceDate?: Date, count?: number): readonly ExportMonthOption[]`: genera los últimos 12 meses (`{ value: '2026-11', label: 'Noviembre 2026', year: 2026, month: 11 }`).
   - `getMonthDateRange(year: number, month: number): { startIso: string; endIso: string; daysInMonth: number; monthNameUpper: string }`.
   - `buildMonthlyExportModel(params): MonthlyTimesheetExportModel`:
     - Filtra estrictamente entradas con `spentHours > 0` dentro del mes `(year, month)`.
     - Agrupa por actividad (`entityKind:entityId`), ordena por `projectName`, `userStoryId` y `entityId`.
     - Deriva `complexity` (`ALTO` / `MEDIO` / `BAJO`) de forma determinística (usando esfuerzo/horas totales: `>= 16h` → `ALTO`, `>= 4h` → `MEDIO`, `< 4h` → `BAJO`, o `MEDIO` por defecto) y `statusCategory` (`concluida` / `en_desarrollo` / `pendiente` / `dependencia`) desde `canonicalStage`.
     - Calcula `summary`: total de actividades, conteo por `ALTO`/`MEDIO`/`BAJO`, total de horas del mes y duración promedio en días (`De X a Y días.`).
     - Genera `daysMeta` (`1..daysInMonth`, marcando fines de semana como `isNonWorkingDay: true`).

3. **Escritor `.xlsx` (`src/export/xlsxReportWriter.ts`)**:
   - Usa `exceljs` para crear un `Workbook` en memoria y devolver `Promise<Uint8Array>` (sin depender de `vscode`).
   - **Hoja 1 (`Concentrado`)**:
     - Fila título `CONCENTRADO - TOTAL DE ACTIVIDADES MENSUAL`, bloque de mes (`NOVIEMBRE 2026`), colaborador autenticado, total de actividades, filas de complejidad (`ALTO`, `MEDIO`, `BAJO`), duración promedio y total de horas registradas.
   - **Hoja 2 (`Detalle Diario`)**:
     - Leyenda de colores (`Actividad concluida`, `Actividad en desarrollo`, `Actividad pendiente`, `Actividad con dependencia`, `Día no laborable`).
     - Encabezado con columnas: `#`, `COLABORADOR`, `PROYECTO`, `ID HISTORIA DE USUARIO`, `GRADO DE COMPLEJIDAD`, `ACTIVIDADES`, `1` .. `daysInMonth`.
     - Filas de actividades con horas en sus celdas de día, color de fondo acorde al estado (y columnas de fin de semana sombreadas en gris suave).

4. **Cliente REST (`src/client/TargetprocessClient.ts`)**:
   - Reutiliza `getUserTimeEntries(instanceUrl, apiKey, userId, startIso, endIso)` ampliando `maxPages` opcional (p. ej. `10` páginas para cubrir un mes completo) y agrega `enrichTimeEntriesWithParents()` (vía `GET /api/v1/Tasks` / `GET /api/v1/Bugs` filtrando por `Id in (...)`) para completar `#ID` de `UserStory` padre y `#ID` de `Project` en las actividades que tuvieron tiempo en el mes.

5. **UI y Orquestación (`src/views/` y `src/extension.ts`)**:
   - `sidebarHtmlBuilder.ts`:
     - En `.welcome-row`: `<div class="welcome-right"><span class="global-readonly-pill">Solo lectura</span><button id="gearBtn">...</button></div>`.
     - En `#timesheetSection` `.fixed-controls`: agrega `<div class="ts-export-row">` (o junto a `Tabla completa`) con `<select id="tsExportMonthSelect" class="ts-month-select">` y botón icon-only `<button id="tsExportExcelBtn" class="excel-icon-btn" type="button" title="Exportar reporte mensual (.xlsx)" aria-label="Exportar reporte mensual a Excel">...</button>` con ícono SVG de Excel (`fill="currentColor"`).
   - `timesheetHtmlBuilder.ts`: elimina `<span class="readonly-pill">Solo lectura (GET)</span>` y su CSS.
   - `TpSidebarWebviewProvider.ts`: maneja el mensaje `exportMonthlyTimesheet` (`{ yearMonth: string }`) delegando al callback `onExportMonthlyTimesheet`, que consulta `GET`, construye el `.xlsx`, abre `vscode.window.showSaveDialog` y guarda con `vscode.workspace.fs.writeFile`.

## Risks / Trade-offs

- **[Tamaño del mes en `/api/v1/Times`]** → Mitigación: permitir hasta 10 páginas de `take=200` (`2000` registros/mes) en `getUserTimeEntries`, suficiente para cualquier carga mensual individual.
- **[Dependencia `exceljs` en Windows sandbox]** → Mitigación: instalar con `npm install exceljs` (con `BypassSandbox: true` si la red está bloqueada en sandbox) y verificar que `tsc` y `vitest` compilan y ejecutan sin warnings ni errores.
- **[Entradas en `Times` sin `UserStory` directo]** → Mitigación: enriquecer por lotes (`Id in (...)`) con `GET /api/v1/Tasks` y `GET /api/v1/Bugs` para poblar `ID HISTORIA DE USUARIO` y `PROYECTO` con `#ID Nombre`.
