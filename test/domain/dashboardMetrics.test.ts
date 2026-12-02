import { describe, expect, it } from 'vitest';
import { buildDashboardMetrics } from '../../src/domain/dashboardMetrics';
import { WeeklyTimesheetModel } from '../../src/domain/timesheetBuilder';
import { TpActivityItem } from '../../src/domain/viewModels';

describe('dashboardMetrics', () => {
  it('calcula día con más horas, top tareas, horas por Feature/Proyecto y resumen por estado', () => {
    const timesheet: WeeklyTimesheetModel = {
      weekStartIso: '2026-11-30',
      weekEndIso: '2026-12-06',
      weekRangeLabel: '30 nov - 6 dic',
      weekRangeLongLabel: '30 de noviembre - 6 de diciembre',
      days: [
        { dateKey: '2026-11-30', dayShort: 'Lun', dayFull: 'Lunes', dateLabel: '30 nov', isToday: false, isWeekend: false },
        { dateKey: '2026-12-01', dayShort: 'Mar', dayFull: 'Martes', dateLabel: '1 dic', isToday: false, isWeekend: false },
        { dateKey: '2026-12-02', dayShort: 'Mié', dayFull: 'Miércoles', dateLabel: '2 dic', isToday: true, isWeekend: false }
      ],
      rows: [
        {
          key: 'Task:10',
          entityId: 10,
          entityKind: 'Task',
          typeBadge: 'Task',
          title: 'Ajustes fiscales',
          state: 'En progreso',
          projectName: 'GLP Fiscal',
          featureLabel: 'Feature #100 Cancelaciones',
          dailyHours: [2, 6, 1],
          rowTotalHours: 9,
          remainHours: 2
        },
        {
          key: 'Task:11',
          entityId: 11,
          entityKind: 'Task',
          typeBadge: 'Task',
          title: 'Pruebas unitarias',
          state: 'Terminado',
          projectName: 'GLP Fiscal',
          featureLabel: 'Feature #200 Kioskos',
          dailyHours: [1, 2, 0],
          rowTotalHours: 3,
          remainHours: 0
        }
      ],
      dailyTotals: [3, 8, 1],
      weeklyTotalHours: 12,
      totalRemainHours: 2
    };

    const activities: TpActivityItem[] = [
      {
        id: 10,
        kind: 'Task',
        typeBadge: 'Task',
        title: 'Ajustes fiscales',
        rawStage: 'En progreso',
        canonicalStage: 'En progreso',
        assignees: [],
        entityUrl: 'https://ptxit.tpondemand.com/entity/10'
      },
      {
        id: 11,
        kind: 'Task',
        typeBadge: 'Task',
        title: 'Pruebas unitarias',
        rawStage: 'Terminado',
        canonicalStage: 'Terminado',
        assignees: [],
        entityUrl: 'https://ptxit.tpondemand.com/entity/11'
      }
    ];

    const metrics = buildDashboardMetrics(timesheet, activities);
    expect(metrics.totalWeekHours).toBe(12);
    expect(metrics.peakDay?.label).toBe('Martes');
    expect(metrics.peakDay?.hours).toBe(8);
    expect(metrics.dailyBars[1].isPeak).toBe(true);
    expect(metrics.topActivity?.id).toBe(10);
    expect(metrics.topActivities[0].hours).toBe(9);
    expect(metrics.hoursByFeatureOrProject[0].label).toBe('Feature #100 Cancelaciones');
    expect(metrics.stageBreakdown.find((s) => s.tone === 'done')?.count).toBe(1);
    expect(metrics.stageBreakdown.find((s) => s.tone === 'progress')?.count).toBe(1);
  });
});
