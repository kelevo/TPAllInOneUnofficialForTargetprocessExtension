# Design: Fase 3 — Puente SDD (MCP Server Read-Only + Skills `/tp-*` + `.vsix` Privado)

## Context

La extensión ya cuenta con una arquitectura limpia en capas (`src/domain/`, `src/auth/`, `src/client/`, `src/export/`, `src/views/`, `src/extension.ts`) donde `src/domain/` y `src/client/` no importan `vscode`. Esta arquitectura permite reutilizar directamente `TargetprocessClient`, `FetchHttpTransport`, `hierarchyBuilder`, `htmlSanitizer` y `errorSanitizer` dentro del nuevo servidor MCP Node.js (`dist/mcp-server.js`) sin duplicar lógica de negocio ni reglas de seguridad.

## Arquitectura General

```mermaid
flowchart LR
  subgraph IDE["VS Code / Antigravity IDE"]
    EXT["extension.ts<br/>(Composition Root)"]
    SEC["SecretAuthService<br/>(vscode.SecretStorage)"]
    REG["McpServerRegistrar<br/>(vscode.lm.registerMcpServerDefinitionProvider)"]
    PROV["SkillsProvisioner<br/>(.agents/skills/tp-*/SKILL.md)"]
    AGENT["Agente IA + Skills /tp-*"]
  end

  subgraph MCP["Proceso Hijo MCP (dist/mcp-server.js, stdio)"]
    SRV["McpServer (@modelcontextprotocol/sdk)"]
    TOOLS["4 Tools Read-Only<br/>tp_get_assignments | tp_get_entity_detail<br/>tp_get_tree | tp_search_backlog"]
    MD["htmlToMarkdown.ts"]
    CLI["TargetprocessClient (GET)"]
    HTTP["FetchHttpTransport<br/>(Whitelist: SOLO GET)"]
  end

  EXT --> SEC
  EXT --> REG
  EXT --> PROV
  REG -. "env en memoria:<br/>TP_API_KEY, TP_BASE_URL" .-> SRV
  AGENT --> SRV
  SRV --> TOOLS --> CLI --> HTTP
  TOOLS --> MD
  HTTP -- "HTTPS GET únicamente" --> TP["Targetprocess REST API v1"]
```

## Contratos y Diseño por Componente

### 1. Blindaje HTTP en Tiempo de Ejecución (`src/client/HttpTransport.ts` y `src/domain/errors.ts`)
- Se agrega `TpReadOnlyViolationError` en `src/domain/errors.ts`.
- Se agrega la constante `ALLOWED_HTTP_METHODS: ReadonlySet<string> = new Set(['GET'])` y la función exportada `assertReadOnlyHttpMethod(method: string): 'GET'` en `src/client/HttpTransport.ts`.
- Tanto `FetchHttpTransport.get()` como `FetchHttpTransport.getBinary()` invocan `assertReadOnlyHttpMethod('GET')` antes de llamar a `fetch(...)`, y si un test o consumidor llama `assertReadOnlyHttpMethod('POST' | 'PUT' | 'PATCH' | 'DELETE')`, lanza `TpReadOnlyViolationError`.

### 2. Conversión Sanitizada HTML → Markdown (`src/domain/htmlToMarkdown.ts`)
- Función pura `htmlToMarkdown(rawHtml: string | null | undefined): string` (sin dependencias de `vscode`):
  1. Invoca `sanitizeHtml(rawHtml)` para eliminar `<script>`, `<iframe>`, `<style>`, `on*` y `javascript:`.
  2. Convierte bloques semánticos a Markdown limpio:
     - `<h1>`..`<h6>` → `# `..`###### `
     - `<p>`, `<div>` → párrafos separados por `\n\n`
     - `<br>` → `\n`
     - `<ul><li>` / `<ol><li>` → `- ` / `1. `
     - `<strong>`/`<b>` → `**...**`, `<em>`/`<i>` → `*...*`
     - `<code>` → `` `...` ``, `<pre>` → bloques ` ``` `
     - `<a href="https://...">texto</a>` → `[texto](https://...)`
     - Decodifica entidades HTML comunes (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`, `&nbsp;`) y normaliza saltos de línea excesivos.
- Función pura `formatEntityDetailAsMarkdown(detail: TpActivityDetail): string`: genera un documento Markdown estructurado (encabezado `# #ID Título`, tabla de metadatos, descripción en Markdown, lista de `Tasks relacionadas` si es Feature y sección de `Comentarios` con autor/fecha en Markdown). Se reutiliza en `tp_get_entity_detail` y en el botón **`Copiar Markdown`** del panel de detalle (`detailHtmlBuilder.ts` + `TpDetailWebviewPanel.ts`).

### 3. Búsqueda de Backlog en `TargetprocessClient` (`src/client/TargetprocessClient.ts`)
- Nuevo método de solo lectura `searchBacklog(instanceUrl, apiKey, options)`:
  - `options`: `{ query?: string; entityTypes?: readonly TpActivityKind[]; projectId?: number; stage?: string; limit?: number }`.
  - Ejecuta `GET` sobre los endpoints solicitados (`/api/v1/UserStories`, `/api/v1/Tasks`, `/api/v1/Bugs`, `/api/v1/Features`) con filtros `where` parentizados (regla confirmada en TP v1) y aplica filtrado local por texto/etapa canónica si es necesario, limitando resultados (`default 25`, `max 50`).
- Nuevo método auxiliar `resolveEntityKindById(instanceUrl, apiKey, entityId)`: permite a `tp_get_entity_detail` aceptar solo `id` (o `id` + `kind` opcional), consultando `GET /api/v1/Assignables?where=(Id eq <id>)&include=[Id,EntityType[Name]]` para resolver si es `Feature`, `UserStory`, `Task` o `Bug` antes de llamar a `getActivityDetail()`.

### 4. MCP Server Read-Only (`src/mcp/readOnlyTools.ts` y `src/mcp/server.ts`)
- Usa `@modelcontextprotocol/sdk` (`McpServer` + `StdioServerTransport`) y `zod` para validación de esquemas de entrada.
- **Credenciales en memoria**: lee `process.env.TP_API_KEY` y `process.env.TP_BASE_URL` en tiempo de ejecución; valida con `validateHttpsInstanceUrl()` y `validateApiKey()`. Jamás escribe en disco ni imprime tokens en `stdout`/`stderr`.
- **Registro estricto de 4 tools** (todas con `annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true }`):
  1. `tp_get_assignments`: parámetros opcionales `{ kinds?, stage?, projectName?, limit? }`. Devuelve Markdown + JSON resumido de asignaciones del usuario autenticado.
  2. `tp_get_entity_detail`: parámetros `{ id: number, kind?: 'Feature' | 'UserStory' | 'Task' | 'Bug' }`. Devuelve el documento Markdown completo generado por `formatEntityDetailAsMarkdown()` (incluyendo descripción, tasks relacionadas y comentarios).
  3. `tp_get_tree`: parámetros opcionales `{ search? }`. Devuelve el árbol jerárquico `Proyecto → Feature → User Story → Task / Bug` en formato Markdown indentado.
  4. `tp_search_backlog`: parámetros `{ query?: string, kinds?: ('Feature'|'UserStory'|'Task'|'Bug')[], projectId?: number, stage?: string, limit?: number }`. Devuelve coincidencias del backlog en Markdown estructurado.
- **Compilación autocontenida**: `esbuild src/mcp/server.ts --bundle --platform=node --target=node20 --format=cjs --outfile=dist/mcp-server.js`.

### 5. Auto-Registro en Memoria (`src/mcp/McpServerRegistrar.ts`)
- Implementa un proveedor compatible con `vscode.lm.registerMcpServerDefinitionProvider('tp-readonly-mcp', provider)` (verificando `typeof vscode.lm?.registerMcpServerDefinitionProvider === 'function'` para degradar limpiamente si el host tiene una versión anterior de VS Code):
  - `provideMcpServerDefinitions()`: si `authService.getCredentials()` devuelve credenciales válidas, retorna `[new vscode.McpStdioServerDefinition('Targetprocess (Read-Only)', process.execPath, [mcpServerPath], { TP_BASE_URL: credentials.instanceUrl, TP_API_KEY: credentials.apiKey })]` (usando `'node'` o el runtime resuelto de forma segura). Si no hay credenciales, retorna `[]`.
  - Expone `notifyCredentialsChanged()` (dispara `onDidChangeMcpServerDefinitions`) invocado al guardar credenciales o cerrar sesión en `extension.ts`.
  - **Cero escritura de tokens en disco**: el token solo viaja en memoria a `env` del proceso hijo.

### 6. 5 Skills `/tp-*` y `SkillsProvisioner` (`resources/skills/` y `src/skills/SkillsProvisioner.ts`)
- Directorio de plantillas en el paquete de la extensión:
  - `resources/skills/tp-audita/SKILL.md`
  - `resources/skills/tp-analiza/SKILL.md`
  - `resources/skills/tp-spec/SKILL.md`
  - `resources/skills/tp-drift/SKILL.md`
  - `resources/skills/tp-resumen/SKILL.md`
- Cada `SKILL.md` sigue el formato estándar de frontmatter YAML (`name`, `description`) y define:
  - Qué tools MCP de solo lectura invocar (`tp_get_entity_detail`, `tp_get_assignments`, `tp_get_tree`, `tp_search_backlog`).
  - Qué comandos Git/OpenSpec locales cruzar (`git diff`, `git log`, lectura de `openspec/`).
  - Formato exacto de salida en español y recordatorio explícito de que Targetprocess es **100% solo lectura** (borradores listos para copiar y pegar, cero mutaciones).
- `SkillsProvisioner` (`src/skills/SkillsProvisioner.ts`):
  - Lee las 5 plantillas desde `<extensionPath>/resources/skills/tp-*/SKILL.md`.
  - Las sincroniza hacia `<workspaceRoot>/.agents/skills/tp-*/SKILL.md` comparando contenido byte a byte (si ya es idéntico, omite la escritura → 100% idempotente).
  - Se ejecuta silenciosamente al activar la extensión (cuando hay workspace abierto) y manualmente mediante el comando **`TP: Instalar / Actualizar Skills y MCP`** (`tpExtension.installSkillsAndMcp`), que también ofrece sincronizar al directorio global (`~/.agents/skills/`) si no hay workspace abierto o el usuario lo elige, y dispara `mcpRegistrar.notifyCredentialsChanged()`.

### 7. Distribución Privada `.vsix` (`package.json` y `.vscodeignore`)
- Scripts en `package.json`:
  - `"bundle:mcp": "esbuild src/mcp/server.ts --bundle --platform=node --target=node20 --format=cjs --outfile=dist/mcp-server.js"`
  - `"build:all": "npm run compile && npm run bundle:mcp"`
  - `"package:vsix": "npm run build:all && vsce package"`
- `.vscodeignore`: excluye `src/**`, `test/**`, `openspec/**`, `tsconfig.json`, `vitest.config.ts`, `*.vsix`, `resources/plantilla para reporte mensual.xlsx`, manteniendo `out/**`, `dist/mcp-server.js`, `resources/LogoTP.svg`, `resources/icons/**`, `resources/skills/**` y `node_modules/exceljs/**` (o empaquetando la extensión limpia).

## Risks / Trade-offs

- **[Compatibilidad de `vscode.lm.registerMcpServerDefinitionProvider` en versiones de VS Code / Antigravity]** → Mitigación: detección en runtime (`typeof (vscode as any).lm?.registerMcpServerDefinitionProvider === 'function'`); si el host aún no expone esa API, se registra un mensaje informativo sanitizado en `OutputChannel` sin fallar la activación de la extensión, mientras `dist/mcp-server.js` y las Skills siguen disponibles.
- **[Dependencias de runtime en el `.vsix` (`exceljs` + `dist/mcp-server.js`)]** → Mitigación: `dist/mcp-server.js` va completamente empaquetado con `esbuild` (cero `node_modules` requeridos para el servidor MCP), y `vsce package` empaqueta las dependencias de producción (`exceljs`) limpiamente excluyendo `devDependencies`.
- **[Fugas accidentales de `TP_API_KEY` en `stderr` o respuestas MCP]** → Mitigación: envolver cada handler de tool MCP en `try/catch` pasando todo error por `sanitizeErrorMessage(error, [apiKey])` antes de devolver `isError: true`.
