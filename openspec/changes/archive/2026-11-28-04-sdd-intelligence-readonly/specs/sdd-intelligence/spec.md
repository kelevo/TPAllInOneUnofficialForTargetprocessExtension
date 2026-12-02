# Spec Delta: Fase 4 — Inteligencia SDD sobre Lectura

## Purpose

Define el contrato de comportamiento y seguridad para los motores de Inteligencia SDD en modo estrictamente solo lectura (`GET`): extractor de reglas implícitas y ambigüedades, generador estructurado de artefactos OpenSpec y matriz de casos de prueba (`test-cases/test-cases.md`), detector de drift entre Targetprocess, specs locales y commits de Git, y formato estructurado de las Skills `/tp-analiza`, `/tp-spec` y `/tp-drift`.

## ADDED Requirements

### Requirement: Extractor de reglas implícitas, ambigüedades y casos de borde
El sistema MUST analizar en modo puro (sin dependencias de `vscode` ni mutaciones) la descripción, comentarios, metadatos de adjuntos referenciados, tareas hijas y jerarquía padre de una entidad de Targetprocess para identificar reglas implícitas, ambigüedades, contradicciones, flags/campos técnicos, validaciones de roles/permisos, concurrencia/bloqueos y dependencias, emitiendo un reporte estructurado con preguntas y supuestos abiertos.

#### Scenario: Detección de reglas implícitas en comentarios y campos técnicos
- **GIVEN** una entidad de Targetprocess cuya descripción principal es breve pero sus comentarios mencionan un flag técnico (ej. `EDIT_AMNT_FLAG = 2`), una restricción de rol (`Auditoría`) y un adjunto referenciado
- **WHEN** se ejecuta el extractor de reglas implícitas y ambigüedades
- **THEN** el reporte clasifica explícitamente la regla proveniente de comentarios, lista el flag/campo técnico y la validación de rol/permiso detectada, referencia el adjunto y genera preguntas abiertas para validar antes de cerrar el spec

#### Scenario: Entidad sin descripción ni comentarios
- **GIVEN** una entidad de Targetprocess sin descripción registrada y sin comentarios
- **WHEN** se ejecuta el extractor de reglas implícitas y ambigüedades
- **THEN** el extractor reporta un hueco funcional crítico (`Descripción ausente`) y formula preguntas mínimas de definición sin lanzar excepciones

### Requirement: Generación estructurada de artefactos OpenSpec y matriz de Test Cases
El sistema MUST generar a partir del detalle de Targetprocess y del análisis previo los 5 artefactos estructurados en formato OpenSpec para `openspec/changes/<id>-<slug-kebab-case>/`: `proposal.md`, `design.md`, `specs/<dominio>/spec.md` (con escenarios `GIVEN / WHEN / THEN`), `tasks.md` y `test-cases/test-cases.md` cubriendo escenarios positivos, negativos, permisos/roles, valores límite/borde y regresión con trazabilidad a los `#ID` de Targetprocess.

#### Scenario: Generación completa de artefactos OpenSpec desde una entidad de Targetprocess
- **GIVEN** una User Story o Feature `#142233` con descripción, tareas hijas y hallazgos de análisis SDD
- **WHEN** se invoca el generador estructurado de artefactos OpenSpec
- **THEN** produce un slug en kebab-case (`142233-<slug>`) y los 5 documentos (`proposal.md`, `design.md`, `specs/<dominio>/spec.md`, `tasks.md` y `test-cases/test-cases.md`) referenciando el `#ID` real
- **AND** `test-cases/test-cases.md` incluye secciones explícitas de casos positivos, negativos, permisos/roles, límite/borde y regresión trazables a cada criterio

#### Scenario: Sanitización de entradas peligrosas en artefactos generados
- **GIVEN** la entidad de Targetprocess contiene HTML con `<script>` o texto con patrones sensibles tipo `access_token=...`
- **WHEN** se generan los artefactos OpenSpec y casos de prueba
- **THEN** el contenido generado está libre de etiquetas ejecutables y jamás expone tokens ni credenciales

### Requirement: Detector de drift entre Targetprocess, specs locales y commits Git
El sistema MUST comparar el estado actual, fecha de modificación (`modifyDate`), comentarios recientes y tareas de Targetprocess (obtenidos vía `GET`) contra la fecha y contenido de los specs locales en `openspec/` y el historial de commits/diff de Git, clasificando cada ítem (`Sincronizado`, `Riesgo de drift`, `Desincronizado`) y proponiendo acciones concretas de alineación sin realizar escrituras en Targetprocess.

#### Scenario: Detección de comentario posterior en Targetprocess respecto al spec local
- **GIVEN** un spec local en `openspec/` cuya última actualización fue anterior a un nuevo comentario registrado en Targetprocess para el mismo `#ID`
- **WHEN** se ejecuta el detector de drift
- **THEN** clasifica el ítem como `Desincronizado` (o `Riesgo de drift`), indica explícitamente la existencia de comentarios posteriores en Targetprocess y sugiere actualizar el spec y `test-cases/test-cases.md`

#### Scenario: Ítem alineado entre Targetprocess, spec local y commits recientes
- **GIVEN** una actividad en `En progreso` en Targetprocess con spec local actualizado y commits recientes que referencian su `#ID` sin comentarios nuevos posteriores
- **WHEN** se ejecuta el detector de drift
- **THEN** clasifica el ítem como `Sincronizado` y no genera falsas alertas

### Requirement: Refuerzo de Skills `/tp-analiza`, `/tp-spec` y `/tp-drift` y garantía estricta Cero Escrituras
Las Skills `/tp-analiza`, `/tp-spec` y `/tp-drift` MUST producir salidas estructuradas, trazables y accionables orquestando exclusivamente las tools de lectura del MCP Server, y todo el sistema MUST mantener la garantía inquebrantable de cero mutaciones HTTP (`GET` únicamente) y cero secretos en disco.

#### Scenario: Garantía de cero mutaciones durante todo el flujo SDD de Fase 4
- **GIVEN** se ejecutan el extractor de ambigüedades, el generador OpenSpec/test-cases, el detector de drift y la consulta de metadatos de adjuntos
- **WHEN** el sistema interactúa con Targetprocess y el transporte HTTP
- **THEN** se ejecutan exclusivamente peticiones HTTP `GET`, no existe ninguna tool MCP de escritura y `API_KEY` permanece aislado en `vscode.SecretStorage`
