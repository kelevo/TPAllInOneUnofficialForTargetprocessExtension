import { describe, expect, it } from 'vitest';
import {
  API_KEY_SECRET_KEY,
  GlobalStatePort,
  INSTANCE_URL_STATE_KEY,
  SecretAuthService,
  SecretStoragePort
} from '../../src/auth/SecretAuthService';
import { TpValidationError } from '../../src/domain/errors';
import { DEFAULT_INSTANCE_URL } from '../../src/domain/models';

function createMocks() {
  const secretMap = new Map<string, string>();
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

  return { secrets, globalState, secretMap, globalMap };
}

describe('SecretAuthService', () => {
  it('retorna la URL por defecto cuando no hay configuración previa', () => {
    const { secrets, globalState } = createMocks();
    const service = new SecretAuthService(secrets, globalState);

    expect(service.getInstanceUrl()).toBe(DEFAULT_INSTANCE_URL);
  });

  it('almacena API_KEY exclusivamente en SecretStorage y nunca en globalState', async () => {
    const { secrets, globalState, secretMap, globalMap } = createMocks();
    const service = new SecretAuthService(secrets, globalState);
    const token = 'secreto-tp-super-confidencial';

    const saved = await service.saveCredentials('https://ptxit.tpondemand.com/', token);

    expect(saved.instanceUrl).toBe('https://ptxit.tpondemand.com');
    expect(secretMap.get(API_KEY_SECRET_KEY)).toBe(token);
    expect(globalMap.get(INSTANCE_URL_STATE_KEY)).toBe('https://ptxit.tpondemand.com');

    // Garantía de seguridad: el token jamás existe en globalState
    const serializedGlobalState = JSON.stringify(Array.from(globalMap.entries()));
    expect(serializedGlobalState).not.toContain(token);
  });

  it('rechaza guardar credenciales si la URL no usa HTTPS', async () => {
    const { secrets, globalState, secretMap } = createMocks();
    const service = new SecretAuthService(secrets, globalState);

    await expect(
      service.saveCredentials('http://ptxit.tpondemand.com', 'token-123')
    ).rejects.toThrow(TpValidationError);

    expect(secretMap.size).toBe(0);
  });

  it('elimina el API_KEY de SecretStorage al cerrar sesión de forma idempotente', async () => {
    const { secrets, globalState, secretMap } = createMocks();
    const service = new SecretAuthService(secrets, globalState);

    await service.saveCredentials('https://ptxit.tpondemand.com', 'token-abc');
    expect(await service.hasCredentials()).toBe(true);

    const firstClear = await service.clearCredentials();
    expect(firstClear).toBe(true);
    expect(await service.hasCredentials()).toBe(false);
    expect(secretMap.has(API_KEY_SECRET_KEY)).toBe(false);

    const secondClear = await service.clearCredentials();
    expect(secondClear).toBe(false);
  });
});
