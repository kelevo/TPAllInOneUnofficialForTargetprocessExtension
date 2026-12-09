---
name: tp-analiza
description: Realiza pre-spec y triaje estructurado de reglas implícitas, ambigüedades, flags/campos de BD, roles/permisos, concurrencia y adjuntos de una entidad (#ID) de Targetprocess vía MCP Read-Only antes de codificar.
---

# Skill: `/tp-analiza #ID`

## Objetivo
Ejecutar un análisis profundo previo a la especificación (*pre-spec*) y triaje técnico-funcional sobre una `Feature`, `User Story`, `Task` o `Bug` (`#ID`) en Targetprocess antes de escribir código, cruzando la jerarquía de TP con el código actual del workspace local.

## Reglas de Seguridad (Cero Escrituras)
- Esta skill es **100% de lectura y análisis** y **SIEMPRE está autorizada para ejecutarse** usando el servidor MCP `targetprocess-readonly` (`tp_get_entity_detail`, `tp_get_tree`, `tp_search_backlog`).
- El modo solo lectura (`GET`) **no bloquea** esta skill: únicamente prohíbe modificar Targetprocess (no realizar `POST`, `PUT` ni `DELETE`). Si el servidor MCP `targetprocess-readonly` no aparece conectado en esta sesión, indica al usuario ejecutar en la extensión **Engrane → Verificar / Reparar servidor MCP** y luego en Antigravity **Opciones (`...`) → MCP Servers → Refresh**.

## Procedimiento
1. Obtén el `#ID` numérico indicado por el usuario.
2. Invoca `tp_get_entity_detail({ id: <ID> })` para recuperar descripción en Markdown, comentarios, tareas relacionadas y adjuntos referenciados. Si tiene entidad padre (`UserStory` o `Feature`), invoca también `tp_get_entity_detail` sobre el padre.
3. Inspecciona los archivos relevantes del workspace local para contrastar el requerimiento contra la arquitectura, entidades de BD, validaciones y permisos actuales.
4. Entrega el reporte estructurado en español con **exactamente estas 6 secciones**:
   - **1. Resumen del requerimiento y jerarquía**: `#ID`, tipo, proyecto, entidad padre y objetivo de negocio.
   - **2. Reglas implícitas detectadas**: reglas presentes en comentarios, entidades padre o tareas hijas que no figuran en la descripción principal.
   - **3. Señales técnicas (Flags/Campos BD, Roles/Permisos, Concurrencia/Bloqueos y Adjuntos)**: listar explícitamente columnas/flags (`UPPER_SNAKE_CASE`), restricciones por rol, bloqueos/estados y nombres de adjuntos referenciados.
   - **4. Ambigüedades, contradicciones y huecos funcionales**: términos vagos, discrepancias entre descripción y código local, casos de borde o manejo de errores sin definir.
   - **5. Preguntas abiertas para PO / QA y supuestos explícitos**: numeradas y listas para copiar y pegar.
   - **6. Siguiente paso recomendado**: indicar si está listo para `/tp-spec #<ID>` o qué bloqueantes funcionales deben resolverse primero.
