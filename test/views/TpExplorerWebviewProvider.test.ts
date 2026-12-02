import { describe, expect, it, vi } from 'vitest';

vi.mock('vscode', () => ({
  ViewColumn: { One: 1 },
  window: {
    createWebviewPanel: vi.fn()
  }
}));

import { GlobalStatePort, SecretAuthService, SecretStoragePort } from '../../src/auth/SecretAuthService';
import { TargetprocessClient } from '../../src/client/TargetprocessClient';
import { ViewsCatalogPort } from '../../src/client/TpViewsCatalogAdapter';
import { normalizeStage } from '../../src/domain/stageNormalizer';
import { NESTED_STAGE_VIEWS, TpExplorerWebviewProvider } from '../../src/views/TpExplorerWebviewProvider';

function createStorage(initialToken?: string) {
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

  return {
    authService: new SecretAuthService(secrets, globalState),
    globalState
  };
}

describe('TpExplorerWebviewProvider (interfaz unificada)', () => {
  it('muestra estado no autenticado cuando no existen credenciales en SecretStorage', async () => {
    const { authService, globalState } = createStorage();
    const provider = new TpExplorerWebviewProvider({
      authService,
      globalState,
      client: {} as TargetprocessClient,
      viewsAdapter: {} as ViewsCatalogPort,
      onRequestConfigure: vi.fn(async () => undefined)
    });

    await provider.loadAll();
    const payload = provider.buildStatePayload();

    expect(payload.authenticated).toBe(false);
    expect(payload.treeNodes).toEqual([]);
  });

  it('abre por defecto en Árbol completo con buscador, cambia a Vistas y etapas con 5 tabs anidados y nunca expone el API_KEY', async () => {
    const secret = 'super-secret-api-key-never-in-webview';
    const { authService, globalState } = createStorage(secret);

    const client = {
      validateConnection: vi.fn(async () => ({ id: 42, fullName: 'Patrick Hernandez' })),
      getAssignedWorkItems: vi.fn(async () => ({
        features: [],
        userStories: [
          {
            id: 142121,
            name: 'Historia Fiscal',
            state: 'En progreso',
            project: { id: 10, name: 'Fiscal' }
          }
        ],
        tasks: [],
        bugs: []
      })),
      getFilterCatalogs: vi.fn(async () => ({
        projects: [{ id: 10, name: 'Fiscal' }],
        teams: [{ id: 5, name: 'DesarrolloTI' }],
        users: [{ id: 42, fullName: 'Patrick Hernandez' }],
        entityStates: []
      })),
      getViewActivities: vi.fn(async () => [
        {
          id: 142121,
          kind: 'UserStory' as const,
          typeBadge: 'US' as const,
          title: 'Story Board Fiscal',
          rawStage: 'In Progress',
          canonicalStage: normalizeStage('In Progress'),
          project: { id: 10, name: 'Fiscal' },
          team: { id: 5, name: 'DesarrolloTI' },
          assignees: [{ id: 42, fullName: 'Patrick Hernandez' }],
          entityUrl: 'https://ptxit.tpondemand.com/entity/142121'
        }
      ]),
      getActivityDetail: vi.fn(async () => {
        throw new Error(`Fallo HTTP con access_token=${secret}`);
      })
    } as unknown as TargetprocessClient;

    const provider = new TpExplorerWebviewProvider({
      authService,
      globalState,
      client,
      viewsAdapter: {} as ViewsCatalogPort,
      onRequestConfigure: vi.fn(async () => undefined)
    });

    await provider.loadAll();
    const initial = provider.buildStatePayload();
    expect(initial.authenticated).toBe(true);
    expect(initial.mainTab).toBe('TREE');
    expect(initial.user?.fullName).toBe('Patrick Hernandez');
    expect(initial.treeNodes).toHaveLength(1);

    // Búsqueda en árbol completo
    await provider.handleMessage({ type: 'searchTree', payload: { query: '#142121' } });
    expect(provider.buildStatePayload().treeNodes).toHaveLength(1);

    // Cambio perezoso a Vistas y etapas
    await provider.handleMessage({ type: 'switchMainTab', payload: { tab: 'VIEWS' } });
    const viewsPayload = provider.buildStatePayload();
    expect(viewsPayload.mainTab).toBe('VIEWS');
    expect(viewsPayload.nestedViews.map((v) => v.name)).toEqual([
      'Asignadas',
      'Todas las User Stories',
      'Seguimiento de bugs',
      'Lista de tasks',
      'Features activas'
    ]);
    expect(NESTED_STAGE_VIEWS).toHaveLength(5);
    expect(viewsPayload.visibleItems).toHaveLength(1);

    // Detalle sanitizado sin fuga de secreto
    await provider.handleMessage({ type: 'selectActivity', payload: { kind: 'UserStory', id: 142121 } });
    const withDetailError = provider.buildStatePayload();
    expect(withDetailError.detailError).toContain('[REDACTED]');
    expect(JSON.stringify(withDetailError)).not.toContain(secret);

    // Limpiar filtros
    await provider.handleMessage({ type: 'clearFilters' });
    expect(provider.buildStatePayload().filter.userId).toBe('ALL');
  });
});
