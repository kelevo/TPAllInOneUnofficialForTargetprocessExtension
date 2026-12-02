# Casos de Prueba — Fase 3: MCP Server Read-Only, Skills `/tp-*` y Empaquetado `.vsix`

## TC-01: Whitelist HTTP en tiempo de ejecución (`HttpTransport`)
- **Precondición**: Instancia de `FetchHttpTransport` y función `assertReadOnlyHttpMethod`.
- **Pasos**:
  1. Invocar `assertReadOnlyHttpMethod('GET')`.
  2. Invocar `assertReadOnlyHttpMethod('POST')`, `'PUT'`, `'PATCH'` y `'DELETE'`.
- **Resultado esperado**:
  - `'GET'` retorna `'GET'` sin error.
  - Cualquier otro método lanza `TpReadOnlyViolationError` sin ejecutar llamadas de red ni exponer secretos.

## TC-02: Catálogo estricto de 4 tools MCP y anotaciones Read-Only
- **Precondición**: Servidor MCP creado con `createReadOnlyMcpTools()`.
- **Pasos**:
  1. Listar todas las tools registradas en el servidor MCP.
  2. Inspeccionar el nombre y las anotaciones de cada tool.
- **Resultado esperado**:
  - Existen exactamente 4 tools: `tp_get_assignments`, `tp_get_entity_detail`, `tp_get_tree` y `tp_search_backlog`.
  - Todas declaran `readOnlyHint: true`, `destructiveHint: false` e `idempotentHint: true`.
  - No existe ninguna tool con nombres o acciones de mutación (`create`, `update`, `delete`, `post`, `put`).

## TC-03: Inyección de credenciales en memoria y sanitización de errores en MCP
- **Precondición**: `TP_API_KEY="secreto-super-confidencial"` y `TP_BASE_URL="https://ptxit.tpondemand.com"` en memoria; mock de `HttpTransport` que devuelve HTTP 500 incluyendo `access_token=secreto-super-confidencial`.
- **Pasos**:
  1. Invocar `tp_get_entity_detail` con `{ id: 142234 }`.
  2. Invocar `tp_get_assignments` cuando `TP_API_KEY` está vacío o `TP_BASE_URL` usa `http://`.
- **Resultado esperado**:
  - En el paso 1, la respuesta MCP marca error sanitizado (`[REDACTED]`) y jamás contiene `secreto-super-confidencial`.
  - En el paso 2, rechaza la solicitud en español antes de efectuar ninguna llamada HTTP.

## TC-04: Conversión sanitizada HTML → Markdown
- **Precondición**: Descripción HTML de Targetprocess con `<h2>Criterios</h2><ul><li>Regla 1</li></ul><script>alert(1)</script><a href="javascript:evil()">x</a><a href="https://ptxit.tpondemand.com/entity/1">Link</a>`.
- **Pasos**:
  1. Ejecutar `htmlToMarkdown(html)`.
  2. Ejecutar `formatEntityDetailAsMarkdown(detail)`.
- **Resultado esperado**:
  - La salida contiene `## Criterios`, `- Regla 1` y `[Link](https://ptxit.tpondemand.com/entity/1)`.
  - No contiene `<script>`, `alert(1)` ni `javascript:`.

## TC-05: Auto-registro en memoria del MCP Server sin secretos en disco
- **Precondición**: `SecretAuthService` con credenciales guardadas en `SecretStorage` y mock de `vscode.lm.registerMcpServerDefinitionProvider`.
- **Pasos**:
  1. Invocar `provideMcpServerDefinitions()` autenticado.
  2. Cerrar sesión (`clearCredentials`) e invocar nuevamente `provideMcpServerDefinitions()`.
- **Resultado esperado**:
  - Paso 1 devuelve 1 definición stdio apuntando a `dist/mcp-server.js` con `env.TP_API_KEY` y `env.TP_BASE_URL` en memoria, sin crear archivos `.json` ni `.env`.
  - Paso 2 devuelve `[]` y dispara el evento de cambio de definiciones.

## TC-06: Sincronización automática e idempotente de las 5 Skills `/tp-*`
- **Precondición**: Directorio temporal de workspace vacío y carpeta `resources/skills/` con las 5 plantillas.
- **Pasos**:
  1. Ejecutar `SkillsProvisioner.syncToWorkspace(tempDir)`.
  2. Ejecutar nuevamente `SkillsProvisioner.syncToWorkspace(tempDir)` sin cambios.
- **Resultado esperado**:
  - Paso 1 crea los 5 archivos `.agents/skills/tp-audita/SKILL.md`, `tp-analiza/SKILL.md`, `tp-spec/SKILL.md`, `tp-drift/SKILL.md` y `tp-resumen/SKILL.md` y reporta `5` escritos.
  - Paso 2 reporta `0` escritos (`5` sin cambios), demostrando idempotencia.
  - Ningún archivo contiene `TP_API_KEY` ni tokens.

## TC-07: Empaquetado privado `.vsix` todo en uno
- **Precondición**: Repositorio compilado (`npm run build:all`).
- **Pasos**:
  1. Ejecutar `npm run package:vsix`.
  2. Inspeccionar el contenido del `.vsix` generado.
- **Resultado esperado**:
  - El `.vsix` se genera sin errores e incluye `out/extension.js`, `dist/mcp-server.js`, `resources/LogoTP.svg`, `resources/icons/` y los 5 `resources/skills/tp-*/SKILL.md`, excluyendo `test/` y `openspec/`.
