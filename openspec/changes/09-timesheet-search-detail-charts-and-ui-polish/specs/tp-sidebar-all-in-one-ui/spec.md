# Delta Spec: tp-sidebar-all-in-one-ui

## ADDED Requirements

### Requirement: Pestaña inicial en Tiempos (día actual) y precarga de notificaciones al iniciar el IDE
Al abrir la extensión, el Sidebar SHALL abrir directamente en la pestaña `Tiempos` enfocada en el día corriente, y las notificaciones pendientes SHALL evaluarse automáticamente al iniciar el IDE sin requerir que el usuario abra primero el panel lateral.

#### Scenario: Apertura inicial de la extensión en Tiempos del día actual
- **GIVEN** el usuario tiene credenciales válidas configuradas en `SecretStorage`
- **WHEN** abre por primera vez el panel lateral de la extensión en una sesión
- **THEN** la pestaña activa por defecto SHALL ser `Tiempos` (no `Árbol completo`) con el día actual seleccionado.

#### Scenario: Notificaciones visibles desde el arranque del IDE sin abrir el Sidebar
- **GIVEN** el usuario abre VS Code / Antigravity IDE con credenciales válidas almacenadas en `SecretStorage` y tiene notificaciones sin leer (tareas con 0h restantes, US/Features listas para cerrar, alertas QA o recordatorio diario)
- **WHEN** finaliza la activación de la extensión (`onStartupFinished`) antes de abrir el Sidebar
- **THEN** el sistema SHALL precargar las notificaciones en segundo plano mediante `GET`, mostrar de inmediato el contador de notificaciones sin leer en la barra de estado y emitir las notificaciones nativas deduplicadas del IDE
- **AND** al abrir posteriormente el Sidebar, el `view.badge` SHALL reflejar inmediatamente el conteo precargado sin demora.

#### Scenario: Estado no configurado y fallo de red en precarga de notificaciones
- **GIVEN** no existe `API_KEY` en `SecretStorage` o falla la precarga en segundo plano con un error que contiene `access_token=<secreto>`
- **WHEN** se ejecuta la activación de la extensión
- **THEN** si no hay credenciales no SHALL mostrarse ningún contador ni error intrusivo, y si ocurre un fallo HTTP SHALL registrarse en el canal de logs de forma sanitizada sin exponer secretos.

### Requirement: Uniformidad de íconos monocromáticos rellenos (`fill`) en toda la extensión
Todos los íconos SVG de la interfaz de la extensión (Sidebar, Hoja de tiempos, Detalle, Bienvenida y comandos) SHALL utilizar trazos rellenos (`fill="currentColor"`) en lugar de íconos de contorno (`fill="none"` / `stroke="currentColor"`).

#### Scenario: Auditoría de íconos fill en todos los Webviews
- **GIVEN** se generan los HTML de Sidebar, Hoja de tiempos, Detalle y Bienvenida
- **WHEN** se inspeccionan los elementos `<svg>` de íconos de interfaz
- **THEN** todos los íconos SHALL emplear estilo relleno monocromático `fill` (sin íconos de interfaz con `fill="none"` ni `stroke="currentColor"`).
