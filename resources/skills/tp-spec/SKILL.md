---
name: tp-spec
description: Extrae el contexto jerárquico de una entidad (#ID) desde Targetprocess vía MCP Read-Only para alimentar OpenSpec y generar los 5 artefactos estándar (proposal, design, spec, tasks y matriz completa test-cases/test-cases.md) en openspec/changes/<id>-<slug-kebab-case>/.
---

# Skill: `/tp-spec #ID`

## Objetivo
Transformar una entidad de Targetprocess (`#ID`), su jerarquía padre/hija y su triaje de reglas implícitas en un cambio completo y validado de **OpenSpec**, sin modificar código de producción en esta fase.

## Reglas de Seguridad (Cero Escrituras)
- Usa exclusivamente las tools de solo lectura del MCP Server `targetprocess-readonly` (`tp_get_entity_detail`, `tp_get_tree`).
- Genera **únicamente artefactos de planeación OpenSpec** en el workspace local; no edites código fuente ni mutes Targetprocess.

## Procedimiento
1. Extrae el `#ID` numérico, consulta `tp_get_entity_detail({ id: <ID> })` (incluyendo descripción, comentarios, tareas hijas y adjuntos referenciados), consulta la entidad padre si existe y ejecuta `tp_get_tree()` para capturar el contexto jerárquico.
2. Deriva el identificador en kebab-case estricto: `<id>-<slug-kebab-case>`.
3. Crea el cambio con `openspec new change "<id>-<slug-kebab-case>"` (verificando previamente que exista la raíz `openspec/`).
4. Genera los **5 artefactos obligatorios** en `openspec/changes/<id>-<slug-kebab-case>/` en español con trazabilidad explícita a `#ID`:
   - `proposal.md`: contexto, objetivo, alcance, garantías de seguridad y referencias reales a `#ID` / URLs de TP.
   - `design.md`: arquitectura, flujo de datos, reglas implícitas/flags/roles aterrizados al repositorio local y riesgos.
   - `specs/<dominio>/spec.md`: `## Purpose`, `## ADDED Requirements`, `### Requirement:` (RFC 2119) y `#### Scenario:` (`GIVEN / WHEN / THEN`).
   - `tasks.md`: desglose de tareas técnicas trazables a las tareas hijas y criterios de TP.
   - `test-cases/test-cases.md`: matriz estructurada cubriendo obligatoriamente las 5 categorías (**Positivos**, **Negativos**, **Permisos / Roles**, **Valores Límite / Borde** y **Regresión**) con columna de trazabilidad a `#ID` y criterios de TP.
5. Ejecuta `openspec validate "<id>-<slug-kebab-case>" --strict` y presenta el resumen con enlaces clicables esperando aprobación antes de `/openspec-apply-change`.
