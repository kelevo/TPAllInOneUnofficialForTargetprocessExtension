import { describe, expect, it } from 'vitest';
import {
  buildWeeklyTimesheet,
  dateInputToWeekMondayIso,
  getWeekMondayIso,
  shiftMonthToMondayIso,
  shiftWeekIso
} from '../../src/domain/timesheetBuilder';

describe('timesheetBuilder', () => {
  it('calcula correctamente el lunes de la semana y desplaza semanas en bloques de 7 días', () => {
    // 2026-11-27 es viernes → lunes es 2026-11-23
    const monday = getWeekMondayIso(new Date(2026, 10, 27));
    expect(monday).toBe('2026-11-23');
    expect(shiftWeekIso(monday, -1)).toBe('2026-11-16');
    expect(shiftWeekIso(monday, 1)).toBe('2026-11-30');
  });

  it('convierte una fecha específica al lunes de su semana y rechaza fechas inválidas', () => {
    expect(dateInputToWeekMondayIso('2026-11-23')).toBe('2026-11-23'); // lunes
    expect(dateInputToWeekMondayIso('2026-11-27')).toBe('2026-11-23'); // viernes
    expect(dateInputToWeekMondayIso('2026-11-29')).toBe('2026-11-23'); // domingo
    expect(dateInputToWeekMondayIso('2026-02-31')).toBeUndefined(); // desbordamiento de calendario
    expect(dateInputToWeekMondayIso('invalida')).toBeUndefined();
    expect(dateInputToWeekMondayIso('')).toBeUndefined();
  });

  it('navega a meses anteriores y siguientes ajustando correctamente fin de mes', () => {
    // 2026-11-23 - 1 mes = 2026-10-23 (viernes) → lunes 2026-10-19
    expect(shiftMonthToMondayIso('2026-11-23', -1)).toBe('2026-10-19');
    // 2026-11-23 + 1 mes = 2026-12-23 (miércoles) → lunes 2026-12-21
    expect(shiftMonthToMondayIso('2026-11-23', 1)).toBe('2026-12-21');
    // Fin de mes: 2026-03-31 - 1 mes = 2026-02-28 (sábado) → lunes 2026-02-23
    expect(shiftMonthToMondayIso('2026-03-31', -1)).toBe('2026-02-23');
    // Año bisiesto: 2024-03-31 - 1 mes = 2024-02-29 (jueves) → lunes 2024-02-26
    expect(shiftMonthToMondayIso('2024-03-31', -1)).toBe('2024-02-26');
    // Cruce de año: 2026-01-12 - 1 mes = 2025-12-12 (viernes) → lunes 2025-12-08
    expect(shiftMonthToMondayIso('2026-01-12', -1)).toBe('2025-12-08');
  });

  it('agrupa horas por día, calcula totales diarios/semanales/restantes y filtra por tipo', () => {
    const model = buildWeeklyTimesheet({
      weekStartIso: '2026-11-23',
      todayIso: '2026-11-27',
      enabledKinds: ['Task', 'UserStory'],
      assignedItems: [
        {
          id: 142232,
          kind: 'Task',
          typeBadge: 'Task',
          title: 'T-F05-02-04 Disparar notificación',
          rawStage: 'En Pruebas',
          canonicalStage: 'En pruebas',
          project: { id: 10, name: 'Cancelación de cargos' },
          feature: { id: 500, name: 'F05 Auditoría' },
          assignees: [],
          progress: { timeRemainHours: 3 },
          entityUrl: 'https://ptxit.tpondemand.com/entity/142232'
        }
      ],
      timeEntries: [
        {
          id: 1,
          dateKey: '2026-11-23',
          spentHours: 4,
          remainHours: 3,
          entityId: 142232,
          entityKind: 'Task',
          entityName: 'T-F05-02-04 Disparar notificación',
          entityState: 'En Pruebas',
          project: { id: 10, name: 'Cancelación de cargos' }
        },
        {
          id: 2,
          dateKey: '2026-11-24',
          spentHours: 4,
          entityId: 142232,
          entityKind: 'Task',
          entityName: 'T-F05-02-04 Disparar notificación',
          entityState: 'En Pruebas',
          project: { id: 10, name: 'Cancelación de cargos' }
        },
        {
          id: 3,
          dateKey: '2026-11-25',
          spentHours: 2,
          entityId: 999,
          entityKind: 'Bug',
          entityName: 'Bug excluido por filtro',
          entityState: 'Open'
        }
      ]
    });

    expect(model.days).toHaveLength(7);
    expect(model.days[0].dayFull).toBe('Lunes');
    expect(model.days[4].dayFull).toBe('Viernes');
    expect(model.weekRangeLongLabel).toBe('23 de noviembre – 29 de noviembre');
    expect(model.days[4].isToday).toBe(true);
    expect(model.days[5].isWeekend).toBe(true);
    expect(model.rows).toHaveLength(1);
    expect(model.rows[0].featureLabel).toBe('Feature: #500 F05 Auditoría');
    expect(model.rows[0].dailyHours).toEqual([4, 4, 0, 0, 0, 0, 0]);
    expect(model.rows[0].rowTotalHours).toBe(8);
    expect(model.rows[0].remainHours).toBe(3);
    expect(model.dailyTotals).toEqual([4, 4, 0, 0, 0, 0, 0]);
    expect(model.weeklyTotalHours).toBe(8);
    expect(model.totalRemainHours).toBe(3);
  });
});
