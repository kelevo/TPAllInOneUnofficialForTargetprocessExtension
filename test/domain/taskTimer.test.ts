import { describe, expect, it } from 'vitest';
import {
  computeSuggestedRemain,
  elapsedMsToBillableHours,
  formatTimerClock,
  getElapsedMs,
  parsePersistedTaskTimer,
  pauseTaskTimer,
  resumeTaskTimer,
  startTaskTimer
} from '../../src/domain/taskTimer';

describe('taskTimer domain', () => {
  it('inicia, acumula tiempo real y soporta pausa y reanudación exactas', () => {
    const t0 = 1_700_000_000_000;
    const running = startTaskTimer(
      {
        taskId: 161591,
        taskTitle: 'T-F05-01-06 Ajustar matriz',
        projectName: 'Cancelación de cargos',
        initialRemainHours: 5
      },
      t0
    );

    expect(running.paused).toBe(false);
    expect(getElapsedMs(running, t0 + 90_000)).toBe(90_000);
    expect(formatTimerClock(getElapsedMs(running, t0 + 3_661_000))).toBe('01:01:01');

    const paused = pauseTaskTimer(running, t0 + 1_800_000); // 30 min
    expect(paused.paused).toBe(true);
    expect(getElapsedMs(paused, t0 + 5_000_000)).toBe(1_800_000);

    const resumed = resumeTaskTimer(paused, t0 + 5_000_000);
    expect(resumed.paused).toBe(false);
    // 30 min previos + 60 min después = 90 min (1.5h)
    const elapsed = getElapsedMs(resumed, t0 + 5_000_000 + 3_600_000);
    expect(elapsed).toBe(5_400_000);
    expect(formatTimerClock(elapsed)).toBe('01:30:00');
    expect(elapsedMsToBillableHours(elapsed)).toBe(1.5);
  });

  it('convierte milisegundos a horas facturables con mínimo 0.01h y tope 24h', () => {
    expect(elapsedMsToBillableHours(0)).toBe(0.01);
    expect(elapsedMsToBillableHours(5_000)).toBe(0.01);
    expect(elapsedMsToBillableHours(900_000)).toBe(0.25); // 15 min
    expect(elapsedMsToBillableHours(2_700_000)).toBe(0.75); // 45 min
    expect(elapsedMsToBillableHours(100_000_000)).toBe(24); // tope 24h
  });

  it('calcula Remain sugerido con piso 0 y redondeo a 2 decimales', () => {
    expect(computeSuggestedRemain(5, 1.5)).toBe(3.5);
    expect(computeSuggestedRemain(1, 2.5)).toBe(0);
    expect(computeSuggestedRemain(undefined, 1.5)).toBeUndefined();
  });

  it('deserializa estado persistido válido y descarta payloads corruptos', () => {
    const valid = parsePersistedTaskTimer({
      taskId: 161591,
      taskTitle: '  Tarea de prueba  ',
      projectName: 'Proyecto X',
      initialRemainHours: 4.5,
      startedAtMs: 1_700_000_000_000,
      accumulatedMs: 60_000,
      paused: false
    });
    expect(valid).toEqual({
      taskId: 161591,
      taskTitle: 'Tarea de prueba',
      projectName: 'Proyecto X',
      initialRemainHours: 4.5,
      startedAtMs: 1_700_000_000_000,
      accumulatedMs: 60_000,
      paused: false
    });

    expect(parsePersistedTaskTimer(null)).toBeNull();
    expect(parsePersistedTaskTimer({ taskId: -1, startedAtMs: 0, accumulatedMs: 0 })).toBeNull();
  });
});
