# Tasks

## 1. Blindaje HTTP Read-Only y Conversión HTML → Markdown

- [x] 1.1 Agregar `TpReadOnlyViolationError` en `src/domain/errors.ts` y la whitelist explícita `ALLOWED_HTTP_METHODS = new Set(['GET'])` con `assertReadOnlyHttpMethod()` en `src/client/HttpTransport.ts`, cubiertos con pruebas unitarias en `test/client/HttpTransport.test.ts` verificando rechazo de `POST`/`PUT`/`PATCH`/`DELETE`.
- [x] 1.2 Implementar `src/domain/htmlToMarkdown.ts` (`htmlToMarkdown()` y `formatEntityDetailAsMarkdown()` sin dependencias de `vscode`) con sanitización XSS previa y pruebas en `test/domain/htmlToMarkdown.test.ts`; agregar botón `Copiar Markdown` en `src/views/detailHtmlBuilder.ts` y `src/views/TpDetailWebviewPanel.ts`.

## 2. Cliente Backlog/Resolución de Entidad y MCP Server Read-Only

- [x] 2.1 Extender `src/client/TargetprocessClient.ts` con `resolveEntityKindById()` y `searchBacklog()` (100% `GET` con filtros parentizados) y pruebas unitarias en `test/client/TargetprocessClient.test.ts`.
- [x] 2.2 Instalar `@modelcontextprotocol/sdk`, `zod`, `esbuild` y `@vscode/vsce` en `package.json`; implementar `src/mcp/readOnlyTools.ts` y `src/mcp/server.ts` registrando únicamente las 4 tools (`tp_get_assignments`, `tp_get_entity_detail`, `tp_get_tree`, `tp_search_backlog`) con anotaciones `{ readOnlyHint: true, destructiveHint: false, idempotentHint: true }`, credenciales solo desde `process.env` en memoria y errores sanitizados; agregar pruebas unitarias en `test/mcp/readOnlyTools.test.ts`.

## 3. 5 Skills `/tp-*`, Auto-Provisioning y Auto-Registro MCP

- [x] 3.1 Crear las 5 plantillas de Skills en kebab-case (`resources/skills/tp-audita/SKILL.md`, `tp-analiza/SKILL.md`, `tp-spec/SKILL.md`, `tp-drift/SKILL.md`, `tp-resumen/SKILL.md`) con instrucciones de orquestación entre las 4 tools MCP Read-Only y Git/OpenSpec local.
- [x] 3.2 Implementar `src/skills/SkillsProvisioner.ts` (sincronización automática e idempotente hacia `.agents/skills/tp-*/SKILL.md`) y `src/mcp/McpServerRegistrar.ts` (`vscode.lm.registerMcpServerDefinitionProvider` inyectando `TP_API_KEY` y `TP_BASE_URL` en memoria desde `SecretAuthService` sin escribir tokens en disco); conectar ambos en `src/extension.ts` junto al comando manual `TP: Instalar / Actualizar Skills y MCP` (`package.json`) y pruebas en `test/skills/SkillsProvisioner.test.ts` y `test/mcp/McpServerRegistrar.test.ts`.

## 4. Empaquetado Privado `.vsix` y Verificación Integral

- [x] 4.1 Configurar scripts `bundle:mcp`, `build:all`, `package:vsix` en `package.json` y crear `.vscodeignore` excluyendo archivos de desarrollo/tests; ejecutar `npm run typecheck`, `npm run build:all`, `npm test`, `npm run package:vsix` y auditoría estática confirmando `0` mutaciones HTTP, `0` tools MCP de escritura, `0` secretos en disco y `.vsix` generado correctamente.

## Workflow follow-up

- Validar instalación local del `.vsix` generado (`code --install-extension ...` o desde Extension Development Host), probar `/tp-audita`, `/tp-analiza`, `/tp-spec`, `/tp-drift` y `/tp-resumen`, y archivar el cambio (`openspec archive`).
