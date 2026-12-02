import { describe, expect, it, vi } from 'vitest';

const { registerSpy, fireSpy } = vi.hoisted(() => ({
  registerSpy: vi.fn(() => ({ dispose: vi.fn() })),
  fireSpy: vi.fn()
}));

vi.mock('vscode', () => ({
  EventEmitter: class {
    public event = vi.fn();
    public fire = fireSpy;
    public dispose = vi.fn();
  },
  McpStdioServerDefinition: undefined,
  lm: {
    registerMcpServerDefinitionProvider: registerSpy
  }
}));

import { GlobalStatePort, SecretAuthService, SecretStoragePort } from '../../src/auth/SecretAuthService';
import { McpServerRegistrar } from '../../src/mcp/McpServerRegistrar';

function createAuth(initialToken?: string) {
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

describe('McpServerRegistrar', () => {
  it('inyecta TP_API_KEY y TP_BASE_URL en memoria desde SecretStorage y limpia al cerrar sesión', async () => {
    const auth = createAuth('secret-in-memory-only');
    const registrar = new McpServerRegistrar('C:/ext', auth);

    expect(registrar.register()).toBe(true);
    expect(registerSpy).toHaveBeenCalledTimes(1);

    const defs = await registrar.provideDefinitions();
    expect(defs).toHaveLength(1);
    expect(defs[0].command).toBe('node');
    expect(defs[0].args[0]).toContain('mcp-server.js');
    expect(defs[0].env?.TP_API_KEY).toBe('secret-in-memory-only');
    expect(defs[0].env?.TP_BASE_URL).toBe('https://ptxit.tpondemand.com');

    await auth.clearCredentials();
    registrar.notifyCredentialsChanged();
    expect(fireSpy).toHaveBeenCalledTimes(1);

    const emptyDefs = await registrar.provideDefinitions();
    expect(emptyDefs).toEqual([]);
  });
});
