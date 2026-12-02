import { describe, expect, it } from 'vitest';
import {
  extractSddRulesAndAmbiguities,
  formatAnalysisReportAsMarkdown
} from '../../src/domain/sddRuleExtractor';
import { TpActivityDetail } from '../../src/domain/viewModels';

describe('sddRuleExtractor', () => {
  it('detecta reglas implícitas en comentarios, flags BD, roles, bloqueos y adjuntos referenciados', () => {
    const detail: TpActivityDetail = {
      id: 142236,
      kind: 'Task',
      typeBadge: 'Task',
      title: 'T-F05-03-03 Desbloquear registro en rechazo',
      rawStage: 'En progreso',
      canonicalStage: 'En progreso',
      project: { id: 141746, name: 'Cancelación de cargos por excedentes' },
      assignees: [{ id: 42, fullName: 'Patrick Hernandez' }],
      entityUrl: 'https://ptxit.tpondemand.com/entity/142236',
      hasDescription: true,
      sanitizedDescriptionHtml: '<p>Al rechazar la solicitud se debe liberar el registro según corresponda.</p>',
      relatedTasks: [],
      attachments: [{ id: 901, name: 'matriz_estados.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }],
      comments: [
        {
          id: 10,
          authorName: 'Líder Técnico',
          createDate: '2026-11-26T12:00:00Z',
          sanitizedHtml:
            '<p>Obligatorio mantener EDIT_AMNT_FLAG = 2 y validar acceso exclusivo para rol Auditoría tras el bloqueo.</p>'
        }
      ]
    };

    const report = extractSddRulesAndAmbiguities({ detail });
    expect(report.technicalSignals.dbFieldsOrFlags).toContain('EDIT_AMNT_FLAG');
    expect(report.technicalSignals.rolesAndPermissions.length).toBeGreaterThan(0);
    expect(report.technicalSignals.concurrencyAndLocks.length).toBeGreaterThan(0);
    expect(report.technicalSignals.attachments).toContain('matriz_estados.xlsx');
    expect(report.implicitRules.length).toBeGreaterThan(0);
    expect(report.ambiguities.some((a) => a.code === 'VAGUE_TERM')).toBe(true);
    expect(report.ambiguities.some((a) => a.code === 'COMMENT_SCOPE_EXPANSION')).toBe(true);

    const md = formatAnalysisReportAsMarkdown(report);
    expect(md).toContain('# Análisis Pre-Spec y Triaje — #142236');
    expect(md).toContain('`EDIT_AMNT_FLAG`');
    expect(md).toContain('`matriz_estados.xlsx`');
  });

  it('maneja entidades sin descripción ni comentarios reportando hueco funcional crítico sin fallar', () => {
    const emptyDetail: TpActivityDetail = {
      id: 99999,
      kind: 'UserStory',
      typeBadge: 'US',
      title: 'Historia sin especificar',
      rawStage: 'Abierto',
      canonicalStage: 'To Do (Abierto)',
      assignees: [],
      entityUrl: 'https://ptxit.tpondemand.com/entity/99999',
      hasDescription: false,
      sanitizedDescriptionHtml: '',
      relatedTasks: [],
      comments: []
    };

    const report = extractSddRulesAndAmbiguities({ detail: emptyDetail });
    expect(report.ambiguities.some((a) => a.code === 'MISSING_DESCRIPTION')).toBe(true);
    expect(report.openQuestions.length).toBeGreaterThan(0);
  });
});
