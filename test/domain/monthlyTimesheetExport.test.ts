import { describe, expect, it } from 'vitest';
import {
  buildMonthlyExportModel,
  getAvailableExportMonths,
  getMonthDateRange,
  parseYearMonth
} from '../../src/domain/monthlyTimesheetExport';

describe('monthlyTimesheetExport', () => {
  it('genera opciones de meses en español y calcula rangos de días exactos (incluyendo febrero bisiesto)', () => {
    const months = getAvailableExportMonths(new Date(2026, 10, 27), 3);
    expect(months.map((m) => m.value)).toEqual(['2026-11', '2026-10', '2026-09']);
    expect(months[0].label).toBe('Noviembre 2026');

    expect(parseYearMonth('2026-11')).toEqual({ year: 2026, month: 11 });
    expect(parseYearMonth('2026-13')).toBeUndefined();
    expect(parseYearMonth('invalido')).toBeUndefined();

    expect(getMonthDateRange(2026, 2).daysInMonth).toBe(28);
    expect(getMonthDateRange(2024, 2).daysInMonth).toBe(29);
    expect(getMonthDateRange(2026, 11).endIso).toBe('2026-11-30');
  });

  it('incluye únicamente actividades con tiempo registrado > 0 en el mes seleccionado y calcula resumen', () => {
    const model = buildMonthlyExportModel({
      year: 2026,
      month: 11,
      collaboratorName: 'Patrick Hernandez',
      timeEntries: [
        {
          id: 1,
          dateKey: '2026-11-03',
          spentHours: 8,
          entityId: 142234,
          entityKind: 'Task',
          entityName: 'T-F05-03-01 Implementar rechazo',
          entityState: 'Terminado',
          project: { id: 141746, name: 'Cancelación de cargos por excedentes' },
          parent: { kind: 'UserStory', id: 142233, name: 'US Rechazo' }
        },
        {
          id: 2,
          dateKey: '2026-11-04',
          spentHours: 8,
          entityId: 142234,
          entityKind: 'Task',
          entityName: 'T-F05-03-01 Implementar rechazo',
          entityState: 'Terminado',
          project: { id: 141746, name: 'Cancelación de cargos por excedentes' },
          parent: { kind: 'UserStory', id: 142233, name: 'US Rechazo' }
        },
        {
          id: 3,
          dateKey: '2026-11-05',
          spentHours: 0,
          entityId: 999999,
          entityKind: 'Task',
          entityName: 'Actividad sin tiempo (debe excluirse)',
          entityState: 'Open'
        },
        {
          id: 4,
          dateKey: '2026-10-31',
          spentHours: 5,
          entityId: 888888,
          entityKind: 'Task',
          entityName: 'Actividad de otro mes (debe excluirse)',
          entityState: 'En progreso'
        },
        {
          id: 5,
          dateKey: '2026-11-12',
          spentHours: 3,
          entityId: 777777,
          entityKind: 'Bug',
          entityName: 'Error en cálculo de totales',
          entityState: 'En progreso',
          project: { id: 141746, name: 'Cancelación de cargos por excedentes' }
        }
      ]
    });

    expect(model.daysInMonth).toBe(30);
    expect(model.rows).toHaveLength(2);
    expect(model.rows[0].projectLabel).toBe('#141746 Cancelación de cargos por excedentes');
    expect(model.rows[0].userStoryIdLabel).toBe('#142233');
    expect(model.rows[0].complexity).toBe('ALTO');
    expect(model.rows[0].statusCategory).toBe('concluida');
    expect(model.rows[0].dailyHours[2]).toBe(8); // día 3
    expect(model.rows[0].dailyHours[3]).toBe(8); // día 4
    expect(model.rows[0].totalHours).toBe(16);
    expect(model.rows[1].userStoryIdLabel).toBe('BUG');
    expect(model.summary.totalActivities).toBe(2);
    expect(model.summary.countHigh).toBe(1);
    expect(model.summary.totalHours).toBe(19);
  });

  it('trata los sábados como días laborables (solo domingos inhábiles) y ordena las filas cronológicamente por día laborado', () => {
    const model = buildMonthlyExportModel({
      year: 2026,
      month: 11,
      collaboratorName: 'Patrick Hernandez',
      timeEntries: [
        {
          id: 1,
          dateKey: '2026-11-15',
          spentHours: 4,
          entityId: 1001,
          entityKind: 'Task',
          entityName: 'Tarea de US con ID menor pero trabajada después',
          project: { id: 10, name: 'Proyecto A' },
          parent: { kind: 'UserStory', id: 100001, name: 'US 1' }
        },
        {
          id: 2,
          dateKey: '2026-11-02',
          spentHours: 3,
          entityId: 2002,
          entityKind: 'Task',
          entityName: 'Tarea trabajada primero',
          project: { id: 10, name: 'Proyecto A' },
          parent: { kind: 'UserStory', id: 999999, name: 'US 9' }
        },
        {
          id: 3,
          dateKey: '2026-11-07',
          spentHours: 5,
          entityId: 3003,
          entityKind: 'Bug',
          entityName: 'Bug trabajado en sábado',
          project: { id: 10, name: 'Proyecto A' }
        }
      ]
    });

    // 2026-11-07 es sábado -> laborable (isNonWorkingDay === false)
    expect(model.daysMeta[6].dateKey).toBe('2026-11-07');
    expect(model.daysMeta[6].isNonWorkingDay).toBe(false);
    // 2026-11-08 es domingo -> inhábil (isNonWorkingDay === true)
    expect(model.daysMeta[7].dateKey).toBe('2026-11-08');
    expect(model.daysMeta[7].isNonWorkingDay).toBe(true);

    // Orden cronológico por día laborado: día 2 -> día 7 -> día 15
    expect(model.rows.map((r) => r.entityId)).toEqual([2002, 3003, 1001]);
  });
});
