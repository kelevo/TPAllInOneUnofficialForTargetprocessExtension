# Delta Spec: tp-editor-detail-panel

## ADDED Requirements

### Requirement: Captura rápida de horas directamente desde el detalle de Task
El panel de detalle de cualquier `Task` SHALL ofrecer un control directo para registrar horas junto a la fila `Progreso / Horas`, sin importar desde qué pestaña o buscador se haya abierto la tarea.

#### Scenario: Registrar horas desde el detalle de una Task
- **GIVEN** el usuario abre el detalle de una `Task` (desde `Tiempos`, `"Busca para agregar"`, `Asignaciones`, `Árbol` o `Notificaciones`)
- **WHEN** hace clic en el botón de agregar horas en la fila `Progreso / Horas`, captura `Spent (hours)` (con descuento automático de `Remain`), fecha y comentario opcional y confirma con `Guardar`
- **THEN** el sistema SHALL persistir el tiempo en Targetprocess usando las credenciales de `SecretStorage`, actualizar en pantalla los valores de `Progreso / Horas`, refrescar el Sidebar y actualizar el indicador de fecha en la barra de estado.

#### Scenario: Error de validación o red al registrar horas desde el detalle
- **GIVEN** el usuario intenta guardar horas inválidas (`<= 0`) o la petición `POST` falla con un error que contiene `access_token=<secreto>`
- **WHEN** se procesa el envío
- **THEN** el sistema SHALL rechazar valores inválidos antes de llamar a la API y sanitizar cualquier error de red para no exponer tokens ni credenciales.

### Requirement: Resolución exacta de etapa actual por Proceso y completitud de datos en Proyectos, Features, User Stories y Tasks
El sistema SHALL resolver la etapa actual y los estados disponibles de cada entidad respetando el `Process` del proyecto al que pertenece, y SHALL recuperar los campos completos de `Project`, `Feature`, `UserStory` y `Task`.

#### Scenario: Etapa actual de un Feature con proceso personalizado en español
- **GIVEN** un `Feature` pertenece a un proyecto cuyo proceso define estados en español (`Abierto`, `Planeado`, `Análisis y Diseño`, `Desarrollo`, `Pruebas`, `Implementación y Capacitación`, `Terminado`) y su estado actual es `Implementación y Capacitación`
- **WHEN** el usuario abre el detalle del `Feature`
- **THEN** el selector `Etapa` SHALL mostrar las opciones del proceso real del proyecto y tener seleccionada exactamente `Implementación y Capacitación` (nunca `Open` de otro proceso).

#### Scenario: Completitud de metadatos en Proyectos, Features, User Stories y Tasks
- **GIVEN** el usuario abre el detalle de un `Project`, `Feature`, `UserStory` o `Task`
- **WHEN** se consulta la entidad mediante `GET` sobre `HTTPS`
- **THEN** el panel de detalle SHALL mostrar los datos completos disponibles para ese tipo: etapa real, proyecto, equipo/área, entidad padre, asignados, progreso/esfuerzo/horas invertidas y restantes, fechas (`Creado`, `Modificado`, `Inicio/Fin planeado` cuando aplique), descripción sanitizada, `Custom fields` completos y entregables relacionados.

### Requirement: Consistencia de botones, etiquetas de IA e íconos rellenos en el detalle
Todos los botones junto a un `<select>` o dentro de secciones internas del detalle SHALL compartir la misma altura visual que los selectores con texto centrado, y los botones de generación asistida por IA SHALL mostrar `"Generar con IA"` con un ícono monocromático relleno (`fill`).

#### Scenario: Alineación de botones y etiqueta "Generar con IA"
- **GIVEN** el usuario visualiza el panel de detalle de una entidad con selector de `Etapa` + botón `Cambiar`, botones de IA en `Comentarios Estatus`, `Objetivo` y `+ Add comment`, y botón `Guardar campos`
- **WHEN** se renderiza la vista
- **THEN** los botones adyacentes a `<select>` y en secciones internas SHALL tener la misma altura que los `<select>` con su texto centrado
- **AND** los botones de generación IA SHALL mostrar el texto `"Generar con IA"` acompañado de un ícono SVG monocromático relleno (`fill="currentColor"`) en lugar de emojis.
