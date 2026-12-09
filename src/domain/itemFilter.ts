import { ALL_STAGES_KEY, buildStageTabs, normalizeSearchToken, StageTabSummary } from './stageNormalizer';
import { TpActivityItem, TpFilterState, TpViewDefinition } from './viewModels';

export type ViewsTabMode = 'FAVORITES' | 'ALL';

export interface FilteredActivitiesResult {
  readonly visibleItems: readonly TpActivityItem[];
  readonly totalLoaded: number;
  readonly totalAfterTopFilters: number;
  readonly stageTabs: readonly StageTabSummary[];
}

export function createDefaultFilterState(): TpFilterState {
  return {
    projectId: 'ALL',
    teamId: 'ALL',
    userId: 'ALL',
    searchText: '',
    stageKey: ALL_STAGES_KEY
  };
}

export function filterViews(
  views: readonly TpViewDefinition[],
  tab: ViewsTabMode,
  searchQuery: string
): TpViewDefinition[] {
  const normalizedQuery = normalizeSearchToken(searchQuery);

  return views.filter((view) => {
    if (tab === 'FAVORITES' && !view.isFavorite) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    const haystack = normalizeSearchToken(`${view.folder ?? ''} ${view.name}`);
    return haystack.includes(normalizedQuery);
  });
}

function matchesSearchText(item: TpActivityItem, normalizedQuery: string): boolean {
  if (!normalizedQuery) {
    return true;
  }

  const numericMatch = /^(?:#|(?:us|t|task|bug|f|feat)-?)?(\d+)$/i.exec(normalizedQuery);
  if (numericMatch) {
    const idToken = numericMatch[1];
    if (String(item.id).includes(idToken)) {
      return true;
    }
  }

  const prefixCode =
    item.kind === 'UserStory'
      ? `us-${item.id}`
      : item.kind === 'Task'
        ? `t-${item.id}`
        : item.kind === 'Bug'
          ? `bug-${item.id}`
          : `f-${item.id}`;

  const fields = [
    `#${item.id}`,
    String(item.id),
    prefixCode,
    item.typeBadge,
    item.title,
    item.rawStage,
    item.canonicalStage,
    item.project?.name ?? '',
    item.team?.name ?? '',
    item.parent?.name ?? '',
    item.parent ? `#${item.parent.id}` : '',
    ...item.assignees.map((a) => `${a.fullName} ${a.login ?? ''}`)
  ];

  const haystack = normalizeSearchToken(fields.join(' '));
  return haystack.includes(normalizedQuery);
}

export function applyNonStageFilters(
  items: readonly TpActivityItem[],
  filter: TpFilterState,
  loggedUserId?: number
): TpActivityItem[] {
  const normalizedQuery = normalizeSearchToken(filter.searchText);

  return items.filter((item) => {
    if (filter.projectId !== 'ALL' && item.project?.id !== filter.projectId) {
      return false;
    }

    if (filter.teamId !== 'ALL' && item.team?.id !== filter.teamId) {
      return false;
    }

    if (filter.userId === 'ME') {
      if (loggedUserId === undefined) {
        return false;
      }
      const isAssignedToMe =
        item.inheritedAssignment === true ||
        item.assignees.some((a) => a.id === loggedUserId);
      if (!isAssignedToMe) {
        return false;
      }
    } else if (filter.userId !== 'ALL') {
      const targetUserId = filter.userId;
      const isAssigned = item.assignees.some((a) => a.id === targetUserId);
      if (!isAssigned) {
        return false;
      }
    }

    return matchesSearchText(item, normalizedQuery);
  });
}

export function applyActivityFilters(
  items: readonly TpActivityItem[],
  filter: TpFilterState,
  loggedUserId?: number
): FilteredActivitiesResult {
  const matchingWithoutStage = applyNonStageFilters(items, filter, loggedUserId);
  const stageTabs = buildStageTabs(matchingWithoutStage);

  const visibleItems = (
    filter.stageKey === ALL_STAGES_KEY
      ? [...matchingWithoutStage]
      : matchingWithoutStage.filter((item) => item.canonicalStage === filter.stageKey)
  ).sort((a, b) => a.title.localeCompare(b.title, 'es', { sensitivity: 'base', numeric: true }));

  return {
    visibleItems,
    totalLoaded: items.length,
    totalAfterTopFilters: matchingWithoutStage.length,
    stageTabs
  };
}
