import * as fs from 'fs/promises';
import * as path from 'path';

export const TP_SKILL_SLUGS = [
  'tp-audita',
  'tp-analiza',
  'tp-spec',
  'tp-drift',
  'tp-resumen'
] as const;

export type TpSkillSlug = (typeof TP_SKILL_SLUGS)[number];

export interface SkillsSyncResult {
  readonly targetRoot: string;
  readonly written: readonly TpSkillSlug[];
  readonly unchanged: readonly TpSkillSlug[];
  readonly missingTemplates: readonly TpSkillSlug[];
}

/**
 * Sincroniza de forma automática e idempotente las 5 Skills de Targetprocess (en kebab-case estricto)
 * desde las plantillas empaquetadas en `resources/skills/<slug>/SKILL.md` hacia
 * `<targetBaseDir>/.agents/skills/<slug>/SKILL.md`.
 * Nunca escribe tokens ni secretos en ningún archivo.
 */
export type TargetIdeProfile =
  | 'antigravity'
  | 'vscode-copilot'
  | 'cursor'
  | 'claude-code'
  | 'windsurf';

export type SkillsWorkflowMode = 'openspec' | 'generic';

export interface MultiIdeInstallResult {
  readonly ide: TargetIdeProfile;
  readonly mode: SkillsWorkflowMode;
  readonly filesWritten: readonly string[];
}

const GENERIC_TP_RULES_MD = `# Targetprocess Read-Only MCP Rules

- Utiliza el servidor MCP local \`targetprocess-readonly\` únicamente en modo consulta (\`GET\`).
- Herramientas disponibles (100% solo lectura): \`tp_get_assignments\`, \`tp_get_tree\`, \`tp_get_entity_detail\`, \`tp_search_backlog\`.
- Nunca solicites ni escribas \`API_KEY\` o tokens en archivos del repositorio (\`.env\`, \`.json\`, logs).
- Para analizar historias o incidencias: consulta primero el detalle (#ID), revisa comentarios, criterios de aceptación y campos personalizados antes de proponer cambios en código.
`;

export class SkillsProvisioner {
  private readonly templatesRoot: string;

  public constructor(extensionPath: string) {
    this.templatesRoot = path.join(extensionPath, 'resources', 'skills');
  }

  /**
   * Instala configuración MCP Read-Only (solo URL local, cero tokens en disco) y Skills/Reglas
   * adaptadas al IDE y modalidad elegidos por el desarrollador.
   */
  public async installForIde(
    targetBaseDir: string,
    ide: TargetIdeProfile,
    mode: SkillsWorkflowMode,
    mcpUrl = 'http://127.0.0.1:48731/mcp'
  ): Promise<MultiIdeInstallResult> {
    const filesWritten: string[] = [];

    if (mode === 'openspec') {
      const syncRes = await this.syncToDirectory(targetBaseDir);
      for (const slug of [...syncRes.written, ...syncRes.unchanged]) {
        filesWritten.push(path.join(syncRes.targetRoot, slug, 'SKILL.md'));
      }
    }

    const writeText = async (relPath: string, content: string): Promise<void> => {
      const fullPath = path.join(targetBaseDir, relPath);
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, content, 'utf8');
      filesWritten.push(fullPath);
    };

    const mcpJsonContent = JSON.stringify(
      {
        mcpServers: {
          'targetprocess-readonly': {
            url: mcpUrl
          }
        }
      },
      null,
      2
    );

    if (ide === 'vscode-copilot') {
      await writeText(
        path.join('.vscode', 'mcp.json'),
        JSON.stringify(
          {
            servers: {
              'targetprocess-readonly': {
                type: 'http',
                url: mcpUrl
              }
            }
          },
          null,
          2
        )
      );
      if (mode === 'generic') {
        await writeText(path.join('.github', 'copilot-instructions.md'), GENERIC_TP_RULES_MD);
      }
    } else if (ide === 'cursor') {
      await writeText(path.join('.cursor', 'mcp.json'), mcpJsonContent);
      await writeText(
        path.join('.cursor', 'rules', 'targetprocess-readonly.mdc'),
        `---\ndescription: Reglas Targetprocess Read-Only MCP\nalwaysApply: false\n---\n\n${GENERIC_TP_RULES_MD}`
      );
    } else if (ide === 'claude-code') {
      await writeText('.mcp.json', mcpJsonContent);
      if (mode === 'generic') {
        await writeText('CLAUDE.md', GENERIC_TP_RULES_MD);
      }
    } else if (ide === 'windsurf') {
      await writeText(path.join('.windsurf', 'mcp.json'), mcpJsonContent);
      if (mode === 'generic') {
        await writeText('.windsurfrules', GENERIC_TP_RULES_MD);
      }
    } else if (ide === 'antigravity' && mode === 'generic') {
      await writeText(
        path.join('.agents', 'skills', 'targetprocess-readonly', 'SKILL.md'),
        `---\nname: targetprocess-readonly\ndescription: Consulta de solo lectura de Targetprocess vía MCP\n---\n\n${GENERIC_TP_RULES_MD}`
      );
    }

    return { ide, mode, filesWritten };
  }

  public async syncToDirectory(targetBaseDir: string): Promise<SkillsSyncResult> {
    const targetRoot = path.join(targetBaseDir, '.agents', 'skills');
    const written: TpSkillSlug[] = [];
    const unchanged: TpSkillSlug[] = [];
    const missingTemplates: TpSkillSlug[] = [];

    for (const slug of TP_SKILL_SLUGS) {
      const templatePath = path.join(this.templatesRoot, slug, 'SKILL.md');
      let templateContent: string;
      try {
        templateContent = await fs.readFile(templatePath, 'utf8');
      } catch {
        missingTemplates.push(slug);
        continue;
      }

      const destDir = path.join(targetRoot, slug);
      const destFile = path.join(destDir, 'SKILL.md');

      let existingContent: string | undefined;
      try {
        existingContent = await fs.readFile(destFile, 'utf8');
      } catch {
        existingContent = undefined;
      }

      if (existingContent === templateContent) {
        unchanged.push(slug);
        continue;
      }

      await fs.mkdir(destDir, { recursive: true });
      await fs.writeFile(destFile, templateContent, 'utf8');
      written.push(slug);
    }

    return {
      targetRoot,
      written,
      unchanged,
      missingTemplates
    };
  }
}
