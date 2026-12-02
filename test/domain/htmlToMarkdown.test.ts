import { describe, expect, it } from 'vitest';
import { formatEntityDetailAsMarkdown, htmlToMarkdown } from '../../src/domain/htmlToMarkdown';
import { TpActivityDetail } from '../../src/domain/viewModels';

describe('htmlToMarkdown', () => {
  it('sanitiza scripts/javascript: y convierte HTML estructurado de Targetprocess a Markdown limpio', () => {
    const rawHtml =
      '<h2>Criterios de aceptación</h2>' +
      '<p>Debe validar <strong>permisos</strong> y <em>auditoría</em>.</p>' +
      '<ul><li>Regla 1</li><li>Regla 2</li></ul>' +
      '<script>alert("xss")</script>' +
      '<a href="javascript:alert(1)">Peligroso</a> ' +
      '<a href="https://ptxit.tpondemand.com/entity/142234">Ver entidad</a>';

    const md = htmlToMarkdown(rawHtml);

    expect(md).toContain('## Criterios de aceptación');
    expect(md).toContain('**permisos**');
    expect(md).toContain('*auditoría*');
    expect(md).toContain('- Regla 1');
    expect(md).toContain('- Regla 2');
    expect(md).toContain('[Ver entidad](https://ptxit.tpondemand.com/entity/142234)');
    expect(md).not.toContain('<script>');
    expect(md).not.toContain('alert(');
    expect(md).not.toContain('javascript:');
  });

  it('formatea el detalle completo de una entidad incluyendo descripción y comentarios en Markdown', () => {
    const detail: TpActivityDetail = {
      id: 142234,
      kind: 'Task',
      typeBadge: 'Task',
      title: 'Implementar rechazo',
      rawStage: 'En progreso',
      canonicalStage: 'En progreso',
      project: { id: 10, name: 'Cancelación de cargos' },
      team: { id: 5, name: 'DesarrolloTI' },
      parent: { kind: 'UserStory', id: 142233, name: 'US Rechazo' },
      assignees: [{ id: 42, fullName: 'Patrick Hernandez' }],
      progress: { timeSpentHours: 4, timeRemainHours: 2 },
      entityUrl: 'https://ptxit.tpondemand.com/entity/142234',
      hasDescription: true,
      sanitizedDescriptionHtml: '<p>Validar <strong>estatus</strong>.</p>',
      relatedTasks: [],
      comments: [
        {
          id: 1,
          authorName: 'QA Reviewer',
          createDate: '2026-11-26T10:00:00Z',
          sanitizedHtml: '<p>Falta validar el campo <code>motivo</code>.</p>'
        }
      ]
    };

    const md = formatEntityDetailAsMarkdown(detail);
    expect(md).toContain('# #142234 [Task] Implementar rechazo');
    expect(md).toContain('## Descripción');
    expect(md).toContain('Validar **estatus**.');
    expect(md).toContain('## Comentarios (1)');
    expect(md).toContain('### QA Reviewer (2026-11-26)');
    expect(md).toContain('Falta validar el campo `motivo`.');
  });
});
