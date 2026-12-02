---
name: tp-audita
description: Audita el último commit o diff de la rama actual contra los criterios de aceptación, tareas y comentarios de una entidad (#ID) en Targetprocess vía MCP Read-Only, entregando un veredicto por criterio (Cumple, Parcial, Faltante) y un borrador listo para copiar y pegar.
---

# Skill: `/tp-audita #ID`

## Objetivo
Comparar los cambios locales en Git (último commit o `git diff` de la rama actual) contra los criterios de aceptación, descripción, tareas relacionadas y comentarios de la entidad `#ID` en Targetprocess, en modo **100% solo lectura**.

## Reglas de Seguridad
- Utiliza exclusivamente las tools de lectura del MCP Server `targetprocess-readonly` (`tp_get_entity_detail`, `tp_get_tree`).
- **Nunca** intentes modificar, comentar ni cambiar estados en Targetprocess; entrega un borrador listo para copiar y pegar manualmente.

## Procedimiento
1. Extrae el `#ID` numérico proporcionado por el usuario (si no lo proporcionó, pregunta cuál `#ID` auditar).
2. Invoca `tp_get_entity_detail` con `{ id: <ID> }` para obtener título, etapa, proyecto, descripción en Markdown, tareas relacionadas y comentarios.
3. Inspecciona los cambios locales en Git usando `git status`, `git diff` (si hay cambios sin commitear) y `git show --stat` / `git diff HEAD~1..HEAD` para el último commit de la rama actual.
4. Descompón la descripción y comentarios de Targetprocess en una lista numerada de **criterios de aceptación y reglas funcionales**.
5. Evalúa cada criterio contra el código real del diff asignando exactamente uno de estos veredictos:
   - **Cumple**: implementado y verificable en el diff.
   - **Parcial**: implementado parcialmente o faltan validaciones/pruebas.
   - **Faltante**: no se observa cobertura en el diff actual.
6. Entrega el reporte en español con:
   - Tabla resumen: `Criterio | Veredicto (Cumple / Parcial / Faltante) | Evidencia en código / Observación`.
   - Lista de riesgos o brechas detectadas.
   - Bloque `Borrador de comentario para Targetprocess` formateado y listo para copiar y pegar.
