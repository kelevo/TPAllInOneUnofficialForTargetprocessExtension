import type * as vscode from 'vscode';
import { DEFAULT_INSTANCE_URL, TpCredentials } from '../domain/models';
import { validateApiKey, validateHttpsInstanceUrl } from '../domain/urlValidator';

export const API_KEY_SECRET_KEY = 'targetprocess.apiKey';
export const INSTANCE_URL_STATE_KEY = 'targetprocess.instanceUrl';

export interface SecretStoragePort {
  get(key: string): Thenable<string | undefined>;
  store(key: string, value: string): Thenable<void>;
  delete(key: string): Thenable<void>;
}

export interface GlobalStatePort {
  get<T>(key: string): T | undefined;
  update(key: string, value: unknown): Thenable<void>;
}

/**
 * Único servicio autorizado a interactuar con `vscode.SecretStorage`.
 * Almacena el `API_KEY` exclusivamente en `SecretStorage` y nunca en `globalState`,
 * `workspaceState`, `settings.json` ni archivos locales.
 */
export class SecretAuthService {
  private readonly secrets: SecretStoragePort;
  private readonly globalState: GlobalStatePort;

  public constructor(
    secrets: vscode.SecretStorage | SecretStoragePort,
    globalState: vscode.Memento | GlobalStatePort
  ) {
    this.secrets = secrets;
    this.globalState = globalState;
  }

  public getInstanceUrl(): string {
    const saved = this.globalState.get<string>(INSTANCE_URL_STATE_KEY);
    if (!saved) {
      return DEFAULT_INSTANCE_URL;
    }
    try {
      return validateHttpsInstanceUrl(saved);
    } catch {
      return DEFAULT_INSTANCE_URL;
    }
  }

  public async getApiKey(): Promise<string | undefined> {
    const token = await this.secrets.get(API_KEY_SECRET_KEY);
    const trimmed = token?.trim();
    return trimmed ? trimmed : undefined;
  }

  public async getCredentials(): Promise<TpCredentials | undefined> {
    const apiKey = await this.getApiKey();
    if (!apiKey) {
      return undefined;
    }
    return {
      instanceUrl: this.getInstanceUrl(),
      apiKey
    };
  }

  public async hasCredentials(): Promise<boolean> {
    return (await this.getApiKey()) !== undefined;
  }

  public async saveCredentials(instanceUrl: string, apiKey: string): Promise<TpCredentials> {
    const normalizedUrl = validateHttpsInstanceUrl(instanceUrl);
    const normalizedKey = validateApiKey(apiKey);

    await this.secrets.store(API_KEY_SECRET_KEY, normalizedKey);
    await this.globalState.update(INSTANCE_URL_STATE_KEY, normalizedUrl);

    return {
      instanceUrl: normalizedUrl,
      apiKey: normalizedKey
    };
  }

  /**
   * Elimina el API_KEY de `vscode.SecretStorage`.
   * Retorna `true` si existía un secreto guardado previamente, o `false` si ya estaba vacío.
   */
  public async clearCredentials(): Promise<boolean> {
    const existed = await this.hasCredentials();
    await this.secrets.delete(API_KEY_SECRET_KEY);
    return existed;
  }
}
