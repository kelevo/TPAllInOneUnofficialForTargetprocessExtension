import { describe, expect, it } from 'vitest';
import {
  ALL_STAGES_KEY,
  buildStageTabs,
  CANONICAL_STAGES,
  normalizeStage
} from '../../src/domain/stageNormalizer';
import { TpActivityItem } from '../../src/domain/viewModels';

function makeItem(id: number, rawStage: string): TpActivityItem {
  return {
    id,
    kind: 'UserStory',
    typeBadge: 'US',
    title: `Historia ${id}`,
    rawStage,
    canonicalStage: normalizeStage(rawStage),
    assignees: [],
    entityUrl: `https://ptxit.tpondemand.com/entity/${id}`
  };
}

describe('stageNormalizer', () => {
  it('normaliza variantes de nombre y acentos hacia las 6 etapas canónicas', () => {
    expect(normalizeStage('Open')).toBe('To Do (Abierto)');
    expect(normalizeStage('To Do')).toBe('To Do (Abierto)');
    expect(normalizeStage('Planned')).toBe('Planeado');
    expect(normalizeStage('In Progress')).toBe('En progreso');
    expect(normalizeStage('En Progreso')).toBe('En progreso');
    expect(normalizeStage('Testing')).toBe('En pruebas');
    expect(normalizeStage('Preliberación a QA')).toBe('Preliberacion a QA');
    expect(normalizeStage('Done')).toBe('Terminado');
    expect(normalizeStage('Cerrado')).toBe('Terminado');
  });

  it('preserva etapas adicionales personalizadas sin ocultar actividades', () => {
    expect(normalizeStage('Bloqueado por Tercero')).toBe('Bloqueado por Tercero');
    expect(normalizeStage(undefined)).toBe('Sin etapa');
  });

  it('construye pestañas con Todas, las 6 canónicas en orden y etapas adicionales', () => {
    const items = [
      makeItem(1, 'Open'),
      makeItem(2, 'In Progress'),
      makeItem(3, 'En progreso'),
      makeItem(4, 'Bloqueado')
    ];

    const tabs = buildStageTabs(items);

    expect(tabs[0]).toEqual({
      key: ALL_STAGES_KEY,
      label: 'Todas',
      count: 4,
      isCanonical: true
    });
    expect(tabs.slice(1, 7).map((t) => t.key)).toEqual([...CANONICAL_STAGES]);
    expect(tabs.find((t) => t.key === 'En progreso')?.count).toBe(2);
    expect(tabs.find((t) => t.key === 'To Do (Abierto)')?.count).toBe(1);
    expect(tabs.find((t) => t.key === 'Bloqueado')).toEqual({
      key: 'Bloqueado',
      label: 'Bloqueado',
      count: 1,
      isCanonical: false
    });
  });
});
