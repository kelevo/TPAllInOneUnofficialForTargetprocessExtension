export const DEFAULT_INSTANCE_URL = 'https://ptxit.tpondemand.com';

export interface TpUser {
  readonly id: number;
  readonly fullName: string;
  readonly login?: string;
  readonly email?: string;
  readonly avatarUri?: string;
  readonly avatarDataUri?: string;
}

export type TpEntityKind = 'Project' | 'Feature' | 'UserStory' | 'Task' | 'Bug' | 'Group';

export interface TpProgressInfo {
  readonly progressPercent?: number;
  readonly timeSpentHours?: number;
  readonly timeRemainHours?: number;
  readonly effortHours?: number;
}

export interface TpProjectRef {
  readonly id: number;
  readonly name: string;
}

export interface TpEntityRef {
  readonly id: number;
  readonly name: string;
  readonly state?: string;
  readonly progress?: TpProgressInfo;
  readonly project?: TpProjectRef;
}

export type TpAssignedFeature = TpEntityRef;

export interface TpAssignedUserStory extends TpEntityRef {
  readonly feature?: TpEntityRef;
}

export interface TpAssignedTask extends TpEntityRef {
  readonly userStory?: TpAssignedUserStory;
  readonly feature?: TpEntityRef;
}

export interface TpAssignedBug extends TpEntityRef {
  readonly userStory?: TpAssignedUserStory;
  readonly feature?: TpEntityRef;
}

export interface TpRawAssignedData {
  readonly features: readonly TpAssignedFeature[];
  readonly userStories: readonly TpAssignedUserStory[];
  readonly tasks: readonly TpAssignedTask[];
  readonly bugs: readonly TpAssignedBug[];
}

export interface TpWorkNode {
  readonly key: string;
  readonly kind: TpEntityKind;
  readonly id?: number;
  readonly title: string;
  readonly state?: string;
  readonly progress?: TpProgressInfo;
  readonly children: TpWorkNode[];
}

export interface TpCredentials {
  readonly instanceUrl: string;
  readonly apiKey: string;
}
