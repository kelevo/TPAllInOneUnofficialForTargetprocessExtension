import { describe, expect, it } from 'vitest';
import {
  buildQaDashboardSummary,
  normalizeTestCaseStatus,
  TpTestPlanSummary
} from '../../src/domain/qaTestPlans';
import { buildSmartNotifications } from '../../src/domain/smartNotifications';

describe('qaTestPlans', () => {
  it('normaliza estatus de casos de prueba y calcula resumen QA para Dashboard y Notificaciones', () => {
    expect(normalizeTestCaseStatus(true)).toBe('Passed');
    expect(normalizeTestCaseStatus(false)).toBe('Failed');
    expect(normalizeTestCaseStatus(null)).toBe('NotRun');
    expect(normalizeTestCaseStatus('Passed')).toBe('Passed');
    expect(normalizeTestCaseStatus('Failed')).toBe('Failed');
    expect(normalizeTestCaseStatus('Not Run')).toBe('NotRun');
    expect(normalizeTestCaseStatus('Blocked')).toBe('Blocked');

    const plans: TpTestPlanSummary[] = [
      {
        id: 151113,
        name: 'F02. Solicitud de cancelación',
        state: 'Proceso',
        assignees: [{ id: 50, fullName: 'Orson Echave Castro' }],
        entityUrl: 'https://ptxit.tpondemand.com/entity/151113',
        passedCount: 3,
        failedCount: 1,
        blockedCount: 0,
        notRunCount: 0,
        onHoldCount: 0,
        totalRuns: 5
      },
      {
        id: 151200,
        name: 'F03. Validación de filtros',
        state: 'Proceso',
        assignees: [{ id: 50, fullName: 'Orson Echave Castro' }],
        entityUrl: 'https://ptxit.tpondemand.com/entity/151200',
        passedCount: 4,
        failedCount: 0,
        blockedCount: 0,
        notRunCount: 0,
        onHoldCount: 0,
        totalRuns: 2
      }
    ];

    const summary = buildQaDashboardSummary(plans);
    expect(summary.totalPlans).toBe(2);
    expect(summary.plansWithFailures).toBe(1);
    expect(summary.plansFullyPassed).toBe(1);
    expect(summary.totalPassed).toBe(7);
    expect(summary.totalFailed).toBe(1);
    expect(summary.passRatePercent).toBe(88);

    const notifs = buildSmartNotifications({
      activities: [],
      testPlans: plans,
      dailyReminderEnabled: false
    });
    expect(notifs.map((n) => n.id)).toEqual(['qa-failed-151113', 'qa-passed-151200']);
    expect(notifs.every((n) => n.level === 'qa' && n.action === 'openQa')).toBe(true);
  });
});
