# Delta Spec: task-time-tracker

## Purpose

Define el cronómetro de trabajo en vivo por `Task` dentro de la extensión, permitiendo iniciar, pausar, reanudar y detener el conteo desde `Tiempos`, `Asignaciones`, `Árbol completo` o detalle de tarea, y registrar automáticamente el tiempo transcurrido en esa `Task` específica solo tras confirmación explícita del usuario con opción de editar `Remain`.

## ADDED Requirements

### Requirement: Inicio y visualización persistente del cronómetro por Task
El sistema SHALL mostrar un botón con ícono relleno de reloj (`fill="currentColor"`) en cada `Task` dentro de `Tiempos`, `Asignaciones`, `Árbol completo` y detalle de `Task`, permitiendo iniciar un cronómetro en vivo visible simultáneamente en un banner fijo del Sidebar y en la barra de estado del IDE (`$(watch) #ID HH:MM:SS`).

#### Scenario: Iniciar cronómetro sobre una Task desde Tiempos, Asignaciones o Árbol
- **GIVEN** el usuario está autenticado y visualiza una `Task` (por ejemplo `#161591`) en `Tiempos`, `Asignaciones`, `Árbol completo` o su panel de detalle
- **WHEN** hace clic en el botón con ícono de reloj de esa `Task`
- **THEN** el sistema SHALL iniciar el cronómetro en vivo para `#161591`, mostrar el reloj contador (`HH:MM:SS`) con el título de la tarea en un banner fijo superior del Sidebar y en la barra de estado del IDE
- **AND** SHALL ofrecer controles de `Pausar / Reanudar`, `Detener y guardar` y `Descartar`
- **AND** SHALL persistir el estado del cronómetro en `globalState` sin almacenar ninguna credencial ni token.

#### Scenario: Reemplazo controlado si ya existe otro cronómetro activo
- **GIVEN** el usuario ya tiene un cronómetro corriendo sobre la `Task #161591`
- **WHEN** pulsa el botón de reloj en otra `Task #161966`
- **THEN** el sistema SHALL pausar o pedir confirmación antes de cambiar el cronómetro activo para evitar pérdida accidental de tiempo acumulado.

### Requirement: Detención con confirmación obligatoria y ajuste de Remain
Al detener el cronómetro, el sistema SHALL calcular las horas transcurridas para la `Task` cronometrada y presentar un formulario de confirmación con `Spent (hours)` prellenado y un campo `Remain (hours)` editable (con descuento automático inicial), persistiendo el tiempo únicamente tras confirmación explícita del usuario.

#### Scenario: Detener cronómetro, ajustar Remain y confirmar registro de horas
- **GIVEN** el usuario trabajó 1 hora y 30 minutos (`1.5h`) en `Task #161591` (con `Remain = 5h`) y presiona `Detener y guardar`
- **WHEN** se abre el formulario de confirmación con `Spent = 1.5` y `Remain = 3.5` precalculado, el usuario ajusta `Remain` a `2` y presiona `Confirmar y guardar`
- **THEN** el sistema SHALL registrar `1.5h` con `Remain = 2` exclusivamente en `Task #161591` mediante el cliente manual de escritura usando credenciales de `SecretStorage`, limpiar el cronómetro activo y refrescar el Sidebar, la Hoja de tiempos y la Status Bar.

#### Scenario: Descartar cronómetro o error de red sanitizado al guardar
- **GIVEN** el usuario pulsa `Descartar` en el cronómetro, o falla `POST /api/v1/Times` con un error que incluye `access_token=<secreto>`
- **WHEN** se ejecuta la acción
- **THEN** al descartar SHALL reiniciarse el cronómetro sin llamar a Targetprocess, y ante error de red SHALL mantenerse el formulario abierto con el mensaje sanitizado sin exponer el `API_KEY`.
