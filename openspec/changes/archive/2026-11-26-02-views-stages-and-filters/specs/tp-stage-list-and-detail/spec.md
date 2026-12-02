# Spec Delta: Lista de Actividades por Etapas y Detalle de Solo Lectura

## Purpose

Define el contrato de comportamiento para visualizar las actividades de una vista de Targetprocess en formato de lista densa organizada por pestañas de etapas del flujo, junto con un panel de detalle de solo lectura con sanitización estricta de HTML.

## ADDED Requirements

### Requirement: Pestañas de etapas en formato lista
El sistema MUST organizar las actividades de la vista seleccionada mediante pestañas de etapas en formato lista (sin tablero pesado de tarjetas), incluyendo la pestaña `Todas` y las etapas estándar `To Do (Abierto)`, `Planeado`, `En progreso`, `En pruebas`, `Preliberacion a QA` y `Terminado`, con contadores por etapa.

#### Scenario: Navegación entre pestañas de etapas con contadores
- **GIVEN** la vista activa contiene actividades distribuidas en distintas etapas del flujo
- **WHEN** el usuario selecciona la pestaña `En progreso` o `En pruebas`
- **THEN** la lista muestra únicamente los ítems pertenecientes a esa etapa y cada pestaña refleja su contador actualizado de elementos

#### Scenario: Manejo seguro de etapas adicionales o variantes de nombre
- **GIVEN** la instancia de Targetprocess devuelve actividades con variantes de nombre (como `Open`, `In Progress`, `Preliberación a QA`, `Done`) o una etapa personalizada adicional (como `Bloqueado`)
- **WHEN** el sistema agrupa las actividades por etapa
- **THEN** normaliza las variantes conocidas hacia su etapa estándar correspondiente y preserva cualquier etapa adicional como pestaña segura sin ocultar ninguna actividad

### Requirement: Metadatos de solo lectura en cada fila de la lista
El sistema MUST mostrar en cada fila de la lista de actividades su ID real (`#<id>`), código/título, tipo de entidad (`US`, `Task`, `Bug`, `Feature`), entidad padre (`Feature`, `US` o `Proyecto`), etapa actual, progreso/horas si están disponibles y fechas relevantes sin exponer controles de edición.

#### Scenario: Renderizado de ítem con metadatos completos
- **GIVEN** una User Story `#142121` con título `Integrar filtros`, tipo `US`, padre `Feature #200`, etapa `En progreso`, progreso `50%` (`4h / 8h`) y fecha de modificación válida
- **WHEN** se renderiza su fila en la lista
- **THEN** la fila muestra `#142121`, `US`, `Integrar filtros`, referencia a su entidad padre, etapa `En progreso`, progreso/horas y fecha relevante en formato legible

#### Scenario: Renderizado seguro cuando faltan campos opcionales
- **GIVEN** un ítem carece de horas, progreso, entidad padre o fechas planificadas
- **WHEN** se renderiza su fila en la lista
- **THEN** el sistema muestra los campos disponibles de forma limpia sin valores `undefined`, `null` ni `NaN`

### Requirement: Panel de detalle de solo lectura con HTML sanitizado
El sistema MUST permitir seleccionar cualquier ítem de la lista para inspeccionar su detalle de solo lectura (descripción sanitizada, metadatos completos, asignados, fechas y enlace de referencia seguro hacia Targetprocess), prohibiendo cualquier edición o ejecución de scripts embebidos.

#### Scenario: Selección de ítem con descripción HTML segura
- **GIVEN** el usuario selecciona el ítem `#142121` en la lista
- **WHEN** el sistema consulta su detalle vía `GET` y lo renderiza en el panel de detalle
- **THEN** muestra sus metadatos, fechas, asignados, enlace `https://` a la entidad en Targetprocess y la descripción formateada en modo estrictamente solo lectura

#### Scenario: Neutralización de HTML malicioso o inseguro en descripciones
- **GIVEN** la descripción devuelta por Targetprocess contiene etiquetas `<script>`, `<iframe>`, atributos `onerror`/`onclick` o enlaces `javascript:`
- **WHEN** el sistema prepara el contenido para mostrarlo en el panel de detalle
- **THEN** el sanitizador elimina todos los scripts, manejadores de eventos y esquemas peligrosos antes de renderizarlo, evitando cualquier ejecución de código en el Webview

### Requirement: Estados vacíos y de error claros en español en la lista y detalle
El sistema MUST mostrar mensajes claros en español cuando una etapa no tiene actividades visibles, cuando la vista está vacía o cuando ocurre un error al consultar el detalle de un ítem, manteniendo sanitizados todos los mensajes de error.

#### Scenario: Etapa sin actividades tras aplicar filtros
- **GIVEN** el usuario selecciona la pestaña `Preliberacion a QA` donde actualmente no hay actividades coincidentes
- **WHEN** se renderiza la lista
- **THEN** el sistema muestra un estado vacío claro en español indicando que no hay actividades en esa etapa

#### Scenario: Error sanitizado al cargar detalle de un ítem
- **GIVEN** falla la petición `GET` del detalle del ítem `#142121` con un error que contiene `access_token=<secreto>`
- **WHEN** se muestra el error en el panel de detalle
- **THEN** el mensaje se presenta en español sin incluir el token ni la URL con parámetros sensibles
