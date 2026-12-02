import { describe, expect, it } from 'vitest';
import {
  buildSmartNotifications,
  countUnreadNotifications
} from '../../src/domain/smartNotifications';
import { TpActivityItem } from '../../src/domain/viewModels';

function makeItem(overrides: Partial<TpActivityItem>): TpActivityItem {
  return {
    id: 1,
    kind: 'Task',
    typeBadge: 'Task',
    title: 'Actividad',
    rawStage: 'En progreso',
    canonicalStage: 'En progreso',
    assignees: [],
    entityUrl: 'https://ptxit.tpondemand.com/entity/1',
    ...overrides
  };
}

describe('smartNotifications', () => {
  it('genera notificaciones inteligentes por niveles (Tasks, User Stories, Features y recordatorio 17:00) y cuenta no leídas', () => {
    const activities: TpActivityItem[] = [
      // Task ajena (asignada a otro usuario #99) -> DEBE excluirse cuando currentUserId = 42
      makeItem({
        id: 999,
        kind: 'Task',
        typeBadge: 'Task',
        title: 'Tarea de otro developer',
        canonicalStage: 'En Pruebas',
        assignees: [{ id: 99, fullName: 'Otro Usuario' }],
        progress: { timeSpentHours: 8, timeRemainHours: 0 }
      }),
      // Task con 0h restantes y 6h invertidas aún abierta -> alerta Nivel 1
      makeItem({
        id: 101,
        kind: 'Task',
        typeBadge: 'Task',
        title: 'Validar cancelaciones',
        canonicalStage: 'En Pruebas',
        assignees: [{ id: 42, fullName: 'Patrick Hernandez' }],
        parent: { kind: 'UserStory', id: 201, name: 'US Cancelaciones' },
        progress: { timeSpentHours: 6, timeRemainHours: 0 }
      }),
      // Task ya terminada bajo US #202
      makeItem({
        id: 102,
        kind: 'Task',
        typeBadge: 'Task',
        title: 'Task cerrada',
        canonicalStage: 'Terminado',
        assignees: [{ id: 42, fullName: 'Patrick Hernandez' }],
        parent: { kind: 'UserStory', id: 202, name: 'US Lista' },
        feature: { id: 301, name: 'Feature Lista' },
        progress: { timeSpentHours: 4, timeRemainHours: 0 }
      }),
      // User Story abierta cuyas tasks hijas están todas en Terminado -> alerta Nivel 2
      makeItem({
        id: 202,
        kind: 'UserStory',
        typeBadge: 'US',
        title: 'US Lista',
        canonicalStage: 'En progreso',
        assignees: [{ id: 42, fullName: 'Patrick Hernandez' }],
        parent: { kind: 'Feature', id: 301, name: 'Feature Lista' }
      }),
      // Feature abierta con US cerrada -> alerta Nivel 3
      makeItem({
        id: 302,
        kind: 'Feature',
        typeBadge: 'Feature',
        title: 'Feature Lista 2',
        canonicalStage: 'En progreso',
        assignees: [{ id: 42, fullName: 'Patrick Hernandez' }]
      }),
      makeItem({
        id: 203,
        kind: 'UserStory',
        typeBadge: 'US',
        title: 'US Cerrada',
        canonicalStage: 'Terminado',
        assignees: [{ id: 42, fullName: 'Patrick Hernandez' }],
        parent: { kind: 'Feature', id: 302, name: 'Feature Lista 2' }
      })
    ];

    // Miércoles 2026-12-02 17:15 hora local sin horas hoy
    const wednesday1715 = new Date(2026, 11, 2, 17, 15, 0);
    const items = buildSmartNotifications({
      activities,
      currentUserId: 42,
      readIds: ['task-finish-101'],
      now: wednesday1715,
      latestLoggedDateIso: '2026-12-01'
    });

    expect(items.some((i) => i.entityId === 999)).toBe(false);
    expect(items.map((i) => i.level)).toEqual(['dailyReminder', 'task', 'userStory', 'feature']);
    expect(items.find((i) => i.id === 'task-finish-101')?.title).toContain('Termina la tarea');
    expect(items.find((i) => i.id === 'task-finish-101')?.read).toBe(true);
    expect(countUnreadNotifications(items)).toBe(3);
  });
});
