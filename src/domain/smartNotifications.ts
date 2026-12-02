import { TpTestPlanSummary } from './qaTestPlans';
import { shouldTriggerDailyReminder, toLocalDateIso } from './timesheetStatusTracker';
import { TpActivityItem, TpActivityKind } from './viewModels';

export type SmartNotificationLevel = 'task' | 'userStory' | 'feature' | 'qa' | 'dailyReminder';

export interface SmartNotificationItem {
  readonly id: string;
  readonly level: SmartNotificationLevel;
  readonly title: string;
  readonly description: string;
  readonly entityKind?: TpActivityKind;
  readonly entityId?: number;
  readonly action: 'openDetail' | 'openTimesheet' | 'openQa';
  readonly read: boolean;
}

export interface SmartNotificationsInput {
  readonly activities: readonly TpActivityItem[];
  readonly testPlans?: readonly TpTestPlanSummary[];
  readonly currentUserId?: number;
  readonly readIds?: ReadonlySet<string> | readonly string[];
  readonly now?: Date;
  readonly latestLoggedDateIso?: string | null;
  readonly dailyReminderEnabled?: boolean;
  readonly dailyReminderHour?: number;
  readonly dailyReminderWeekdaysOnly?: boolean;
}

function isCompletedStage(stage: string): boolean {
  const norm = stage.trim().toLowerCase();
  return norm === 'terminado' || norm === 'done' || norm === 'finalizado' || norm === 'cerrado';
}

/**
 * Motor puro de notificaciones inteligentes por niveles (cero `vscode`):
 * Filtra estrictamente a las actividades asignadas al `currentUserId` cuando se provee.
 * 1. Tasks con horas concluidas (`Remain === 0` y `Spent > 0`) que siguen abiertas.
 * 2. User Stories cuyas Tasks hijas están concluidas (o sin horas restantes) y siguen abiertas.
 * 3. Features cuyas User Stories/Tasks hijas están concluidas y siguen abiertas.
 * 4. Recordatorio diario a partir de las 17:00 hrs en días hábiles si faltan horas de hoy.
 */
export function buildSmartNotifications(input: SmartNotificationsInput): SmartNotificationItem[] {
  const readSet =
    input.readIds instanceof Set ? input.readIds : new Set<string>(input.readIds ?? []);
  const items: SmartNotificationItem[] = [];

  const assignedActivities =
    typeof input.currentUserId === 'number' && input.currentUserId > 0
      ? input.activities.filter((a) =>
          a.assignees.some((assignee) => assignee.id === input.currentUserId)
        )
      : input.activities;

  const tasks = assignedActivities.filter((a) => a.kind === 'Task');
  const stories = assignedActivities.filter((a) => a.kind === 'UserStory');
  const features = assignedActivities.filter((a) => a.kind === 'Feature');

  // Nivel 1: Tasks con Remain === 0 y Spent > 0 que aún no están en Terminado
  for (const task of tasks) {
    if (isCompletedStage(task.canonicalStage)) {
      continue;
    }
    const spent = task.progress?.timeSpentHours ?? 0;
    const remain = task.progress?.timeRemainHours;
    if (spent > 0 && remain === 0) {
      const id = `task-finish-${task.id}`;
      items.push({
        id,
        level: 'task',
        title: `Termina la tarea — ${task.title}`,
        description: `#${task.id} ya completó sus horas (${spent}h registradas, 0h restantes) y sigue en "${task.canonicalStage}".`,
        entityKind: 'Task',
        entityId: task.id,
        action: 'openDetail',
        read: readSet.has(id)
      });
    }
  }

  // Nivel 2: User Stories listas para cerrar (todas sus Tasks hijas terminadas o sin horas restantes)
  for (const story of stories) {
    if (isCompletedStage(story.canonicalStage)) {
      continue;
    }
    const childTasks = tasks.filter((t) => t.parent?.kind === 'UserStory' && t.parent.id === story.id);
    const allChildTasksDone =
      childTasks.length > 0 && childTasks.every((t) => isCompletedStage(t.canonicalStage));
    const storyHoursDone =
      (story.progress?.timeSpentHours ?? 0) > 0 && story.progress?.timeRemainHours === 0;

    if (allChildTasksDone || storyHoursDone) {
      const id = `us-finish-${story.id}`;
      items.push({
        id,
        level: 'userStory',
        title: `Termina la User Story — ${story.title}`,
        description: allChildTasksDone
          ? `#${story.id} tiene todas sus ${childTasks.length} tasks concluidas y sigue en "${story.canonicalStage}".`
          : `#${story.id} completó sus horas (0h restantes) y sigue en "${story.canonicalStage}".`,
        entityKind: 'UserStory',
        entityId: story.id,
        action: 'openDetail',
        read: readSet.has(id)
      });
    }
  }

  // Nivel 3: Features listas para cerrar (todas sus US/Tasks conocidas concluidas)
  for (const feature of features) {
    if (isCompletedStage(feature.canonicalStage)) {
      continue;
    }
    const childStories = stories.filter(
      (us) =>
        (us.parent?.kind === 'Feature' && us.parent.id === feature.id) ||
        us.feature?.id === feature.id
    );
    const childTasks = tasks.filter((t) => t.feature?.id === feature.id);
    const allChildren = [...childStories, ...childTasks];
    const allChildrenDone =
      allChildren.length > 0 && allChildren.every((c) => isCompletedStage(c.canonicalStage));
    const featureHoursDone =
      (feature.progress?.timeSpentHours ?? 0) > 0 && feature.progress?.timeRemainHours === 0;

    if (allChildrenDone || featureHoursDone) {
      const id = `feature-finish-${feature.id}`;
      items.push({
        id,
        level: 'feature',
        title: `Termina la Feature — ${feature.title}`,
        description: allChildrenDone
          ? `#${feature.id} tiene todas sus actividades hijas concluidas y sigue en "${feature.canonicalStage}".`
          : `#${feature.id} completó sus horas (0h restantes) y sigue en "${feature.canonicalStage}".`,
        entityKind: 'Feature',
        entityId: feature.id,
        action: 'openDetail',
        read: readSet.has(id)
      });
    }
  }

  // Nivel QA: Alertas derivadas de los Test Plans creados por el usuario
  for (const plan of input.testPlans ?? []) {
    const passed = plan.lastRun ? plan.lastRun.passedCount : plan.passedCount;
    const failed = plan.lastRun ? plan.lastRun.failedCount : plan.failedCount;
    const blocked = plan.lastRun ? plan.lastRun.blockedCount : plan.blockedCount;
    const notRun = plan.lastRun ? plan.lastRun.notRunCount : plan.notRunCount;

    if (failed > 0 || blocked > 0) {
      const id = `qa-failed-${plan.id}`;
      const issues: string[] = [];
      if (failed > 0) issues.push(`${failed} fallido${failed === 1 ? '' : 's'}`);
      if (blocked > 0) issues.push(`${blocked} bloqueado${blocked === 1 ? '' : 's'}`);
      items.push({
        id,
        level: 'qa',
        title: `Pruebas con observaciones — ${plan.name}`,
        description: `Test Plan #${plan.id} tiene ${issues.join(' y ')} en su último run.`,
        entityId: plan.id,
        action: 'openQa',
        read: readSet.has(id)
      });
    } else if (passed > 0 && notRun === 0 && !isCompletedStage(plan.state)) {
      const id = `qa-passed-${plan.id}`;
      items.push({
        id,
        level: 'qa',
        title: `Test Plan aprobado al 100% — ${plan.name}`,
        description: `Test Plan #${plan.id} aprobó sus ${passed} casos y sigue en "${plan.state}".`,
        entityId: plan.id,
        action: 'openQa',
        read: readSet.has(id)
      });
    }
  }

  // Nivel 4: Recordatorio diario 17:00 hrs en días hábiles
  const now = input.now ?? new Date();
  const shouldRemind = shouldTriggerDailyReminder({
    now,
    latestLoggedDateIso: input.latestLoggedDateIso ?? null,
    lastNotifiedDateIso: null,
    enabled: input.dailyReminderEnabled !== false,
    targetHour: input.dailyReminderHour ?? 17,
    weekdaysOnly: input.dailyReminderWeekdaysOnly !== false
  });
  if (shouldRemind) {
    const todayIso = toLocalDateIso(now);
    const id = `daily-hours-${todayIso}`;
    items.unshift({
      id,
      level: 'dailyReminder',
      title: 'Actualiza tus horas de hoy en Targetprocess',
      description: 'Son más de las 17:00 hrs y aún no tienes horas registradas para el día de hoy.',
      action: 'openTimesheet',
      read: readSet.has(id)
    });
  }

  return items;
}

export function countUnreadNotifications(items: readonly SmartNotificationItem[]): number {
  return items.reduce((acc, item) => acc + (item.read ? 0 : 1), 0);
}
