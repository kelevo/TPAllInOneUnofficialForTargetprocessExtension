# Changelog

Todos los cambios relevantes de **TP All in one - Unofficial for Targetprocess extension** se documentan en este archivo.

## [0.1.0] - 2026-12-02

### Agregado
- **Sidebar integral en el Activity Bar** con pestañas `Tiempos`, `Asignaciones`, `Notificaciones` y `Dashboard`, además de accesos rápidos en cabecera para **Bienvenida**, **Árbol completo**, **Pruebas QA** y **Configuración**.
- **Árbol jerárquico en Asignaciones**: agrupación anidada `Proyecto > Features > User Stories > Tasks / Bugs` (iniciando contraída por defecto) con filtros por Proyecto, Equipo, Usuario, texto libre y etapa.
- **Hoja de Tiempos semanal y modal `Add Time`**:
  - Vista diaria por defecto en el Sidebar y tabla semanal completa en el editor.
  - Descuento automático de `Remain (hours)` al capturar `Spent (hours)`.
  - Conservación de actividades en estado *Terminado* con horas registradas dentro de la semana visible.
  - Indicador permanente `TP actualizado hasta DD/MM/AAAA` en la barra de estado.
- **Reporte mensual Excel (`.xlsx`)**:
  - Plano cartesiano verde/gris con días `1..31`, sábados considerados días laborables (solo domingos inhábiles).
  - Ordenamiento cronológico por día laborado.
  - Celdas combinadas y centradas automáticamente por Proyecto y por ID de Historia de Usuario (`#ID`).
- **Módulo de Pruebas QA (`Mis Test Plans`)**:
  - Test Plans creados por el usuario agrupados por proyecto (contraídos por defecto), con contadores reales de `Passed`, `Failed`, `Blocked` y `Not Run`, testers asignados y comentarios.
  - Vista completa de cada **Test Case** en pestaña del editor con tabla `Step | Expected result` e imágenes sanitizadas.
- **Notificaciones inteligentes (Sidebar + Nativas del IDE)**:
  - Globo numérico en el Activity Bar y notificaciones nativas en VS Code / Antigravity deduplicadas por ID.
  - Alertas filtradas a tus asignaciones: recordatorio diario a las 17:00 hrs (lunes a sábado), Pruebas QA, Tasks con 0h restantes, User Stories y Features listas para cerrar.
- **Dashboard temático**: gráficas SVG con los colores del tema activo (horas semanales, día pico, horas por día, top actividades, horas por Feature/Proyecto, métricas QA y avance por estado).
- **Detalle de entidad, Campos personalizados e IA (`✨ Generate`)**:
  - Visualización de `Custom fields`, edición directa de `Comentarios Estatus` y `Objetivo`, y cambio manual de estado (`EntityState`).
  - Generador de comentarios ejecutivos no técnicos (`✨ Generate`) basado en título, comentarios previos y `git log` local.
- **Servidor MCP Read-Only (100% `GET`) + Instalador Multi-IDE**:
  - 4 herramientas MCP (`tp_get_assignments`, `tp_get_tree`, `tp_get_entity_detail`, `tp_search_backlog`).
  - Soporte de instalación para Antigravity IDE, VS Code + GitHub Copilot, Cursor, Claude Code y Windsurf (con 5 Skills OpenSpec `/tp-*` o reglas portables).
- **Pantalla de Bienvenida interactiva** con tour de capacidades y accesos rápidos.

### Seguridad
- Almacenamiento exclusivo de `API_KEY` en `vscode.SecretStorage` (cero secretos en disco, configuraciones MCP o logs).
- Aislamiento estricto `GET`-only en `HttpTransport`, `TargetprocessClient` y servidor MCP.
- CSP estricta con `nonce` y sanitización de HTML en todos los Webviews.
