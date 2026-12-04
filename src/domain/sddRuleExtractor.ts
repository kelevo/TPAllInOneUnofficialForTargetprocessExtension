import { htmlToMarkdown } from './htmlToMarkdown';
import { TpActivityDetail, TpDetailEntityKind } from './viewModels';

export type FindingSeverity = 'alta' | 'media' | 'baja';

export interface ImplicitRuleFinding {
  readonly source: 'comentario' | 'descripcion' | 'padre' | 'tarea_hija';
  readonly summary: string;
  readonly evidence: string;
}

export interface AmbiguityFinding {
  readonly code:
    | 'MISSING_DESCRIPTION'
    | 'VAGUE_TERM'
    | 'COMMENT_SCOPE_EXPANSION'
    | 'UNSPECIFIED_ERROR_HANDLING'
    | 'UNSPECIFIED_ROLE_ACCESS';
  readonly severity: FindingSeverity;
  readonly message: string;
}

export interface TechnicalSignals {
  readonly dbFieldsOrFlags: readonly string[];
  readonly rolesAndPermissions: readonly string[];
  readonly concurrencyAndLocks: readonly string[];
  readonly attachments: readonly string[];
  readonly dependencies: readonly string[];
}

export interface SddAnalysisReport {
  readonly entityId: number;
  readonly entityKind: TpDetailEntityKind;
  readonly title: string;
  readonly projectName: string;
  readonly implicitRules: readonly ImplicitRuleFinding[];
  readonly ambiguities: readonly AmbiguityFinding[];
  readonly technicalSignals: TechnicalSignals;
  readonly openQuestions: readonly string[];
  readonly assumptions: readonly string[];
}

export interface RuleExtractionInput {
  readonly detail: TpActivityDetail;
  readonly parentDetail?: TpActivityDetail;
  readonly workspaceHints?: readonly string[];
}

const UPPER_SNAKE_FLAG_RE = /\b[A-Z][A-Z0-9]{1,}(?:_[A-Z0-9]+)+\b/g;
const ROLE_KEYWORDS = [
  'auditoría',
  'auditoria',
  'auditor',
  'gestor',
  'administrador',
  'admin',
  'aprobador',
  'permiso',
  'permisos',
  'rol',
  'roles',
  'acceso exclusivo',
  'autorización',
  'autorizacion'
];
const CONCURRENCY_KEYWORDS = [
  'bloqueo',
  'bloquear',
  'desbloquear',
  'desbloqueo',
  'concurrencia',
  'simultáneo',
  'simultaneo',
  'reintento',
  'rechazo',
  'folio',
  'transacción',
  'transaccion'
];
const VAGUE_TERMS = [
  'adecuado',
  'según corresponda',
  'segun corresponda',
  'etc.',
  'entre otros',
  'rápido',
  'rapido',
  'cuando aplique',
  'lo necesario'
];
const RULE_TRIGGER_RE =
  /(debe|deberá|obligatorio|solo si|únicamente|máximo|límite|rechaz|bloquear|validar|flag|estatus|catálogo)/i;
const DEPENDENCY_RE = /(?:#\d{4,}|depend(?:e|encia)|requiere previamente|esperar a)/gi;

function uniqueStrings(items: Iterable<string>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

function extractSentences(text: string): string[] {
  return text
    .split(/\r?\n+/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((line) => line.length >= 12);
}

/**
 * Extrae reglas implícitas, flags técnicos, roles/permisos, concurrencia, adjuntos,
 * ambigüedades y preguntas abiertas a partir del contexto solo lectura de Targetprocess.
 * Módulo de dominio puro sin dependencias de `vscode`.
 */
export function extractSddRulesAndAmbiguities(input: RuleExtractionInput): SddAnalysisReport {
  const { detail, parentDetail, workspaceHints = [] } = input;
  const descMd = detail.hasDescription ? htmlToMarkdown(detail.sanitizedDescriptionHtml) : '';
  const parentDescMd =
    parentDetail && parentDetail.hasDescription
      ? htmlToMarkdown(parentDetail.sanitizedDescriptionHtml)
      : '';
  const commentEntries = detail.comments.map((c) => ({
    author: c.authorName,
    text: htmlToMarkdown(c.sanitizedHtml)
  }));

  const combinedText = [
    detail.title,
    descMd,
    parentDescMd,
    ...commentEntries.map((c) => c.text),
    ...detail.relatedTasks.map((t) => t.title),
    ...workspaceHints
  ].join('\n');

  const combinedLower = combinedText.toLowerCase();

  // 1. Señales técnicas (flags/campos BD, roles, concurrencia, adjuntos, dependencias)
  const dbFlags = uniqueStrings(combinedText.match(UPPER_SNAKE_FLAG_RE) ?? []);
  const roles = uniqueStrings(ROLE_KEYWORDS.filter((kw) => combinedLower.includes(kw)));
  const concurrency = uniqueStrings(CONCURRENCY_KEYWORDS.filter((kw) => combinedLower.includes(kw)));
  const attachments = uniqueStrings((detail.attachments ?? []).map((a) => a.name));
  const depMatches = (combinedText.match(DEPENDENCY_RE) ?? []).filter(
    (m) => m !== `#${detail.id}`
  );
  const dependencies = uniqueStrings(depMatches);

  // 2. Reglas implícitas (especialmente las introducidas en comentarios o padre que no están en la descripción)
  const implicitRules: ImplicitRuleFinding[] = [];
  const descLower = descMd.toLowerCase();

  for (const c of commentEntries) {
    for (const sentence of extractSentences(c.text)) {
      if (RULE_TRIGGER_RE.test(sentence) && !descLower.includes(sentence.toLowerCase().slice(0, 24))) {
        implicitRules.push({
          source: 'comentario',
          summary: `Regla declarada en comentario de ${c.author} fuera de la descripción principal`,
          evidence: sentence.length > 180 ? `${sentence.slice(0, 180)}...` : sentence
        });
      }
    }
  }

  for (const flag of dbFlags) {
    if (!descMd.includes(flag)) {
      implicitRules.push({
        source: 'comentario',
        summary: `Flag o columna técnica \`${flag}\` detectada fuera de la descripción principal`,
        evidence: flag
      });
    }
  }

  if (parentDescMd) {
    for (const sentence of extractSentences(parentDescMd)) {
      if (RULE_TRIGGER_RE.test(sentence)) {
        implicitRules.push({
          source: 'padre',
          summary: `Regla heredada de entidad padre #${parentDetail?.id}`,
          evidence: sentence.length > 180 ? `${sentence.slice(0, 180)}...` : sentence
        });
        if (implicitRules.length >= 12) break;
      }
    }
  }

  // 3. Ambigüedades y huecos funcionales
  const ambiguities: AmbiguityFinding[] = [];
  if (!descMd.trim()) {
    ambiguities.push({
      code: 'MISSING_DESCRIPTION',
      severity: 'alta',
      message: 'La actividad no tiene descripción registrada en Targetprocess; faltan criterios de aceptación explícitos.'
    });
  }

  const matchedVague = uniqueStrings(VAGUE_TERMS.filter((term) => combinedLower.includes(term)));
  if (matchedVague.length > 0) {
    ambiguities.push({
      code: 'VAGUE_TERM',
      severity: 'media',
      message: `Se detectaron términos ambiguos sin criterio medible: ${matchedVague.map((t) => `"${t}"`).join(', ')}.`
    });
  }

  if (implicitRules.some((r) => r.source === 'comentario')) {
    ambiguities.push({
      code: 'COMMENT_SCOPE_EXPANSION',
      severity: 'alta',
      message: 'Existen reglas de negocio en comentarios que no están reflejadas en la descripción principal.'
    });
  }

  if (roles.length > 0 && !combinedLower.includes('403') && !combinedLower.includes('deneg') && !combinedLower.includes('no autorizado')) {
    ambiguities.push({
      code: 'UNSPECIFIED_ROLE_ACCESS',
      severity: 'media',
      message: 'Se mencionan roles/permisos pero no se especifica el comportamiento exacto cuando un usuario no autorizado intenta la acción.'
    });
  }

  if (descMd.trim() && !combinedLower.includes('error') && !combinedLower.includes('excep') && !combinedLower.includes('fallo')) {
    ambiguities.push({
      code: 'UNSPECIFIED_ERROR_HANDLING',
      severity: 'baja',
      message: 'No se describen mensajes ni manejo esperado ante errores de validación, red o persistencia.'
    });
  }

  // 4. Preguntas abiertas y supuestos
  const openQuestions: string[] = [];
  if (!descMd.trim()) {
    openQuestions.push(`¿Cuáles son los criterios de aceptación verificables para #${detail.id} (${detail.title})?`);
  }
  if (dbFlags.length > 0) {
    openQuestions.push(`¿Los campos/flags técnicos (${dbFlags.join(', ')}) ya existen en el esquema de BD o requieren migración?`);
  }
  if (roles.length > 0) {
    openQuestions.push(`¿Qué roles exactos tienen permiso y cuál es el mensaje/acción esperada para usuarios sin autorización?`);
  }
  if (concurrency.length > 0) {
    openQuestions.push(`¿Cómo debe resolverse la concurrencia o desbloqueo si dos usuarios operan simultáneamente sobre el mismo registro?`);
  }
  if (attachments.length > 0) {
    openQuestions.push(`¿Los adjuntos referenciados (${attachments.join(', ')}) contienen reglas vigentes que prevalecen sobre la descripción?`);
  }
  if (openQuestions.length === 0) {
    openQuestions.push(`¿Existen casos de borde o restricciones de volumen adicionales no listados en #${detail.id}?`);
  }

  const assumptions: string[] = [
    'La integración hacia Targetprocess opera estrictamente en modo solo lectura (GET).',
    'Las reglas expresadas en comentarios más recientes complementan la descripción base salvo confirmación contraria del PO.'
  ];

  return {
    entityId: detail.id,
    entityKind: detail.kind,
    title: detail.title,
    projectName: detail.project?.name ?? 'Sin Proyecto',
    implicitRules,
    ambiguities,
    technicalSignals: {
      dbFieldsOrFlags: dbFlags,
      rolesAndPermissions: roles,
      concurrencyAndLocks: concurrency,
      attachments,
      dependencies
    },
    openQuestions,
    assumptions
  };
}

/**
 * Formatea el reporte de análisis SDD en Markdown estructurado listo para `/tp-analiza`.
 */
export function formatAnalysisReportAsMarkdown(report: SddAnalysisReport): string {
  const lines: string[] = [
    `# Análisis Pre-Spec y Triaje — #${report.entityId} ${report.title}`,
    '',
    `- **Tipo**: ${report.entityKind}`,
    `- **Proyecto**: ${report.projectName}`,
    '',
    '## 1. Reglas Implícitas Detectadas',
    ''
  ];

  if (report.implicitRules.length === 0) {
    lines.push('_No se detectaron reglas implícitas fuera de la descripción principal._');
  } else {
    for (const r of report.implicitRules) {
      lines.push(`- **[${r.source}]** ${r.summary}: "${r.evidence}"`);
    }
  }

  lines.push('', '## 2. Ambigüedades y Huecos Funcionales', '');
  if (report.ambiguities.length === 0) {
    lines.push('_No se detectaron ambigüedades críticas._');
  } else {
    for (const a of report.ambiguities) {
      lines.push(`- **[${a.severity.toUpperCase()} · ${a.code}]** ${a.message}`);
    }
  }

  lines.push('', '## 3. Señales Técnicas, Roles, Concurrencia y Adjuntos', '');
  lines.push(
    `- **Flags / Campos BD**: ${report.technicalSignals.dbFieldsOrFlags.length > 0 ? report.technicalSignals.dbFieldsOrFlags.map((f) => `\`${f}\``).join(', ') : 'Ninguno detectado'}`
  );
  lines.push(
    `- **Roles / Permisos**: ${report.technicalSignals.rolesAndPermissions.length > 0 ? report.technicalSignals.rolesAndPermissions.join(', ') : 'Ninguno detectado'}`
  );
  lines.push(
    `- **Concurrencia / Bloqueos**: ${report.technicalSignals.concurrencyAndLocks.length > 0 ? report.technicalSignals.concurrencyAndLocks.join(', ') : 'Ninguno detectado'}`
  );
  lines.push(
    `- **Adjuntos referenciados**: ${report.technicalSignals.attachments.length > 0 ? report.technicalSignals.attachments.map((a) => `\`${a}\``).join(', ') : 'Ninguno'}`
  );
  lines.push(
    `- **Dependencias**: ${report.technicalSignals.dependencies.length > 0 ? report.technicalSignals.dependencies.join(', ') : 'Ninguna detectada'}`
  );

  lines.push('', '## 4. Preguntas Abiertas para PO / QA', '');
  report.openQuestions.forEach((q, idx) => lines.push(`${idx + 1}. ${q}`));

  lines.push('', '## 5. Supuestos Explícitos', '');
  for (const s of report.assumptions) {
    lines.push(`- ${s}`);
  }

  return lines.join('\n').trim();
}
