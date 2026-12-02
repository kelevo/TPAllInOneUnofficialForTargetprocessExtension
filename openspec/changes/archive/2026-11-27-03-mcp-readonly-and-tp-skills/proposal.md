# Proposal: Fase 3 — Puente SDD Inmediato (Exportación Markdown + MCP Server Read-Only + Skills `/tp-*` + Distribución Privada `.vsix`)

## Why

Tras completar las Fases 1 y 2 (conexión segura con `SecretStorage`, árbol jerárquico, vistas/filtros por etapas, detalle con tasks/comentarios y hoja de tiempos con exportación Excel), el equipo necesita cerrar la brecha entre **Targetprocess** y el flujo **Spec-Driven Development (SDD)** dentro de VS Code / Antigravity IDE sin requerir instalaciones manuales ni exponer credenciales en disco.

Hoy los desarrolladores deben copiar manualmente descripciones HTML, tareas y comentarios desde Targetprocess para alimentar a los agentes de IA y a OpenSpec, lo que introduce fricción, pérdida de contexto y riesgo de desincronización (*scope drift*). Al integrar un **MCP Server estrictamente Read-Only (`GET`)** embebido en el mismo paquete privado **`.vsix`**, un conversor determinista **HTML → Markdown**, las **5 Skills `/tp-*`** auto-provisionadas y el **auto-registro en memoria del MCP Server**, cada integrante del equipo obtiene un puente SDD llave en mano con solo instalar el `.vsix` e ingresar su API Key en `SecretStorage`.

## What Changes

1. **Blindaje Cero Escrituras en Transporte HTTP y MCP Server (`Read-Only Strict`)**:
   - Se incorpora una **whitelist explícita en tiempo de ejecución** en `src/client/HttpTransport.ts` que permite únicamente el método HTTP `GET` y rechaza con `TpReadOnlyViolationError` cualquier intento de `POST`, `PUT`, `PATCH` o `DELETE`.
   - Se implementa un **MCP Server local (`stdio`)** en `src/mcp/` (compilado a `dist/mcp-server.js`) con **exactamente 4 tools de solo lectura**:
     - `tp_get_assignments`
     - `tp_get_entity_detail`
     - `tp_get_tree`
     - `tp_search_backlog`
   - Todas las tools incluyen anotaciones MCP estándar: `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`.
   - Credenciales (`TP_API_KEY`, `TP_BASE_URL`) inyectadas exclusivamente en memoria mediante variables de entorno del proceso hijo; prohibido persistir tokens en archivos `.json`, `.env` o disco.
   - Conversión y sanitización automática **HTML → Markdown estructurado** (`src/domain/htmlToMarkdown.ts`) para las respuestas MCP y para un botón **`Exportar / Copiar Markdown`** en el panel de detalle.

2. **Definición y Auto-Provisioning de las 5 Skills `/tp-*` en kebab-case**:
   - Se crean 5 plantillas de Skills en `resources/skills/tp-*/SKILL.md` (kebab-case estricto) que orquestan las 4 tools MCP Read-Only con Git y OpenSpec local:
     - `/tp-audita #ID` (`tp-audita`): compara commit/`git diff` actual contra criterios de aceptación, tareas y comentarios de TP; emite veredicto (`Cumple`, `Parcial`, `Faltante`) y borrador listo para copiar/pegar.
     - `/tp-analiza #ID` (`tp-analiza`): pre-spec y triaje de ambigüedades (reglas implícitas, flags/campos de BD, huecos funcionales) antes de codificar.
     - `/tp-spec #ID` (`tp-spec`): extrae contexto jerárquico desde TP para generar artefactos OpenSpec en `openspec/changes/<id>-<slug-kebab-case>/` (`proposal.md`, `design.md`, `specs/<dominio>/spec.md`, `tasks.md` y `test-cases/test-cases.md`).
     - `/tp-drift` (`tp-drift`): cruza ítems en progreso/QA contra specs locales y commits para alertar desincronizaciones de alcance.
     - `/tp-resumen` (`tp-resumen`): cruza commits diarios con tareas activas y genera sugerencia de imputación de horas (solo lectura).
   - Se implementa `SkillsProvisioner` para sincronizar de forma automática e idempotente las 5 skills en `.agents/skills/tp-*/SKILL.md` al activar la extensión y bajo demanda mediante el comando **`TP: Instalar / Actualizar Skills y MCP`**.

3. **Distribución Privada (`.vsix`) y Auto-Registro en Memoria del MCP Server**:
   - Se configura el empaquetado privado en `.vsix` (`@vscode/vsce`, `.vscodeignore`, `esbuild` para `dist/mcp-server.js`) sin publicación al Marketplace público, incluyendo la extensión, `dist/mcp-server.js` y `resources/skills/tp-*/SKILL.md`.
   - Se implementa `McpServerRegistrar` usando `vscode.lm.registerMcpServerDefinitionProvider` (con degradación segura si el host no expone la API), inyectando `TP_API_KEY` y `TP_BASE_URL` en memoria desde `SecretAuthService` (`vscode.SecretStorage`) sin escribir secretos en disco.

## Capabilities

### New Capabilities

- `mcp`: Define el contrato del MCP Server estrictamente solo lectura (`GET`), sus 4 tools con anotaciones MCP, la whitelist runtime de `HttpTransport`, la conversión sanitizada HTML → Markdown, las 5 Skills `/tp-*` en kebab-case, el auto-registro en memoria del MCP Server, la sincronización idempotente de skills y el empaquetado privado `.vsix`.

### Modified Capabilities

_(Ninguna — las capacidades existentes del Sidebar y Detail Panel se mantienen compatibles; la nueva capacidad `mcp` agrupa de forma cohesiva todo el Puente SDD de Fase 3.)_

## Garantías de Seguridad

- **Cero escrituras (`GET` estricto)**: Doble barrera de seguridad — `HttpTransport` bloquea en runtime cualquier verbo distinto de `GET`, y el MCP Server expone exclusivamente 4 tools con `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`.
- **Cero secretos en disco**: `TP_API_KEY` proviene únicamente de `vscode.SecretStorage` y se pasa en memoria al proceso MCP mediante `env`; jamás se escribe en `.env`, `mcp.json`, `settings.json`, logs ni en las Skills.
- **Sanitización integral**: Toda salida HTML de Targetprocess se sanitiza antes de convertirse a Markdown y todo error HTTP/red pasa por `sanitizeErrorMessage` antes de llegar al cliente MCP o al `OutputChannel`.
- **HTTPS estricto**: `TP_BASE_URL` se valida con `validateHttpsInstanceUrl()` antes de cualquier llamada.

## Fuera de alcance (Non-goals)

- Tools MCP de mutación (crear comentarios, actualizar estados, registrar horas vía `POST`/`PUT`/`DELETE`).
- Publicación de la extensión en el Visual Studio Marketplace público o Open VSX público.
- Ejecución automática de cambios en Targetprocess desde las Skills `/tp-*` (todos los borradores son para revisión y copiado manual por el desarrollador).

## Impact

- **Dependencias**: `@modelcontextprotocol/sdk` (runtime MCP stdio), `esbuild` y `@vscode/vsce` (devDependencies para bundle de `dist/mcp-server.js` y empaquetado `.vsix`).
- **Dominio (`src/domain/`)**: `htmlToMarkdown.ts` (conversor puro HTML → Markdown sanitizado) y `TpReadOnlyViolationError` en `errors.ts`.
- **Cliente (`src/client/`)**: Whitelist runtime `GET` en `HttpTransport.ts` y método `searchBacklog()` en `TargetprocessClient.ts`.
- **MCP (`src/mcp/`)**: `readOnlyTools.ts`, `server.ts` (compilado a `dist/mcp-server.js`) y `McpServerRegistrar.ts`.
- **Skills y Empaquetado (`resources/skills/`, `src/skills/`, `package.json`, `.vscodeignore`)**: 5 archivos `SKILL.md`, `SkillsProvisioner.ts`, comando `TP: Instalar / Actualizar Skills y MCP` y scripts `bundle:mcp` / `package:vsix`.
