# Design: UI de Hoja de Tiempos Tipo Calendario con Fila de Días Fija y Navegación Mensual

## Context

La extensión ya cuenta con `timesheetBuilder.ts`, `TargetprocessClient.getUserTimeEntries()`, `TpTimesheetWebviewPanel`, `timesheetHtmlBuilder.ts` y la pestaña `Hoja de tiempos` en el Sidebar. Véase `proposal.md` y `specs/tp-weekly-timesheet/spec.md` para la motivación y requisitos.

## Goals / Non-Goals

**Goals:**
- Replicar la ergonomía tipo calendario de Targetprocess Web en `timesheetHtmlBuilder.ts`:
  - Contenedor de altura exacta `100vh` sin scroll en `body`.
  - Cabecera de filtros/navegación fija (`flex-shrink: 0`), fila de días fija (`thead th { position: sticky; top: 0; z-index: 2; }`) y fila de totales diarios fija (`tfoot td { position: sticky; bottom: 0; z-index: 2; }`) dentro de `.table-scroll { flex: 1; min-height: 0; overflow: auto; }`.
  - Botones inline `< Prev` y `Next >` integrados directamente en la cabecera de la fila de días, flanqueando `Lun..Dom`.
  - Celdas de calendario visuales (cajas redondeadas de solo lectura) con tinte sutil para `Hoy`, `Sáb`/`Dom` y columnas `Total`/`Restante`.
- Añadir navegación a **meses pasados/futuros** (`« Mes ant.`, `Mes sig. »`) y **selector de fecha** (`<input type="date">`) tanto en el panel calendario del editor como en el Sidebar `Hoja de tiempos`.

**Non-Goals:**
- Edición de horas ni mutaciones HTTP (`POST`/`PUT`/`PATCH`/`DELETE`).

## Contratos y Cambios por Capa

1. **Dominio (`src/domain/timesheetBuilder.ts`)**:
   - `dateInputToWeekMondayIso(rawDate: string): string | undefined`: valida `YYYY-MM-DD`, calcula el lunes de esa semana y retorna `YYYY-MM-DD` (o `undefined` si es inválida).
   - `shiftMonthToMondayIso(weekStartIso: string, deltaMonths: number): string`: desplaza el mes en `deltaMonths` (ajustando el día al último día válido del mes destino si corresponde, p. ej. 31 → 28/30) y retorna el lunes de la semana resultante (`YYYY-MM-DD`).

2. **Panel Calendario en Editor (`src/views/timesheetHtmlBuilder.ts` y `src/views/TpTimesheetWebviewPanel.ts`)**:
   - **Barra superior fija**:
     - Checkboxes reales estilizados (`Bugs`, `Tasks`, `User Stories`).
     - Navegación de calendario: `« Mes ant.` | `<input id="datePicker" type="date">` | `Hoy` | `Mes sig. »` | `Actualizar`.
   - **Tabla calendario con scroll exclusivo en `tbody`**:
     - `body` tiene `height: 100vh; overflow: hidden; display: flex; flex-direction: column;`.
     - `.table-scroll` tiene `flex: 1; min-height: 0; overflow: auto;`.
     - `thead th` usa `position: sticky; top: 0; z-index: 3; background: var(--tp-surface);` (con fondo opaco para que las filas de actividades al hacer scroll no se transparenten detrás de la fila de días!).
     - `tfoot td` usa `position: sticky; bottom: 0; z-index: 3; background: var(--tp-surface);`.
     - En `thead`: `Proyecto | Tipo | Actividad | Estado | < Prev | 23 Nov Lun .. 29 Nov Dom | Next > | Total | Restante`.
   - **Mensajes nuevos en `TpTimesheetWebviewPanel`**:
     - `shiftMonth`: `{ deltaMonths: number }` → `this.weekStartIso = shiftMonthToMondayIso(this.weekStartIso, deltaMonths)` + `loadWeek()`.
     - `jumpToDate`: `{ dateIso: string }` → `dateInputToWeekMondayIso(dateIso)` + `loadWeek()`.

3. **Sidebar `Hoja de tiempos` (`src/views/sidebarHtmlBuilder.ts` y `src/views/TpSidebarWebviewProvider.ts`)**:
   - Agrega botones `« Mes` / `Mes »` y `<input type="date">` compacto en el bloque fijo `.fixed-controls` de `Hoja de tiempos`, manteniendo la tira de 7 días fija arriba y el scroll exclusivo en las tarjetas de actividades.

## Risks / Trade-offs

- **[Transparencia en `position: sticky` sobre filas que hacen scroll]** → Mitigación: Asignar fondo opaco sólido (`var(--tp-surface)`) a `thead th` y `tfoot td` (usando `color-mix` sobre `var(--tp-surface)` en lugar de `transparent` para `day-today`, `day-weekend` y `col-total` en cabecera/pie).
- **[Meses con distinta cantidad de días (ej. 31 de marzo → febrero)]** → Mitigación: `shiftMonthToMondayIso` acota el día al último día válido del mes destino antes de calcular el lunes de la semana, cubierto con pruebas unitarias.
