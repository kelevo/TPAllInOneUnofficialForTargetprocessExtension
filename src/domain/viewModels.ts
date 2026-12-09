import { TpEntityKind, TpProgressInfo, TpProjectRef } from './models';

export type TpViewSource = 'views-api' | 'v1-views' | 'v2-view' | 'fallback-virtual';

export type TpActivityKind = 'Feature' | 'UserStory' | 'Task' | 'Bug';

export type TpDetailEntityKind = 'Project' | TpActivityKind;

export type TpActivityTypeBadge = 'Feature' | 'US' | 'Task' | 'Bug';

export type TpDetailTypeBadge = 'Project' | TpActivityTypeBadge;

export interface TpTeamRef {
  readonly id: number;
  readonly name: string;
}

export interface TpAssigneeRef {
  readonly id: number;
  readonly fullName: string;
  readonly login?: string;
}

export interface TpParentRef {
  readonly kind: TpEntityKind | 'Epic';
  readonly id: number;
  readonly name: string;
}

export interface TpEntityStateRef {
  readonly id: number;
  readonly name: string;
  readonly numericPriority?: number;
  readonly entityType?: string;
}

export interface TpFilterState {
  readonly projectId: number | 'ALL';
  readonly teamId: number | 'ALL';
  readonly userId: number | 'ALL' | 'ME';
  readonly searchText: string;
  readonly stageKey: string;
}

export interface TpViewDefinition {
  readonly id: string;
  readonly name: string;
  readonly folder?: string;
  readonly isFavorite: boolean;
  readonly isRemoteFavorite: boolean;
  readonly entityTypes: readonly TpActivityKind[];
  readonly source: TpViewSource;
  readonly presetFilter?: Partial<TpFilterState>;
}

export interface TpViewsCatalogResult {
  readonly views: readonly TpViewDefinition[];
  readonly source: TpViewSource;
  readonly fallbackNotice?: string;
}

export interface TpActivityItem {
  readonly id: number;
  readonly kind: TpActivityKind;
  readonly typeBadge: TpActivityTypeBadge;
  readonly title: string;
  readonly rawStage: string;
  readonly canonicalStage: string;
  readonly project?: TpProjectRef;
  readonly team?: TpTeamRef;
  readonly parent?: TpParentRef;
  readonly feature?: { readonly id: number; readonly name: string };
  readonly assignees: readonly TpAssigneeRef[];
  readonly inheritedAssignment?: boolean;
  readonly progress?: TpProgressInfo;
  readonly createDate?: string;
  readonly modifyDate?: string;
  readonly plannedStartDate?: string;
  readonly plannedEndDate?: string;
  readonly entityUrl: string;
}

export interface TpCommentItem {
  readonly id: number;
  readonly authorName: string;
  readonly createDate?: string;
  readonly sanitizedHtml: string;
}

export interface TpRelatedTaskItem {
  readonly id: number;
  readonly title: string;
  readonly stage: string;
  readonly userStory?: { readonly id: number; readonly name: string };
  readonly assignees: readonly TpAssigneeRef[];
  readonly progress?: TpProgressInfo;
  readonly modifyDate?: string;
}

export interface TpAttachmentRef {
  readonly id: number;
  readonly name: string;
  readonly mimeType?: string;
  readonly createDate?: string;
}

export interface TpCustomFieldItem {
  readonly name: string;
  readonly value: string;
  readonly editable: boolean;
}

export interface TpEntityChartBarItem {
  readonly id: number;
  readonly label: string;
  readonly hours: number;
  readonly percent: number;
  readonly stage: string;
}

export interface TpEntityRecentTaskItem {
  readonly id: number;
  readonly label: string;
  readonly hours: number;
  readonly modifyDate?: string;
  readonly stage: string;
  readonly percent: number;
}

export interface TpEntityDetailCharts {
  readonly topByHours: readonly TpEntityChartBarItem[];
  readonly recentlyWorked: readonly TpEntityRecentTaskItem[];
  readonly totalTasksAnalyzed: number;
  readonly totalHoursAcrossTasks: number;
}

export interface TpActivityDetail extends Omit<TpActivityItem, 'kind' | 'typeBadge'> {
  readonly kind: TpDetailEntityKind;
  readonly typeBadge: TpDetailTypeBadge;
  readonly stateId?: number;
  readonly processId?: number;
  readonly releaseName?: string;
  readonly businessValue?: string;
  readonly tags?: string;
  readonly sanitizedDescriptionHtml: string;
  readonly hasDescription: boolean;
  readonly relatedTasks: readonly TpRelatedTaskItem[];
  readonly entityCharts?: TpEntityDetailCharts;
  readonly comments: readonly TpCommentItem[];
  readonly attachments?: readonly TpAttachmentRef[];
  readonly customFields?: readonly TpCustomFieldItem[];
  readonly availableStates?: readonly TpEntityStateRef[];
}

export interface TpFilterCatalogs {
  readonly projects: readonly TpProjectRef[];
  readonly teams: readonly TpTeamRef[];
  readonly users: readonly TpAssigneeRef[];
  readonly entityStates: readonly TpEntityStateRef[];
}

export function toActivityTypeBadge(kind: TpActivityKind): TpActivityTypeBadge {
  return kind === 'UserStory' ? 'US' : kind;
}

/**
 * Parsea fechas provenientes de Targetprocess en formato Microsoft JSON
 * (`/Date(1700000000000-0600)/`) o ISO 8601. Devuelve ISO UTC o `undefined`.
 */
export function parseTpDate(raw: unknown): string | undefined {
  if (typeof raw !== 'string') {
    return undefined;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return undefined;
  }

  const msDateMatch = /^\/Date\((-?\d+)(?:[+-]\d{4})?\)\/$/.exec(trimmed);
  if (msDateMatch) {
    const epochMs = Number(msDateMatch[1]);
    if (!Number.isFinite(epochMs)) {
      return undefined;
    }
    const parsed = new Date(epochMs);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

export function formatShortDateEs(isoDate: string | undefined): string | undefined {
  if (!isoDate) {
    return undefined;
  }
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return undefined;
  }
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const year = date.getUTCFullYear();
  return `${day}/${month}/${year}`;
}
