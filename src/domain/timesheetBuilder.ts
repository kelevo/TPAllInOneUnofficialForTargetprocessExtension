import { TpProjectRef } from './models';
import { normalizeStage } from './stageNormalizer';
import {
  toActivityTypeBadge,
  TpActivityItem,
  TpActivityTypeBadge,
  TpParentRef
} from './viewModels';

export type TpTimesheetEntityKind = 'Task' | 'UserStory' | 'Bug' | 'Feature';

export interface TpTimeEntry {
  readonly id: number;
  readonly dateKey: string; // YYYY-MM-DD
  readonly spentHours: number;
  readonly remainHours?: number;
  readonly entityId: number;
  readonly entityKind: TpTimesheetEntityKind;
  readonly entityName: string;
  readonly entityState?: string;
  readonly project?: TpProjectRef;
  readonly parent?: TpParentRef;
}

export interface TimesheetDayColumn {
  readonly dateKey: string;
  readonly dayShort: string;
  readonly dayFull: string;
  readonly dateLabel: string;
  readonly isToday: boolean;
  readonly isWeekend: boolean;
}

export interface TimesheetRow {
  readonly key: string;
  readonly entityId: number;
  readonly entityKind: TpTimesheetEntityKind;
  readonly typeBadge: TpActivityTypeBadge;
  readonly title: string;
  readonly state: string;
  readonly projectName: string;
  readonly parentId?: number;
  readonly parentKind?: string;
  readonly parentName?: string;
  readonly parentLabel?: string;
  readonly featureId?: number;
  readonly featureName?: string;
  readonly featureLabel?: string;
  readonly dailyHours: readonly number[];
  readonly rowTotalHours: number;
  readonly remainHours?: number;
}

export interface WeeklyTimesheetModel {
  readonly weekStartIso: string;
  readonly weekEndIso: string;
  readonly weekRangeLabel: string;
  readonly weekRangeLongLabel: string;
  readonly days: readonly TimesheetDayColumn[];
  readonly rows: readonly TimesheetRow[];
  readonly dailyTotals: readonly number[];
  readonly weeklyTotalHours: number;
  readonly totalRemainHours: number;
}

const DAY_SHORTS_ES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;
const DAY_FULL_ES = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo'
] as const;
const MONTH_SHORTS_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic'
] as const;
const MONTH_NAMES_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre'
] as const;

function roundHours(value: number): number {
  return Math.round(value * 100) / 100;
}

function toUtcDate(isoDateKey: string): Date {
  const [y, m, d] = isoDateKey.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

function formatIsoDateUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayIso(referenceDate: Date = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const d = String(referenceDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Filtra filas de la Hoja de tiempos por etapa/estado.
 * Regla clave: cuando `preserveTerminatedWithHours` es `true`, cualquier fila en estado
 * `Terminado` que tenga horas registradas en la semana (`rowTotalHours > 0`) NO se oculta.
 */
export function filterTimesheetRowsByStage(
  rows: readonly TimesheetRow[],
  stageFilter: string,
  preserveTerminatedWithHours = true
): TimesheetRow[] {
  const cleanFilter = stageFilter.trim();
  if (!cleanFilter || cleanFilter === 'ALL') {
    return [...rows];
  }
  const targetNorm = cleanFilter.toLowerCase();
  return rows.filter((row) => {
    const rowNorm = row.state.trim().toLowerCase();
    if (rowNorm === targetNorm) {
      return true;
    }
    if (
      preserveTerminatedWithHours &&
      (rowNorm === 'terminado' || rowNorm === 'done') &&
      row.rowTotalHours > 0
    ) {
      return true;
    }
    return false;
  });
}

/**
 * Devuelve el lunes (YYYY-MM-DD) de la semana correspondiente a `referenceDate`.
 */
export function getWeekMondayIso(referenceDate: Date = new Date()): string {
  const todayIso = getTodayIso(referenceDate);
  const utc = toUtcDate(todayIso);
  const dayOfWeek = utc.getUTCDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  utc.setUTCDate(utc.getUTCDate() + diffToMonday);
  return formatIsoDateUtc(utc);
}

/**
 * Desplaza una fecha `YYYY-MM-DD` en bloques de `deltaWeeks` semanas (7 días).
 */
export function shiftWeekIso(weekStartIso: string, deltaWeeks: number): string {
  const utc = toUtcDate(weekStartIso);
  utc.setUTCDate(utc.getUTCDate() + deltaWeeks * 7);
  return formatIsoDateUtc(utc);
}

/**
 * Valida una fecha ISO (`YYYY-MM-DD`) y retorna el lunes (`YYYY-MM-DD`) de esa semana.
 * Retorna `undefined` si la cadena es inválida o desborda el calendario (ej. `2026-02-31`).
 */
export function dateInputToWeekMondayIso(rawDate: string): string | undefined {
  const trimmed = rawDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return undefined;
  }

  const [y, m, d] = trimmed.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  if (
    utc.getUTCFullYear() !== y ||
    utc.getUTCMonth() !== m - 1 ||
    utc.getUTCDate() !== d
  ) {
    return undefined;
  }

  const dayOfWeek = utc.getUTCDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  utc.setUTCDate(utc.getUTCDate() + diffToMonday);
  return formatIsoDateUtc(utc);
}

/**
 * Desplaza una fecha `YYYY-MM-DD` en `deltaMonths` meses (acotando al último día válido
 * del mes destino si corresponde, p. ej. 31 → 28/29/30) y retorna el lunes de la semana resultante.
 */
export function shiftMonthToMondayIso(weekStartIso: string, deltaMonths: number): string {
  const [y, m, d] = weekStartIso.split('-').map(Number);
  const firstOfTarget = new Date(Date.UTC(y, (m || 1) - 1 + deltaMonths, 1));
  const targetYear = firstOfTarget.getUTCFullYear();
  const targetMonth = firstOfTarget.getUTCMonth();
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d || 1, lastDayOfTargetMonth);

  const targetUtc = new Date(Date.UTC(targetYear, targetMonth, clampedDay));
  const dayOfWeek = targetUtc.getUTCDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  targetUtc.setUTCDate(targetUtc.getUTCDate() + diffToMonday);
  return formatIsoDateUtc(targetUtc);
}

export function addDaysIso(isoDateKey: string, deltaDays: number): string {
  const utc = toUtcDate(isoDateKey);
  utc.setUTCDate(utc.getUTCDate() + deltaDays);
  return formatIsoDateUtc(utc);
}

export interface BuildWeeklyTimesheetParams {
  readonly weekStartIso: string;
  readonly todayIso: string;
  readonly timeEntries: readonly TpTimeEntry[];
  readonly assignedItems: readonly TpActivityItem[];
  readonly enabledKinds: readonly TpTimesheetEntityKind[];
}

interface MutableRow {
  key: string;
  entityId: number;
  entityKind: TpTimesheetEntityKind;
  title: string;
  state: string;
  projectName: string;
  parentId?: number;
  parentKind?: string;
  parentName?: string;
  parentLabel?: string;
  featureId?: number;
  featureName?: string;
  featureLabel?: string;
  dailyHours: number[];
  remainHours?: number;
}

/**
 * Construye el modelo semanal de la Hoja de Tiempos (Lunes a Domingo) combinando
 * registros de `/api/v1/Times` y asignaciones activas del usuario autenticado.
 */
export function buildWeeklyTimesheet(params: BuildWeeklyTimesheetParams): WeeklyTimesheetModel {
  const { weekStartIso, todayIso, timeEntries, assignedItems, enabledKinds } = params;
  const allowedKinds = new Set<TpTimesheetEntityKind>(enabledKinds);

  const days: TimesheetDayColumn[] = [];
  const dayIndexByKey = new Map<string, number>();

  for (let i = 0; i < 7; i += 1) {
    const utc = toUtcDate(weekStartIso);
    utc.setUTCDate(utc.getUTCDate() + i);
    const dateKey = formatIsoDateUtc(utc);
    const dayNum = utc.getUTCDate();
    const monthLabel = MONTH_SHORTS_ES[utc.getUTCMonth()] ?? '';
    dayIndexByKey.set(dateKey, i);
    days.push({
      dateKey,
      dayShort: DAY_SHORTS_ES[i],
      dayFull: DAY_FULL_ES[i],
      dateLabel: `${dayNum} ${monthLabel}`,
      isToday: dateKey === todayIso,
      isWeekend: i >= 5
    });
  }

  const weekEndIso = days[6].dateKey;
  const weekRangeLabel = `${days[0].dateLabel} – ${days[6].dateLabel}`;
  const startUtc = toUtcDate(weekStartIso);
  const endUtc = toUtcDate(weekEndIso);
  const weekRangeLongLabel = `${startUtc.getUTCDate()} de ${MONTH_NAMES_ES[startUtc.getUTCMonth()] ?? ''} – ${endUtc.getUTCDate()} de ${MONTH_NAMES_ES[endUtc.getUTCMonth()] ?? ''}`;
  const rowMap = new Map<string, MutableRow>();

  // 1. Incluir asignaciones activas del usuario (para ver también filas con 0h como en TP Web)
  for (const item of assignedItems) {
    if (!allowedKinds.has(item.kind)) {
      continue;
    }
    const key = `${item.kind}:${item.id}`;
    const parentLabel = item.parent
      ? `${item.parent.kind === 'UserStory' ? 'User Story' : item.parent.kind}: #${item.parent.id} ${item.parent.name}`
      : undefined;
    const featureLabel = item.feature
      ? `Feature: #${item.feature.id} ${item.feature.name}`
      : undefined;

    const featureId =
      item.kind === 'Feature'
        ? item.id
        : item.feature?.id ?? (item.parent?.kind === 'Feature' ? item.parent.id : undefined);
    const featureName =
      item.kind === 'Feature'
        ? item.title
        : item.feature?.name ?? (item.parent?.kind === 'Feature' ? item.parent.name : undefined);

    rowMap.set(key, {
      key,
      entityId: item.id,
      entityKind: item.kind,
      title: item.title,
      state: item.canonicalStage,
      projectName: item.project?.name ?? 'Sin Proyecto',
      parentId: item.parent?.id,
      parentKind: item.parent?.kind,
      parentName: item.parent?.name,
      parentLabel,
      featureId,
      featureName,
      featureLabel,
      dailyHours: [0, 0, 0, 0, 0, 0, 0],
      remainHours: item.progress?.timeRemainHours
    });
  }

  // 2. Acumular registros de tiempo dentro de la semana
  for (const entry of timeEntries) {
    if (!allowedKinds.has(entry.entityKind)) {
      continue;
    }
    const dayIndex = dayIndexByKey.get(entry.dateKey);
    if (dayIndex === undefined) {
      continue;
    }

    const key = `${entry.entityKind}:${entry.entityId}`;
    let row = rowMap.get(key);
    if (!row) {
      const parentLabel = entry.parent
        ? `${entry.parent.kind === 'UserStory' ? 'User Story' : entry.parent.kind}: #${entry.parent.id} ${entry.parent.name}`
        : undefined;
      row = {
        key,
        entityId: entry.entityId,
        entityKind: entry.entityKind,
        title: entry.entityName,
        state: normalizeStage(entry.entityState),
        projectName: entry.project?.name ?? 'Sin Proyecto',
        parentId: entry.parent?.id,
        parentKind: entry.parent?.kind,
        parentName: entry.parent?.name,
        parentLabel,
        featureId: entry.entityKind === 'Feature' ? entry.entityId : (entry.parent?.kind === 'Feature' ? entry.parent.id : undefined),
        featureName: entry.entityKind === 'Feature' ? entry.entityName : (entry.parent?.kind === 'Feature' ? entry.parent.name : undefined),
        dailyHours: [0, 0, 0, 0, 0, 0, 0],
        remainHours: entry.remainHours
      };
      rowMap.set(key, row);
    }

    if (Number.isFinite(entry.spentHours) && entry.spentHours > 0) {
      row.dailyHours[dayIndex] = roundHours(row.dailyHours[dayIndex] + entry.spentHours);
    }
    if (row.remainHours === undefined && entry.remainHours !== undefined && Number.isFinite(entry.remainHours)) {
      row.remainHours = roundHours(entry.remainHours);
    }
  }

  const dailyTotals = [0, 0, 0, 0, 0, 0, 0];
  let weeklyTotalHours = 0;
  let totalRemainHours = 0;

  const rows: TimesheetRow[] = Array.from(rowMap.values())
    .map((r) => {
      const rowTotalHours = roundHours(r.dailyHours.reduce((sum, h) => sum + h, 0));
      for (let i = 0; i < 7; i += 1) {
        dailyTotals[i] = roundHours(dailyTotals[i] + r.dailyHours[i]);
      }
      weeklyTotalHours = roundHours(weeklyTotalHours + rowTotalHours);
      if (r.remainHours !== undefined && Number.isFinite(r.remainHours) && r.remainHours > 0) {
        totalRemainHours = roundHours(totalRemainHours + r.remainHours);
      }

      return {
        key: r.key,
        entityId: r.entityId,
        entityKind: r.entityKind,
        typeBadge: toActivityTypeBadge(r.entityKind),
        title: r.title,
        state: r.state,
        projectName: r.projectName,
        parentId: r.parentId,
        parentKind: r.parentKind,
        parentName: r.parentName,
        parentLabel: r.parentLabel,
        featureId: r.featureId,
        featureName: r.featureName,
        featureLabel: r.featureLabel,
        dailyHours: r.dailyHours,
        rowTotalHours,
        remainHours: r.remainHours
      };
    })
    .sort((a, b) => {
      const projCmp = a.projectName.localeCompare(b.projectName, 'es', { sensitivity: 'base' });
      if (projCmp !== 0) {
        return projCmp;
      }
      return a.title.localeCompare(b.title, 'es', { sensitivity: 'base', numeric: true });
    });

  return {
    weekStartIso,
    weekEndIso,
    weekRangeLabel,
    weekRangeLongLabel,
    days,
    rows,
    dailyTotals,
    weeklyTotalHours,
    totalRemainHours
  };
}
