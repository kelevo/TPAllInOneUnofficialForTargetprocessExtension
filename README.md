# TP All in one - Unofficial for Targetprocess extension

Extensión integral de **Targetprocess** para **VS Code** y **Antigravity IDE** que unifica visualización jerárquica, gestión diaria de tiempos, reportes mensuales en Excel, seguimiento de pruebas QA, notificaciones inteligentes, dashboard temático, generación asistida de comentarios con IA y un puente **MCP Read-Only + Skills `/tp-*`** para flujos Spec-Driven Development (OpenSpec).

---

## Características principales

### 1. Árbol completo y Asignaciones jerárquicas
- **Árbol completo** (ícono de árbol en la cabecera del Sidebar): navega `Proyecto → Features → User Stories → Tasks / Bugs` con buscador instantáneo y botón **Colapsar / Expandir todo**.
- **Asignaciones en árbol**: agrupa tus actividades en jerarquía `Proyecto > Features (con Bugs/Tasks) > User Stories > Tasks y Bugs`, iniciando contraído por defecto (auto-expande al buscar) y con filtros combinables por **Proyecto**, **Equipo**, **Usuario**, **texto libre** y **etapa**.

### 2. Hoja de Tiempos semanal y Reporte Excel (`.xlsx`)
- **Vista diaria en el Sidebar**: la pestaña **Tiempos** inicia filtrada en el **día actual** con barra de días de la semana y filtro por estado.
- **Tabla semanal completa**: vista de editor con columnas de lunes a domingo; cualquier actividad en estado *Terminado* que tenga horas registradas en la semana permanece visible para preservar los totales.
- **Modal `Add Time` con descuento automático**: al capturar `Spent (hours)`, el campo `Remain (hours)` se descuenta automáticamente en tiempo real (por ejemplo, `10h - 5h = 5h`). Al guardar se actualizan la tabla, el Sidebar y el indicador `TP actualizado hasta DD/MM/AAAA` en la barra de estado inferior.
- **Exportación mensual a Excel (`.xlsx`)**:
  - Plano cartesiano verde/gris con días `1..31` (sin texto de horas en celdas).
  - **Sábados considerados días laborables** (únicamente los domingos se marcan como inhábiles).
  - **Orden cronológico por día laborado** para mostrar una secuencia temporal clara.
  - **Celdas combinadas y centradas** automáticamente cuando filas consecutivas pertenecen al mismo **Proyecto** o al mismo **ID de Historia de Usuario (`#ID`)**.

### 3. Seguimiento de Pruebas QA (Test Plans y Test Cases)
- **Botón QA (ícono de bicho)** en la cabecera del Sidebar: consulta los **Test Plans creados por ti**, agrupados por **Proyecto** (contraídos por defecto), con filtros por estado (`Todos`, `Con fallos/bloqueos`, `100% aprobados`, `En proceso`).
- **Métricas reales de ejecución**: calcula y muestra contadores de `Passed`, `Failed`, `Blocked` y `Not Run`, testers asignados, entidad vinculada y comentarios de QA.
- **Detalle completo de cada Test Case**: al hacer clic en cualquier `#TC` se abre en una pestaña del editor con su descripción, tabla estructurada **`Step | Expected result`** (incluyendo imágenes y tablas sanitizadas) y comentarios.

### 4. Notificaciones inteligentes (Sidebar + Nativas del IDE)
- **Globo contador** en el ícono del Activity Bar + pestaña **Notificaciones** agrupada por categoría (`Recordatorio diario`, `Pruebas QA`, `Tasks`, `User Stories`, `Features`).
- **Alertas nativas de VS Code / Antigravity**: las notificaciones sin leer se envían también a la campana nativa del IDE (deduplicadas por ID para evitar spam) con botones de acción directa (`Ver detalle`, `Abrir QA`, `Abrir Hoja de tiempos`, `Marcar leída`).
- **Reglas automáticas filtradas estrictamente a tus asignaciones**:
  - **Tasks** con todas sus horas concluidas (`Remain = 0` y `Spent > 0`) aún abiertas.
  - **User Stories y Features** con entregables concluidos listas para avanzar o cerrar.
  - **Pruebas QA** con casos fallidos/bloqueados o 100% aprobados.
  - **Recordatorio diario de horas** a partir de las **17:00 hrs** (lunes a sábado) si aún no registras horas del día.

### 5. Dashboard temático
- Gráficas SVG que adoptan automáticamente la paleta de colores de tu tema activo de VS Code / Antigravity:
  - KPI de **Total semanal** y **Día con más horas**.
  - **Horas por día** (resaltando el día pico).
  - **Top actividades con más horas** y **Horas por Feature / Proyecto**.
  - **Resultados de Pruebas QA** (tasa de aprobación y desglose Passed / Failed / Blocked / Not Run).
  - **Avance por estado**.

### 6. Detalle de entidad, Campos personalizados e IA (`✨ Generate`)
- Consulta descripción enriquecida (HTML sanitizado), adjuntos, tareas relacionadas, historial de comentarios ordenable (*Oldest first* / *Newest first*) y exportación en **Markdown limpio**.
- **Campos personalizados (`Custom fields`)**: visualiza todos los campos de la entidad y edita directamente **Comentarios Estatus** y **Objetivo**.
- **Cambio de estado (`EntityState`)**: actualiza el estado de Tasks, User Stories, Bugs o Features sin salir del IDE.
- **Generación asistida con IA (`✨ Generate`)**: disponible en **+ Add comment**, **Comentarios Estatus** y **Objetivo**. Lee el título de la entidad, los comentarios previos y tus últimos commits de Git para redactar un borrador claro y comprensible para **directivos y áreas no técnicas**, siempre editable antes de guardarlo manualmente.

### 7. Servidor MCP Read-Only (100% `GET`) + Skills `/tp-*` Multi-IDE
- **4 herramientas MCP estrictamente de solo lectura**:
  - `tp_get_assignments` — Lista tus asignaciones activas.
  - `tp_get_tree` — Obtiene la jerarquía completa de trabajo.
  - `tp_get_entity_detail` — Extrae descripción, comentarios, adjuntos y campos personalizados por `#ID`.
  - `tp_search_backlog` — Busca entidades por texto o filtros.
- **Instalador Multi-IDE**: desde el comando **TP: Instalar / Actualizar Skills y MCP** puedes elegir tu entorno (**Antigravity IDE**, **VS Code + GitHub Copilot**, **Cursor**, **Claude Code** o **Windsurf**) y si deseas instalar las **5 Skills OpenSpec (`/tp-*`)** o **reglas portables sin OpenSpec**.

| Skill | Propósito | Ejemplo |
| --- | --- | --- |
| `/tp-analiza` | Cruza descripción, comentarios y adjuntos de TP contra el código local para detectar reglas implícitas, ambigüedades y riesgos antes de codificar. | `/tp-analiza #142121` |
| `/tp-spec` | Genera los artefactos OpenSpec (`proposal.md`, `design.md`, `spec.md`, `tasks.md` y matriz `test-cases.md`) trazables a TP. | `/tp-spec #142121` |
| `/tp-audita` | Audita tu último commit o diff de Git contra criterios de aceptación y comentarios de TP con veredicto (`Cumple`, `Parcial`, `Faltante`). | `/tp-audita #142125` |
| `/tp-drift` | Detecta desfases entre cambios/comentarios recientes en TP frente a `openspec/` y el código actual. | `/tp-drift #142121` |
| `/tp-resumen` | Compara tus commits del día contra tus tareas activas y propone un borrador de imputación de horas. | `/tp-resumen` |

---

## Inicio rápido

1. Abre la vista **TP All in one - Unofficial for Targetprocess extension** en el Activity Bar (ícono hexagonal de la extensión).
2. Haz clic en **Configurar Conexión** (o ejecuta `TP: Configurar Conexión` desde la paleta de comandos).
3. Ingresa la URL HTTPS de tu instancia (por ejemplo, `https://tu-empresa.tpondemand.com`) y tu **Access Token / API Key** de Targetprocess.
4. Opcionalmente, ejecuta **TP: Instalar / Actualizar Skills y MCP** para habilitar el servidor MCP Read-Only y las Skills en tu IDE.

---

## Comandos y Configuración

### Comandos disponibles
- `TP: Configurar Conexión` — Configura o actualiza URL de instancia y API Key.
- `TP: Abrir Hoja de Tiempos` — Abre la tabla semanal completa en una pestaña del editor.
- `TP: Instalar / Actualizar Skills y MCP` — Instala la configuración MCP y Skills para tu IDE.
- `TP: Mostrar Pantalla de Bienvenida` — Abre el tour interactivo de capacidades.
- `TP: Actualizar Actividades` — Refresca los datos desde Targetprocess.
- `TP: Colapsar / Expandir Árbol` — Contrae o expande todos los nodos del árbol.
- `TP: Ver Logs de Diagnóstico` — Abre el canal de salida sanitizado (cero tokens).
- `TP: Cerrar Sesión / Eliminar API Key` — Elimina las credenciales de `SecretStorage`.

### Configuración (`settings.json`)
- `tpExtension.dailyReminder.enabled` (`boolean`, default `true`): habilita el recordatorio diario de actualización de horas.
- `tpExtension.dailyReminder.hour` (`number`, default `17`): hora local (0–23) a partir de la cual se dispara el recordatorio si faltan horas del día.
- `tpExtension.dailyReminder.weekdaysOnly` (`boolean`, default `true`): limita el recordatorio a días laborables (lunes a sábado).

---

## Seguridad y Privacidad

- **Credenciales cifradas**: tu `API_KEY` se almacena únicamente en `vscode.SecretStorage`. Nunca se escribe en disco, en `mcp.json`, en skills ni en logs.
- **Aislamiento Read-Only del MCP**: el servidor MCP y el cliente de lectura bloquean a nivel de transporte cualquier método distinto de `GET`.
- **Escrituras 100% manuales**: el registro de horas, comentarios, campos personalizados y cambios de estado solo se ejecutan cuando el usuario presiona explícitamente el botón de guardar en la interfaz.
- **Webviews endurecidos**: Content Security Policy (CSP) estricta con `nonce` criptográfico, HTML sanitizado y sin estilos inline.

---

## Licencia y Aviso Legal

Este proyecto es software libre distribuido bajo la **Licencia MIT** (consulta el archivo `LICENSE` incluido en este repositorio).

> **Aviso de marca registrada:** Esta es una extensión independiente de código abierto desarrollada para integrarse con la API de Targetprocess. No está afiliada, respaldada, patrocinada ni aprobada oficialmente por Targetprocess, Apptio ni IBM. Todas las marcas registradas pertenecen a sus respectivos propietarios.

**Créditos:** Patrick J. Hernandez
