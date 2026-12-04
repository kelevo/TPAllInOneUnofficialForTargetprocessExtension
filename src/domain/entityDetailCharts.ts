import {
  TpEntityChartBarItem,
  TpEntityDetailCharts,
  TpEntityRecentTaskItem,
  TpRelatedTaskItem
} from './viewModels';

function roundHours(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Calcula las mini-gráficas embebidas para el panel de detalle de Proyectos,
 * Features y User Stories (dominio puro, cero dependencia de `vscode`):
 * - Top 3 tareas con más horas invertidas (`timeSpentHours > 0`).
 * - 3 tareas trabajadas más recientemente (por `modifyDate` descendente).
 */
export function buildEntityDetailCharts(
  tasks: readonly TpRelatedTaskItem[]
): TpEntityDetailCharts {
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  let totalHoursAcrossTasks = 0;

  const normalized = safeTasks.map((t) => {
    const rawHours = t.progress?.timeSpentHours;
    const hours =
      typeof rawHours === 'number' && Number.isFinite(rawHours) && rawHours > 0
        ? roundHours(rawHours)
        : 0;
    totalHoursAcrossTasks = roundHours(totalHoursAcrossTasks + hours);
    const parsedTime = t.modifyDate ? Date.parse(t.modifyDate) : Number.NaN;
    return {
      task: t,
      hours,
      modifyEpoch: Number.isFinite(parsedTime) ? parsedTime : 0
    };
  });

  // 1. Top 3 tareas con más horas invertidas
  const withHours = normalized
    .filter((item) => item.hours > 0)
    .sort((a, b) => {
      if (b.hours !== a.hours) {
        return b.hours - a.hours;
      }
      if (b.modifyEpoch !== a.modifyEpoch) {
        return b.modifyEpoch - a.modifyEpoch;
      }
      return a.task.id - b.task.id;
    })
    .slice(0, 3);

  const maxHours = withHours[0]?.hours ?? 0;
  const topByHours: TpEntityChartBarItem[] = withHours.map((item) => ({
    id: item.task.id,
    label: `#${item.task.id} ${item.task.title}`,
    hours: item.hours,
    percent: maxHours > 0 ? Math.max(8, Math.round((item.hours / maxHours) * 100)) : 0,
    stage: item.task.stage
  }));

  // 2. 3 tareas trabajadas más recientemente (priorizando las que tienen modifyDate)
  const recentCandidates = normalized
    .filter((item) => item.modifyEpoch > 0 || item.hours > 0)
    .sort((a, b) => {
      if (b.modifyEpoch !== a.modifyEpoch) {
        return b.modifyEpoch - a.modifyEpoch;
      }
      if (b.hours !== a.hours) {
        return b.hours - a.hours;
      }
      return b.task.id - a.task.id;
    })
    .slice(0, 3);

  const maxRecentHours = Math.max(...recentCandidates.map((c) => c.hours), 0);
  const recentlyWorked: TpEntityRecentTaskItem[] = recentCandidates.map((item, idx) => ({
    id: item.task.id,
    label: `#${item.task.id} ${item.task.title}`,
    hours: item.hours,
    modifyDate: item.task.modifyDate,
    stage: item.task.stage,
    percent:
      maxRecentHours > 0 && item.hours > 0
        ? Math.max(10, Math.round((item.hours / maxRecentHours) * 100))
        : Math.max(25, 100 - idx * 25)
  }));

  return {
    topByHours,
    recentlyWorked,
    totalTasksAnalyzed: safeTasks.length,
    totalHoursAcrossTasks
  };
}
