import { describe, expect, it, vi } from 'vitest';

vi.mock('vscode', () => {
  class EventEmitter<T> {
    public readonly event = vi.fn();
    public fire = vi.fn((_value?: T) => undefined);
    public dispose = vi.fn();
  }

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
    EventEmitter,
    ThemeIcon,
    TreeItem,
    TreeItemCollapsibleState: {
      None: 0,
      Collapsed: 1,
      Expanded: 2
    },
    commands: {
      executeCommand: vi.fn(async () => undefined)
    },
    window: {
      showErrorMessage: vi.fn(async () => undefined)
    }
  };
});

import { GlobalStatePort, SecretAuthService, SecretStoragePort } from '../../src/auth/SecretAuthService';
import { TargetprocessClient } from '../../src/client/TargetprocessClient';
import { TpAuthError } from '../../src/domain/errors';
import { TargetprocessTreeDataProvider } from '../../src/views/TargetprocessTreeDataProvider';

function createAuthService(initialToken?: string) {
  const secretMap = new Map<string, string>();
  if (initialToken) {
    secretMap.set('targetprocess.apiKey', initialToken);
  }
  const globalMap = new Map<string, unknown>();

  const secrets: SecretStoragePort = {
    get: async (key) => secretMap.get(key),
    store: async (key, value) => {
      secretMap.set(key, value);
    },
    delete: async (key) => {
      secretMap.delete(key);
    }
  };

  const globalState: GlobalStatePort = {
    get: <T>(key: string) => globalMap.get(key) as T | undefined,
    update: async (key, value) => {
      globalMap.set(key, value);
    }
  };

  return new SecretAuthService(secrets, globalState);
}

describe('TargetprocessTreeDataProvider', () => {
  it('entra en estado unconfigured cuando no hay credenciales', async () => {
    const contextCalls: Array<[string, boolean]> = [];
    const authService = createAuthService();
    const client = {
      validateConnection: vi.fn(),
      getAssignedWorkItems: vi.fn()
    } as unknown as TargetprocessClient;

    const provider = new TargetprocessTreeDataProvider({
      authService,
      client,
      setContext: async (k, v) => {
        contextCalls.push([k, v]);
      },
      notifyError: async () => undefined
    });

    const roots = await provider.getChildren();

    expect(roots).toEqual([]);
    expect(provider.getState()).toBe('unconfigured');
    expect(contextCalls).toContainEqual(['tpExtension.isAuthenticated', false]);
  });

  it('carga y renderiza la jerarquía Proyecto > Feature > User Story > Task', async () => {
    const authService = createAuthService('valid-secret-token');
    const client = {
      validateConnection: vi.fn(async () => ({ id: 7, fullName: 'Ana Dev' })),
      getAssignedWorkItems: vi.fn(async () => ({
        features: [],
        userStories: [],
        tasks: [
          {
            id: 9001,
            name: 'Crear pruebas unitarias',
            state: 'In Progress',
            project: { id: 1, name: 'Proyecto SDD' },
            userStory: {
              id: 3001,
              name: 'Vista de árbol',
              state: 'In Progress',
              project: { id: 1, name: 'Proyecto SDD' },
              feature: {
                id: 2001,
                name: 'Integración TP',
                project: { id: 1, name: 'Proyecto SDD' }
              }
            }
          }
        ],
        bugs: []
      }))
    } as unknown as TargetprocessClient;

    const provider = new TargetprocessTreeDataProvider({
      authService,
      client,
      setContext: async () => undefined,
      notifyError: async () => undefined
    });

    const projects = await provider.getChildren();
    expect(provider.getState()).toBe('ready');
    expect(projects).toHaveLength(1);
    expect(projects[0].label).toBe('#1 Proyecto SDD');

    const features = await provider.getChildren(projects[0]);
    expect(features[0].label).toBe('#2001 Integración TP');

    const stories = await provider.getChildren(features[0]);
    expect(stories[0].label).toBe('#3001 Vista de árbol');

    const tasks = await provider.getChildren(stories[0]);
    expect(tasks[0].label).toBe('#9001 Crear pruebas unitarias');
  });

  it('entra en estado empty cuando el usuario no tiene actividades asignadas', async () => {
    const authService = createAuthService('valid-secret-token');
    const client = {
      validateConnection: vi.fn(async () => ({ id: 7, fullName: 'Ana Dev' })),
      getAssignedWorkItems: vi.fn(async () => ({
        features: [],
        userStories: [],
        tasks: [],
        bugs: []
      }))
    } as unknown as TargetprocessClient;

    const provider = new TargetprocessTreeDataProvider({
      authService,
      client,
      setContext: async () => undefined,
      notifyError: async () => undefined
    });

    const roots = await provider.getChildren();

    expect(roots).toEqual([]);
    expect(provider.getState()).toBe('empty');
  });

  it('maneja errores de autenticación en español y sin filtrar el API_KEY', async () => {
    const secret = 'mi-token-secreto-no-filtrable';
    const authService = createAuthService(secret);
    const notified: string[] = [];

    const client = {
      validateConnection: vi.fn(async () => {
        throw new TpAuthError(`401 Unauthorized con access_token=${secret}`, 401);
      }),
      getAssignedWorkItems: vi.fn()
    } as unknown as TargetprocessClient;

    const provider = new TargetprocessTreeDataProvider({
      authService,
      client,
      setContext: async () => undefined,
      notifyError: async (msg) => {
        notified.push(msg);
      }
    });

    await provider.refresh();

    expect(provider.getState()).toBe('error');
    expect(provider.getLastErrorMessage()).toContain('Error de autenticación');
    expect(provider.getLastErrorMessage()).not.toContain(secret);
    expect(notified[0]).not.toContain(secret);
  });
});
