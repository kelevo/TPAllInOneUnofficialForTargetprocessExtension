import ExcelJS from 'exceljs';
import { MonthlyTimesheetExportModel } from '../domain/monthlyTimesheetExport';

const ACTIVE_DAY_FILL_ARGB = 'FF548135'; // Verde exacto de la plantilla
const INACTIVE_DAY_FILL_ARGB = 'FFD9D9D9'; // Gris para días sin actividad
const NON_WORKING_DAY_FILL_ARGB = 'FFBFBFBF'; // Gris más oscuro para fines de semana sin actividad
const HEADER_FILL_ARGB = 'FF1F2937';
const BORDER_COLOR_ARGB = 'FFB0B7C3';

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: BORDER_COLOR_ARGB } },
  left: { style: 'thin', color: { argb: BORDER_COLOR_ARGB } },
  bottom: { style: 'thin', color: { argb: BORDER_COLOR_ARGB } },
  right: { style: 'thin', color: { argb: BORDER_COLOR_ARGB } }
};

const COL_WIDTH_PROJECT = 43;
const COL_WIDTH_US = 20;
const COL_WIDTH_ACTIVITY = 48;
const COL_WIDTH_DAY = 4;

/**
 * Estima la altura de fila necesaria en puntos para que el texto envuelto (`wrapText: true`)
 * sea completamente visible dado un ancho fijo de columna.
 */
function estimateWrappedRowHeight(
  projectText: string,
  activityText: string
): number {
  const countLines = (text: string, charsPerLine: number): number => {
    if (!text) return 1;
    const paragraphs = text.split(/\r?\n/);
    let total = 0;
    for (const p of paragraphs) {
      total += Math.max(1, Math.ceil(p.length / charsPerLine));
    }
    return total;
  };

  const projectLines = countLines(projectText, 36);
  const activityLines = countLines(activityText, 42);
  const maxLines = Math.max(projectLines, activityLines, 1);
  return Math.max(24, maxLines * 15 + 10);
}

/**
 * Genera el archivo Excel (`.xlsx`) del reporte mensual de actividades con horas registradas
 * con la hoja única `Detalle Diario`, basado en la plantilla corporativa:
 * - Columnas fijas: `PROYECTO`, `ID HISTORIA DE USUARIO`, `ACTIVIDADES`, `1..daysInMonth`
 * - Sin columna `COLABORADOR` y sin números de horas en los días: plano cartesiano verde/gris
 * - Altura de filas ajustada dinámicamente al texto con `wrapText: true`
 * Desacoplado de `vscode` para facilitar pruebas unitarias aisladas.
 */
export async function writeMonthlyTimesheetXlsx(
  model: MonthlyTimesheetExportModel
): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'TP All in one - Unofficial for Targetprocess extension';
  workbook.created = new Date();

  buildDailyDetailSheet(workbook, model);

  const rawBuffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(rawBuffer);
}

function buildDailyDetailSheet(
  workbook: ExcelJS.Workbook,
  model: MonthlyTimesheetExportModel
): void {
  const ws = workbook.addWorksheet('Detalle Diario', {
    views: [{ state: 'frozen', xSplit: 3, ySplit: 4 }]
  });

  // Título (fila 1)
  ws.getRow(1).getCell(1).value = `REPORTE MENSUAL DE ACTIVIDADES — ${model.monthNameUpper} ${model.year}`;
  ws.getRow(1).getCell(1).font = { name: 'Arial', bold: true, size: 12 };
  ws.getRow(1).height = 24;

  // Leyenda (fila 2)
  const activeSwatch = ws.getRow(2).getCell(4);
  activeSwatch.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ACTIVE_DAY_FILL_ARGB } };
  activeSwatch.border = THIN_BORDER;
  const activeLabel = ws.getRow(2).getCell(5);
  activeLabel.value = 'Día con actividad registrada';
  activeLabel.font = { name: 'Arial', size: 9.5 };

  const inactiveSwatch = ws.getRow(2).getCell(12);
  inactiveSwatch.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INACTIVE_DAY_FILL_ARGB } };
  inactiveSwatch.border = THIN_BORDER;
  const inactiveLabel = ws.getRow(2).getCell(13);
  inactiveLabel.value = 'Día sin actividad';
  inactiveLabel.font = { name: 'Arial', size: 9.5 };
  ws.getRow(2).height = 18;

  // Cabeceras (fila 4): PROYECTO | ID HISTORIA DE USUARIO | ACTIVIDADES | 1 .. daysInMonth
  const headerValues: Array<string | number> = [
    'PROYECTO',
    'ID HISTORIA DE USUARIO',
    'ACTIVIDADES'
  ];
  for (let d = 1; d <= model.daysInMonth; d += 1) {
    headerValues.push(d);
  }

  const headerRow = ws.getRow(4);
  headerRow.values = headerValues;
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Arial', bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL_ARGB } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = THIN_BORDER;
  });

  // Anchos fijos de columna
  ws.getColumn(1).width = COL_WIDTH_PROJECT;
  ws.getColumn(2).width = COL_WIDTH_US;
  ws.getColumn(3).width = COL_WIDTH_ACTIVITY;
  for (let d = 1; d <= model.daysInMonth; d += 1) {
    ws.getColumn(3 + d).width = COL_WIDTH_DAY;
  }

  // Filas de datos (plano cartesiano: sin horas en las celdas de día; verde si hubo actividad, gris si no)
  model.rows.forEach((r, idx) => {
    const rowNum = 5 + idx;
    const rowValues: Array<string | null> = [
      r.projectLabel,
      r.userStoryIdLabel,
      r.activityLabel
    ];
    for (let d = 0; d < model.daysInMonth; d += 1) {
      rowValues.push(null);
    }

    const row = ws.getRow(rowNum);
    row.values = rowValues;
    row.height = estimateWrappedRowHeight(r.projectLabel, r.activityLabel);

    row.eachCell({ includeEmpty: true }, (cell, colNum) => {
      if (colNum > 3 + model.daysInMonth) {
        return;
      }
      cell.border = THIN_BORDER;
      cell.font = { name: 'Arial', size: 10, color: { argb: 'FF000000' } };

      if (colNum === 1 || colNum === 2) {
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      } else if (colNum === 3) {
        cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
      } else {
        const dayIdx = colNum - 4;
        const hours = r.dailyHours[dayIdx] ?? 0;
        const meta = model.daysMeta[dayIdx];
        cell.value = null;
        cell.alignment = { horizontal: 'center', vertical: 'middle' };

        if (hours > 0) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: ACTIVE_DAY_FILL_ARGB }
          };
        } else {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: {
              argb: meta?.isNonWorkingDay ? NON_WORKING_DAY_FILL_ARGB : INACTIVE_DAY_FILL_ARGB
            }
          };
        }
      }
    });
  });

  // Combinar y centrar celdas consecutivas con el mismo Proyecto (col A)
  mergeConsecutiveColumnRuns(ws, model.rows, 1, (row) => row.projectLabel.trim());

  // Combinar y centrar celdas consecutivas con el mismo ID de Historia de Usuario (#ID) dentro del mismo Proyecto (col B)
  mergeConsecutiveColumnRuns(ws, model.rows, 2, (row) => {
    const us = row.userStoryIdLabel.trim();
    if (!us.startsWith('#')) {
      return '';
    }
    return `${row.projectLabel.trim()}::${us}`;
  });
}

function mergeConsecutiveColumnRuns(
  ws: ExcelJS.Worksheet,
  rows: MonthlyTimesheetExportModel['rows'],
  colNum: number,
  keyFn: (row: MonthlyTimesheetExportModel['rows'][number]) => string
): void {
  const total = rows.length;
  let i = 0;
  while (i < total) {
    const key = keyFn(rows[i]);
    if (!key) {
      i += 1;
      continue;
    }
    let j = i + 1;
    while (j < total && keyFn(rows[j]) === key) {
      j += 1;
    }
    if (j - i >= 2) {
      const startRow = 5 + i;
      const endRow = 5 + j - 1;
      ws.mergeCells(startRow, colNum, endRow, colNum);
      const topCell = ws.getCell(startRow, colNum);
      topCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      topCell.border = THIN_BORDER;
    }
    i = j;
  }
}
