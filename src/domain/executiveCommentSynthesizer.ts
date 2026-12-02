/**
 * Sintetizador puro de comentarios ejecutivos en lenguaje no técnico (cero `vscode`).
 * Genera prompts seguros para `vscode.lm` y un fallback determinista local entendible
 * para directivos y áreas de negocio a partir del título, comentarios previos y commits Git.
 */

export interface ExecutiveCommentContext {
  readonly entityId: number;
  readonly entityKind: string;
  readonly title: string;
  readonly stage: string;
  readonly descriptionText?: string;
  readonly recentComments: readonly string[];
  readonly gitCommits: readonly string[];
}

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function humanizeCommitMessage(subject: string): string {
  const clean = subject
    .replace(/^(feat|fix|chore|refactor|docs|test|style|perf|build)(\([^)]*\))?:\s*/i, '')
    .replace(/[#`*_]/g, '')
    .trim();
  if (!clean) {
    return '';
  }
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

/**
 * Construye las instrucciones para solicitar al modelo de lenguaje del IDE un comentario
 * breve en lenguaje de negocio (sin jerga técnica ni credenciales).
 */
export function buildExecutiveCommentPrompt(context: ExecutiveCommentContext): string {
  const cleanComments = context.recentComments
    .map((c) => stripHtmlTags(c))
    .filter(Boolean)
    .slice(-3);
  const cleanCommits = context.gitCommits
    .map((c) => humanizeCommitMessage(c))
    .filter(Boolean)
    .slice(0, 6);

  const lines = [
    'Redacta una actualización de avance breve (2 a 4 oraciones) en español claro y profesional para directivos y personas no técnicas.',
    'Reglas estrictas:',
    '- Evita nombres de archivos, clases, endpoints, comandos o jerga de programación.',
    '- Enfócate en el valor entregado, correcciones o siguiente paso visible para negocio.',
    `- Actividad: #${context.entityId} (${context.entityKind}) — ${context.title}`,
    `- Etapa actual: ${context.stage}`
  ];

  if (cleanComments.length > 0) {
    lines.push('- Últimos comentarios previos:');
    for (const c of cleanComments) {
      lines.push(`  * ${c.slice(0, 220)}`);
    }
  }
  if (cleanCommits.length > 0) {
    lines.push('- Cambios recientes detectados en el repositorio:');
    for (const c of cleanCommits) {
      lines.push(`  * ${c.slice(0, 180)}`);
    }
  }
  lines.push('Responde únicamente con el texto del comentario listo para publicar.');
  return lines.join('\n');
}

/**
 * Fallback determinista local cuando no hay modelo `vscode.lm` disponible en el IDE.
 */
export function synthesizeExecutiveCommentFallback(context: ExecutiveCommentContext): string {
  const cleanCommits = context.gitCommits
    .map((c) => humanizeCommitMessage(c))
    .filter(Boolean)
    .slice(0, 3);

  const intro = `Actualización sobre "${context.title}" (estado actual: ${context.stage}).`;

  if (cleanCommits.length > 0) {
    const bulletSummary = cleanCommits.map((item) => `- ${item}`).join('\n');
    return `${intro}\n\nAvances recientes realizados:\n${bulletSummary}\n\nEl seguimiento continúa conforme al plan para validar el entregable con el equipo.`;
  }

  const lastComment = context.recentComments
    .map((c) => stripHtmlTags(c))
    .filter(Boolean)
    .slice(-1)[0];

  if (lastComment) {
    const snippet = lastComment.length > 160 ? `${lastComment.slice(0, 157)}...` : lastComment;
    return `${intro} Se continúa dando seguimiento al último acuerdo registrado ("${snippet}") y se mantiene el avance hacia el cierre de la actividad.`;
  }

  return `${intro} Se continúa avanzando en las actividades previstas y se notificará en cuanto el entregable esté listo para validación.`;
}

function isObjectiveField(fieldName: string): boolean {
  return fieldName
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') === 'objetivo';
}

/**
 * Construye un prompt ejecutivo dirigido a rellenar el campo personalizado
 * `Comentarios Estatus` o `Objetivo` en lenguaje claro para directivos y negocio.
 */
export function buildCustomFieldPrompt(
  context: ExecutiveCommentContext,
  fieldName: string
): string {
  const objective = isObjectiveField(fieldName);
  const cleanDesc = context.descriptionText ? stripHtmlTags(context.descriptionText).slice(0, 320) : '';
  const cleanComments = context.recentComments
    .map((c) => stripHtmlTags(c))
    .filter(Boolean)
    .slice(-3);
  const cleanCommits = context.gitCommits
    .map((c) => humanizeCommitMessage(c))
    .filter(Boolean)
    .slice(0, 5);

  const lines = [
    objective
      ? 'Redacta en 1 a 2 oraciones claras el OBJETIVO de negocio de esta actividad, comprensible para directivos y personas no técnicas.'
      : 'Redacta en 1 a 2 oraciones claras el COMENTARIO DE ESTATUS actual de esta actividad, comprensible para directivos y otras áreas.',
    'Reglas estrictas:',
    '- Sin jerga técnica, nombres de archivos, clases ni endpoints.',
    `- Actividad: #${context.entityId} (${context.entityKind}) — ${context.title}`,
    `- Etapa actual: ${context.stage}`
  ];

  if (cleanDesc) {
    lines.push(`- Descripción resumida: ${cleanDesc}`);
  }
  if (cleanComments.length > 0) {
    lines.push(`- Último comentario: ${cleanComments[cleanComments.length - 1].slice(0, 200)}`);
  }
  if (!objective && cleanCommits.length > 0) {
    lines.push(`- Cambios recientes: ${cleanCommits.slice(0, 3).join('; ')}`);
  }
  lines.push('Responde únicamente con el texto listo para guardar en el campo.');
  return lines.join('\n');
}

/**
 * Fallback determinista local para `Comentarios Estatus` y `Objetivo`.
 */
export function synthesizeCustomFieldFallback(
  context: ExecutiveCommentContext,
  fieldName: string
): string {
  if (isObjectiveField(fieldName)) {
    const cleanDesc = context.descriptionText ? stripHtmlTags(context.descriptionText) : '';
    if (cleanDesc.length > 20) {
      const firstSentence = cleanDesc.split(/(?<=[.!?])\s+/)[0] ?? cleanDesc;
      const trimmed = firstSentence.length > 180 ? `${firstSentence.slice(0, 177)}...` : firstSentence;
      return `Habilitar "${context.title}" con el fin de cumplir con: ${trimmed}`;
    }
    return `Entregar "${context.title}" para agilizar la operación y brindar visibilidad oportuna a las áreas involucradas.`;
  }

  const cleanCommits = context.gitCommits
    .map((c) => humanizeCommitMessage(c))
    .filter(Boolean)
    .slice(0, 2);
  if (cleanCommits.length > 0) {
    return `En etapa "${context.stage}". Avances recientes: ${cleanCommits.join(' y ')}. Continúa seguimiento hacia validación.`;
  }
  const lastComment = context.recentComments
    .map((c) => stripHtmlTags(c))
    .filter(Boolean)
    .slice(-1)[0];
  if (lastComment) {
    const snippet = lastComment.length > 130 ? `${lastComment.slice(0, 127)}...` : lastComment;
    return `En etapa "${context.stage}". Último avance: ${snippet}`;
  }
  return `En etapa "${context.stage}". Se continúa trabajando conforme al plan para su validación.`;
}
