# Proposal: Fase 4 — Inteligencia SDD sobre Lectura (`04-sdd-intelligence-readonly`)

## Why

Con la Fase 3 completada (MCP Server Read-Only con 4 tools `GET`, conversor HTML → Markdown, 5 Skills `/tp-*`, puente local para Antigravity IDE y empaquetado `.vsix` privado), el equipo ya puede consultar Targetprocess directamente desde el IDE. Sin embargo, el análisis de ambigüedades, la generación de especificaciones OpenSpec con matrices de casos de prueba y la detección de desfase (*drift*) entre Targetprocess, `openspec/` y Git todavía dependen de prompts manuales sin una capa determinista de dominio que estandarice hallazgos, trazabilidad y veredictos.

La **Fase 4: Inteligencia SDD sobre Lectura** introduce motores puros de análisis en `src/domain/` (desacoplados de `vscode` y 100% libres de mutaciones) y refuerza las Skills `/tp-analiza`, `/tp-spec` y `/tp-drift` para convertir la información de solo lectura de Targetprocess en reportes estructurados, artefactos OpenSpec trazables y alertas accionables de *drift*.

## What Changes

1. **Extractor de Reglas Implícitas y Ambigüedades (`src/domain/sddRuleExtractor.ts`)**:
   - Analiza descripciones sanitizadas, comentarios (detectando reglas nuevas o contradicciones), metadatos de adjuntos referenciados, tareas hijas y jerarquía padre (`Proyecto` → `Feature` → `User Story` → `Task/Bug`), cruzables con el contexto local del workspace.
   - Clasifica automáticamente hallazgos en categorías explícitas:
     - **Reglas implícitas** (comentarios que agregan condiciones, flags/campos de BD en mayúsculas/snake_case, catálogos).
     - **Ambigüedades y contradicciones** (términos vagos, condiciones sin definir, discrepancias entre descripción y comentarios).
     - **Casos de borde, roles/permisos, concurrencia/bloqueos y dependencias** no declaradas.
   - Emite un reporte estructurado en Markdown con preguntas abiertas y supuestos explícitos antes de cerrar el spec.

2. **Generador Estructurado de Specs y Test Cases en formato OpenSpec (`src/domain/sddSpecGenerator.ts`)**:
   - Genera y enriquece los 5 artefactos estándar para `openspec/changes/<id>-<slug-kebab-case>/`:
     - `proposal.md` (contexto, objetivo, alcance, garantías solo lectura y referencias reales a `#ID` de TP).
     - `design.md` (arquitectura, flujo de datos, reglas de negocio y decisiones aterrizadas al repositorio).
     - `specs/<dominio>/spec.md` (requisitos RFC 2119 y escenarios `GIVEN / WHEN / THEN`).
     - `tasks.md` (desglose técnico trazable a tareas hijas y criterios de TP).
     - `test-cases/test-cases.md` (matriz trazable a `#ID` y criterios cubriendo escenarios **positivos, negativos, permisos/roles, valores límite/borde y regresión**).

3. **Detector de Drift entre Targetprocess, Specs Locales y Código/Commits (`src/domain/sddDriftDetector.ts`)**:
   - Compara el estado actual, `modifyDate`, comentarios posteriores a la última actualización del spec local y tareas hijas en Targetprocess contra los specs locales en `openspec/` y el historial de commits/diff de Git.
   - Clasifica el nivel de desfase (`Sincronizado`, `Riesgo de drift`, `Desincronizado`), detalla las causas concretas (comentarios posteriores en TP, cambio de etapa no reflejado, ausencia de commits o cambios en código fuera de alcance) y propone acciones de alineación manuales sin ejecutar escrituras en Targetprocess.

4. **Refuerzo de Skills `/tp-analiza`, `/tp-spec` y `/tp-drift` + Metadatos de Adjuntos (`GET`) + Suite Vitest**:
   - Se extiende `TargetprocessClient.getActivityDetail()` únicamente vía `GET` para incluir metadatos de adjuntos referenciados (`Attachments[Id,Name,MimeType,Date]`, sin descargar binarios arbitrarios ni mutar nada).
   - Se actualizan `resources/skills/tp-analiza/SKILL.md`, `resources/skills/tp-spec/SKILL.md` y `resources/skills/tp-drift/SKILL.md` con plantillas estructuradas, trazables y consistentes.
   - Se agregan pruebas unitarias y de integración en Vitest validando los 3 motores SDD, los casos borde y la garantía inquebrantable de **cero mutaciones HTTP**.

## Capabilities

### New Capabilities

- `sdd-intelligence`: Define el contrato del extractor de reglas implícitas y ambigüedades, el generador estructurado de artefactos OpenSpec con `test-cases/test-cases.md`, el detector de drift entre TP/specs/Git y el refuerzo de las Skills `/tp-analiza`, `/tp-spec` y `/tp-drift` en estricto modo solo lectura (`GET`).

### Modified Capabilities

_(Ninguna — se mantienen intactas las 11 especificaciones existentes, incluyendo el blindaje `mcp` de Fase 3.)_

## Garantías de Seguridad (Regla Inquebrantable Cero Escrituras)

- **100% solo lectura (`GET` únicamente)**: El servidor MCP conserva exclusivamente sus 4 tools `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true` y `HttpTransport` mantiene su whitelist estricta `ALLOWED_HTTP_METHODS = new Set(['GET'])`. Prohibido añadir `POST`/`PUT`/`PATCH`/`DELETE`.
- **Aislamiento de credenciales**: `TP_API_KEY` permanece únicamente en `vscode.SecretStorage` y se inyecta en memoria; jamás se escribe en archivos `.json`, `.env`, artefactos generados ni logs.
- **Sanitización y redacción**: Todo contenido HTML de Targetprocess pasa por `sanitizeTpHtml` / `htmlToMarkdown` antes del análisis SDD y todo error pasa por `sanitizeErrorMessage`.

## Fuera de alcance (Non-goals)

- Escritura automática de comentarios, cambios de estado o creación de tareas en Targetprocess.
- Descarga o ejecución automática de archivos adjuntos binarios desde Targetprocess (solo lectura de metadatos de adjuntos vía `GET`).
- Auto-commits o push automático a Git desde el detector de drift.

## Impact

- **Dominio (`src/domain/`)**: `sddRuleExtractor.ts`, `sddSpecGenerator.ts`, `sddDriftDetector.ts` y campo opcional `attachments` en `TpActivityDetail` (`viewModels.ts`), sin imports de `vscode`.
- **Cliente (`src/client/`)**: Lectura opcional de metadatos `Attachments[Id,Name,MimeType,Date]` vía `GET` en `TargetprocessClient.ts` (con fallback seguro ante HTTP 400).
- **Skills (`resources/skills/`)**: Plantillas reforzadas para `tp-analiza/SKILL.md`, `tp-spec/SKILL.md` y `tp-drift/SKILL.md`.
- **Pruebas (`test/domain/`, `test/integration/`)**: Cobertura unitaria y de integración con Vitest para extractor, generador OpenSpec/test-cases, detector de drift y garantía de cero mutaciones.
