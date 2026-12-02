import {
  TpEntityKind,
  TpEntityRef,
  TpProgressInfo,
  TpProjectRef,
  TpRawAssignedData,
  TpWorkNode
} from './models';

interface MutableNode {
  key: string;
  kind: TpEntityKind;
  id?: number;
  title: string;
  state?: string;
  progress?: TpProgressInfo;
  childrenMap: Map<string, MutableNode>;
}

function mergeProgress(
  existing: TpProgressInfo | undefined,
  incoming: TpProgressInfo | undefined
): TpProgressInfo | undefined {
  if (!incoming) {
    return existing;
  }
  if (!existing) {
    return incoming;
  }
  return {
    progressPercent: incoming.progressPercent ?? existing.progressPercent,
    timeSpentHours: incoming.timeSpentHours ?? existing.timeSpentHours,
    timeRemainHours: incoming.timeRemainHours ?? existing.timeRemainHours,
    effortHours: incoming.effortHours ?? existing.effortHours
  };
}

function upsertNode(
  container: Map<string, MutableNode>,
  params: {
    key: string;
    kind: TpEntityKind;
    id?: number;
    title: string;
    state?: string;
    progress?: TpProgressInfo;
  }
): MutableNode {
  const existing = container.get(params.key);
  if (existing) {
    if (params.title && existing.title === `Proyecto #${params.id}`) {
      existing.title = params.title;
    }
    if (params.state && !existing.state) {
      existing.state = params.state;
    }
    existing.progress = mergeProgress(existing.progress, params.progress);
    return existing;
  }

  const created: MutableNode = {
    key: params.key,
    kind: params.kind,
    id: params.id,
    title: params.title,
    state: params.state,
    progress: params.progress,
    childrenMap: new Map<string, MutableNode>()
  };
  container.set(params.key, created);
  return created;
}

function ensureProjectNode(
  rootMap: Map<string, MutableNode>,
  project: TpProjectRef | undefined
): MutableNode {
  if (project) {
    return upsertNode(rootMap, {
      key: `project:${project.id}`,
      kind: 'Project',
      id: project.id,
      title: project.name
    });
  }
  return upsertNode(rootMap, {
    key: 'group:no-project',
    kind: 'Group',
    title: 'Sin Proyecto'
  });
}

function ensureFeatureNode(
  projectNode: MutableNode,
  feature: TpEntityRef | undefined
): MutableNode {
  if (feature) {
    return upsertNode(projectNode.childrenMap, {
      key: `${projectNode.key}|feature:${feature.id}`,
      kind: 'Feature',
      id: feature.id,
      title: feature.name,
      state: feature.state,
      progress: feature.progress
    });
  }
  return upsertNode(projectNode.childrenMap, {
    key: `${projectNode.key}|group:no-feature`,
    kind: 'Group',
    title: 'Sin Feature'
  });
}

function ensureUserStoryNode(
  featureNode: MutableNode,
  userStory: TpEntityRef | undefined
): MutableNode {
  if (userStory) {
    return upsertNode(featureNode.childrenMap, {
      key: `${featureNode.key}|us:${userStory.id}`,
      kind: 'UserStory',
      id: userStory.id,
      title: userStory.name,
      state: userStory.state,
      progress: userStory.progress
    });
  }
  return upsertNode(featureNode.childrenMap, {
    key: `${featureNode.key}|group:no-us`,
    kind: 'Group',
    title: 'Sin User Story'
  });
}

function sortNodes(nodes: TpWorkNode[]): TpWorkNode[] {
  return nodes.sort((a, b) => {
    const aIsGroup = a.kind === 'Group';
    const bIsGroup = b.kind === 'Group';
    if (aIsGroup !== bIsGroup) {
      return aIsGroup ? 1 : -1;
    }
    if (a.id !== undefined && b.id !== undefined && a.id !== b.id) {
      return a.id - b.id;
    }
    return a.title.localeCompare(b.title, 'es');
  });
}

function freezeNode(node: MutableNode): TpWorkNode {
  const children = sortNodes(Array.from(node.childrenMap.values()).map(freezeNode));
  return {
    key: node.key,
    kind: node.kind,
    id: node.id,
    title: node.title,
    state: node.state,
    progress: node.progress,
    children
  };
}

/**
 * Construye la jerarquía determinista `Proyecto > Feature > User Story > Tasks / Bugs`
 * a partir de las entidades asignadas al usuario autenticado.
 */
export function buildWorkHierarchy(data: TpRawAssignedData): TpWorkNode[] {
  const rootMap = new Map<string, MutableNode>();

  for (const feature of data.features) {
    const projectNode = ensureProjectNode(rootMap, feature.project);
    ensureFeatureNode(projectNode, feature);
  }

  for (const story of data.userStories) {
    const projectRef = story.project ?? story.feature?.project;
    const projectNode = ensureProjectNode(rootMap, projectRef);
    const featureNode = ensureFeatureNode(projectNode, story.feature);
    ensureUserStoryNode(featureNode, story);
  }

  for (const task of data.tasks) {
    const projectRef =
      task.project ??
      task.userStory?.project ??
      task.feature?.project ??
      task.userStory?.feature?.project;
    const featureRef = task.userStory?.feature ?? task.feature;
    const projectNode = ensureProjectNode(rootMap, projectRef);
    const featureNode = ensureFeatureNode(projectNode, featureRef);
    const storyNode = ensureUserStoryNode(featureNode, task.userStory);
    upsertNode(storyNode.childrenMap, {
      key: `${storyNode.key}|task:${task.id}`,
      kind: 'Task',
      id: task.id,
      title: task.name,
      state: task.state,
      progress: task.progress
    });
  }

  for (const bug of data.bugs) {
    const projectRef =
      bug.project ??
      bug.userStory?.project ??
      bug.feature?.project ??
      bug.userStory?.feature?.project;
    const featureRef = bug.userStory?.feature ?? bug.feature;
    const projectNode = ensureProjectNode(rootMap, projectRef);
    const featureNode = ensureFeatureNode(projectNode, featureRef);
    const storyNode = ensureUserStoryNode(featureNode, bug.userStory);
    upsertNode(storyNode.childrenMap, {
      key: `${storyNode.key}|bug:${bug.id}`,
      kind: 'Bug',
      id: bug.id,
      title: bug.name,
      state: bug.state,
      progress: bug.progress
    });
  }

  return sortNodes(Array.from(rootMap.values()).map(freezeNode));
}
