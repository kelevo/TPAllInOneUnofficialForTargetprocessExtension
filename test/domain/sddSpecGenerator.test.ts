import { describe, expect, it } from 'vitest';
import { extractSddRulesAndAmbiguities } from '../../src/domain/sddRuleExtractor';
import { generateOpenSpecBundle, toKebabSlug } from '../../src/domain/sddSpecGenerator';
import { TpActivityDetail } from '../../src/domain/viewModels';

describe('sddSpecGenerator', () => {
  it('genera slug kebab-case y los 5 artefactos OpenSpec con matriz de 5 categorías de Test Cases', () => {
    expect(toKebabSlug(142218, 'US-F05-02. Validación a Auditoría!')).toBe(
      '142218-us-f05-02-validacion-a-auditoria'
    );

    const detail: TpActivityDetail = {
      id: 142218,
      kind: 'Feature',
      typeBadge: 'Feature',
      title: 'Validación intermedia a Auditoría',
      rawStage: 'En progreso',
      canonicalStage: 'En progreso',
      project: { id: 141746, name: 'Cancelación de cargos por excedentes' },
      assignees: [],
      entityUrl: 'https://ptxit.tpondemand.com/entity/142218',
      hasDescription: true,
      sanitizedDescriptionHtml: '<p>Validar solicitud antes de pasar a Auditoría.</p>',
      relatedTasks: [
        { id: 142219, title: 'Pantalla de confirmación', stage: 'En progreso', assignees: [] },
        { id: 142220, title: 'Adjunto opcional', stage: 'Abierto', assignees: [] }
      ],
      comments: []
    };

    const analysis = extractSddRulesAndAmbiguities({ detail });
    const bundle = generateOpenSpecBundle({
      detail,
      analysis,
      domainName: 'validacion-auditoria'
    });

    expect(Object.keys(bundle.files)).toEqual([
      'proposal.md',
      'design.md',
      'specs/validacion-auditoria/spec.md',
      'tasks.md',
      'test-cases/test-cases.md'
    ]);
    expect(bundle.files['proposal.md']).toContain('#142218');
    expect(bundle.files['specs/validacion-auditoria/spec.md']).toContain('## Purpose');
    expect(bundle.files['specs/validacion-auditoria/spec.md']).toContain('#### Scenario:');
    expect(bundle.files['tasks.md']).toContain('#142219');
    expect(bundle.files['test-cases/test-cases.md']).toContain('Positivo');
    expect(bundle.files['test-cases/test-cases.md']).toContain('Negativo');
    expect(bundle.files['test-cases/test-cases.md']).toContain('Permisos / Roles');
    expect(bundle.files['test-cases/test-cases.md']).toContain('Límite / Borde');
    expect(bundle.files['test-cases/test-cases.md']).toContain('Regresión');
  });

  it('sanitiza scripts maliciosos y redacta tokens sensibles en los artefactos generados', () => {
    const secret = 'super-secret-tp-token-xyz';
    const detail: TpActivityDetail = {
      id: 142234,
      kind: 'Task',
      typeBadge: 'Task',
      title: 'Rechazo seguro',
      rawStage: 'En progreso',
      canonicalStage: 'En progreso',
      assignees: [],
      entityUrl: 'https://ptxit.tpondemand.com/entity/142234',
      hasDescription: true,
      sanitizedDescriptionHtml: `<p>Texto seguro</p><script>alert(1)</script><p>url?access_token=${secret}</p>`,
      relatedTasks: [],
      comments: []
    };

    const analysis = extractSddRulesAndAmbiguities({ detail });
    const bundle = generateOpenSpecBundle({
      detail,
      analysis,
      secretsToRedact: [secret]
    });

    for (const content of Object.values(bundle.files)) {
      expect(content).not.toContain('<script>');
      expect(content).not.toContain('alert(1)');
      expect(content).not.toContain(secret);
    }
  });
});
