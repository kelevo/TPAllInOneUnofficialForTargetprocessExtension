import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { buildMonthlyExportModel } from '../../src/domain/monthlyTimesheetExport';
import { writeMonthlyTimesheetXlsx } from '../../src/export/xlsxReportWriter';

describe('writeMonthlyTimesheetXlsx', () => {
  it('genera un archivo .xlsx con columnas Proyecto, ID Historia de usuario, Actividades y días 1..30 coloreados en verde/gris sin horas', async () => {
    const model = buildMonthlyExportModel({
      year: 2026,
      month: 11,
      collaboratorName: 'Patrick Hernandez',
      timeEntries: [
        {
          id: 1,
          dateKey: '2026-11-10',
          spentHours: 6,
          entityId: 142234,
          entityKind: 'Task',
          entityName: 'T-F05-03-01 Implementar rechazo con texto largo para validar ajuste de altura',
          entityState: 'En progreso',
          project: { id: 141746, name: 'Cancelación de cargos por excedentes' },
          parent: { kind: 'UserStory', id: 142233, name: 'US Rechazo' }
        }
      ]
    });

    const bytes = await writeMonthlyTimesheetXlsx(model);
    expect(bytes.byteLength).toBeGreaterThan(1000);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(bytes.buffer as ArrayBuffer);

    expect(wb.worksheets.map((ws) => ws.name)).toEqual(['Detalle Diario']);

    const detailWs = wb.getWorksheet('Detalle Diario')!;
    expect(detailWs.getRow(4).getCell(1).value).toBe('PROYECTO');
    expect(detailWs.getRow(4).getCell(2).value).toBe('ID HISTORIA DE USUARIO');
    expect(detailWs.getRow(4).getCell(3).value).toBe('ACTIVIDADES');
    expect(detailWs.getRow(4).getCell(4).value).toBe(1);
    expect(detailWs.getRow(4).getCell(33).value).toBe(30);

    // Fila 5 = primera actividad; sin texto de horas en el día 10 (col 3 + 10 = 13), solo color verde FF548135
    const activeCell = detailWs.getRow(5).getCell(13);
    expect(activeCell.value).toBeNull();
    expect((activeCell.fill as ExcelJS.FillPattern).fgColor?.argb).toBe('FF548135');

    // Día 9 sin actividad (col 3 + 9 = 12): vacío y gris FFD9D9D9
    const inactiveCell = detailWs.getRow(5).getCell(12);
    expect(inactiveCell.value).toBeNull();
    expect((inactiveCell.fill as ExcelJS.FillPattern).fgColor?.argb).toBe('FFD9D9D9');

    // Altura ajustada al texto envuelto
    expect(detailWs.getRow(5).height).toBeGreaterThanOrEqual(40);
  });

  it('combina y centra celdas consecutivas del mismo Proyecto (col A) y mismo ID de Historia de Usuario (col B), manteniendo BUGs separados', async () => {
    const model = buildMonthlyExportModel({
      year: 2026,
      month: 11,
      collaboratorName: 'Patrick Hernandez',
      timeEntries: [
        {
          id: 1,
          dateKey: '2026-11-07',
          spentHours: 4,
          entityId: 159697,
          entityKind: 'Task',
          entityName: 'T-F02-02-05 Ajustes',
          project: { id: 141746, name: 'Cancelación de cargos por excedentes' },
          parent: { kind: 'UserStory', id: 142126, name: 'US 1' }
        },
        {
          id: 2,
          dateKey: '2026-11-09',
          spentHours: 3,
          entityId: 161966,
          entityKind: 'Task',
          entityName: 'T-F02-02-06 Sucursal',
          project: { id: 141746, name: 'Cancelación de cargos por excedentes' },
          parent: { kind: 'UserStory', id: 142126, name: 'US 1' }
        },
        {
          id: 3,
          dateKey: '2026-11-10',
          spentHours: 5,
          entityId: 159800,
          entityKind: 'Task',
          entityName: 'T-F05-01-05 Ajustes',
          project: { id: 141746, name: 'Cancelación de cargos por excedentes' },
          parent: { kind: 'UserStory', id: 142212, name: 'US 2' }
        },
        {
          id: 4,
          dateKey: '2026-11-17',
          spentHours: 2,
          entityId: 159722,
          entityKind: 'Bug',
          entityName: 'Bandeja No Aparece Solicitud',
          project: { id: 141746, name: 'Cancelación de cargos por excedentes' }
        },
        {
          id: 5,
          dateKey: '2026-11-17',
          spentHours: 1,
          entityId: 159782,
          entityKind: 'Bug',
          entityName: 'inconformidad del cliente',
          project: { id: 141746, name: 'Cancelación de cargos por excedentes' }
        }
      ]
    });

    const bytes = await writeMonthlyTimesheetXlsx(model);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(bytes.buffer as ArrayBuffer);

    const detailWs = wb.getWorksheet('Detalle Diario')!;
    const merges = detailWs.model.merges ?? [];

    // Proyecto (A5:A9) combinado y centrado
    expect(merges).toContain('A5:A9');
    expect(detailWs.getCell('A5').alignment?.horizontal).toBe('center');
    expect(detailWs.getCell('A5').alignment?.vertical).toBe('middle');

    // ID Historia de Usuario #142126 (B5:B6) combinado y centrado
    expect(merges).toContain('B5:B6');
    expect(detailWs.getCell('B5').alignment?.horizontal).toBe('center');
    expect(detailWs.getCell('B5').alignment?.vertical).toBe('middle');

    // Los 2 BUGs (B8 y B9) permanecen separados
    expect(merges).not.toContain('B8:B9');
  });
});
