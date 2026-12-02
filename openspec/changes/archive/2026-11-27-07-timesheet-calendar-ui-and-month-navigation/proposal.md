# Proposal: UI de Hoja de Tiempos Tipo Calendario con Fila de Días Fija y Navegación por Semanas/Meses

## Why

La tabla actual de `Hoja de tiempos` requiere acercarse más a la experiencia tipo calendario de Targetprocess Web (adjunta en la referencia visual): cuando el usuario tiene muchas User Stories, Tasks o Bugs, necesita que la **fila de días (`Lun`..`Dom`) y los controles permanezcan completamente fijos** mientras el scroll afecta únicamente al listado de actividades, además de poder **navegar fácilmente a semanas y meses pasados** (mediante botones de mes anterior/siguiente y selector de fecha/mes) para auditar horas históricas en modo solo lectura.

## What Changes

- **Calendario semanal estilo Targetprocess Web en el panel de Hoja de Tiempos (`timesheetHtmlBuilder.ts`)**:
  - Layout de altura completa (`100vh`) con barra superior fija, **fila de cabecera de columnas y días completamente fija (`position: sticky; top: 0`)** y **fila de totales diarios fija al pie (`position: sticky; bottom: 0`)**, de modo que el scroll vertical afecte únicamente a las filas de actividades (`US`, `Tasks`, `Bugs`).
  - Controles inline **`< Prev`** y **`Next >`** flanqueando directamente los 7 días (`23 Nov Lun` .. `29 Nov Dom`) en la cabecera de calendario, tal como en Targetprocess Web.
  - Diferenciación visual sutil (adaptada al tema activo) para la columna de **Hoy**, las columnas de **fin de semana (`Sáb` / `Dom`)** y las columnas **`Total` / `Restante`**, más casillas tipo celda de calendario para cada día.
  - Checkboxes superiores de filtrado (`Bugs`, `Tasks`, `User Stories`).
- **Navegación interactiva por semanas y meses pasados (Editor y Sidebar)**:
  - Controles para navegar por **mes** (`« Mes ant.` / `Mes sig. »`), selector interactivo de **fecha/mes** (`<input type="date">` / `<input type="month">`) para saltar directamente a cualquier semana o mes histórico, además de `< Anterior`, `Hoy` y `Siguiente >`.
  - Helpers puros en `src/domain/timesheetBuilder.ts`: `shiftMonthToMondayIso()` y `dateInputToWeekMondayIso()` (sin dependencias de `vscode`).

## Capabilities

### New Capabilities

_(Ninguna — se mejora la capacidad existente `tp-weekly-timesheet`.)_

### Modified Capabilities

- `tp-weekly-timesheet`: Se amplía la navegación semanal para incluir navegación directa a **meses pasados/futuros** y salto por **selector de fecha**, y se exige **cabecera de días fija** (`position: sticky`) donde el scroll afecte únicamente al listado de `US`, `Tasks` y `Bugs`.

## Garantías de Seguridad

- **100% solo lectura (`GET`)**: Todas las consultas históricas de semanas y meses pasados usan exclusivamente `GET /api/v1/Times`. Las celdas de horas son de solo lectura.
- **CSP estricta y cero `style=""` inline**: Todo el posicionamiento `sticky`, resaltado de fin de semana/hoy y scroll vive en `<style nonce="...">`.
- **Secretos aislados**: `API_KEY` permanece exclusivamente en `vscode.SecretStorage` y los errores se sanitizan antes de mostrarse.

## Fuera de alcance (Non-goals)

- Celdas editables o envío de horas (`POST`/`PUT`/`DELETE` sobre `/api/v1/Times`).
- Cambios de estado inline desde la columna `Estado` de la hoja de tiempos.
- Exportación de reportes mensuales en PDF/Excel.

## Impact

- **Dominio (`src/domain/timesheetBuilder.ts`)**: Nuevas funciones puras `shiftMonthToMondayIso()` y `dateInputToWeekMondayIso()` + pruebas unitarias.
- **UI (`src/views/`)**: Actualización de `timesheetHtmlBuilder.ts`, `TpTimesheetWebviewPanel.ts`, `sidebarHtmlBuilder.ts` y `TpSidebarWebviewProvider.ts` para navegación por mes/fecha y tabla calendario con fila de días fija y scroll exclusivo en filas de actividades.
