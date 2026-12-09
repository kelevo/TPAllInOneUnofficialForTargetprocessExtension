---
name: tp-resumen
description: Resume la actividad diaria comparando los commits locales realizados con las tareas activas de Targetprocess vía MCP Read-Only y genera una sugerencia de imputación de horas lista para revisión.
---

# Skill: `/tp-resumen`

## Objetivo
Generar un resumen ejecutivo de la jornada diaria cruzando los commits y cambios locales en Git con las tareas asignadas en Targetprocess, proponiendo una distribución sugerida de horas (sin registrar ni mutar horas en Targetprocess).

## Reglas de Seguridad
- Usa exclusivamente las tools de lectura del MCP Server `targetprocess-readonly` (`tp_get_assignments`, `tp_get_tree`).
- **Nunca** envíes horas ni ejecutes escrituras hacia Targetprocess; la sugerencia es únicamente informativa.
- Si el servidor MCP `targetprocess-readonly` no aparece disponible en la sesión, indica al usuario ejecutar **Engrane → Verificar / Reparar servidor MCP** en la extensión y luego **Opciones (`...`) → MCP Servers → Refresh**.

## Procedimiento
1. Ejecuta `git log --since="midnight" --stat --no-merges` (y `git status --short` para trabajo en curso aún sin commit) en el workspace local.
2. Invoca `tp_get_assignments({ kinds: ["Task", "Bug", "UserStory"] })` para obtener las actividades asignadas del usuario autenticado.
3. Relaciona los commits y archivos modificados del día con los `#ID` de Targetprocess correspondientes.
4. Presenta un resumen diario en español con:
   - **Actividad realizada hoy** (agrupada por `#ID` y proyecto).
   - **Tabla sugerida de imputación de horas**: `#ID | Tipo | Actividad | Horas sugeridas | Notas / Avance`.
   - **Pendientes o bloqueos** para el siguiente día (listo para standup o reporte diario).
