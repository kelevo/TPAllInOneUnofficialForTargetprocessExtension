import { describe, expect, it } from 'vitest';
import { buildEntityDetailCharts } from '../../src/domain/entityDetailCharts';
import { TpRelatedTaskItem } from '../../src/domain/viewModels';

describe('buildEntityDetailCharts', () => {
  it('calcula Top 3 tareas con más horas y 3 tareas trabajadas más recientemente', () => {
    const tasks: TpRelatedTaskItem[] = [
      {
        id: 101,
        title: 'Tarea A',
        stage: 'En progreso',
        assignees: [],
        progress: { timeSpentHours: 12, timeRemainHours: 2, percent: 85 },
        modifyDate: '2026-12-01T10:00:00.000Z'
      },
      {
        id: 102,
        title: 'Tarea B',
        stage: 'Terminado',
        assignees: [],
        progress: { timeSpentHours: 24, timeRemainHours: 0, percent: 100 },
        modifyDate: '2026-11-28T10:00:00.000Z'
      },
      {
        id: 103,
        title: 'Tarea C',
        stage: 'En pruebas',
        assignees: [],
        progress: { timeSpentHours: 6, timeRemainHours: 1, percent: 86 },
        modifyDate: '2026-12-04T15:00:00.000Z'
      },
      {
        id: 104,
        title: 'Tarea D',
        stage: 'En progreso',
        assignees: [],
        progress: { timeSpentHours: 18, timeRemainHours: 4, percent: 82 },
        modifyDate: '2026-12-03T12:00:00.000Z'
      },
      {
        id: 105,
        title: 'Tarea sin horas',
        stage: 'Abierto',
        assignees: [],
        progress: { timeSpentHours: 0, timeRemainHours: 8, percent: 0 },
        modifyDate: '2026-12-02T08:00:00.000Z'
      }
    ];

    const charts = buildEntityDetailCharts(tasks);

    expect(charts.totalTasksAnalyzed).toBe(5);
    expect(charts.totalHoursAcrossTasks).toBe(60);

    // Top 3 por horas: 102 (24h), 104 (18h), 101 (12h)
    expect(charts.topByHours.map((t) => t.id)).toEqual([102, 104, 101]);
    expect(charts.topByHours[0].percent).toBe(100);
    expect(charts.topByHours[2].percent).toBe(50);

    // Top 3 más recientes: 103 (Dec 4), 104 (Dec 3), 105 (Dec 2)
    expect(charts.recentlyWorked.map((t) => t.id)).toEqual([103, 104, 105]);
  });

  it('maneja lista vacía sin errores', () => {
    const charts = buildEntityDetailCharts([]);
    expect(charts.totalTasksAnalyzed).toBe(0);
    expect(charts.totalHoursAcrossTasks).toBe(0);
    expect(charts.topByHours).toEqual([]);
    expect(charts.recentlyWorked).toEqual([]);
  });
});
