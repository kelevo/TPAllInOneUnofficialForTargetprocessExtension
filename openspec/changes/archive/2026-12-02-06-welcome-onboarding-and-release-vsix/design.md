# Design: Fase 6 — Pantalla de Bienvenida, Pulido UI, Integridad Unitaria, Status Bar / Recordatorio 17:00 y Release `.vsix`

## Context

Ver [proposal.md](./proposal.md) para la motivación y alcance. Actualmente la extensión se activa solo con `onView:tpAllInOneSidebar`, posee 3 Webviews con CSP estricta (`sidebarHtmlBuilder.ts`, `timesheetHtmlBuilder.ts`, `detailHtmlBuilder.ts`), un transporte de escritura manual separado (`UiWriteHttpTransport` + `TargetprocessUiWriteClient`) y el MCP Server 100% Read-Only (`HttpTransport` + `dist/mcp-server.js` + `LocalHttpMcpBridge`).

## Goals / Non-Goals

**Goals:**
- Activar la extensión en `onStartupFinished` (además de `onView:tpAllInOneSidebar`) para que el `StatusBarItem`, el temporizador diario de las 17:00 hrs y la Pantalla de Bienvenida en primera instalación/actualización funcionen sin obligar al usuario a abrir el Sidebar manualmente.
- Mantener la separación estricta de capas: toda la lógica de fechas, formato `DD/MM/AAAA`, reglas de días hábiles/17:00 hrs y validaciones de integridad unitaria viven en `src/domain/` sin importar `vscode`.
- Preservar CSP estricta (`nonce` criptográfico, cero `style=""` inline) en el nuevo `welcomeHtmlBuilder.ts` y en todos los Webviews existentes.
- Endurecer los flujos de escritura de Fase 5 contra estado *stale*, doble clic, IDs inválidos/múltiples y entidades ajenas.

**Non-Goals:**
- No agregar ninguna tool o método de escritura al MCP Server ni a `HttpTransport`.
- No persistir tokens ni datos sensibles en `globalState` o `settings.json`.
- No usar bibliotecas externas para notificaciones o cron del sistema operativo.

## Decisions

### 1. Arquitectura por capas y contratos de interfaz

- **Dominio puro (`src/domain/`, cero imports de `vscode`)**:
  - `src/domain/timesheetStatusTracker.ts`:
    - `findLatestLoggedTimeDate(entries: readonly RawTimeDateEntry[]): string | null`: calcula la fecha más reciente (`YYYY-MM-DD`) con `spentHours > 0` de forma determinista y segura frente a fechas nulas/inválidas.
    - `formatDateDDMMYYYY(isoDate: string): string`: formatea `YYYY-MM-DD` → `DD/MM/AAAA`.
    - `isBusinessDay(date: Date): boolean`: retorna `true` de lunes (`1`) a viernes (`5`) en hora local.
    - `shouldTriggerDailyReminder(params: DailyReminderCheckInput): boolean`: retorna `true` solo si `enabled === true`, es día hábil (cuando `weekdaysOnly !== false`), `now.getHours() >= targetHour` (default `17`), `lastNotifiedDateIso !== todayIso`, y `latestLoggedDateIso === null || latestLoggedDateIso < todayIso`.
  - `src/domain/uiWriteValidators.ts` (endurecimiento):
    - `assertSingleEntityTarget(entityId: unknown, entityType?: unknown)`: rechaza arreglos (`Array.isArray`), strings no numéricos, `<= 0`, flotantes o tipos fuera de `Task | UserStory | Bug | Feature`.
    - `assertUserOwnsOrAssigned(userId: number, allowedAssigneeIds: readonly number[])`: verifica pertenencia del usuario autenticado cuando se conoce la lista de asignados en el panel/actividad cargada.

- **Cliente HTTP (`src/client/`, cero imports de `vscode`)**:
  - `TargetprocessClient.getLatestLoggedTimeDate(instanceUrl, apiKey, userId)`: consulta `GET /api/v1/Times?where=(User.Id eq <userId>)&orderByDesc=Date&take=25&include=[Date,Spent]` (estrictamente `GET` sobre `HttpTransport`) y delega el cálculo a `findLatestLoggedTimeDate`.
  - `TargetprocessUiWriteClient`: aplica `assertSingleEntityTarget` antes de cualquier `POST /api/v1/Times` o `POST /api/v1/Comments` y exige `entityId` único + `userId > 0`.

- **Capa de presentación (`src/views/`)**:
  - `src/views/welcomeHtmlBuilder.ts` + `src/views/TpWelcomeWebviewPanel.ts`:
    - Webview con tour interactivo por pestañas/pasos (Árbol y Asignaciones, Hoja de Tiempos + Add Time, Comentarios, MCP Server Read-Only, Suite OpenSpec `/tp-*`), acciones rápidas (`Configurar Conexión`, `Abrir Hoja de tiempos`, `Instalar Skills y MCP`) y tarjeta destacada de créditos para **Patrick J. Hernandez**.
    - Control de apertura automática mediante `globalState.get<string>('tpExtension.lastSeenWelcomeVersion')` comparado contra `context.extension.packageJSON.version`.
  - `src/views/TpStatusBarAndReminder.ts`:
    - Administra un `vscode.StatusBarItem` (`StatusBarAlignment.Left`, prioridad `100`) con comando `tpExtension.openTimesheet`.
    - Ejecuta un `setInterval` ligero (cada 60 s, limpiado en `dispose()`) que evalúa `shouldTriggerDailyReminder` leyendo las preferencias `tpExtension.dailyReminder.enabled` (default `true`) y `tpExtension.dailyReminder.hour` (default `17`).
    - Al disparar `vscode.window.showInformationMessage("Actualiza tus horas de hoy en Targetprocess", "Abrir Hoja de tiempos")`, guarda `todayIso` en `globalState` (`tpExtension.lastDailyReminderDate`) para garantizar emisión única diaria.
  - **Pulido UI y endurecimiento en Webviews existentes**:
    - `timesheetHtmlBuilder.ts`: reemplazar `×` por SVG oficial de `resources/close.svg` (`fill="currentColor"`), agregar banner explícito de destino (`Actividad destino: #ID — Título`) dentro del modal `Add Time`, ocultar spinners en `input[type="number"]`, y aumentar `padding-right` en `<select>`.
    - `sidebarHtmlBuilder.ts` y `detailHtmlBuilder.ts`: aumentar `padding-right` y separación del chevron en todos los `<select>` (`.pill-select`, `.ts-month-select`, `.sort-select`), y mostrar badge explícito del `#ID` y título destino en el compositor `+ Add comment`.
    - `TpTimesheetWebviewPanel.ts` y `TpDetailWebviewPanel.ts`: añadir flag `private isSubmitting = false` (`inFlight` lock) con `try/finally`, validar que `payload.entityId` coincida con una actividad actualmente cargada/asignada en el estado del panel (evitando envíos *stale* tras cambio rápido de selección).

- **Composition Root (`src/extension.ts` y `package.json`)**:
  - Registrar `onStartupFinished` en `activationEvents`.
  - Declarar comandos `tpExtension.showWelcome` (`TP: Mostrar Pantalla de Bienvenida`) y `tpExtension.openTimesheet` (`TP: Abrir Hoja de Tiempos`), más `contributes.configuration` para `tpExtension.dailyReminder.enabled` y `tpExtension.dailyReminder.hour`.
  - Conectar `onTimeEntryCreated` y `refreshActivities` para refrescar el `StatusBarItem` inmediatamente.

### 2. Estrategia de seguridad y sanitización

- `SecretAuthService` sigue siendo el único punto de acceso a `vscode.SecretStorage`; ni `TpWelcomeWebviewPanel` ni `TpStatusBarAndReminder` manipulan el `API_KEY` en texto plano ni lo escriben en `globalState`.
- Cualquier fallo al consultar `GET /api/v1/Times` para la Status Bar pasa por `sanitizeErrorMessage(error, [credentials.apiKey])` y se registra de forma degradada sin interrumpir al usuario.
- Toda validación de `instanceUrl` sigue exigiendo `HTTPS` estricto vía `validateHttpsInstanceUrl`.

## Risks / Trade-offs

- **[Risk] `onStartupFinished` ejecuta una llamada `GET` inicial al abrir VS Code** → **Mitigation**: solo se consulta `GET /api/v1/Times` si ya existen credenciales válidas en `SecretStorage`; si no hay credenciales, muestra `$(clock) TP sin configurar` sin tráfico de red.
- **[Risk] Cambio rápido de actividad en el Sidebar o Detail mientras el usuario tiene abierto `+ Add comment`** → **Mitigation**: `TpDetailWebviewPanel` verifica que `payload.entityId === this.state.detail?.id` antes de ejecutar `POST /api/v1/Comments`; si no coincide, aborta con mensaje claro y evita escribir en una entidad equivocada.
- **[Risk] Empaquetado `.vsix` incluyendo archivos temporales o artefactos innecesarios** → **Mitigation**: mantener `.vscodeignore` validado y verificar con `vsce ls --tree` que solo se incluyan `package.json`, `dist/extension.js`, `dist/mcp-server.js`, iconos y las 5 Skills `/tp-*`.
