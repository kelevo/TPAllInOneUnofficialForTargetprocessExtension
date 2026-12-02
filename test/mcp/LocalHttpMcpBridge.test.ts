import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { GlobalStatePort, SecretAuthService, SecretStoragePort } from '../../src/auth/SecretAuthService';
import { TargetprocessClient } from '../../src/client/TargetprocessClient';
import {
  ANTIGRAVITY_MCP_SERVER_KEY,
  LocalHttpMcpBridge
} from '../../src/mcp/LocalHttpMcpBridge';

const tempDirs: string[] = [];
const bridges: LocalHttpMcpBridge[] = [];

afterEach(async () => {
  while (bridges.length > 0) {
    bridges.pop()!.dispose();
  }
  while (tempDirs.length > 0) {
    await fs.rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

function createAuth(token: string) {
  const secretMap = new Map<string, string>([['targetprocess.apiKey', token]]);
  const globalMap = new Map<string, unknown>();
  const secrets: SecretStoragePort = {
    get: async (k) => secretMap.get(k),
    store: async (k, v) => {
      secretMap.set(k, v);
    },
    delete: async (k) => {
      secretMap.delete(k);
    }
  };
  const globalState: GlobalStatePort = {
    get: <T>(k: string) => globalMap.get(k) as T | undefined,
    update: async (k, v) => {
      globalMap.set(k, v);
    }
  };
  return new SecretAuthService(secrets, globalState);
}

describe('LocalHttpMcpBridge', () => {
  it('levanta en 127.0.0.1 y escribe solo la URL en mcp_config.json sin filtrar el API_KEY', async () => {
    const secret = 'bridge-secret-never-on-disk';
    const bridge = new LocalHttpMcpBridge(createAuth(secret), {} as TargetprocessClient, {
      preferredPort: 0
    });
    bridges.push(bridge);

    const url = await bridge.start();
    expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/mcp$/);

    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'tp-mcp-cfg-'));
    tempDirs.push(dir);
    const cfgPath = path.join(dir, 'mcp_config.json');
    await fs.writeFile(
      cfgPath,
      JSON.stringify({ mcpServers: { existing: { command: 'echo' } } }),
      'utf8'
    );

    const updated = await bridge.syncAntigravityMcpConfig(cfgPath);
    expect(updated).toBe(true);

    const raw = await fs.readFile(cfgPath, 'utf8');
    expect(raw).not.toContain(secret);
    expect(raw).not.toContain('TP_API_KEY');
    const parsed = JSON.parse(raw) as { mcpServers: Record<string, { url?: string; command?: string }> };
    expect(parsed.mcpServers.existing).toEqual({ command: 'echo' });
    expect(parsed.mcpServers[ANTIGRAVITY_MCP_SERVER_KEY]).toEqual({ url });

    // Segunda sincronización es idempotente
    const updatedAgain = await bridge.syncAntigravityMcpConfig(cfgPath);
    expect(updatedAgain).toBe(false);
  });
});
