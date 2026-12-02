import { TpActivityKind } from './viewModels';

export type DriftStatus = 'Sincronizado' | 'Riesgo de drift' | 'Desincronizado';

export type DriftAlertCode =
  | 'TP_UPDATED_AFTER_SPEC'
  | 'MISSING_LOCAL_TRACEABILITY'
  | 'CODE_AHEAD_OF_TP_STAGE'
  | 'TASK_SCOPE_CHANGED';

export interface DriftTpItemInput {
  readonly id: number;
  readonly kind: TpActivityKind;
  readonly title: string;
  readonly canonicalStage: string;
  readonly modifyDate?: string;
  readonly latestCommentDate?: string;
  readonly relatedTaskCount?: number;
}

export interface DriftLocalSpecInput {
  readonly changeName: string;
  readonly referencedEntityIds: readonly number[];
  readonly lastModifiedIso: string;
  readonly declaredTasksCount?: number;
}

export interface DriftGitCommitInput {
  readonly hash: string;
  readonly dateIso: string;
  readonly message: string;
  readonly filesChanged?: readonly string[];
}

export interface DriftAlert {
  readonly code: DriftAlertCode;
  readonly severity: 'alta' | 'media';
  readonly message: string;
  readonly recommendedAction: string;
}

export interface DriftItemResult {
  readonly entityId: number;
  readonly entityKind: TpActivityKind;
  readonly title: string;
  readonly stage: string;
  readonly status: DriftStatus;
  readonly matchedSpec?: string;
  readonly matchedCommits: readonly string[];
  readonly alerts: readonly DriftAlert[];
}

export interface DriftReport {
  readonly generatedAtIso: string;
  readonly items: readonly DriftItemResult[];
  readonly synchronizedCount: number;
  readonly riskCount: number;
  readonly outOfSyncCount: number;
}

export interface DriftDetectionInput {
  readonly tpItems: readonly DriftTpItemInput[];
  readonly localSpecs: readonly DriftLocalSpecInput[];
  readonly gitCommits: readonly DriftGitCommitInput[];
  readonly nowIso?: string;
}

const ACTIVE_DEV_STAGES = new Set(['En progreso', 'En pruebas', 'Preliberacion a QA']);
const BACKLOG_STAGES = new Set(['To Do (Abierto)', 'Abierto', 'Planeado']);

function parseIsoMs(iso?: string): number | undefined {
  if (!iso) return undefined;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : undefined;
}

function commitMentionsId(commit: DriftGitCommitInput, id: number): boolean {
  const re = new RegExp(`(?:#|\\b)${id}\\b`);
  return re.test(commit.message);
}

/**
 * Compara el estado actual, fechas y comentarios de Targetprocess (obtenidos vía GET)
 * contra los specs locales en `openspec/` y los commits de Git para detectar desincronizaciones.
 * Modo 100% solo lectura y puro (sin dependencias de `vscode`).
 */
export function detectSddDrift(input: DriftDetectionInput): DriftReport {
  const { tpItems, localSpecs, gitCommits, nowIso = new Date().toISOString() } = input;
  const results: DriftItemResult[] = [];

  for (const item of tpItems) {
    const matchedSpec = localSpecs.find((s) => s.referencedEntityIds.includes(item.id));
    const matchedCommits = gitCommits
      .filter((c) => commitMentionsId(c, item.id))
      .map((c) => c.hash);

    const alerts: DriftAlert[] = [];

    if (matchedSpec) {
      const specMs = parseIsoMs(matchedSpec.lastModifiedIso);
      const commentMs = parseIsoMs(item.latestCommentDate);
      const modifyMs = parseIsoMs(item.modifyDate);

      if (specMs !== undefined && commentMs !== undefined && commentMs > specMs) {
        alerts.push({
          code: 'TP_UPDATED_AFTER_SPEC',
          severity: 'alta',
          message: `Existen comentarios nuevos en Targetprocess (${item.latestCommentDate?.slice(0, 10)}) posteriores al spec local "${matchedSpec.changeName}".`,
          recommendedAction: `Revisar los comentarios de #${item.id} y actualizar el spec y test-cases/test-cases.md en "${matchedSpec.changeName}".`
        });
      } else if (specMs !== undefined && modifyMs !== undefined && modifyMs > specMs) {
        alerts.push({
          code: 'TP_UPDATED_AFTER_SPEC',
          severity: 'media',
          message: `La entidad #${item.id} fue modificada en Targetprocess (${item.modifyDate?.slice(0, 10)}) después de la última edición del spec "${matchedSpec.changeName}".`,
          recommendedAction: `Ejecutar /tp-analiza #${item.id} para verificar si cambiaron criterios de aceptación.`
        });
      }

      if (
        typeof item.relatedTaskCount === 'number' &&
        typeof matchedSpec.declaredTasksCount === 'number' &&
        item.relatedTaskCount !== matchedSpec.declaredTasksCount
      ) {
        alerts.push({
          code: 'TASK_SCOPE_CHANGED',
          severity: 'alta',
          message: `Cantidad de tareas hijas en TP (${item.relatedTaskCount}) difiere de las declaradas en el spec local (${matchedSpec.declaredTasksCount}).`,
          recommendedAction: `Sincronizar el alcance y actualizar tasks.md en "${matchedSpec.changeName}".`
        });
      }
    }

    if (ACTIVE_DEV_STAGES.has(item.canonicalStage) && !matchedSpec && matchedCommits.length === 0) {
      alerts.push({
        code: 'MISSING_LOCAL_TRACEABILITY',
        severity: 'media',
        message: `La actividad #${item.id} está en "${item.canonicalStage}" en Targetprocess pero no tiene spec local ni commits recientes referenciando #${item.id}.`,
        recommendedAction: `Generar especificación con /tp-spec #${item.id} o referenciar #${item.id} en los commits de la rama.`
      });
    }

    if (BACKLOG_STAGES.has(item.canonicalStage) && matchedCommits.length > 0) {
      alerts.push({
        code: 'CODE_AHEAD_OF_TP_STAGE',
        severity: 'media',
        message: `Hay ${matchedCommits.length} commit(s) locales para #${item.id}, pero en Targetprocess sigue en etapa "${item.canonicalStage}".`,
        recommendedAction: `Revisar manualmente la etapa de #${item.id} en Targetprocess Web (la extensión opera en modo solo lectura).`
      });
    }

    const status: DriftStatus = alerts.some((a) => a.severity === 'alta')
      ? 'Desincronizado'
      : alerts.length > 0
        ? 'Riesgo de drift'
        : 'Sincronizado';

    results.push({
      entityId: item.id,
      entityKind: item.kind,
      title: item.title,
      stage: item.canonicalStage,
      status,
      matchedSpec: matchedSpec?.changeName,
      matchedCommits,
      alerts
    });
  }

  return {
    generatedAtIso: nowIso,
    items: results,
    synchronizedCount: results.filter((r) => r.status === 'Sincronizado').length,
    riskCount: results.filter((r) => r.status === 'Riesgo de drift').length,
    outOfSyncCount: results.filter((r) => r.status === 'Desincronizado').length
  };
}

/**
 * Formatea el reporte de drift en Markdown estructurado listo para `/tp-drift`.
 */
export function formatDriftReportAsMarkdown(report: DriftReport): string {
  const lines: string[] = [
    '# Reporte de Drift (Targetprocess vs OpenSpec vs Git)',
    '',
    `- **Sincronizados**: ${report.synchronizedCount} | **Riesgo de drift**: ${report.riskCount} | **Desincronizados**: ${report.outOfSyncCount}`,
    '',
    '| ID | Tipo | Etapa TP | Spec local | Commits | Semáforo |',
    '| --- | --- | --- | --- | --- | --- |'
  ];

  for (const item of report.items) {
    lines.push(
      `| #${item.entityId} | ${item.entityKind} | ${item.stage} | ${item.matchedSpec ?? '—'} | ${item.matchedCommits.length} | **${item.status}** |`
    );
  }

  const withAlerts = report.items.filter((i) => i.alerts.length > 0);
  if (withAlerts.length > 0) {
    lines.push('', '## Hallazgos y Acciones Recomendadas (Solo lectura)', '');
    for (const item of withAlerts) {
      lines.push(`### #${item.entityId} — ${item.title} (${item.status})`);
      for (const a of item.alerts) {
        lines.push(`- **[${a.code}]** ${a.message}`);
        lines.push(`  - _Acción recomendada_: ${a.recommendedAction}`);
      }
      lines.push('');
    }
  }

  return lines.join('\n').trim();
}
