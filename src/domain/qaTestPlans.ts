import { TpProjectRef } from './models';
import { TpActivityKind, TpAssigneeRef, TpCommentItem } from './viewModels';

export type TpTestCaseRunStatus =
  | 'Passed'
  | 'Failed'
  | 'Blocked'
  | 'NotRun'
  | 'OnHold'
  | 'Unknown';

export interface TpTestCaseItem {
  readonly id: number;
  readonly name: string;
  readonly lastStatus: TpTestCaseRunStatus;
  readonly lastRunDate?: string;
}

export interface TpTestCaseRunItem {
  readonly id: number;
  readonly testCaseId?: number;
  readonly name: string;
  readonly status: TpTestCaseRunStatus;
  readonly sanitizedCommentHtml: string;
  readonly commentPlainText: string;
}

export interface TpTestPlanRunSummary {
  readonly id: number;
  readonly name: string;
  readonly state: string;
  readonly passedCount: number;
  readonly failedCount: number;
  readonly blockedCount: number;
  readonly notRunCount: number;
  readonly onHoldCount: number;
  readonly bugsCount: number;
  readonly startDate?: string;
  readonly endDate?: string;
  readonly assignees: readonly TpAssigneeRef[];
}

export interface TpTestPlanSummary {
  readonly id: number;
  readonly name: string;
  readonly state: string;
  readonly project?: TpProjectRef;
  readonly linkedEntity?: {
    readonly kind: TpActivityKind;
    readonly id: number;
    readonly name: string;
  };
  readonly assignees: readonly TpAssigneeRef[];
  readonly entityUrl: string;
  readonly passedCount: number;
  readonly failedCount: number;
  readonly blockedCount: number;
  readonly notRunCount: number;
  readonly onHoldCount: number;
  readonly totalRuns: number;
  readonly lastRun?: TpTestPlanRunSummary;
  readonly detailsLoaded?: boolean;
  readonly testCases?: readonly TpTestCaseItem[];
  readonly caseRuns?: readonly TpTestCaseRunItem[];
  readonly comments?: readonly TpCommentItem[];
}

export interface QaStatusBarItem {
  readonly label: string;
  readonly count: number;
  readonly percent: number;
  readonly tone: 'passed' | 'failed' | 'blocked' | 'notRun';
}

export interface QaDashboardSummary {
  readonly totalPlans: number;
  readonly plansWithFailures: number;
  readonly plansFullyPassed: number;
  readonly totalPassed: number;
  readonly totalFailed: number;
  readonly totalBlocked: number;
  readonly totalNotRun: number;
  readonly totalCases: number;
  readonly passRatePercent: number;
  readonly statusBars: readonly QaStatusBarItem[];
}

export function normalizeTestCaseStatus(raw: unknown): TpTestCaseRunStatus {
  if (raw === true) {
    return 'Passed';
  }
  if (raw === false) {
    return 'Failed';
  }
  if (raw === null || raw === undefined) {
    return 'NotRun';
  }
  const norm = String(raw)
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
  if (norm === 'passed' || norm === 'pass' || norm === 'aprobado' || norm === 'true') {
    return 'Passed';
  }
  if (norm === 'failed' || norm === 'fail' || norm === 'fallido' || norm === 'false') {
    return 'Failed';
  }
  if (norm === 'blocked' || norm === 'bloqueado') {
    return 'Blocked';
  }
  if (norm === 'notrun' || norm === 'pendiente' || norm === 'untested' || norm === '') {
    return 'NotRun';
  }
  if (norm === 'onhold' || norm === 'enpausa') {
    return 'OnHold';
  }
  return 'Unknown';
}

export type QaTestPlanBucket = 'failed' | 'pending' | 'passed';

export interface QaTestPlanBucketGroup {
  readonly bucket: QaTestPlanBucket;
  readonly label: string;
  readonly plans: readonly TpTestPlanSummary[];
}

/**
 * Clasifica un Test Plan en una de las 3 categorías visuales:
 * - `failed`: contiene casos fallidos o bloqueados.
 * - `passed`: tiene al menos 1 caso aprobado y 0 fallidos, 0 bloqueados y 0 pendientes.
 * - `pending`: cualquier otro plan (pendientes, en pausa o sin ejecuciones aún).
 */
export function classifyTestPlanBucket(plan: TpTestPlanSummary): QaTestPlanBucket {
  const passed = plan.lastRun ? plan.lastRun.passedCount : plan.passedCount;
  const failed = plan.lastRun ? plan.lastRun.failedCount : plan.failedCount;
  const blocked = plan.lastRun ? plan.lastRun.blockedCount : plan.blockedCount;
  const notRun = plan.lastRun ? plan.lastRun.notRunCount : plan.notRunCount;

  if (failed > 0 || blocked > 0) {
    return 'failed';
  }
  if (passed > 0 && notRun === 0) {
    return 'passed';
  }
  return 'pending';
}

/**
 * Agrupa los Test Plans en las 3 secciones fijas: Fallidos/Bloqueados, Pendientes y Aprobados.
 */
export function groupTestPlansByBucket(
  plans: readonly TpTestPlanSummary[]
): readonly QaTestPlanBucketGroup[] {
  const failed: TpTestPlanSummary[] = [];
  const pending: TpTestPlanSummary[] = [];
  const passed: TpTestPlanSummary[] = [];

  for (const plan of plans) {
    const bucket = classifyTestPlanBucket(plan);
    if (bucket === 'failed') {
      failed.push(plan);
    } else if (bucket === 'passed') {
      passed.push(plan);
    } else {
      pending.push(plan);
    }
  }

  return [
    { bucket: 'failed', label: 'Fallidos / Bloqueados (Failed)', plans: failed },
    { bucket: 'pending', label: 'Pendientes / En proceso (Pending)', plans: pending },
    { bucket: 'passed', label: 'Aprobados (Passed)', plans: passed }
  ];
}

/**
 * Calcula métricas agregadas puras de Pruebas QA para el Dashboard (cero `vscode`).
 */
export function buildQaDashboardSummary(
  plans: readonly TpTestPlanSummary[]
): QaDashboardSummary {
  let totalPassed = 0;
  let totalFailed = 0;
  let totalBlocked = 0;
  let totalNotRun = 0;
  let plansWithFailures = 0;
  let plansFullyPassed = 0;

  for (const plan of plans) {
    const passed = plan.lastRun ? plan.lastRun.passedCount : plan.passedCount;
    const failed = plan.lastRun ? plan.lastRun.failedCount : plan.failedCount;
    const blocked = plan.lastRun ? plan.lastRun.blockedCount : plan.blockedCount;
    const notRun = plan.lastRun ? plan.lastRun.notRunCount : plan.notRunCount;

    totalPassed += passed;
    totalFailed += failed;
    totalBlocked += blocked;
    totalNotRun += notRun;

    if (failed > 0 || blocked > 0) {
      plansWithFailures += 1;
    } else if (passed > 0 && notRun === 0) {
      plansFullyPassed += 1;
    }
  }

  const totalCases = totalPassed + totalFailed + totalBlocked + totalNotRun;
  const passRatePercent = totalCases > 0 ? Math.round((totalPassed / totalCases) * 100) : 0;

  const pct = (n: number): number => (totalCases > 0 ? Math.round((n / totalCases) * 100) : 0);

  return {
    totalPlans: plans.length,
    plansWithFailures,
    plansFullyPassed,
    totalPassed,
    totalFailed,
    totalBlocked,
    totalNotRun,
    totalCases,
    passRatePercent,
    statusBars: [
      { label: 'Aprobados (Passed)', count: totalPassed, percent: pct(totalPassed), tone: 'passed' },
      { label: 'Fallidos (Failed)', count: totalFailed, percent: pct(totalFailed), tone: 'failed' },
      { label: 'Bloqueados (Blocked)', count: totalBlocked, percent: pct(totalBlocked), tone: 'blocked' },
      { label: 'Pendientes (Not Run)', count: totalNotRun, percent: pct(totalNotRun), tone: 'notRun' }
    ]
  };
}
