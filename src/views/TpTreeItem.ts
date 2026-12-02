import * as vscode from 'vscode';
import { TpEntityKind, TpProgressInfo, TpWorkNode } from '../domain/models';

export interface FormattedNodeMetadata {
  readonly label: string;
  readonly description?: string;
  readonly tooltip: string;
}

const KIND_LABELS: Readonly<Record<TpEntityKind, string>> = {
  Project: 'Proyecto',
  Feature: 'Feature',
  UserStory: 'User Story',
  Task: 'Task',
  Bug: 'Bug',
  Group: 'Grupo'
};

const KIND_ICONS: Readonly<Record<TpEntityKind, string>> = {
  Project: 'folder-library',
  Feature: 'layers',
  UserStory: 'book',
  Task: 'checklist',
  Bug: 'bug',
  Group: 'folder'
};

function formatHoursValue(hours: number): string {
  return Number.isInteger(hours) ? `${hours}h` : `${Number(hours.toFixed(1))}h`;
}

export function formatProgressSummary(progress: TpProgressInfo | undefined): string | undefined {
  if (!progress) {
    return undefined;
  }

  const parts: string[] = [];
  const spent =
    typeof progress.timeSpentHours === 'number' && Number.isFinite(progress.timeSpentHours)
      ? progress.timeSpentHours
      : undefined;
  const remain =
    typeof progress.timeRemainHours === 'number' && Number.isFinite(progress.timeRemainHours)
      ? progress.timeRemainHours
      : undefined;
  const effort =
    typeof progress.effortHours === 'number' && Number.isFinite(progress.effortHours)
      ? progress.effortHours
      : undefined;
  const percent =
    typeof progress.progressPercent === 'number' && Number.isFinite(progress.progressPercent)
      ? progress.progressPercent
      : undefined;

  if (spent !== undefined && effort !== undefined && effort > 0) {
    parts.push(`${formatHoursValue(spent)} / ${formatHoursValue(effort)}`);
  } else if (spent !== undefined && remain !== undefined) {
    parts.push(`${formatHoursValue(spent)} (rest. ${formatHoursValue(remain)})`);
  } else if (spent !== undefined) {
    parts.push(formatHoursValue(spent));
  } else if (effort !== undefined && effort > 0) {
    parts.push(`${formatHoursValue(effort)} est.`);
  }

  if (percent !== undefined) {
    parts.push(`${percent}%`);
  }

  return parts.length > 0 ? parts.join(' · ') : undefined;
}

export function formatNodeMetadata(node: TpWorkNode): FormattedNodeMetadata {
  const label = node.id !== undefined ? `#${node.id} ${node.title}` : node.title;
  const progressSummary = formatProgressSummary(node.progress);

  const descriptionParts: string[] = [];
  if (node.state) {
    descriptionParts.push(node.state);
  }
  if (progressSummary) {
    descriptionParts.push(progressSummary);
  }
  const description = descriptionParts.length > 0 ? descriptionParts.join(' · ') : undefined;

  const tooltipLines: string[] = [
    `${KIND_LABELS[node.kind]}${node.id !== undefined ? ` #${node.id}` : ''}`,
    node.title
  ];
  if (node.state) {
    tooltipLines.push(`Estado: ${node.state}`);
  }
  if (progressSummary) {
    tooltipLines.push(`Progreso / Horas: ${progressSummary}`);
  }

  return {
    label,
    description,
    tooltip: tooltipLines.join('\n')
  };
}

export class TpTreeItem extends vscode.TreeItem {
  public readonly node: TpWorkNode;

  public constructor(node: TpWorkNode) {
    const metadata = formatNodeMetadata(node);
    const collapsibleState =
      node.children.length === 0
        ? vscode.TreeItemCollapsibleState.None
        : node.kind === 'Project'
          ? vscode.TreeItemCollapsibleState.Expanded
          : vscode.TreeItemCollapsibleState.Collapsed;

    super(metadata.label, collapsibleState);

    this.node = node;
    this.id = node.key;
    this.description = metadata.description;
    this.tooltip = metadata.tooltip;
    this.contextValue = `tp.${node.kind.toLowerCase()}`;
    this.iconPath = new vscode.ThemeIcon(KIND_ICONS[node.kind]);
  }
}
