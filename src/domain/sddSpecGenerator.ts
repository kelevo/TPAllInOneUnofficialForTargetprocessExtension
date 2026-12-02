import { redactSensitiveData } from './errorSanitizer';
import { htmlToMarkdown } from './htmlToMarkdown';
import { SddAnalysisReport } from './sddRuleExtractor';
import { TpActivityDetail } from './viewModels';

export interface GenerateOpenSpecInput {
  readonly detail: TpActivityDetail;
  readonly analysis: SddAnalysisReport;
  readonly domainName?: string;
  readonly repoContext?: string;
  readonly secretsToRedact?: readonly string[];
}

export interface GeneratedOpenSpecBundle {
  readonly changeName: string;
  readonly domainName: string;
  readonly files: Readonly<Record<string, string>>;
}

/**
 * Convierte un `#ID` y título en un identificador kebab-case estricto (`<id>-<slug>`).
 */
export function toKebabSlug(id: number, title: string): string {
  const normalized = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');

  return `${id}-${normalized || 'actividad'}`;
}

function sanitizeOutput(content: string, secrets: readonly string[]): string {
  return redactSensitiveData(content, secrets);
}

/**
 * Genera el paquete completo de 5 artefactos OpenSpec en memoria:
 * - `proposal.md`
 * - `design.md`
 * - `specs/<dominio>/spec.md`
 * - `tasks.md`
 * - `test-cases/test-cases.md` (positivos, negativos, permisos/roles, límite/borde y regresión)
 * Módulo de dominio puro sin dependencias de `vscode`.
 */
export function generateOpenSpecBundle(input: GenerateOpenSpecInput): GeneratedOpenSpecBundle {
  const { detail, analysis, repoContext, secretsToRedact = [] } = input;
  const changeName = toKebabSlug(detail.id, detail.title);
  const domainName = (input.domainName ?? changeName)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'dominio';

  const descMd = detail.hasDescription
    ? htmlToMarkdown(detail.sanitizedDescriptionHtml)
    : '_Sin descripción registrada en Targetprocess._';
  const projectLabel = detail.project ? `#${detail.project.id} ${detail.project.name}` : 'Sin Proyecto';

  const proposal = [
    `# Proposal: #${detail.id} — ${detail.title}`,
    '',
    '## Why',
    '',
    `Implementar y verificar el requerimiento **#${detail.id}** (${detail.kind}) perteneciente al proyecto **${projectLabel}** en etapa actual \`${detail.canonicalStage}\`.`,
    '',
    '### Contexto extraído de Targetprocess',
    '',
    descMd,
    '',
    '## What Changes',
    '',
    ...(detail.relatedTasks.length > 0
      ? detail.relatedTasks.map((t) => `- **#${t.id}**: ${t.title} (\`${t.stage}\`)`)
      : [`- Implementar el comportamiento descrito en **#${detail.id}** (${detail.title}).`]),
    '',
    '## Capabilities',
    '',
    '### New Capabilities',
    '',
    `- \`${domainName}\`: Requisitos funcionales y no funcionales trazables a Targetprocess #${detail.id}.`,
    '',
    '## Garantías de Seguridad',
    '',
    '- La integración con Targetprocess permanece 100% en modo solo lectura (`GET`), sin credenciales en disco.',
    '',
    '## Referencias',
    '',
    `- Targetprocess: #${detail.id} (${detail.entityUrl})`
  ].join('\n');

  const design = [
    `# Design: #${detail.id} — ${detail.title}`,
    '',
    '## Context',
    '',
    repoContext?.trim() ||
      `Diseño técnico aterrizado al repositorio local para el requerimiento #${detail.id} del proyecto ${projectLabel}.`,
    '',
    '## Reglas de Negocio y Señales Técnicas',
    '',
    ...(analysis.implicitRules.length > 0
      ? analysis.implicitRules.map((r) => `- **[${r.source}]** ${r.summary}: ${r.evidence}`)
      : ['- Aplicar las reglas funcionales descritas en la entidad principal.']),
    '',
    `- **Flags / Campos BD**: ${analysis.technicalSignals.dbFieldsOrFlags.join(', ') || 'Ninguno identificado'}`,
    `- **Roles / Permisos**: ${analysis.technicalSignals.rolesAndPermissions.join(', ') || 'Estándar'}`,
    `- **Concurrencia / Bloqueos**: ${analysis.technicalSignals.concurrencyAndLocks.join(', ') || 'Sin bloqueo explícito'}`,
    '',
    '## Preguntas Abiertas / Riesgos',
    '',
    ...analysis.openQuestions.map((q) => `- ${q}`)
  ].join('\n');

  const spec = [
    `# Spec Delta: ${domainName}`,
    '',
    '## Purpose',
    '',
    `Define los requisitos normativos verificables para la actividad #${detail.id} (${detail.title}) del proyecto ${projectLabel}.`,
    '',
    '## ADDED Requirements',
    '',
    `### Requirement: Comportamiento principal de #${detail.id}`,
    `El sistema MUST cumplir los criterios funcionales definidos para #${detail.id} (${detail.title}) garantizando validación de entradas, control de permisos y consistencia de datos.`,
    '',
    `#### Scenario: Flujo principal exitoso para #${detail.id}`,
    `- **GIVEN** un usuario autorizado en el contexto de ${projectLabel}`,
    `- **WHEN** ejecuta la operación correspondiente a #${detail.id}`,
    '- **THEN** el sistema aplica las reglas de negocio definidas y confirma el resultado esperado',
    '',
    `#### Scenario: Rechazo ante datos inválidos o falta de permisos en #${detail.id}`,
    '- **GIVEN** un usuario sin permisos requeridos o una entrada que incumple validaciones',
    `- **WHEN** intenta ejecutar la operación de #${detail.id}`,
    '- **THEN** el sistema bloquea la operación de forma segura y muestra un mensaje claro en español sin exponer información sensible'
  ].join('\n');

  const taskItems =
    detail.relatedTasks.length > 0
      ? detail.relatedTasks.map(
          (t, i) => `- [ ] 1.${i + 1} Implementar y validar tarea **#${t.id}**: ${t.title}`
        )
      : [`- [ ] 1.1 Implementar la lógica principal y validaciones de **#${detail.id}** (${detail.title}).`];

  const tasks = [
    `# Tasks — #${detail.id}`,
    '',
    '## 1. Implementación',
    '',
    ...taskItems,
    '',
    '## 2. Pruebas y Verificación',
    '',
    `- [ ] 2.1 Implementar pruebas automatizadas cubriendo \`test-cases/test-cases.md\` para #${detail.id} y validar compilación sin errores.`
  ].join('\n');

  const testCases = [
    `# Casos de Prueba — #${detail.id} ${detail.title}`,
    '',
    '| ID | Categoría | Criterio / Trazabilidad TP | Escenario | Resultado Esperado |',
    '| --- | --- | --- | --- | --- |',
    `| TC-01 | Positivo | #${detail.id} (Flujo principal) | Ejecución válida con datos completos y usuario autorizado | Operación exitosa conforme a los criterios de aceptación |`,
    `| TC-02 | Negativo | #${detail.id} (Validación) | Envío de datos inválidos, incompletos o fuera de formato | Operación rechazada con mensaje de validación claro en español |`,
    `| TC-03 | Permisos / Roles | #${detail.id} (${analysis.technicalSignals.rolesAndPermissions.join(', ') || 'Control de acceso'}) | Usuario sin rol autorizado intenta ejecutar la acción | Acceso denegado sin alterar datos ni filtrar secretos |`,
    `| TC-04 | Límite / Borde | #${detail.id} (${analysis.technicalSignals.concurrencyAndLocks.join(', ') || 'Valores frontera'}) | Valores en límite (vacío, longitud máxima, concurrencia/bloqueo) | Comportamiento determinista sin corrupción de estado |`,
    `| TC-05 | Regresión | #${detail.id} (${projectLabel}) | Flujos existentes adyacentes del módulo afectado | Sin regresiones en funcionalidades previas y suite verde |`
  ].join('\n');

  return {
    changeName,
    domainName,
    files: {
      'proposal.md': sanitizeOutput(proposal, secretsToRedact),
      'design.md': sanitizeOutput(design, secretsToRedact),
      [`specs/${domainName}/spec.md`]: sanitizeOutput(spec, secretsToRedact),
      'tasks.md': sanitizeOutput(tasks, secretsToRedact),
      'test-cases/test-cases.md': sanitizeOutput(testCases, secretsToRedact)
    }
  };
}
