# Proposal: Fase 6 — Pantalla de Bienvenida, Créditos, Pulido UI, Status Bar / Recordatorio 17:00 y Empaquetado Final `.vsix`

## Why

La extensión **Target Process All In One** cuenta ya con el ecosistema completo de consulta (Árbol, Hoja de tiempos semanal y Asignaciones), MCP Server Read-Only, suite de 5 Skills OpenSpec `/tp-*` y escritura manual controlada en UI (`Add Time` y `+ Add comment`). Para cerrar el roadmap y entregar un paquete `.vsix` listo para distribuir e importar en VS Code y Antigravity IDE, falta ofrecer una experiencia de bienvenida/onboarding guiada con créditos oficiales, pulir detalles finos de UI en modo oscuro, reforzar con lupa la integridad unitaria de las escrituras manuales de Fase 5, añadir un indicador permanente en la Status Bar con recordatorio diario a las 17:00 hrs para mantener las horas al día, y generar el artefacto final `.vsix`.

## What Changes

1. **Pantalla de Bienvenida / Onboarding (Webview `TpWelcomeWebviewPanel`)**:
   - Panel Webview que se despliega automáticamente en la primera instalación o al detectar una nueva versión de la extensión (persistiendo la última versión mostrada en `context.globalState`, nunca en secretos ni archivos locales).
   - Comando manual `TP: Mostrar Pantalla de Bienvenida` (`tpExtension.showWelcome`) disponible desde la paleta de comandos y el menú de configuración del Sidebar.
   - Tour visual interactivo y navegable por todas las capacidades: Exploración de Árbol/Asignaciones (Solo Lectura), Hoja de Tiempos Semanal + modal `Add Time`, Historial y creación de Comentarios, Servidor MCP Read-Only e Inteligencia OpenSpec con las 5 Skills `/tp-*` (`/tp-analiza`, `/tp-spec`, `/tp-audita`, `/tp-drift`, `/tp-resumen`).
   - Sección de créditos destacada atribuyendo el desarrollo e inicio de arquitectura a **Patrick J. Hernandez**.

2. **Pulido Visual y Detalles Finos de UI/UX**:
   - Reemplazar el carácter plano `×` del botón de cierre en el modal `Add Time` (`timesheetHtmlBuilder.ts`) y cualquier icono improvisado por el icono SVG oficial del proyecto (`resources/close.svg` con `fill="currentColor"`).
   - Aumentar el `padding-right` y separación del chevron desplegable en todos los `<select>` (`sidebarHtmlBuilder.ts`, `detailHtmlBuilder.ts`, `timesheetHtmlBuilder.ts`) para evitar que la flecha quede pegada al borde derecho.
   - Ocultar los spinners blancos nativos (`::-webkit-inner-spin-button`, `::-webkit-outer-spin-button`, `-moz-appearance: textfield` y `appearance: textfield`) en todos los `<input type="number">` para preservar la estética dark mode.

3. **Auditoría Exhaustiva y Endurecimiento de Escritura Manual (Fase 5)**:
   - Auditar y reforzar `TargetprocessUiWriteClient`, `uiWriteValidators`, `TpTimesheetWebviewPanel` y `TpDetailWebviewPanel` para garantizar:
     - Impacto estrictamente unitario sobre un único `entityId` entero positivo (`> 0`) y `entityType` exacto (`Task`, `UserStory`, `Bug`, `Feature`), rechazando arreglos de IDs, payloads sin destino único o selecciones desfasadas (*stale state*) en el frontend.
     - Validación de pertenencia/asignación del usuario autenticado (`loggeduser`) antes de imputar horas y confirmación visual explícita del `#ID` y título destino en los formularios.
     - Bloqueo anti-doble envío (`inFlight` lock) tanto en el Webview como en los handlers del panel (`TpTimesheetWebviewPanel` y `TpDetailWebviewPanel`).
     - Pruebas Vitest de regresión cubriendo IDs ajenos/inválidos, cambio rápido de selección en UI, concurrencia de doble clic y la inalterabilidad de la whitelist `GET` en el MCP Server.

4. **Indicador en Status Bar (`TP actualizado hasta DD/MM/AAAA`) y Recordatorio Diario 17:00 hrs**:
   - `vscode.StatusBarItem` permanente en la barra de estado inferior mostrando `$(clock) TP actualizado hasta DD/MM/AAAA` (o `$(clock) TP sin horas registradas` / `$(clock) TP sin configurar` según corresponda), calculado a partir de la última fecha con horas registradas del usuario (`GET /api/v1/Times`).
   - Refresco automático al guardar desde `Add Time` o ejecutar `TP: Actualizar Actividades`; al hacer clic abre directamente la pestaña **Hoja de tiempos**.
   - Temporizador diario en memoria mientras el IDE permanezca abierto que, a partir de las **17:00 hrs (hora local)** en días hábiles (lunes a viernes, configurable vía `tpExtension.dailyReminder.enabled` y `tpExtension.dailyReminder.hour`), si la última fecha actualizada es anterior a hoy, dispara `vscode.window.showInformationMessage("Actualiza tus horas de hoy en Targetprocess", "Abrir Hoja de tiempos")` una única vez por día natural (controlado mediante clave de fecha `YYYY-MM-DD` en `globalState`).

5. **Empaquetado Final `.vsix` Listo para Importar**:
   - Compilación completa (`npm run typecheck`, `npm run build:all`), suite completa de Vitest con 0 errores y generación del paquete `.vsix` en la raíz del workspace mediante `npx @vscode/vsce package --allow-missing-repository`, documentando la ruta exacta y las instrucciones de instalación manual (`Install from VSIX...`) en VS Code y Antigravity IDE.

## Capabilities

### New Capabilities
- `welcome-and-release`: Pantalla de bienvenida/onboarding con tour interactivo y créditos a Patrick J. Hernandez, pulido visual dark-mode (iconos oficiales, selects, inputs numéricos), endurecimiento de integridad unitaria y pertenencia en escrituras manuales UI, indicador `TP actualizado hasta DD/MM/AAAA` en Status Bar con recordatorio diario a las 17:00 hrs, y empaquetado final `.vsix`.

### Modified Capabilities
<!-- No se alteran requisitos de capacidades existentes; se mantienen intactos los contratos de solo lectura en `mcp` y de escritura manual en `ui-write`. -->

## Garantías de Seguridad

- **MCP Server y Skills `/tp-*` 100% Read-Only**: `HttpTransport`, `TargetprocessClient`, `dist/mcp-server.js` y `LocalHttpMcpBridge` mantienen intacta la whitelist `GET` y las 4 tools de solo lectura.
- **Almacenamiento Exclusivo de Credenciales**: el `API_KEY` permanece únicamente en `vscode.SecretStorage`. `globalState` almacena exclusivamente metadatos no sensibles (`lastSeenWelcomeVersion`, `lastDailyReminderDate`, `instanceUrl`).
- **Integridad Unitaria en Escrituras UI**: bloqueo `inFlight`, rechazo de arreglos/IDs inválidos (`<= 0` o no enteros), validación de pertenencia del `loggeduser` y confirmación explícita del `#ID` y título destino antes de cada `POST`.
- **CSP Estricta y Cero Fugas**: cero `style=""` inline en todos los Webviews (incluido el nuevo panel de Bienvenida), `nonce` criptográfico por render y sanitización de cualquier error HTTP o excepción.

## Fuera de alcance (Non-goals)

- Añadir operaciones de escritura, modificación o borrado (`POST`/`PUT`/`PATCH`/`DELETE`) al servidor MCP o a las Skills `/tp-*`.
- Operaciones masivas (*bulk update*) de horas o comentarios sobre múltiples actividades.
- Publicación automática en Visual Studio Marketplace público o Open VSX (el paquete `.vsix` es de distribución interna/importación manual).
- Notificaciones del sistema operativo fuera de VS Code / Antigravity IDE cuando el IDE está cerrado.

## Impact

- **Nuevo código de dominio puro (`src/domain/`, sin `vscode`)**: `timesheetStatusTracker.ts` (cálculo de última fecha con horas, formato `DD/MM/AAAA`, evaluación de recordatorio diario 17:00 hrs en días hábiles) y endurecimiento de `uiWriteValidators.ts` (validación estricta de `entityId` único, rechazo de arreglos y verificación de pertenencia).
- **Nuevo Webview y servicios UI (`src/views/`)**: `welcomeHtmlBuilder.ts`, `TpWelcomeWebviewPanel.ts`, `TpStatusBarAndReminder.ts` (Status Bar + temporizador diario 17:00 hrs).
- **Pulido UI y endurecimiento (`src/views/`, `src/client/`)**: `timesheetHtmlBuilder.ts`, `sidebarHtmlBuilder.ts`, `detailHtmlBuilder.ts`, `TpTimesheetWebviewPanel.ts`, `TpDetailWebviewPanel.ts`, `TargetprocessUiWriteClient.ts`, `TargetprocessClient.ts` (consulta de fecha más reciente de `Times`).
- **Composition Root y Manifiesto**: `src/extension.ts` y `package.json` (`onStartupFinished`, comando `tpExtension.showWelcome`, settings `tpExtension.dailyReminder.*`).
- **Pruebas Vitest (`test/`)**: cobertura para `timesheetStatusTracker`, `welcomeHtmlBuilder`, `TpWelcomeWebviewPanel`, `TpStatusBarAndReminder`, y casos negativos de integridad unitaria / pertenencia / `inFlight` lock.
