# Design

## Context

Ver `proposal.md` para motivación y requisitos funcionales. La extensión respeta separación estricta de capas (`src/domain/`, `src/auth/`, `src/client/`, `src/mcp/`, `src/views/`, `src/extension.ts`), `SecretStorage` exclusivo, MCP 100% `GET` y Webviews sin `style=""` inline con íconos 100% `fill`.

## Goals / Non-Goals

**Goals:**
- Diseñar un motor puro y testeable para el cronómetro por Task (`src/domain/taskTimer.ts`) desacoplado de `vscode`.
- Permitir navegación semanal `<` / `>` directamente junto a Lunes–Domingo en `Tiempos`, filtrado estricto a entidades asignadas al usuario y resaltado temático de filas/tarjetas con horas.
- Extender la captura de horas + edición de `Remain` en el detalle a `Task`, `UserStory`, `Bug` y `Feature`.
- Dividir los Test Plans QA en `Failed`, `Pending` y `Passed` con función pura de clasificación en `src/domain/qaTestPlans.ts`.
- Resolver el error de `/tp-analiza` clarificando las reglas de `SKILL.md`, ampliando `resolveEntityKindById` y mejorando los mensajes de error en `src/mcp/readOnlyTools.ts`.

**Non-Goals:**
- No agregar tools de escritura al servidor MCP (`src/mcp/` permanece 100% `GET`).
- No guardar horas automáticamente al detener el timer sin confirmación manual del usuario.

## Decisions

### 1. Cronómetro por Task (`src/domain/taskTimer.ts` + Sidebar + Status Bar)
- **Modelo puro (`src/domain/taskTimer.ts`)**:
  - `ActiveTaskTimerState`: `{ taskId, taskTitle, projectName?, initialRemainHours?, startedAtMs, accumulatedMs, paused }`.
  - Funciones puras: `startTaskTimer(...)`, `pauseTaskTimer(state, nowMs)`, `resumeTaskTimer(state, nowMs)`, `getElapsedMs(state, nowMs)`, `formatTimerClock(elapsedMs)` (`HH:MM:SS`), `elapsedMsToBillableHours(elapsedMs)` (redondeo mínimo `0.25h` o decimal con 2 decimales editable), y `computeSuggestedRemain(initialRemain, spentHours)`.
- **Persistencia segura**: `TpSidebarWebviewProvider` guarda `ActiveTaskTimerState | null` en `globalState` bajo la clave `tpExtension.activeTaskTimer` (cero credenciales ni tokens).
- **Ubicación en UI**:
  - **Botón de reloj** (`fill="currentColor"`): en cada tarjeta/fila de `Task` dentro de `Tiempos`, `Asignaciones` (árbol), `Árbol completo` y detalle de `Task`.
  - **Reloj contador visible**:
    1. Banner fijo compacto arriba de la pestaña activa en el Sidebar (`#activeTimerBanner`) con `#ID`, título truncado, reloj `HH:MM:SS` en vivo (actualizado cada segundo en el Webview) y botones `Pausar/Reanudar`, `Detener y guardar` y `Descartar`.
    2. Item dedicado en la **Status Bar** (`TpStatusBarAndReminder.setActiveTimerDisplay`) mostrando `$(watch) #ID HH:MM:SS` (clickeable para enfocar el Sidebar y detener/guardar).
  - **Confirmación al detener**: al pulsar `Detener y guardar`, se abre un panel/modal inline en el Sidebar (o se abre el detalle de la Task con el formulario `Agregar horas` prellenado) con `Spent (hours)` calculado del cronómetro, `Remain (hours)` pre-calculado y editable, `Fecha` hoy y `Descripción`; al pulsar `Confirmar y guardar`, invoca `TargetprocessUiWriteClient.createTimeEntry`, limpia el timer y refresca Sidebar + Status Bar.

### 2. Ajustes en `Tiempos` y `Hoja de tiempos`
- **Navegación semanal en Sidebar**: cambiar `.ts-days-strip` a un grid `auto repeat(7, minmax(0, 1fr)) auto` con botón `<` (envía `shiftTimesheetWeek` con `-1`, ya soportado por `TpSidebarWebviewProvider`!) antes de `Lunes` y botón `>` (`+1`) después de `Domingo`.
- **Filtrado estricto por asignación**:
  - En `TpTimesheetWebviewPanel.loadWeek()` y `TpSidebarWebviewProvider.loadTimesheetTab()`, aplicar un filtro explícito en memoria sobre `assigned` para conservar únicamente los ítems donde `item.assignees.some((a) => a.id === user.id)` (las entradas en `rawTimeEntries` del propio usuario ya están filtradas por `User.Id eq user.id`, así que sus actividades trabajadas esa semana siempre se conservan).
- **Resaltado distintivo para actividades con horas**:
  - En `timesheetHtmlBuilder.ts`: agregar clase `.row-has-hours` a cada `<tr class="activity-row">` con `rowTotalHours > 0` usando `background: color-mix(in srgb, var(--vscode-charts-green, var(--tp-accent)) 12%, transparent);` y borde izquierdo de acento.
  - En `sidebarHtmlBuilder.ts`: agregar clase `.card-has-hours` a cada tarjeta de `Tiempos` con horas registradas.

### 3. Edición de `Remain` en `Task`, `UserStory`, `Bug` y `Feature`
- En `src/domain/uiWriteValidators.ts`: permitir `Feature` en `AddTimeInput['entityType']` (`'Task' | 'UserStory' | 'Bug' | 'Feature'`).
- En `src/views/detailHtmlBuilder.ts` y `src/views/TpDetailWebviewPanel.ts`: habilitar el botón `Agregar horas` y el formulario rápido (`Spent`, `Remain` editable con autodescuento, `Fecha DD/MM/AAAA` con calendario y `Descripción`) para `kind === 'Task' || kind === 'UserStory' || kind === 'Bug' || kind === 'Feature'`.

### 4. División de `Test Plans` QA en `Failed`, `Pending` y `Passed`
- En `src/domain/qaTestPlans.ts`: añadir `classifyTestPlanBucket(plan): 'failed' | 'pending' | 'passed'`:
  - `failed`: `plan.failedCount > 0 || plan.blockedCount > 0`
  - `passed`: `plan.passedCount > 0 && plan.failedCount === 0 && plan.blockedCount === 0 && plan.notRunCount === 0`
  - `pending`: resto (incluye planes con `notRunCount > 0` o sin ejecuciones aún).
- En `src/views/sidebarHtmlBuilder.ts`: renderizar 3 secciones colapsables de primer nivel (**Fallidos / Bloqueados**, **Pendientes / En proceso**, **Aprobados (Passed)**) con su badge de conteo y, dentro de cada una, los planes agrupados por proyecto (contraídos por defecto).

### 5. Diagnóstico y corrección de `/tp-analiza` y MCP Read-Only
- En `src/mcp/readOnlyTools.ts`:
  - Cambiar el prefijo de `buildErrorResult` para distinguir claramente errores de credenciales (`"Faltan credenciales de Targetprocess: ejecuta TP: Configurar Conexión en el IDE."`) y errores de red/API sanitizados sin frases que parezcan un bloqueo por modo solo lectura.
  - Permitir que `tp_get_entity_detail` acepte `kind` incluyendo `'Project'` y que `id` acepte también cadenas tipo `"#142121"` (normalizando a entero positivo con Zod preprocess) para evitar errores de validación si el agente pasa `"#142121"`.
- En `resources/skills/tp-analiza/SKILL.md` (y sincronizado en `.agents/skills/tp-analiza/SKILL.md`):
  - Aclarar explícitamente que el modo solo lectura (`GET`) **habilita totalmente la ejecución del análisis** y solo restringe modificar Targetprocess; añadir instrucción de verificación de conectividad MCP si falta conexión.

## Risks / Trade-offs

- **[Targetprocess puede restringir `POST /api/v1/Times` en `Feature` según configuración del Proceso]** → *Mitigación*: validar la respuesta HTTP en `TargetprocessUiWriteClient.createTimeEntry` y mostrar el detalle sanitizado del servidor en español si la instancia no permite imputar horas directamente en `Feature`.
- **[Precisión del cronómetro tras suspensión del equipo]** → *Mitigación*: usar `Date.now() - startedAtMs + accumulatedMs` (no contar ticks de `setInterval`) para que el tiempo sea exacto incluso si el equipo entra en reposo o el Webview se oculta.
