import {
  buildQaDashboardSummary,
  QaDashboardSummary,
  TpTestPlanSummary
} from './qaTestPlans';
import { WeeklyTimesheetModel } from './timesheetBuilder';
import { TpActivityItem } from './viewModels';

export interface DashboardBarItem {
  readonly label: string;
  readonly subLabel?: string;
  readonly hours: number;
  readonly percent: number; // 0..100 relativo al máximo
  readonly isPeak?: boolean;
}

export interface DashboardStageCount {
  readonly label: string;
  readonly count: number;
  readonly percent: number;
  readonly tone: 'done' | 'progress' | 'open';
}

export interface DashboardMetrics {
  readonly totalWeekHours: number;
  readonly peakDay: { readonly label: string; readonly dateKey: string; readonly hours: number } | null;
  readonly topActivity: { readonly id: number; readonly title: string; readonly hours: number } | null;
  readonly dailyBars: readonly DashboardBarItem[];
  readonly topActivities: readonly DashboardBarItem[];
  readonly hoursByFeatureOrProject: readonly DashboardBarItem[];
  readonly stageBreakdown: readonly DashboardStageCount[];
  readonly qaSummary: QaDashboardSummary;
}

function roundHours(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Calcula métricas agregadas puras para el Dashboard semanal (cero dependencias de `vscode`).
 */
export function buildDashboardMetrics(
  timesheet: WeeklyTimesheetModel | null | undefined,
  activities: readonly TpActivityItem[],
  testPlans: readonly TpTestPlanSummary[] = []
): DashboardMetrics {
  const days = timesheet?.days ?? [];
  const dailyTotals = timesheet?.dailyTotals ?? [];
  const rows = timesheet?.rows ?? [];

  const maxDaily = dailyTotals.reduce((m, h) => (h > m ? h : m), 0);
  let peakDay: DashboardMetrics['peakDay'] = null;
  const dailyBars: DashboardBarItem[] = days.map((day, idx) => {
    const hours = roundHours(dailyTotals[idx] ?? 0);
    if (hours > 0 && (!peakDay || hours > peakDay.hours)) {
      peakDay = { label: day.dayFull, dateKey: day.dateKey, hours };
    }
    return {
      label: day.dayShort,
      subLabel: day.dateLabel,
      hours,
      percent: maxDaily > 0 ? Math.round((hours / maxDaily) * 100) : 0,
      isPeak: false
    };
  });

  const finalDailyBars = dailyBars.map((bar, idx) => ({
    ...bar,
    isPeak: Boolean(peakDay && days[idx]?.dateKey === peakDay.dateKey && bar.hours > 0)
  }));

  // Top 5 tareas/actividades con más horas en la semana
  const sortedRows = [...rows]
    .filter((r) => r.rowTotalHours > 0)
    .sort((a, b) => b.rowTotalHours - a.rowTotalHours || a.entityId - b.entityId);
  const maxRowHours = sortedRows[0]?.rowTotalHours ?? 0;
  const topActivities: DashboardBarItem[] = sortedRows.slice(0, 5).map((row) => ({
    label: `#${row.entityId} ${row.title}`,
    subLabel: row.typeBadge,
    hours: roundHours(row.rowTotalHours),
    percent: maxRowHours > 0 ? Math.round((row.rowTotalHours / maxRowHours) * 100) : 0
  }));

  const topActivity = sortedRows[0]
    ? {
        id: sortedRows[0].entityId,
        title: sortedRows[0].title,
        hours: roundHours(sortedRows[0].rowTotalHours)
      }
    : null;

  // Distribución de horas por Feature (o Proyecto si no tiene Feature)
  const groupTotals = new Map<string, number>();
  for (const row of sortedRows) {
    const groupKey = (row.featureLabel || row.projectName || 'Sin proyecto').trim();
    groupTotals.set(groupKey, roundHours((groupTotals.get(groupKey) ?? 0) + row.rowTotalHours));
  }
  const sortedGroups = Array.from(groupTotals.entries()).sort((a, b) => b[1] - a[1]);
  const maxGroupHours = sortedGroups[0]?.[1] ?? 0;
  const hoursByFeatureOrProject: DashboardBarItem[] = sortedGroups.slice(0, 5).map(([label, hours]) => ({
    label,
    hours,
    percent: maxGroupHours > 0 ? Math.round((hours / maxGroupHours) * 100) : 0
  }));

  // Resumen por estado de las actividades asignadas
  let doneCount = 0;
  let progressCount = 0;
  let openCount = 0;
  for (const act of activities) {
    const st = act.canonicalStage.toLowerCase();
    if (st === 'terminado') {
      doneCount += 1;
    } else if (st.includes('progreso') || st.includes('prueba')) {
      progressCount += 1;
    } else {
      openCount += 1;
    }
  }
  const totalActs = doneCount + progressCount + openCount;
  const stageBreakdown: DashboardStageCount[] = [
    {
      label: 'Terminado',
      count: doneCount,
      percent: totalActs > 0 ? Math.round((doneCount / totalActs) * 100) : 0,
      tone: 'done'
    },
    {
      label: 'En progreso / Pruebas',
      count: progressCount,
      percent: totalActs > 0 ? Math.round((progressCount / totalActs) * 100) : 0,
      tone: 'progress'
    },
    {
      label: 'Abierto / Planeado',
      count: openCount,
      percent: totalActs > 0 ? Math.round((openCount / totalActs) * 100) : 0,
      tone: 'open'
    }
  ];

  return {
    totalWeekHours: roundHours(timesheet?.weeklyTotalHours ?? 0),
    peakDay,
    topActivity,
    dailyBars: finalDailyBars,
    topActivities,
    hoursByFeatureOrProject,
    stageBreakdown,
    qaSummary: buildQaDashboardSummary(testPlans)
  };
}
