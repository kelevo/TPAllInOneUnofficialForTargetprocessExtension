import { describe, expect, it, vi } from 'vitest';

const { createWebviewPanelSpy } = vi.hoisted(() => ({
  createWebviewPanelSpy: vi.fn(() => ({
    title: '',
    webview: {
      cspSource: 'vscode-webview://welcome',
      html: '',
      onDidReceiveMessage: vi.fn(() => ({ dispose: vi.fn() }))
    },
    reveal: vi.fn(),
    onDidDispose: vi.fn(() => ({ dispose: vi.fn() })),
    dispose: vi.fn()
  }))
}));

vi.mock('vscode', () => ({
  ViewColumn: { One: 1 },
  window: {
    createWebviewPanel: createWebviewPanelSpy
  }
}));

import { GlobalStatePort } from '../../src/auth/SecretAuthService';
import {
  TpWelcomeWebviewPanel,
  WELCOME_VERSION_STATE_KEY
} from '../../src/views/TpWelcomeWebviewPanel';

describe('TpWelcomeWebviewPanel', () => {
  it('se abre automáticamente una sola vez por versión usando globalState y permite invocación manual', async () => {
    createWebviewPanelSpy.mockClear();
    const store = new Map<string, unknown>();
    const globalState: GlobalStatePort = {
      get: <T>(key: string) => store.get(key) as T | undefined,
      update: async (key, value) => {
        store.set(key, value);
      }
    };

    const panel = new TpWelcomeWebviewPanel({
      globalState,
      version: '0.1.0'
    });

    const firstOpen = await panel.showIfNewVersion();
    expect(firstOpen).toBe(true);
    expect(store.get(WELCOME_VERSION_STATE_KEY)).toBe('0.1.0');
    expect(createWebviewPanelSpy).toHaveBeenCalledTimes(1);

    // Segundo arranque con la misma versión no vuelve a abrir automáticamente
    const secondOpen = await panel.showIfNewVersion();
    expect(secondOpen).toBe(false);
    expect(createWebviewPanelSpy).toHaveBeenCalledTimes(1);

    // Invocación manual siempre revela el panel
    panel.show();
    expect(createWebviewPanelSpy).toHaveBeenCalledTimes(1);
  });
});
