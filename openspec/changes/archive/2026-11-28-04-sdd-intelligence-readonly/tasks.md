# Tasks

## 1. Metadatos de Adjuntos (Solo GET) y Extractor de Reglas Implícitas / Ambigüedades

- [x] 1.1 Agregar `TpAttachmentRef` y `attachments` opcional en `src/domain/viewModels.ts`, consultar `Attachments[Id,Name,MimeType,Date]` vía `GET` (con fallback HTTP 400) en `src/client/TargetprocessClient.ts`, y reflejar adjuntos referenciados en `src/domain/htmlToMarkdown.ts`.
- [x] 1.2 Implementar `src/domain/sddRuleExtractor.ts` (extractor puro de reglas implícitas, flags/campos técnicos, roles/permisos, concurrencia/bloqueos, ambigüedades, adjuntos y preguntas abiertas + `formatAnalysisReportAsMarkdown()`) sin dependencias de `vscode`, con pruebas unitarias en `test/domain/sddRuleExtractor.test.ts`.

## 2. Generador Estructurado de Artefactos OpenSpec y Matriz de Test Cases

- [x] 2.1 Implementar `src/domain/sddSpecGenerator.ts` (`toKebabSlug()` y `generateOpenSpecBundle()` generando `proposal.md`, `design.md`, `specs/<dominio>/spec.md`, `tasks.md` y `test-cases/test-cases.md` con casos positivos, negativos, permisos/roles, límite/borde y regresión trazables a `#ID` de TP) sin dependencias de `vscode`, con pruebas unitarias en `test/domain/sddSpecGenerator.test.ts`.

## 3. Detector de Drift y Refuerzo de Skills `/tp-*`

- [x] 3.1 Implementar `src/domain/sddDriftDetector.ts` (`detectSddDrift()` y `formatDriftReportAsMarkdown()` cruzando estado/fechas/comentarios de TP contra specs locales y commits de Git, con semáforo y acciones concretas sin mutar TP) con pruebas unitarias en `test/domain/sddDriftDetector.test.ts`.
- [x] 3.2 Reforzar `resources/skills/tp-analiza/SKILL.md`, `resources/skills/tp-spec/SKILL.md` y `resources/skills/tp-drift/SKILL.md` para alinearlos con los formatos estructurados, trazables y accionables de Fase 4; agregar prueba de integración en `test/integration/sddIntelligencePipeline.test.ts` validando el flujo completo (extracción → generación OpenSpec/test-cases → detección de drift) y la garantía de cero mutaciones HTTP.

## 4. Verificación Integral y Empaquetado `.vsix`

- [x] 4.1 Ejecutar `npm run typecheck`, `npm run build:all`, suite completa `npm test`, `npm run package:vsix` y auditoría estática confirmando `0` mutaciones HTTP (`POST`/`PUT`/`PATCH`/`DELETE`), `0` tools MCP de escritura, `0` imports de `vscode` en `src/domain/`, `src/client/` y `src/export/`, y `0` secretos en disco.

## Workflow follow-up

- Probar en Antigravity IDE las Skills reforzadas (`/tp-analiza #ID`, `/tp-spec #ID`, `/tp-drift`) sobre un proyecto real y archivar el cambio (`openspec archive`) una vez validado.
