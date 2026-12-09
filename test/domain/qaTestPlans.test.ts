import { describe, expect, it } from 'vitest';
import {
  buildQaDashboardSummary,
  classifyTestPlanBucket,
  groupTestPlansByBucket,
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

  it('clasifica y agrupa Test Plans en failed, pending y passed', () => {
    const failedPlan: TpTestPlanSummary = {
      id: 1,
      name: 'Plan fallido',
      state: 'Open',
      assignees: [],
      entityUrl: 'https://ptxit.tpondemand.com/entity/1',
      passedCount: 2,
      failedCount: 1,
      blockedCount: 0,
      notRunCount: 0,
      onHoldCount: 0,
      totalRuns: 1
    };
    const pendingPlan: TpTestPlanSummary = {
      id: 2,
      name: 'Plan pendiente',
      state: 'Open',
      assignees: [],
      entityUrl: 'https://ptxit.tpondemand.com/entity/2',
      passedCount: 2,
      failedCount: 0,
      blockedCount: 0,
      notRunCount: 3,
      onHoldCount: 0,
      totalRuns: 1
    };
    const emptyPlan: TpTestPlanSummary = {
      id: 3,
      name: 'Plan sin ejecuciones',
      state: 'Open',
      assignees: [],
      entityUrl: 'https://ptxit.tpondemand.com/entity/3',
      passedCount: 0,
      failedCount: 0,
      blockedCount: 0,
      notRunCount: 0,
      onHoldCount: 0,
      totalRuns: 0
    };
    const passedPlan: TpTestPlanSummary = {
      id: 4,
      name: 'Plan aprobado',
      state: 'Done',
      assignees: [],
      entityUrl: 'https://ptxit.tpondemand.com/entity/4',
      passedCount: 5,
      failedCount: 0,
      blockedCount: 0,
      notRunCount: 0,
      onHoldCount: 0,
      totalRuns: 1
    };

    expect(classifyTestPlanBucket(failedPlan)).toBe('failed');
    expect(classifyTestPlanBucket(pendingPlan)).toBe('pending');
    expect(classifyTestPlanBucket(emptyPlan)).toBe('pending');
    expect(classifyTestPlanBucket(passedPlan)).toBe('passed');

    const grouped = groupTestPlansByBucket([passedPlan, pendingPlan, failedPlan, emptyPlan]);
    expect(grouped.map((g) => [g.bucket, g.plans.length])).toEqual([
      ['failed', 1],
      ['pending', 2],
      ['passed', 1]
    ]);
  });
});
