import { normalizeStage } from './stageNormalizer';
import { TpTimeEntry, TpTimesheetEntityKind } from './timesheetBuilder';

export type ComplexityLevel = 'ALTO' | 'MEDIO' | 'BAJO';
export type ActivityStatusCategory =
  | 'concluida'
  | 'en_desarrollo'
  | 'pendiente'
  | 'dependencia';

export interface ExportMonthOption {
  readonly value: string; // YYYY-MM
  readonly label: string; // e.g. "Noviembre 2026"
  readonly year: number;
  readonly month: number; // 1..12
}

export interface MonthDateRange {
  readonly year: number;
  readonly month: number; // 1..12
  readonly startIso: string; // YYYY-MM-01
  readonly endIso: string; // YYYY-MM-DD (last day)
  readonly daysInMonth: number;
  readonly monthNameTitle: string; // e.g. "Noviembre"
  readonly monthNameUpper: string; // e.g. "NOVIEMBRE"
}

export interface MonthlyDayMeta {
  readonly day: number; // 1..31
  readonly dateKey: string; // YYYY-MM-DD
  readonly isNonWorkingDay: boolean; // Solo domingo (sábados sí se laboran)
}

export interface MonthlyExportRow {
  readonly index: number;
  readonly collaboratorName: string;
  readonly projectLabel: string;
  readonly userStoryIdLabel: string;
  readonly complexity: ComplexityLevel;
  readonly activityLabel: string;
  readonly entityId: number;
  readonly entityKind: TpTimesheetEntityKind;
  readonly statusCategory: ActivityStatusCategory;
  readonly dailyHours: readonly number[]; // length === daysInMonth
  readonly totalHours: number;
  readonly activeDaysCount: number;
}

export interface MonthlyExportSummary {
  readonly totalActivities: number;
  readonly totalUserStories: number;
  readonly countHigh: number;
  readonly countMedium: number;
  readonly countLow: number;
  readonly totalHours: number;
  readonly averageDurationLabel: string;
}

export interface MonthlyTimesheetExportModel {
  readonly year: number;
  readonly month: number;
  readonly monthNameTitle: string;
  readonly monthNameUpper: string;
  readonly collaboratorName: string;
  readonly daysInMonth: number;
  readonly daysMeta: readonly MonthlyDayMeta[];
  readonly rows: readonly MonthlyExportRow[];
  readonly summary: MonthlyExportSummary;
}

const MONTH_NAMES_TITLE_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre'
] as const;

function roundHours(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Parsea un valor `YYYY-MM` y devuelve `{ year, month }` o `undefined` si es inválido.
 */
export function parseYearMonth(raw: string): { year: number; month: number } | undefined {
  const match = /^(\d{4})-(\d{2})$/.exec(raw.trim());
  if (!match) {
    return undefined;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return undefined;
  }
  return { year, month };
}

/**
 * Genera la lista de los últimos `count` meses (por defecto 12) en español para el selector del Sidebar.
 */
export function getAvailableExportMonths(
  referenceDate: Date = new Date(),
  count = 12
): ExportMonthOption[] {
  const options: ExportMonthOption[] = [];
  const baseYear = referenceDate.getFullYear();
  const baseMonthIndex = referenceDate.getMonth(); // 0..11

  for (let i = 0; i < count; i += 1) {
    const d = new Date(Date.UTC(baseYear, baseMonthIndex - i, 1));
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth() + 1;
    const value = `${year}-${String(month).padStart(2, '0')}`;
    const label = `${MONTH_NAMES_TITLE_ES[month - 1]} ${year}`;
    options.push({ value, label, year, month });
  }
  return options;
}

/**
 * Calcula el rango de fechas ISO y metadatos del mes indicado (`month`: 1..12).
 */
export function getMonthDateRange(year: number, month: number): MonthDateRange {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mm = String(month).padStart(2, '0');
  const monthNameTitle = MONTH_NAMES_TITLE_ES[month - 1] ?? `Mes ${month}`;
  return {
    year,
    month,
    startIso: `${year}-${mm}-01`,
    endIso: `${year}-${mm}-${String(daysInMonth).padStart(2, '0')}`,
    daysInMonth,
    monthNameTitle,
    monthNameUpper: monthNameTitle.toUpperCase()
  };
}

function classifyComplexity(totalHours: number): ComplexityLevel {
  if (totalHours >= 16) {
    return 'ALTO';
  }
  if (totalHours >= 4) {
    return 'MEDIO';
  }
  return 'BAJO';
}

function classifyStatusCategory(rawState?: string): ActivityStatusCategory {
  const canonical = normalizeStage(rawState);
  const lower = `${rawState ?? ''} ${canonical}`.toLowerCase();
  if (lower.includes('depend') || lower.includes('bloq') || lower.includes('imped')) {
    return 'dependencia';
  }
  if (
    canonical === 'Terminado' ||
    canonical === 'Implementación y Capacitación' ||
    lower.includes('done') ||
    lower.includes('closed') ||
    lower.includes('terminad')
  ) {
    return 'concluida';
  }
  if (
    canonical === 'En progreso' ||
    canonical === 'En pruebas' ||
    canonical === 'Preliberacion a QA' ||
    lower.includes('progress') ||
    lower.includes('prueba')
  ) {
    return 'en_desarrollo';
  }
  return 'pendiente';
}

function formatAverageDuration(rows: readonly MonthlyExportRow[]): string {
  if (rows.length === 0) {
    return 'De 0 a 1 días.';
  }
  const totalDays = rows.reduce((sum, r) => sum + Math.max(1, r.activeDaysCount), 0);
  const avg = totalDays / rows.length;
  const low = Math.max(0, Math.floor(avg));
  const high = Math.max(low + 1, Math.ceil(avg));
  return `De ${low} a ${high} días.`;
}

export interface BuildMonthlyExportParams {
  readonly year: number;
  readonly month: number;
  readonly collaboratorName: string;
  readonly timeEntries: readonly TpTimeEntry[];
}

/**
 * Construye el modelo mensual de exportación Excel incluyendo EXCLUSIVAMENTE
 * las actividades que registraron tiempo (`spentHours > 0`) durante el mes indicado.
 */
export function buildMonthlyExportModel(
  params: BuildMonthlyExportParams
): MonthlyTimesheetExportModel {
  const { year, month, collaboratorName, timeEntries } = params;
  const range = getMonthDateRange(year, month);
  const mm = String(month).padStart(2, '0');
  const monthPrefix = `${year}-${mm}-`;

  const daysMeta: MonthlyDayMeta[] = [];
  for (let day = 1; day <= range.daysInMonth; day += 1) {
    const utc = new Date(Date.UTC(year, month - 1, day));
    const dow = utc.getUTCDay(); // 0=Sun (inhábil), 1..6=Mon..Sat (laborables)
    daysMeta.push({
      day,
      dateKey: `${monthPrefix}${String(day).padStart(2, '0')}`,
      isNonWorkingDay: dow === 0
    });
  }

  interface MutableActivity {
    entityId: number;
    entityKind: TpTimesheetEntityKind;
    entityName: string;
    entityState?: string;
    projectLabel: string;
    userStoryIdLabel: string;
    dailyHours: number[];
  }

  const map = new Map<string, MutableActivity>();

  for (const entry of timeEntries) {
    if (!Number.isFinite(entry.spentHours) || entry.spentHours <= 0) {
      continue;
    }
    if (!entry.dateKey.startsWith(monthPrefix)) {
      continue;
    }
    const dayNum = Number(entry.dateKey.slice(8, 10));
    if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > range.daysInMonth) {
      continue;
    }

    const key = `${entry.entityKind}:${entry.entityId}`;
    let item = map.get(key);
    if (!item) {
      const projectLabel = entry.project
        ? `#${entry.project.id} ${entry.project.name}`
        : 'Sin Proyecto';
      const userStoryIdLabel =
        entry.entityKind === 'UserStory'
          ? `#${entry.entityId}`
          : entry.parent?.kind === 'UserStory'
            ? `#${entry.parent.id}`
            : entry.entityKind === 'Bug'
              ? 'BUG'
              : '';

      item = {
        entityId: entry.entityId,
        entityKind: entry.entityKind,
        entityName: entry.entityName,
        entityState: entry.entityState,
        projectLabel,
        userStoryIdLabel,
        dailyHours: new Array<number>(range.daysInMonth).fill(0)
      };
      map.set(key, item);
    }

    item.dailyHours[dayNum - 1] = roundHours(item.dailyHours[dayNum - 1] + entry.spentHours);
  }

  const getFirstActiveDay = (hours: readonly number[]): number => {
    const idx = hours.findIndex((h) => h > 0);
    return idx === -1 ? Number.MAX_SAFE_INTEGER : idx;
  };
  const getLastActiveDay = (hours: readonly number[]): number => {
    for (let i = hours.length - 1; i >= 0; i -= 1) {
      if (hours[i] > 0) {
        return i;
      }
    }
    return Number.MAX_SAFE_INTEGER;
  };

  const sorted = Array.from(map.values()).sort((a, b) => {
    const firstCmp = getFirstActiveDay(a.dailyHours) - getFirstActiveDay(b.dailyHours);
    if (firstCmp !== 0) {
      return firstCmp;
    }
    const lastCmp = getLastActiveDay(a.dailyHours) - getLastActiveDay(b.dailyHours);
    if (lastCmp !== 0) {
      return lastCmp;
    }
    const pCmp = a.projectLabel.localeCompare(b.projectLabel, 'es', { sensitivity: 'base' });
    if (pCmp !== 0) {
      return pCmp;
    }
    const usCmp = a.userStoryIdLabel.localeCompare(b.userStoryIdLabel, 'es', {
      numeric: true,
      sensitivity: 'base'
    });
    if (usCmp !== 0) {
      return usCmp;
    }
    const actA = `#${a.entityId} ${a.entityName}`;
    const actB = `#${b.entityId} ${b.entityName}`;
    return actA.localeCompare(actB, 'es', { numeric: true, sensitivity: 'base' });
  });

  const rows: MonthlyExportRow[] = sorted.map((item, idx) => {
    const totalHours = roundHours(item.dailyHours.reduce((sum, h) => sum + h, 0));
    const activeDaysCount = item.dailyHours.filter((h) => h > 0).length;
    return {
      index: idx + 1,
      collaboratorName,
      projectLabel: item.projectLabel,
      userStoryIdLabel: item.userStoryIdLabel,
      complexity: classifyComplexity(totalHours),
      activityLabel: `#${item.entityId} ${item.entityName}`,
      entityId: item.entityId,
      entityKind: item.entityKind,
      statusCategory: classifyStatusCategory(item.entityState),
      dailyHours: item.dailyHours,
      totalHours,
      activeDaysCount
    };
  });

  const uniqueUs = new Set<string>();
  let countHigh = 0;
  let countMedium = 0;
  let countLow = 0;
  let totalHours = 0;

  for (const r of rows) {
    if (r.userStoryIdLabel) {
      uniqueUs.add(r.userStoryIdLabel);
    }
    if (r.complexity === 'ALTO') countHigh += 1;
    else if (r.complexity === 'MEDIO') countMedium += 1;
    else countLow += 1;
    totalHours = roundHours(totalHours + r.totalHours);
  }

  return {
    year,
    month,
    monthNameTitle: range.monthNameTitle,
    monthNameUpper: range.monthNameUpper,
    collaboratorName,
    daysInMonth: range.daysInMonth,
    daysMeta,
    rows,
    summary: {
      totalActivities: rows.length,
      totalUserStories: uniqueUs.size,
      countHigh,
      countMedium,
      countLow,
      totalHours,
      averageDurationLabel: formatAverageDuration(rows)
    }
  };
}
