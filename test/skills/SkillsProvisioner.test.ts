import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { SkillsProvisioner, TP_SKILL_SLUGS } from '../../src/skills/SkillsProvisioner';

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('SkillsProvisioner', () => {
  it('sincroniza las 5 Skills /tp-* de forma automática e idempotente sin secretos', async () => {
    const workspaceDir = await fs.mkdtemp(path.join(os.tmpdir(), 'tp-skills-test-'));
    tempDirs.push(workspaceDir);

    const provisioner = new SkillsProvisioner(process.cwd());

    const first = await provisioner.syncToDirectory(workspaceDir);
    expect(first.missingTemplates).toEqual([]);
    expect(first.written).toEqual([...TP_SKILL_SLUGS]);
    expect(first.unchanged).toEqual([]);

    for (const slug of TP_SKILL_SLUGS) {
      const content = await fs.readFile(
        path.join(workspaceDir, '.agents', 'skills', slug, 'SKILL.md'),
        'utf8'
      );
      expect(content).toContain(`name: ${slug}`);
      expect(content).not.toContain('access_token');
    }

    // Segunda ejecución debe ser idempotente (0 escrituras)
    const second = await provisioner.syncToDirectory(workspaceDir);
    expect(second.written).toEqual([]);
    expect(second.unchanged).toEqual([...TP_SKILL_SLUGS]);
  });

  it('instala configuración MCP Read-Only y reglas portables para Cursor, VS Code Copilot y Claude Code sin escribir tokens', async () => {
    const workspaceDir = await fs.mkdtemp(path.join(os.tmpdir(), 'tp-multi-ide-test-'));
    tempDirs.push(workspaceDir);

    const provisioner = new SkillsProvisioner(process.cwd());

    const cursorRes = await provisioner.installForIde(workspaceDir, 'cursor', 'generic');
    expect(cursorRes.filesWritten.some((f) => f.endsWith('targetprocess-readonly.mdc'))).toBe(true);
    const cursorMcp = await fs.readFile(path.join(workspaceDir, '.cursor', 'mcp.json'), 'utf8');
    expect(cursorMcp).toContain('targetprocess-readonly');
    expect(cursorMcp).not.toContain('access_token');

    const copilotRes = await provisioner.installForIde(workspaceDir, 'vscode-copilot', 'generic');
    expect(copilotRes.filesWritten.some((f) => f.endsWith('copilot-instructions.md'))).toBe(true);
    const vsMcp = await fs.readFile(path.join(workspaceDir, '.vscode', 'mcp.json'), 'utf8');
    expect(vsMcp).toContain('http://127.0.0.1:48731/mcp');
    expect(vsMcp).not.toContain('access_token');

    const claudeRes = await provisioner.installForIde(workspaceDir, 'claude-code', 'generic');
    expect(claudeRes.filesWritten.some((f) => f.endsWith('CLAUDE.md'))).toBe(true);
  });
});
