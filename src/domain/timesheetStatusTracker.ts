/**
 * Módulo de dominio puro (sin dependencias de `vscode`) para calcular la última fecha
 * con horas registradas en Targetprocess, formatearla en `DD/MM/AAAA` y evaluar el
 * recordatorio diario a las 17:00 hrs en días hábiles.
 */

export interface RawTimeDateEntry {
  readonly dateRaw?: string | null;
  readonly spentHours?: number | null;
}

export interface DailyReminderEvaluationInput {
  readonly now: Date;
  readonly latestLoggedDateIso: string | null;
  readonly lastNotifiedDateIso?: string | null;
  readonly enabled: boolean;
  readonly targetHour?: number;
  readonly weekdaysOnly?: boolean;
}

/**
 * Extrae una fecha calendario `YYYY-MM-DD` desde cadenas ISO o formato `/Date(1764288000000-0600)/` de Targetprocess.
 */
export function extractCalendarDateIso(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  const trimmed = String(raw).trim();
  const isoPrefix = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoPrefix) {
    const [, y, m, d] = isoPrefix;
    const year = Number(y);
    const month = Number(m);
    const day = Number(d);
    const utc = new Date(Date.UTC(year, month - 1, day));
    if (
      utc.getUTCFullYear() === year &&
      utc.getUTCMonth() === month - 1 &&
      utc.getUTCDate() === day
    ) {
      return `${y}-${m}-${d}`;
    }
    return null;
  }

  const tpDateMatch = /^\/Date\((-?\d+)(?:[+-]\d{4})?\)\/$/.exec(trimmed);
  if (tpDateMatch) {
    const ms = Number(tpDateMatch[1]);
    if (!Number.isFinite(ms)) {
      return null;
    }
    const dt = new Date(ms);
    if (Number.isNaN(dt.getTime())) {
      return null;
    }
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return null;
}

/**
 * Calcula la fecha calendario más reciente (`YYYY-MM-DD`) con horas registradas (`spentHours > 0`).
 */
export function findLatestLoggedTimeDate(entries: readonly RawTimeDateEntry[]): string | null {
  let latest: string | null = null;
  for (const entry of entries) {
    if (typeof entry.spentHours !== 'number' || !Number.isFinite(entry.spentHours) || entry.spentHours <= 0) {
      continue;
    }
    const dateIso = extractCalendarDateIso(entry.dateRaw);
    if (!dateIso) {
      continue;
    }
    if (latest === null || dateIso > latest) {
      latest = dateIso;
    }
  }
  return latest;
}

/**
 * Formatea una fecha `YYYY-MM-DD` al formato legible `DD/MM/AAAA`.
 */
export function formatDateDDMMYYYY(isoDate: string): string {
  const clean = extractCalendarDateIso(isoDate);
  if (!clean) {
    return '—';
  }
  const [y, m, d] = clean.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Convierte un `Date` a fecha calendario local `YYYY-MM-DD`.
 */
export function toLocalDateIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Indica si la fecha dada corresponde a un día laborable (lunes=1 a sábado=6 en hora local; solo domingo=0 es inhábil).
 */
export function isBusinessDay(date: Date): boolean {
  const day = date.getDay();
  return day >= 1 && day <= 6;
}

/**
 * Evalúa si corresponde disparar la notificación diaria de actualización de horas.
 * Garantiza disparo único por día natural (`lastNotifiedDateIso !== todayIso`).
 */
export function shouldTriggerDailyReminder(input: DailyReminderEvaluationInput): boolean {
  if (!input.enabled) {
    return false;
  }
  const weekdaysOnly = input.weekdaysOnly !== false;
  if (weekdaysOnly && !isBusinessDay(input.now)) {
    return false;
  }

  const rawHour = input.targetHour ?? 17;
  const targetHour = Number.isInteger(rawHour) && rawHour >= 0 && rawHour <= 23 ? rawHour : 17;
  if (input.now.getHours() < targetHour) {
    return false;
  }

  const todayIso = toLocalDateIso(input.now);
  if (input.lastNotifiedDateIso === todayIso) {
    return false;
  }

  if (input.latestLoggedDateIso && input.latestLoggedDateIso >= todayIso) {
    return false;
  }

  return true;
}
