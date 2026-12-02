# Spec Delta: Panel de Detalle — Tasks de Feature, Comentarios con Autor y Acento del Tema

## ADDED Requirements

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
