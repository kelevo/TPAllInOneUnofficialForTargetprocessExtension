# Spec Delta: Fase 6 — Pantalla de Bienvenida, Pulido UI, Integridad Unitaria, Status Bar / Recordatorio 17:00 y Release `.vsix`

## Purpose

Define el contrato de comportamiento, seguridad y calidad visual para la pantalla de bienvenida/onboarding con créditos, el pulido dark-mode de controles UI, el endurecimiento de integridad unitaria y pertenencia en las escrituras manuales de UI, el indicador de última actualización en la Status Bar con recordatorio diario a las 17:00 hrs y el empaquetado final `.vsix`.

## ADDED Requirements

### Requirement: Pantalla de Bienvenida / Onboarding automática y manual con créditos
El sistema MUST mostrar un panel Webview de Bienvenida automáticamente en la primera instalación o cuando la versión instalada sea distinta a la última registrada en `globalState`, y MUST permitir abrirlo manualmente mediante el comando `TP: Mostrar Pantalla de Bienvenida`, presentando un tour navegable de todas las capacidades (Árbol/Asignaciones, Hoja de tiempos + Add Time, Comentarios, MCP Read-Only y las 5 Skills `/tp-*`) y créditos destacados para Patrick J. Hernandez.

#### Scenario: Apertura automática única al instalar o actualizar versión
- **GIVEN** el usuario instala la extensión por primera vez o actualiza a una versión distinta a `lastSeenWelcomeVersion` en `globalState`
- **WHEN** la extensión se activa
- **THEN** se abre el panel Webview de Bienvenida con CSP estricta (`nonce` y cero `style=""` inline) y se guarda la versión actual en `globalState` sin almacenar credenciales
- **AND** en reinicios posteriores de la misma versión el panel no se reabre automáticamente

#### Scenario: Invocación manual y navegación por el tour de capacidades y créditos
- **GIVEN** el usuario ejecuta el comando `TP: Mostrar Pantalla de Bienvenida`
- **WHEN** el panel Webview se despliega
- **THEN** muestra el tour navegable cubriendo Árbol/Asignaciones, Hoja de Tiempos + Add Time, Comentarios, MCP Server Read-Only y las 5 Skills `/tp-*` (`/tp-analiza`, `/tp-spec`, `/tp-audita`, `/tp-drift`, `/tp-resumen`)
- **AND** muestra la sección de créditos atribuyendo el desarrollo e inicio de arquitectura a Patrick J. Hernandez

### Requirement: Pulido visual dark-mode en modales, selectores y campos numéricos
El sistema MUST utilizar iconos SVG oficiales del proyecto en los botones de cierre de modales (sin caracteres planos como `×`), MUST asegurar suficiente espacio derecho (`padding-right`) en todos los `<select>` para separar el texto del chevron desplegable, y MUST ocultar los spinners nativos blancos en todos los `<input type="number">`.

#### Scenario: Controles de UI libres de artefactos visuales en modo oscuro
- **GIVEN** se renderizan el Sidebar, la Hoja de tiempos semanal, el Panel de detalle y el Panel de bienvenida
- **WHEN** se inspeccionan el botón de cierre del modal `Add Time`, los elementos `<select>` y los `<input type="number">`
- **THEN** el botón de cierre usa el icono SVG oficial de cierre y no el carácter plano `×`
- **AND** los `<select>` reservan `padding-right` amplio para el chevron y los `<input type="number">` ocultan `::-webkit-inner-spin-button`, `::-webkit-outer-spin-button` y usan `appearance: textfield`

### Requirement: Integridad unitaria, pertenencia y bloqueo anti-doble envío en escrituras manuales UI
El sistema MUST garantizar que cada `POST /api/v1/Times` y `POST /api/v1/Comments` impacte exclusivamente un único `entityId` entero positivo (`> 0`) y `entityType` exacto de la entidad seleccionada en la UI, validando pertenencia del usuario autenticado (`loggeduser`), mostrando confirmación del `#ID` y título destino, bloqueando doble envío concurrente (`inFlight` lock) y manteniendo 100% intacta la whitelist `GET` del MCP Server.

#### Scenario: Rechazo de payloads masivos, IDs inválidos o entidades ajenas
- **GIVEN** una solicitud de escritura manual desde el Webview hacia `POST /api/v1/Times` o `POST /api/v1/Comments`
- **WHEN** el payload contiene un arreglo de IDs, un `entityId <= 0`, un `entityType` no permitido o un `entityId` que no coincide con la actividad asignada/seleccionada actualmente en el panel
- **THEN** la operación es rechazada antes de abrir cualquier conexión HTTP hacia Targetprocess
- **AND** no se altera ninguna otra actividad ni se filtran secretos en el mensaje de error

#### Scenario: Bloqueo de doble envío concurrente y protección ante cambio rápido de selección
- **GIVEN** el usuario pulsa `Save` en `Add Time` o `Add comment` en el panel de detalle mientras una escritura ya está en vuelo (`inFlight`)
- **WHEN** se intenta disparar un segundo envío simultáneo o cambia la selección de actividad durante la operación
- **THEN** el segundo envío es ignorado mientras persiste el bloqueo `inFlight` y la petición original conserva su `entityId` inmutable capturado al abrir el formulario

### Requirement: Indicador en Status Bar y recordatorio diario a las 17:00 hrs
El sistema MUST mostrar un `StatusBarItem` con `$(clock) TP actualizado hasta DD/MM/AAAA` desde la última fecha con horas registradas (`GET /api/v1/Times`), refrescándolo tras guardar horas y abriendo la Hoja de tiempos al hacer clic; además MUST ejecutar un temporizador diario en memoria que a partir de las 17:00 hrs (lunes a viernes) notifique una única vez al día si faltan las horas de hoy.

#### Scenario: Visualización, formato y refresco del StatusBarItem
- **GIVEN** el usuario está autenticado y tiene horas registradas en Targetprocess hasta el `2026-11-28`
- **WHEN** la extensión carga o el usuario guarda nuevas horas desde `Add Time`
- **THEN** el `StatusBarItem` muestra `$(clock) TP actualizado hasta 28/11/2026`
- **AND** al hacer clic sobre el indicador se abre la vista de Hoja de tiempos semanal

#### Scenario: Estado sin configurar o sin horas registradas en StatusBarItem
- **GIVEN** el usuario no ha configurado su `API_KEY` en `SecretStorage` o no tiene registros en `GET /api/v1/Times`
- **WHEN** se actualiza el indicador de la barra de estado
- **THEN** el `StatusBarItem` muestra un estado informativo en español sin exponer errores técnicos ni credenciales

#### Scenario: Disparo único del recordatorio diario a las 17:00 hrs en días hábiles
- **GIVEN** es un día hábil (lunes a viernes), la hora local es igual o posterior a las 17:00 hrs, la última fecha con horas en TP es anterior a hoy y no se ha notificado hoy en `globalState`
- **WHEN** se evalúa el temporizador diario
- **THEN** se muestra `vscode.window.showInformationMessage` con el texto `"Actualiza tus horas de hoy en Targetprocess"` y el botón `"Abrir Hoja de tiempos"`
- **AND** se registra la fecha de hoy en `globalState` para no repetir la notificación durante el mismo día

### Requirement: Empaquetado final `.vsix` verificado y listo para importación manual
El sistema MUST compilar TypeScript (`tsc --noEmit`), generar los bundles de extensión y MCP Server (`dist/extension.js` y `dist/mcp-server.js`), aprobar el 100% de la suite de Vitest sin errores y generar el paquete `.vsix` en la raíz del workspace mediante `vsce package`, listo para `Install from VSIX...` en VS Code y Antigravity IDE.

#### Scenario: Generación reproducible del paquete `.vsix` de release
- **GIVEN** el código fuente compilado y validado con 0 errores de tipo y 100% de pruebas Vitest en verde
- **WHEN** se ejecuta el empaquetado `.vsix`
- **THEN** se produce `tp-extension-vsc-atg-0.1.0.vsix` en la raíz del repositorio incluyendo `dist/extension.js`, `dist/mcp-server.js`, iconos y las 5 Skills `/tp-*`, sin incluir `.env`, tokens ni archivos de prueba
