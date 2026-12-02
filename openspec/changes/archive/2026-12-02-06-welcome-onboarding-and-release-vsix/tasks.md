# Tasks

## 1. Dominio Puro: Tracker de Última Fecha / Recordatorio 17:00 y Endurecimiento de Integridad Unitaria

- [x] 1.1 Implementar `src/domain/timesheetStatusTracker.ts` (cero imports de `vscode`: `findLatestLoggedTimeDate`, `formatDateDDMMYYYY`, `isBusinessDay`, `shouldTriggerDailyReminder`) y cubrir con pruebas unitarias en `test/domain/timesheetStatusTracker.test.ts` verificando cálculo de última fecha, formato `DD/MM/AAAA`, fines de semana y disparo único diario a las 17:00 hrs.
- [x] 1.2 Endurecer `src/domain/uiWriteValidators.ts` (`assertSingleEntityTarget`, rechazo explícito de arreglos/IDs inválidos/tipos no permitidos, `assertUserOwnsOrAssigned`) y agregar consulta `GET` de fecha más reciente `getLatestLoggedTimeDate` en `src/client/TargetprocessClient.ts` (100% `GET`), junto con validaciones unitarias en `src/client/TargetprocessUiWriteClient.ts` y pruebas negativas en `test/domain/uiWriteValidators.test.ts` y `test/client/TargetprocessUiWriteClient.test.ts`.

## 2. Pantalla de Bienvenida / Onboarding y Pulido Visual Dark-Mode

- [x] 2.1 Implementar `src/views/welcomeHtmlBuilder.ts` (CSP estricta con `nonce`, cero `style=""` inline, tour interactivo por Árbol/Asignaciones, Hoja de Tiempos + Add Time, Comentarios, MCP Read-Only y las 5 Skills `/tp-*`, más sección destacada de créditos para Patrick J. Hernandez) y `src/views/TpWelcomeWebviewPanel.ts` (apertura automática única por versión vía `globalState` + invocación manual), con pruebas en `test/views/welcomeHtmlBuilder.test.ts` y `test/views/TpWelcomeWebviewPanel.test.ts`.
- [x] 2.2 Aplicar pulido visual dark-mode y confirmación explícita de destino en `src/views/timesheetHtmlBuilder.ts`, `src/views/sidebarHtmlBuilder.ts` y `src/views/detailHtmlBuilder.ts`: reemplazar `×` por el icono SVG oficial de `resources/close.svg`, aumentar `padding-right` y separación del chevron en todos los `<select>`, ocultar spinners nativos en `<input type="number">`, y mostrar confirmación clara de `#ID` y título destino; actualizar pruebas en `test/views/timesheetHtmlBuilder.test.ts`, `test/views/sidebarHtmlBuilder.test.ts` y `test/views/detailHtmlBuilder.test.ts` (incluyendo validación sintáctica `new Function` del script).

## 3. Endurecimiento de Handlers Webview (`inFlight` Lock + Anti-Stale), Status Bar y Recordatorio 17:00

- [x] 3.1 Endurecer `src/views/TpTimesheetWebviewPanel.ts` y `src/views/TpDetailWebviewPanel.ts` con bloqueo `inFlight`, verificación de pertenencia/entidad cargada actualmente (anti-*stale*) y rechazo de IDs ajenos o concurrentes; agregar casos negativos y de concurrencia en `test/views/TpTimesheetWebviewPanel.test.ts` y `test/views/TpDetailWebviewPanel.test.ts`.
- [x] 3.2 Implementar `src/views/TpStatusBarAndReminder.ts` (`StatusBarItem` `$(clock) TP actualizado hasta DD/MM/AAAA` con clic directo a Hoja de tiempos y temporizador diario a las 17:00 hrs en días hábiles con control único en `globalState`), conectarlo en `src/extension.ts` y `package.json` (`onStartupFinished`, `tpExtension.showWelcome`, `tpExtension.openTimesheet`, `tpExtension.dailyReminder.*`), y validar con pruebas en `test/views/TpStatusBarAndReminder.test.ts`.

## 4. Auditoría Final, Compilación, Suite Completa y Empaquetado `.vsix`

- [x] 4.1 Ejecutar `npm run typecheck`, `npm run build:all`, `npm test` (confirmando 0 errores y whitelist `GET` intacta en MCP Server + `SecretStorage` exclusivo + `0` imports de `vscode` en dominio/cliente/export + `0` `style=""` inline) y generar el paquete final con `npx @vscode/vsce package --allow-missing-repository`, verificando contenido con `vsce ls --tree` y reportando la ruta exacta del `.vsix` e instrucciones de importación manual en VS Code y Antigravity IDE.

## Workflow follow-up

- Probar visualmente en Extension Development Host (`F5`): Pantalla de Bienvenida, pulido dark-mode de `<select>` / `<input type="number">` / icono de cierre, `StatusBarItem` `TP actualizado hasta DD/MM/AAAA` y registro unitario de horas/comentarios.
- Archivar el cambio (`/openspec-archive-change 06-welcome-onboarding-and-release-vsix`) una vez validado.
