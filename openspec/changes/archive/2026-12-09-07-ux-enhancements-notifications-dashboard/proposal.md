# Proposal: Fase 7 — Custom Fields, Comentarios Ejecutivos IA, Notificaciones Inteligentes, Cambio de Estado, Filtros Avanzados de Tiempos, Multi-IDE Skills y Dashboard

## Why

Tras liberar el paquete `.vsix` inicial de **Target Process All In One**, el uso diario en proyectos reales evidenció 9 mejoras clave de productividad y UX: visualizar y editar campos personalizados clave (`Comentarios Estatus` y `Objetivo`), generar comentarios ejecutivos no técnicos con IA a partir de Git e historial, recibir notificaciones inteligentes por niveles (Tasks → User Stories → Features + recordatorio diario 17:00) con badge numérico y cambio directo de estado (`EntityState`), adaptar la instalación de MCP/Skills a múltiples IDEs y tecnologías (no solo Antigravity/OpenSpec), hacer más discretos los créditos, descontar automáticamente `Remain` en `Add Time`, filtrar `Tiempos` por día actual y por estado (sin ocultar terminadas con horas en la semana), y añadir un **Dashboard** de métricas visuales con los colores del tema activo.

## What Changes

1. **Sección `Custom fields` en el Detalle (`Feature`, `Task`, `UserStory`, `Bug`)**:
   - Mostrar la sección desplegable `Custom fields` con los campos personalizados devueltos por Targetprocess (ej. `FU Target Q`, `Cliente`, `Proyecto`, `Category`, `Att_Priority`, `Asignado`, `PM`, `Prioridad_DEV`, `Cierre_Año`, `Matriz Prioridades`, `GT_PMs`, `Class of Service`, `Area de Negocio`, `Prioridad Area`, `Prioriad Empresa`, `Comentarios Estatus`, `Objetivo`, `SpecRef`).
   - Habilitar edición manual en UI exclusivamente para **`Comentarios Estatus`** y **`Objetivo`**, guardando mediante `POST /api/v1/<Collection>/<id>` únicamente tras pulsar **Guardar** (manteniendo el resto en solo lectura).

2. **Botón `Generate` para Comentarios Ejecutivos (Lenguaje No Técnico)**:
   - En el compositor `+ Add comment` de `Feature` (y `Task`/`UserStory`), incorporar el botón **`Generate`**.
   - Lee el título de la entidad, los comentarios previos y los últimos commits/diff locales de Git relacionados, y redacta un borrador claro y entendible para directivos y áreas no técnicas (usando el modelo de lenguaje disponible vía `vscode.lm` con fallback determinista local sin requerir claves externas). El borrador siempre se inserta en el editor para revisión humana antes de publicarse manualmente con `Add comment`.

3. **Centro de Notificaciones Inteligentes + Badge en Icono + Cambio de Estado (`EntityState`)**:
   - Ampliar las pestañas principales del Sidebar a 5: **`Árbol | Tiempos | Asignaciones | Notificaciones | Dashboard`**.
   - Mostrar un globo/badge numérico (`WebviewView.badge`) en el icono de la extensión con el conteo de notificaciones sin leer.
   - Generar notificaciones inteligentes por niveles:
     - **3.1 Tasks**: cuando una Task asignada tiene `TimeRemain === 0` (con `TimeSpent > 0`) y aún no está en `Terminado` → `"Termina la tarea — <Nombre>"`, redirigiendo al detalle al hacer clic.
     - **3.2 User Stories y Features**: cuando todas las Tasks hijas de una User Story (o todas las Stories/Tasks de una Feature) están concluidas y la entidad padre sigue abierta → notificación para cerrarla/avanzarla con redirección al detalle.
     - **3.3 Recordatorio diario 17:00 hrs**: notificación diaria a las 5:00 PM (días hábiles) dentro de la bandeja de Notificaciones (además del aviso en el IDE) para recordar actualizar horas.
   - **Cambio manual de estado (`EntityState`) en el Panel de Detalle**: selector de estados válidos para la entidad (`Abierto`, `Planeado`, `En Progreso`, `En Pruebas`, `Terminado`, etc., obtenidos desde Targetprocess), ejecutando `POST /api/v1/<Collection>/<id>` solo tras confirmación explícita del usuario.

4. **Instalador Multi-IDE / Multi-Tecnología para MCP y Skills**:
   - Al ejecutar `TP: Instalar / Actualizar Skills y MCP`, preguntar mediante `QuickPick` para qué **IDE / Agente** instalar (**Antigravity IDE**, **VS Code + GitHub Copilot**, **Cursor**, **Claude Code / Desktop**, **Windsurf**) y qué **modalidad de skills/reglas** desea (**OpenSpec `/tp-*`**, **Reglas/Prompts sin OpenSpec** para `.cursor/rules/`, `.github/copilot-instructions.md`, `CLAUDE.md` o `.windsurfrules`).

5. **Créditos Discretos en Pantalla de Bienvenida**:
   - Reemplazar la tarjeta resaltada de créditos en `welcomeHtmlBuilder.ts` por un pie de página discreto al final de la vista: `Créditos: Patrick J. Hernandez`, en texto blanco sencillo, sin bordes ni etiquetas llamativas.

6. **Descuento Automático de `Remain` en Modal `Add Time`**:
   - Al capturar horas en `Spent (hours)` dentro del modal `Add Time`, descontar automáticamente ese monto del `Remain` inicial (`Remain = max(0, remainInicial - spent)`, ej. `10 - 5 = 5`), permitiendo aún que el usuario edite `Remain` manualmente si lo necesita.

7. **Tab `Tiempos` en Sidebar Filtrada al Día Corriente por Defecto**:
   - Al iniciar la pestaña `Tiempos` en el Sidebar, seleccionar automáticamente el **día de hoy** (en lugar de mostrar todas las actividades de la semana), permitiendo cambiar a cualquier otro día o ver la semana completa con un clic.

8. **Filtros por Estado en Sidebar `Tiempos` y en Tabla `Hoja de tiempos`**:
   - Añadir filtro por estado (`Todos`, `Abierto`, `En progreso`, `En pruebas`, `Terminado`, etc.) en la pestaña `Tiempos` del Sidebar (combinable con filtro por día) y en la tabla semanal `Hoja de tiempos`.
   - **Regla de preservación en tabla semanal**: si una actividad está en estado `Terminado` pero **tiene horas registradas en la semana seleccionada (`rowTotal > 0`)**, **NO se oculta** aunque el filtro activo excluya `Terminado`.

9. **Pestaña `Dashboard` con Gráficas Adaptadas al Tema del IDE**:
   - Quinta pestaña principal (`Dashboard`) con gráficas SVG limpias (cero `style=""` inline, colores tomados dinámicamente de las variables del tema de VS Code / Antigravity):
     - **KPIs rápidos**: total de horas semanales, día con más horas, actividad principal y resumen de avance por estado.
     - **Horas por día de la semana** (resaltando el día pico).
     - **Top Tasks / actividades con más horas**.
     - **Distribución de horas por Feature / Proyecto**.

## Capabilities

### New Capabilities
- `custom-fields-and-state`: Visualización de `Custom fields` en el detalle de `Feature`/`Task`/`UserStory`/`Bug`, edición manual de `Comentarios Estatus` y `Objetivo`, y cambio manual de `EntityState` desde el detalle con confirmación explícita.
- `ai-executive-comment`: Generación asistida (`Generate`) de borradores de comentarios en lenguaje ejecutivo no técnico usando título, comentarios previos y cambios recientes de Git, siempre sujetos a revisión y envío manual.
- `smart-notifications-and-dashboard`: Navegación de 5 tabs (`Árbol | Tiempos | Asignaciones | Notificaciones | Dashboard`), badge numérico de notificaciones sin leer, motor inteligente por niveles (Tasks → User Stories → Features + recordatorio diario 17:00), descuento automático de `Remain` en `Add Time`, filtro por día actual + estado en `Tiempos` (preservando terminadas con horas en la semana), créditos discretos y Dashboard con gráficas SVG temáticas.
- `multi-ide-skills-installer`: Asistente interactivo de instalación de MCP Read-Only y Skills/Reglas para múltiples IDEs y tecnologías (Antigravity, VS Code Copilot, Cursor, Claude Code, Windsurf, con o sin OpenSpec).

### Modified Capabilities
<!-- Las capacidades existentes permanecen compatibles; todas las nuevas reglas se encapsulan en los 4 nuevos capabilities cohesivos manteniendo MCP 100% Read-Only. -->

## Garantías de Seguridad

- **MCP Server y Skills 100% Read-Only**: `HttpTransport`, `TargetprocessClient`, `dist/mcp-server.js` y `LocalHttpMcpBridge` mantienen intacta la whitelist `GET` y las 4 tools de solo lectura.
- **Escrituras Manuales Unitarias vía `POST` únicamente**: `UiWriteHttpTransport` mantiene su whitelist estricta `POST` (cero `PUT`/`PATCH`/`DELETE`), usando `POST /api/v1/<Collection>/<id>` únicamente para los 2 custom fields autorizados (`Comentarios Estatus`, `Objetivo`) y cambio explícito de `EntityState`, siempre validando `assertSingleEntityTarget` + bloqueo `inFlight` + confirmación manual.
- **Almacenamiento Exclusivo en `SecretStorage`**: el `API_KEY` nunca se escribe en `globalState`, `mcp_config.json`, `.cursor/rules`, `CLAUDE.md` ni archivos del workspace; ningún prompt enviado a `vscode.lm` incluye tokens ni credenciales.
- **CSP Estricta**: cero atributos `style=""` inline en todos los Webviews, incluyendo las gráficas SVG del Dashboard (estilizadas mediante clases/atributos SVG y `<style nonce="...">`).

## Fuera de alcance (Non-goals)

- Edición masiva de estados o campos personalizados sobre múltiples entidades.
- Edición de otros Custom Fields distintos a `Comentarios Estatus` y `Objetivo`.
- Publicación automática de comentarios generados con `Generate` sin clic manual previo en `Add comment`.
- Envío de código fuente o tokens a APIs externas de IA con claves hardcodeadas (solo `vscode.lm` del host o síntesis local determinista).

## Impact

- **Dominio puro (`src/domain/`, cero `vscode`)**: `smartNotifications.ts` (motor por niveles + conteo sin leer), `dashboardMetrics.ts` (cálculo de día pico, top tareas, horas por feature/proyecto), `executiveCommentSynthesizer.ts` (fallback determinista no técnico), ampliación de `uiWriteValidators.ts` (`validateCustomFieldsUpdate`, `validateEntityStateChange`, `calculateUpdatedRemain`), `timesheetBuilder.ts` (filtros por estado preservando terminadas con horas en la semana).
- **Cliente HTTP (`src/client/`, cero `vscode`)**: lectura de `CustomFields` y `EntityStates` en `TargetprocessClient.ts` (`GET`), y métodos `updateCustomFields` + `updateEntityState` en `TargetprocessUiWriteClient.ts` (`POST` unitario).
- **Skills / Multi-IDE (`src/skills/`)**: extensión de `SkillsProvisioner.ts` para generar configuración/reglas adaptadas a Antigravity, VS Code Copilot, Cursor, Claude Code y Windsurf (con o sin OpenSpec), siempre sin tokens en disco.
- **Vistas y Wiring (`src/views/`, `src/extension.ts`)**: `sidebarHtmlBuilder.ts` y `TpSidebarWebviewProvider.ts` (5 tabs, Notificaciones + `view.badge`, Dashboard SVG, filtro día corriente + estado), `detailHtmlBuilder.ts` y `TpDetailWebviewPanel.ts` (`Custom fields`, selector `EntityState`, botón `Generate`), `timesheetHtmlBuilder.ts` (descuento automático `Remain` + filtro por estado preservando terminadas con horas), `welcomeHtmlBuilder.ts` (créditos discretos).
