import { describe, expect, it, vi } from 'vitest';

vi.mock('vscode', () => {
  class ThemeIcon {
    public readonly id: string;
    public constructor(id: string) {
      this.id = id;
    }
  }

  class TreeItem {
    public label?: string;
    public collapsibleState?: number;
    public id?: string;
    public description?: string;
    public tooltip?: string;
    public contextValue?: string;
    public iconPath?: unknown;

    public constructor(label: string, collapsibleState: number) {
      this.label = label;
      this.collapsibleState = collapsibleState;
    }
  }

  return {
    ThemeIcon,
    TreeItem,
    TreeItemCollapsibleState: {
      None: 0,
      Collapsed: 1,
      Expanded: 2
    }
  };
});

import { formatNodeMetadata, TpTreeItem } from '../../src/views/TpTreeItem';

describe('TpTreeItem y formatNodeMetadata', () => {
  it('formatea ID real, título, estado y progreso/horas cuando están disponibles', () => {
    const item = new TpTreeItem({
      key: 'us:142121',
      kind: 'UserStory',
      id: 142121,
      title: 'Integrar autenticación segura',
      state: 'In Progress',
      progress: {
        timeSpentHours: 4,
        effortHours: 8,
        progressPercent: 50
      },
      children: []
    });

    expect(item.label).toBe('#142121 Integrar autenticación segura');
    expect(item.description).toBe('In Progress · 4h / 8h · 50%');
    expect(item.tooltip).toContain('User Story #142121');
    expect(item.tooltip).toContain('Estado: In Progress');
    expect(item.tooltip).toContain('Progreso / Horas: 4h / 8h · 50%');
    expect(item.contextValue).toBe('tp.userstory');
  });

  it('omite progreso/horas sin producir undefined ni NaN cuando no están disponibles', () => {
    const formatted = formatNodeMetadata({
      key: 'bug:500',
      kind: 'Bug',
      id: 500,
      title: 'Error de red',
      state: 'Open',
      progress: {
        progressPercent: Number.NaN,
        timeSpentHours: undefined
      },
      children: []
    });

    expect(formatted.label).toBe('#500 Error de red');
    expect(formatted.description).toBe('Open');
    expect(formatted.description).not.toContain('NaN');
    expect(formatted.description).not.toContain('undefined');
    expect(formatted.tooltip).not.toContain('NaN');
  });
});
