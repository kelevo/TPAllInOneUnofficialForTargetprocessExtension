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
