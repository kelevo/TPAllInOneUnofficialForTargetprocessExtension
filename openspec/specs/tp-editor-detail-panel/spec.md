# tp-editor-detail-panel Specification

## Purpose

Define el contrato de comportamiento del panel dedicado de detalle de solo lectura que se abre en el área del editor a la derecha al seleccionar cualquier actividad desde el Sidebar `Target Process All In One` (`Árbol completo` o `Asignaciones`), mostrando metadatos estructurados, enlace seguro a Targetprocess y descripción HTML sanitizada.

## Requirements

### Requirement: Apertura del panel de detalle en el editor desde el Sidebar
El sistema MUST abrir (o actualizar si ya está abierto) un panel de detalle de solo lectura en el área del editor a la derecha al seleccionar cualquier entidad (`Feature`, `UserStory`, `Task`, `Bug`) desde `Árbol completo` o `Asignaciones` en el Sidebar.

#### Scenario: Selección de una tarjeta en Asignaciones o un nodo en Árbol completo
- **GIVEN** el usuario visualiza la lista de tarjetas en `Asignaciones` o el árbol en `Árbol completo` dentro del Sidebar
- **WHEN** hace clic en una actividad (por ejemplo, `Task #161582`)
- **THEN** el sistema consulta su detalle vía `GET` y abre o actualiza el panel de detalle en el área del editor a la derecha mostrando su información de solo lectura

#### Scenario: Cierre del panel de detalle
- **GIVEN** el panel de detalle está abierto en el editor
- **WHEN** el usuario hace clic en el botón de cierre (`×`) o cierra la pestaña del editor
- **THEN** el panel se cierra limpiamente sin alterar los filtros ni el estado del Sidebar

### Requirement: Estructura de metadatos, enlace externo y descripción HTML sanitizada
El sistema MUST presentar en el panel de detalle: badge de tipo (`Task`, `US`, `Bug`, `Feature`), `#ID` y título, tabla de metadatos (`Etapa`, `Proyecto`, `Equipo / Área`, `Entidad padre`, `Asignados`, `Progreso / Horas`, `Creado`, `Modificado`), enlace `Abrir en Targetprocess ↗` (`https://`) y descripción HTML sanitizada (o `Sin descripción registrada` cuando esté vacía).

#### Scenario: Renderizado completo de detalle con descripción sanitizada
- **GIVEN** Targetprocess devuelve el detalle de `#161582` con metadatos completos y una descripción HTML que incluye etiquetas inseguras (`<script>`, `onclick`, `javascript:`)
- **WHEN** el panel de detalle renderiza la entidad
- **THEN** muestra todos los metadatos en español, el enlace `https://` a la entidad en Targetprocess y la descripción sanitizada sin scripts ni manejadores de eventos, bajo CSP estricta con `nonce`

#### Scenario: Error sanitizado al cargar detalle en el editor
- **GIVEN** falla la petición `GET` del detalle de `#161582` con un error que incluye `access_token=<secreto>`
- **WHEN** el panel de detalle presenta el fallo
- **THEN** muestra un mensaje claro en español sin exponer el token ni URLs con parámetros sensibles

### Requirement: Listado de Tasks relacionadas al seleccionar una Feature
El sistema MUST consultar vía `GET` y listar las `Tasks` asociadas cuando el usuario abre el detalle de una `Feature`, ordenadas alfabéticamente y mostrando `#ID`, título, etapa, User Story padre y progreso/horas, permitiendo hacer clic en cualquier `Task` para navegar a su detalle de solo lectura.

#### Scenario: Apertura de detalle de Feature con Tasks asociadas
- **GIVEN** el usuario selecciona una `Feature` que tiene `Tasks` vinculadas a través de sus User Stories en Targetprocess
- **WHEN** se renderiza el panel de detalle de la `Feature`
- **THEN** el sistema muestra la sección `Tasks relacionadas` ordenada alfabéticamente con `#ID`, título, etapa y progreso/horas de cada Task
- **AND** al hacer clic en una Task de esa lista, el panel carga y muestra el detalle de dicha Task vía `GET`

#### Scenario: Feature sin Tasks asociadas
- **GIVEN** el usuario selecciona una `Feature` que no tiene `Tasks` registradas
- **WHEN** se renderiza el panel de detalle
- **THEN** la sección muestra un estado vacío claro en español (`No hay tasks asociadas a esta Feature`) sin errores

### Requirement: Visualización de comentarios con nombre de autor en el detalle de Task
El sistema MUST consultar vía `GET` los comentarios aplicados al abrir el detalle de un `Task` (sin permitir agregar ni editar comentarios), mostrando el nombre completo del autor (`Owner`), la fecha del comentario y su contenido HTML estrictamente sanitizado.

#### Scenario: Task con comentarios aplicados por miembros del equipo
- **GIVEN** el usuario selecciona un `Task` que tiene comentarios registrados en Targetprocess
- **WHEN** se renderiza el panel de detalle del `Task`
- **THEN** muestra la sección `Comentarios` con cada comentario incluyendo el nombre del autor, la fecha (`DD/MM/YYYY`) y el cuerpo formateado con HTML sanitizado (sin scripts ni eventos inline)

#### Scenario: Task sin comentarios o sin autor disponible
- **GIVEN** un `Task` no tiene comentarios o algún comentario carece de campo `Owner`
- **WHEN** se renderiza la sección de comentarios
- **THEN** si no hay comentarios muestra `Sin comentarios registrados`, y si falta `Owner` muestra `Usuario desconocido` sin errores ni textos `undefined`

#### Scenario: Neutralización de XSS en comentarios de Targetprocess
- **GIVEN** un comentario devuelto por Targetprocess contiene `<script>`, `<iframe>`, `onerror` o enlaces `javascript:`
- **WHEN** el sistema prepara los comentarios para el panel de detalle
- **THEN** el sanitizador elimina todo código ejecutable y esquemas inseguros antes de renderizarlo bajo CSP estricta con `nonce`

### Requirement: Color de acento del tema activo en íconos y controles del panel de detalle
El sistema MUST aplicar el color de acento del tema activo de VS Code / Antigravity IDE a los íconos (como el botón de cierre), enlaces y badges de etapa del panel de detalle sin usar colores hexadecimales fijos que ignoren el tema.

#### Scenario: Adaptación del panel de detalle al color de acento del tema
- **GIVEN** el usuario tiene activo un tema con un color de acento definido en VS Code / Antigravity IDE
- **WHEN** abre el panel de detalle de una entidad
- **THEN** los íconos, badges de acento y enlaces reflejan las variables CSS de acento del tema activo

### Requirement: Captura rápida de horas directamente desde el detalle de Task
El panel de detalle de cualquier `Task` SHALL ofrecer un control directo para registrar horas junto a la fila `Progreso / Horas`, sin importar desde qué pestaña o buscador se haya abierto la tarea.

#### Scenario: Registrar horas desde el detalle de una Task
- **GIVEN** el usuario abre el detalle de una `Task` (desde `Tiempos`, `"Busca para agregar"`, `Asignaciones`, `Árbol` o `Notificaciones`)
- **WHEN** hace clic en el botón de agregar horas en la fila `Progreso / Horas`, captura `Spent (hours)` (con descuento automático de `Remain`), fecha en formato `DD/MM/AAAA` mediante calendario y comentario opcional y confirma con `Guardar horas`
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
- **THEN** el panel de detalle SHALL mostrar los datos completos disponibles para ese tipo: etapa real, proyecto, equipo/área, entidad padre (incluyendo Epic en Features), asignados, progreso/esfuerzo/horas invertidas y restantes, fechas (`Creado`, `Modificado`, `Planeado` cuando aplique), Release/Tags, descripción sanitizada, `Custom fields` completos y entregables relacionados.

### Requirement: Consistencia de botones, etiquetas de IA e íconos rellenos en el detalle
Todos los botones junto a un `<select>` o dentro de secciones internas del detalle SHALL compartir la misma altura visual que los selectores con texto centrado, y los botones de generación asistida por IA SHALL mostrar `"Generar con IA"` con un ícono monocromático relleno (`fill`).

#### Scenario: Alineación de botones y etiqueta "Generar con IA"
- **GIVEN** el usuario visualiza el panel de detalle de una entidad con selector de `Etapa` + botón `Cambiar`, botones de IA en `Comentarios Estatus`, `Objetivo` y `+ Add comment`, y botón `Guardar campos`
- **WHEN** se renderiza la vista
- **THEN** los botones adyacentes a `<select>` y en secciones internas SHALL tener la misma altura que los `<select>` con su texto centrado
- **AND** los botones de generación IA SHALL mostrar el texto `"Generar con IA"` acompañado de un ícono SVG monocromático relleno (`fill="currentColor"`) en lugar de emojis.
