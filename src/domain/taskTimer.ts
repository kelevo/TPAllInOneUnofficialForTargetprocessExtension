/**
 * Modelo de dominio puro para el cronómetro de tareas (Task Time Tracker).
 * Cero dependencias de `vscode`, transporte HTTP o secretos.
 */

export interface ActiveTaskTimerState {
  readonly taskId: number;
  readonly taskTitle: string;
  readonly projectName?: string;
  readonly initialRemainHours?: number;
  readonly startedAtMs: number;
  readonly accumulatedMs: number;
  readonly paused: boolean;
}

export interface StartTaskTimerInput {
  readonly taskId: number;
  readonly taskTitle: string;
  readonly projectName?: string;
  readonly initialRemainHours?: number;
}

/**
 * Inicia un cronómetro nuevo para una `Task` específica.
 */
export function startTaskTimer(
  input: StartTaskTimerInput,
  nowMs: number = Date.now()
): ActiveTaskTimerState {
  const safeNow = Number.isFinite(nowMs) ? Math.max(0, Math.floor(nowMs)) : Date.now();
  const safeRemain =
    typeof input.initialRemainHours === 'number' &&
    Number.isFinite(input.initialRemainHours) &&
    input.initialRemainHours >= 0
      ? Math.round(input.initialRemainHours * 100) / 100
      : undefined;

  return {
    taskId: Math.floor(input.taskId),
    taskTitle: String(input.taskTitle ?? '').trim() || `Task #${input.taskId}`,
    projectName: input.projectName?.trim() || undefined,
    initialRemainHours: safeRemain,
    startedAtMs: safeNow,
    accumulatedMs: 0,
    paused: false
  };
}

/**
 * Calcula el tiempo total transcurrido en milisegundos sin depender de ticks de setInterval.
 */
export function getElapsedMs(
  state: ActiveTaskTimerState,
  nowMs: number = Date.now()
): number {
  const base = Number.isFinite(state.accumulatedMs) ? Math.max(0, state.accumulatedMs) : 0;
  if (state.paused) {
    return base;
  }
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const delta = Math.max(0, safeNow - state.startedAtMs);
  return base + delta;
}

/**
 * Pausa el cronómetro acumulando el tiempo transcurrido hasta `nowMs`.
 */
export function pauseTaskTimer(
  state: ActiveTaskTimerState,
  nowMs: number = Date.now()
): ActiveTaskTimerState {
  if (state.paused) {
    return state;
  }
  const totalMs = getElapsedMs(state, nowMs);
  return {
    ...state,
    accumulatedMs: totalMs,
    paused: true
  };
}

/**
 * Reanuda un cronómetro pausado usando `nowMs` como nueva marca de inicio.
 */
export function resumeTaskTimer(
  state: ActiveTaskTimerState,
  nowMs: number = Date.now()
): ActiveTaskTimerState {
  if (!state.paused) {
    return state;
  }
  const safeNow = Number.isFinite(nowMs) ? Math.max(0, Math.floor(nowMs)) : Date.now();
  return {
    ...state,
    startedAtMs: safeNow,
    paused: false
  };
}

/**
 * Formatea milisegundos como reloj `HH:MM:SS`.
 */
export function formatTimerClock(elapsedMs: number): string {
  const totalSeconds = Math.max(0, Math.floor((Number.isFinite(elapsedMs) ? elapsedMs : 0) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Convierte milisegundos transcurridos a horas facturables redondeadas a 2 decimales,
 * con un mínimo de `0.01` h cuando se detiene un cronómetro activo (para evitar 0h inválidas).
 */
export function elapsedMsToBillableHours(elapsedMs: number): number {
  const safeMs = Number.isFinite(elapsedMs) && elapsedMs > 0 ? elapsedMs : 0;
  if (safeMs === 0) {
    return 0.01;
  }
  const rawHours = safeMs / 3_600_000;
  const rounded = Math.round(rawHours * 100) / 100;
  return Math.max(0.01, Math.min(24, rounded));
}

/**
 * Sugiere las horas restantes (`Remain`) restando `spentHours` a `initialRemainHours`,
 * con piso `0` y redondeo a 2 decimales.
 */
export function computeSuggestedRemain(
  initialRemainHours: number | undefined,
  spentHours: number
): number | undefined {
  if (
    typeof initialRemainHours !== 'number' ||
    !Number.isFinite(initialRemainHours) ||
    initialRemainHours < 0
  ) {
    return undefined;
  }
  const safeSpent = Number.isFinite(spentHours) && spentHours > 0 ? spentHours : 0;
  return Math.max(0, Math.round((initialRemainHours - safeSpent) * 100) / 100);
}

/**
 * Valida y normaliza un objeto deserializado desde `globalState` (sin secretos).
 */
export function parsePersistedTaskTimer(raw: unknown): ActiveTaskTimerState | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const taskId = Number(obj.taskId);
  const startedAtMs = Number(obj.startedAtMs);
  const accumulatedMs = Number(obj.accumulatedMs);
  if (
    !Number.isInteger(taskId) ||
    taskId <= 0 ||
    !Number.isFinite(startedAtMs) ||
    startedAtMs < 0 ||
    !Number.isFinite(accumulatedMs) ||
    accumulatedMs < 0
  ) {
    return null;
  }
  const taskTitle = typeof obj.taskTitle === 'string' && obj.taskTitle.trim()
    ? obj.taskTitle.trim()
    : `Task #${taskId}`;
  const projectName = typeof obj.projectName === 'string' && obj.projectName.trim()
    ? obj.projectName.trim()
    : undefined;
  const rawRemain = obj.initialRemainHours;
  const initialRemainHours =
    typeof rawRemain === 'number' && Number.isFinite(rawRemain) && rawRemain >= 0
      ? Math.round(rawRemain * 100) / 100
      : undefined;

  return {
    taskId,
    taskTitle,
    projectName,
    initialRemainHours,
    startedAtMs,
    accumulatedMs,
    paused: Boolean(obj.paused)
  };
}
