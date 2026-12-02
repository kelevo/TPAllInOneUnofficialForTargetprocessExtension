import { describe, expect, it } from 'vitest';
import { buildWorkHierarchy } from '../../src/domain/hierarchyBuilder';

describe('buildWorkHierarchy', () => {
  it('construye la jerarquía completa Proyecto > Feature > User Story > Tasks / Bugs', () => {
    const tree = buildWorkHierarchy({
      features: [
        {
          id: 200,
          name: 'Autenticación Segura',
          state: 'In Progress',
          progress: { progressPercent: 50 },
          project: { id: 10, name: 'Plataforma SDD' }
        }
      ],
      userStories: [
        {
          id: 300,
          name: 'Conectar extensión a Targetprocess',
          state: 'In Progress',
          progress: { timeSpentHours: 4, effortHours: 8, progressPercent: 50 },
          project: { id: 10, name: 'Plataforma SDD' },
          feature: { id: 200, name: 'Autenticación Segura' }
        }
      ],
      tasks: [
        {
          id: 401,
          name: 'Implementar SecretAuthService',
          state: 'Done',
          progress: { timeSpentHours: 2, timeRemainHours: 0 },
          project: { id: 10, name: 'Plataforma SDD' },
          userStory: {
            id: 300,
            name: 'Conectar extensión a Targetprocess',
            feature: { id: 200, name: 'Autenticación Segura' }
          }
        }
      ],
      bugs: [
        {
          id: 501,
          name: 'Corregir normalización de URL',
          state: 'Open',
          project: { id: 10, name: 'Plataforma SDD' },
          userStory: {
            id: 300,
            name: 'Conectar extensión a Targetprocess',
            feature: { id: 200, name: 'Autenticación Segura' }
          }
        }
      ]
    });

    expect(tree).toHaveLength(1);
    const project = tree[0];
    expect(project.kind).toBe('Project');
    expect(project.id).toBe(10);
    expect(project.children).toHaveLength(1);

    const feature = project.children[0];
    expect(feature.kind).toBe('Feature');
    expect(feature.id).toBe(200);
    expect(feature.state).toBe('In Progress');
    expect(feature.children).toHaveLength(1);

    const story = feature.children[0];
    expect(story.kind).toBe('UserStory');
    expect(story.id).toBe(300);
    expect(story.children).toHaveLength(2);
    expect(story.children.map((c) => `${c.kind}:${c.id}`)).toEqual(['Task:401', 'Bug:501']);
  });

  it('agrupa entidades sin Feature o sin User Story en nodos claros en español', () => {
    const tree = buildWorkHierarchy({
      features: [],
      userStories: [
        {
          id: 142121,
          name: 'Historia sin Feature',
          state: 'Open',
          project: { id: 1, name: 'Core' }
        }
      ],
      tasks: [],
      bugs: [
        {
          id: 99001,
          name: 'Bug directo en proyecto',
          state: 'In Progress',
          project: { id: 1, name: 'Core' }
        }
      ]
    });

    expect(tree).toHaveLength(1);
    const project = tree[0];
    expect(project.children).toHaveLength(1);

    const noFeature = project.children[0];
    expect(noFeature.kind).toBe('Group');
    expect(noFeature.title).toBe('Sin Feature');
    expect(noFeature.children).toHaveLength(2);

    const story = noFeature.children[0];
    expect(story.kind).toBe('UserStory');
    expect(story.id).toBe(142121);

    const noStory = noFeature.children[1];
    expect(noStory.kind).toBe('Group');
    expect(noStory.title).toBe('Sin User Story');
    expect(noStory.children).toHaveLength(1);
    expect(noStory.children[0].kind).toBe('Bug');
    expect(noStory.children[0].id).toBe(99001);
  });

  it('devuelve un arreglo vacío cuando no hay actividades asignadas', () => {
    const tree = buildWorkHierarchy({
      features: [],
      userStories: [],
      tasks: [],
      bugs: []
    });
    expect(tree).toEqual([]);
  });
});
