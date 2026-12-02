# Casos de Prueba — Fase 4: Inteligencia SDD sobre Lectura (`04-sdd-intelligence-readonly`)

## Matriz Resumen

| ID | Categoría | Componente | Objetivo |
| --- | --- | --- | --- |
| TC-01 | Positivo | `sddRuleExtractor` | Detectar reglas implícitas en comentarios, flags de BD, roles/permisos, bloqueos y adjuntos |
| TC-02 | Borde / Negativo | `sddRuleExtractor` | Manejar entidad sin descripción ni comentarios reportando hueco funcional crítico sin lanzar error |
| TC-03 | Positivo | `sddSpecGenerator` | Generar los 5 artefactos OpenSpec (`proposal`, `design`, `spec`, `tasks`, `test-cases`) trazables a `#ID` |
| TC-04 | Seguridad / Negativo | `sddSpecGenerator` | Sanitizar HTML malicioso (`<script>`) y redactar patrones `access_token=` en artefactos generados |
| TC-05 | Positivo | `sddDriftDetector` | Detectar `Desincronizado` cuando hay comentarios/modificaciones en TP posteriores al spec local |
| TC-06 | Positivo | `sddDriftDetector` | Clasificar `Sincronizado` cuando TP, spec local y commits recientes están alineados |
| TC-07 | Borde | `sddDriftDetector` | Detectar `Riesgo de drift` cuando hay commits locales para un `#ID` que sigue en etapa `Abierto` en TP |
| TC-08 | Seguridad / Regresión | Integración completa | Verificar flujo extremo a extremo (TP mock `GET` → Extractor → Generador → Drift) con `0` mutaciones HTTP y `4` tools MCP |

---

## Detalle de Casos de Prueba

### TC-01: Extracción de reglas implícitas, flags de BD, roles y adjuntos
- **Precondición**: `TpActivityDetail` de `#142236` con descripción base, comentario que menciona `EDIT_AMNT_FLAG = 2`, rol `Auditoría`, bloqueo de registro y un adjunto `matriz_estados.xlsx`.
- **Pasos**: Ejecutar `extractSddRulesAndAmbiguities({ detail })` y `formatAnalysisReportAsMarkdown(report)`.
- **Resultado esperado**:
  - `report.technicalSignals.dbFieldsOrFlags` contiene `EDIT_AMNT_FLAG`.
  - `report.technicalSignals.rolesAndPermissions` detecta `Auditoría`.
  - `report.technicalSignals.concurrencyAndLocks` detecta `bloqueo`.
  - `report.technicalSignals.attachments` incluye `matriz_estados.xlsx`.
  - `report.implicitRules.length > 0` y `report.openQuestions.length > 0`.

### TC-02: Entidad vacía (sin descripción ni comentarios)
- **Precondición**: `TpActivityDetail` con `hasDescription: false`, `comments: []`, `relatedTasks: []`.
- **Pasos**: Ejecutar `extractSddRulesAndAmbiguities({ detail })`.
- **Resultado esperado**:
  - No lanza excepción.
  - `report.ambiguities` incluye una alerta explícita de descripción ausente y genera preguntas abiertas mínimas.

### TC-03: Generación estructurada de los 5 artefactos OpenSpec y matriz de Test Cases
- **Precondición**: `TpActivityDetail` de Feature `#142218` con 2 `relatedTasks` y su `SddAnalysisReport`.
- **Pasos**: Ejecutar `generateOpenSpecBundle({ detail, analysis, domainName: 'validacion-auditoria' })`.
- **Resultado esperado**:
  - `changeName` sigue kebab-case estricto (`142218-...`).
  - Existen las 5 claves de archivo: `proposal.md`, `design.md`, `specs/validacion-auditoria/spec.md`, `tasks.md` y `test-cases/test-cases.md`.
  - `specs/validacion-auditoria/spec.md` contiene `## Purpose`, `## ADDED Requirements`, `### Requirement:` y `#### Scenario:` con `GIVEN`/`WHEN`/`THEN`.
  - `test-cases/test-cases.md` contiene escenarios **Positivos**, **Negativos**, **Permisos / Roles**, **Límite / Borde** y **Regresión** referenciando `#142218`.

### TC-04: Sanitización y no exposición de secretos en artefactos generados
- **Precondición**: Descripción con `<script>alert(1)</script>` y comentario con `https://ptxit.tpondemand.com/api/v1/Tasks?access_token=secreto123`.
- **Pasos**: Ejecutar `generateOpenSpecBundle(...)` pasando `secretsToRedact: ['secreto123']`.
- **Resultado esperado**:
  - Ninguno de los 5 archivos generados contiene `<script>`, `alert(1)` ni `secreto123`.

### TC-05: Detección de drift por comentarios posteriores en Targetprocess
- **Precondición**: Spec local `142234-rechazo` modificado el `2026-11-20T10:00:00Z`; TP `#142234` tiene comentario del `2026-11-26T15:00:00Z`.
- **Pasos**: Ejecutar `detectSddDrift({ tpItems, localSpecs, gitCommits })`.
- **Resultado esperado**:
  - Ítem `#142234` clasificado como `Desincronizado` con código `TP_UPDATED_AFTER_SPEC` y recomendación concreta de actualizar spec y `test-cases/test-cases.md`.

### TC-06: Ítem sincronizado sin falsas alertas
- **Precondición**: TP `#142234` en `En progreso` sin comentarios posteriores al spec local y con commit reciente que menciona `#142234`.
- **Pasos**: Ejecutar `detectSddDrift(...)`.
- **Resultado esperado**:
  - Ítem `#142234` clasificado como `Sincronizado` con `alerts: []`.

### TC-07: Código adelantado frente a etapa en Targetprocess
- **Precondición**: TP `#142235` en etapa `Abierto`, pero existen commits recientes mencionando `#142235`.
- **Pasos**: Ejecutar `detectSddDrift(...)`.
- **Resultado esperado**:
  - Ítem `#142235` clasificado como `Riesgo de drift` con código `CODE_AHEAD_OF_TP_STAGE` y recomendación manual (sin escribir en TP).

### TC-08: Integración de pipeline SDD y garantía Cero Escrituras
- **Precondición**: `TargetprocessClient` con `HttpTransport` mockeado que registra cada llamada HTTP + `registerReadOnlyMcpTools`.
- **Pasos**: Ejecutar flujo `getActivityDetail` → `extractSddRulesAndAmbiguities` → `generateOpenSpecBundle` → `detectSddDrift` y verificar `ALLOWED_MCP_TOOL_NAMES`.
- **Resultado esperado**:
  - Todas las llamadas HTTP usan exclusivamente `GET`.
  - El servidor MCP conserva exactamente las 4 tools read-only y ninguna tool de escritura.
