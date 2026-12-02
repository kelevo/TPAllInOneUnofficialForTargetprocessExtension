---
name: tp-drift
description: Detecta desfase (drift) cruzando estado, fechas de modificación y comentarios recientes en Targetprocess vía MCP Read-Only frente a los specs locales en openspec/ y los commits/diff de Git, proponiendo acciones concretas de alineación sin mutar TP.
---

# Skill: `/tp-drift`

## Objetivo
Detectar y reportar desincronizaciones (*scope drift*) entre Targetprocess (`En progreso`, `En pruebas`, `Preliberacion a QA`, comentarios y fechas de modificación), los specs locales en `openspec/` y el historial real de commits/diff en Git.

## Reglas de Seguridad (Cero Escrituras)
- Usa exclusivamente las tools de lectura del MCP Server `targetprocess-readonly` (`tp_get_assignments`, `tp_get_entity_detail`).
- **Nunca** realices escrituras en Targetprocess ni commits automáticos en Git; entrega recomendaciones concretas para acción manual o local.

## Procedimiento
1. Invoca `tp_get_assignments()` para obtener las actividades asignadas activas y consulta `tp_get_entity_detail` en los ítems prioritarios en progreso/QA para verificar `modifyDate`, comentarios recientes y tareas hijas.
2. Inspecciona `openspec/changes/` (fechas de modificación, `#ID` referenciados y tareas declaradas) y ejecuta `git status` + `git log -n 25 --date=iso --pretty=format:"%h|%ad|%s"`.
3. Evalúa explícitamente estas 4 señales de desfase por cada `#ID`:
   - **`TP_UPDATED_AFTER_SPEC`**: comentarios o modificaciones en TP posteriores al spec local.
   - **`TASK_SCOPE_CHANGED`**: diferencias entre tareas hijas en TP y las declaradas en `tasks.md`.
   - **`MISSING_LOCAL_TRACEABILITY`**: ítem activo en TP sin spec local ni commits con `#ID`.
   - **`CODE_AHEAD_OF_TP_STAGE`**: commits locales para `#ID` mientras TP sigue en `Abierto`/`Planeado`.
4. Entrega el reporte en español con:
   - Tabla semáforo: `ID | Tipo | Etapa TP | Spec local | Commits | Semáforo (Sincronizado / Riesgo de drift / Desincronizado)`.
   - Detalle de hallazgos y **acciones concretas de alineación** (actualizar spec/`test-cases.md`, ajustar código o actualizar etapa manualmente en TP Web).
