# Design: Fase 4 — Inteligencia SDD sobre Lectura (`04-sdd-intelligence-readonly`)

## Context

La Fase 3 estableció el transporte `GET` con whitelist runtime (`HttpTransport.ts`), la conversión sanitizada HTML → Markdown (`htmlToMarkdown.ts`), el MCP Server Read-Only con exactamente 4 tools (`readOnlyTools.ts`), las 5 Skills `/tp-*` y el empaquetado `.vsix` privado. La Fase 4 añade la capa de **Inteligencia SDD pura** en `src/domain/` (100% libre de dependencias de `vscode` y de mutaciones HTTP) y refuerza las Skills `/tp-analiza`, `/tp-spec` y `/tp-drift`.

## Arquitectura y Flujo de Datos

```mermaid
flowchart LR
  TP["Targetprocess REST API v1<br/>(Solo GET)"] --> CLI["TargetprocessClient<br/>(incl. Attachments metadata GET)"]
  CLI --> DETAIL["TpActivityDetail + Hierarchy"]
  WS["Workspace Local<br/>(openspec/ + git log/diff)"]

  DETAIL --> EXT["sddRuleExtractor.ts<br/>(Reglas implícitas, ambigüedades,<br/>flags BD, roles, concurrencia)"]
  WS --> EXT

  DETAIL --> GEN["sddSpecGenerator.ts<br/>(proposal, design, spec,<br/>tasks, test-cases)"]
  EXT --> GEN

  DETAIL --> DRIFT["sddDriftDetector.ts<br/>(TP vs openspec/ vs Git)"]
  WS --> DRIFT

  EXT --> SK1["Skill /tp-analiza"]
  GEN --> SK2["Skill /tp-spec"]
  DRIFT --> SK3["Skill /tp-drift"]
```

## Contratos por Módulo

### 1. Metadatos de Adjuntos Solo Lectura (`src/domain/viewModels.ts` y `src/client/TargetprocessClient.ts`)
- Se agrega `TpAttachmentRef` (`{ id: number; name: string; mimeType?: string; createDate?: string }`) y el campo opcional `attachments?: readonly TpAttachmentRef[]` en `TpActivityDetail`.
- En `TargetprocessClient.getActivityDetail()` se incluye `Attachments[Id,Name,MimeType,Date]` dentro de la consulta `GET` (con fallback seguro si Targetprocess responde HTTP 400). Nunca se descargan archivos binarios arbitrarios ni se hacen escrituras.
- `formatEntityDetailAsMarkdown()` agrega la sección `## Adjuntos referenciados` cuando `detail.attachments` tiene elementos.

### 2. Extractor de Reglas Implícitas y Ambigüedades (`src/domain/sddRuleExtractor.ts`)
- Módulo puro sin imports de `vscode`.
- Entrada `RuleExtractionInput`:
  - `detail: TpActivityDetail`
  - `parentDetail?: TpActivityDetail`
  - `workspaceHints?: readonly string[]` (opcional: rutas/símbolos detectados en el repo local)
- Salida `SddAnalysisReport`:
  - `entityId`, `entityKind`, `title`, `slug`
  - `implicitRules`: reglas detectadas en comentarios (no presentes en la descripción principal), referencias a flags/columnas técnicas (`/[A-Z][A-Z0-9_]{3,}/`), catálogos o reglas condicionales (`debe`, `obligatorio`, `solo si`, `máximo`, `límite`).
  - `ambiguities`: términos vagos (`adecuado`, `según corresponda`, `etc.`, `rápido`, `opcional` sin default), ausencia de descripción o contradicciones entre descripción y comentarios recientes.
  - `technicalSignals`: `dbFieldsOrFlags`, `rolesAndPermissions` (`auditor`, `gestor`, `admin`, `permiso`, `rol`), `concurrencyAndLocks` (`bloqueo`, `desbloquear`, `concurrencia`, `folio`, `estado`, `rechazo`), `attachments` y `dependencies`.
  - `openQuestions`: preguntas accionables para PO/QA + `assumptions`.
- `formatAnalysisReportAsMarkdown(report: SddAnalysisReport): string`: genera el reporte en Markdown estructurado listo para `/tp-analiza`.

### 3. Generador Estructurado de Artefactos OpenSpec y Test Cases (`src/domain/sddSpecGenerator.ts`)
- Módulo puro sin imports de `vscode`.
- `toKebabSlug(id: number, title: string): string`: normaliza acentos/caracteres especiales y produce `<id>-<slug-kebab-case>` acotado a 64 caracteres.
- `generateOpenSpecBundle(input: GenerateOpenSpecInput): GeneratedOpenSpecBundle`:
  - Recibe `detail`, `analysisReport`, `domainName` (kebab-case) y opcionalmente `repoContext`.
  - Produce el paquete estructurado de 5 archivos en memoria:
    - `changeName`: `<id>-<slug-kebab-case>`
    - `files`:
      - `proposal.md`
      - `design.md`
      - `specs/<domainName>/spec.md` (con `## Purpose`, `## ADDED Requirements`, `### Requirement:` y `#### Scenario:` con `GIVEN`/`WHEN`/`THEN`)
      - `tasks.md` (checkboxes `- [ ]` trazables a `relatedTasks` o criterios extraídos)
      - `test-cases/test-cases.md` (tabla + fichas cubriendo explícitamente **Positivos**, **Negativos**, **Permisos / Roles**, **Valores Límite / Borde** y **Regresión**, cada caso con columna `Trazabilidad TP (#ID / Criterio)`).
  - Sanitiza cualquier entrada pasando por `sanitizeErrorMessage` / `htmlToMarkdown` para evitar scripts o fuga de tokens.

### 4. Detector de Drift (`src/domain/sddDriftDetector.ts`)
- Módulo puro sin imports de `vscode`.
- Entrada `DriftDetectionInput`:
  - `tpItems`: lista de actividades/detalles de TP (`id`, `kind`, `title`, `canonicalStage`, `modifyDate`, `latestCommentDate`, `relatedTaskCount`).
  - `localSpecs`: lista de specs locales (`changeName`, `referencedEntityIds`, `lastModifiedIso`, `declaredTasksCount`).
  - `gitCommits`: lista de commits recientes (`hash`, `dateIso`, `message`, `filesChanged`).
- Reglas deterministas de detección:
  - **Comentario o modificación en TP posterior al spec local** (`latestCommentDate > spec.lastModifiedIso` o `modifyDate > spec.lastModifiedIso`) → alerta `TP_UPDATED_AFTER_SPEC` (`Desincronizado`).
  - **Ítem en `En progreso` / `En pruebas` / `Preliberacion a QA` sin spec local ni commits con `#ID`** → alerta `MISSING_LOCAL_TRACEABILITY` (`Riesgo de drift`).
  - **Commits recientes que modifican código referenciando `#ID` mientras TP sigue en `Abierto`/`Planeado`** → alerta `CODE_AHEAD_OF_TP_STAGE` (`Riesgo de drift`).
  - **Cambio de cantidad de tareas hijas en TP respecto a las declaradas en el spec** → alerta `TASK_SCOPE_CHANGED` (`Desincronizado`).
- Salida `DriftReport` con semáforo por ítem (`Sincronizado`, `Riesgo de drift`, `Desincronizado`), lista de hallazgos y `recommendedActions` concretas (solo acciones locales o manuales, cero mutaciones en TP), más `formatDriftReportAsMarkdown(report)`.

### 5. Refuerzo de Skills `/tp-analiza`, `/tp-spec` y `/tp-drift` (`resources/skills/`)
- Se enriquecen los 3 archivos `SKILL.md` para exigir las secciones exactas y trazables definidas en los motores de Fase 4 (incluyendo categorías de reglas implícitas/flags/roles/concurrencia en `/tp-analiza`, matriz de 5 categorías de casos de prueba en `/tp-spec`, y tabla de semáforo + acciones de alineación en `/tp-drift`).
- Al estar sincronizadas por `SkillsProvisioner`, cualquier workspace recibirá automáticamente las plantillas actualizadas al activar la extensión o ejecutar `TP: Instalar / Actualizar Skills y MCP`.

## Risks / Trade-offs

- **[Heurísticas de extracción en texto libre español/inglés]** → Mitigación: usar patrones explícitos y conservadores (flags en `UPPER_SNAKE_CASE`, palabras clave de roles/permisos/bloqueos, contraste descripción vs comentarios) y etiquetar siempre los supuestos abiertos para validación humana.
- **[Compatibilidad de `Attachments[...]` en Targetprocess v1]** → Mitigación: consulta `GET` con fallback automático al `include` sin `Attachments` si la instancia devuelve HTTP 400.
