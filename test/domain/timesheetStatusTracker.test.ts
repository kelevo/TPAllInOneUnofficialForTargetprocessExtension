import { describe, expect, it } from 'vitest';
import {
  extractCalendarDateIso,
  findLatestLoggedTimeDate,
  formatDateDDMMYYYY,
  isBusinessDay,
  shouldTriggerDailyReminder
} from '../../src/domain/timesheetStatusTracker';

describe('timesheetStatusTracker', () => {
  it('calcula la última fecha con horas registradas (> 0) soportando ISO y /Date(ms)/ y formatea DD/MM/AAAA', () => {
    const latest = findLatestLoggedTimeDate([
      { dateRaw: '2026-11-24T00:00:00', spentHours: 4 },
      { dateRaw: '2026-11-28T12:00:00Z', spentHours: 0 }, // 0 horas -> ignorar
      { dateRaw: `/Date(${Date.UTC(2026, 10, 27)})/`, spentHours: 2.5 }, // 2026-11-27 UTC
      { dateRaw: '2026-11-26', spentHours: 6 },
      { dateRaw: 'fecha-invalida', spentHours: 3 }
    ]);

    expect(latest).toBe('2026-11-27');
    expect(formatDateDDMMYYYY(latest!)).toBe('27/11/2026');
    expect(extractCalendarDateIso('2026-02-31')).toBeNull();
    expect(formatDateDDMMYYYY('invalida')).toBe('—');
  });

  it('retorna null cuando no existen entradas con horas positivas', () => {
    expect(findLatestLoggedTimeDate([])).toBeNull();
    expect(findLatestLoggedTimeDate([{ dateRaw: '2026-11-26', spentHours: 0 }])).toBeNull();
  });

  it('dispara el recordatorio único diario a partir de las 17:00 hrs en días hábiles cuando faltan horas de hoy', () => {
    // Viernes 2026-11-27 17:05 hora local
    const friday1705 = new Date(2026, 10, 27, 17, 5, 0);
    // Viernes 2026-11-27 16:59 hora local
    const friday1659 = new Date(2026, 10, 27, 16, 59, 0);
    // Sábado 2026-11-28 18:00 hora local (laborable)
    const saturday1800 = new Date(2026, 10, 28, 18, 0, 0);
    // Domingo 2026-11-29 18:00 hora local (inhábil)
    const sunday1800 = new Date(2026, 10, 29, 18, 0, 0);

    expect(isBusinessDay(friday1705)).toBe(true);
    expect(isBusinessDay(saturday1800)).toBe(true);
    expect(isBusinessDay(sunday1800)).toBe(false);

    // Debe disparar: viernes >= 17:00, última fecha anterior a hoy, no notificado hoy
    expect(
      shouldTriggerDailyReminder({
        now: friday1705,
        latestLoggedDateIso: '2026-11-26',
        lastNotifiedDateIso: '2026-11-26',
        enabled: true
      })
    ).toBe(true);

    // No dispara antes de las 17:00
    expect(
      shouldTriggerDailyReminder({
        now: friday1659,
        latestLoggedDateIso: '2026-11-26',
        lastNotifiedDateIso: null,
        enabled: true
      })
    ).toBe(false);

    // No dispara si ya se notificó hoy (control único en globalState)
    expect(
      shouldTriggerDailyReminder({
        now: friday1705,
        latestLoggedDateIso: '2026-11-26',
        lastNotifiedDateIso: '2026-11-27',
        enabled: true
      })
    ).toBe(false);

    // No dispara si hoy ya tiene horas registradas
    expect(
      shouldTriggerDailyReminder({
        now: friday1705,
        latestLoggedDateIso: '2026-11-27',
        lastNotifiedDateIso: null,
        enabled: true
      })
    ).toBe(false);

    // Sí dispara en sábado (los sábados se laboran)
    expect(
      shouldTriggerDailyReminder({
        now: saturday1800,
        latestLoggedDateIso: '2026-11-26',
        lastNotifiedDateIso: null,
        enabled: true
      })
    ).toBe(true);

    // No dispara en domingo (único día inhábil)
    expect(
      shouldTriggerDailyReminder({
        now: sunday1800,
        latestLoggedDateIso: '2026-11-26',
        lastNotifiedDateIso: null,
        enabled: true
      })
    ).toBe(false);

    // No dispara si está deshabilitado en settings
    expect(
      shouldTriggerDailyReminder({
        now: friday1705,
        latestLoggedDateIso: '2026-11-26',
        lastNotifiedDateIso: null,
        enabled: false
      })
    ).toBe(false);
  });
});
