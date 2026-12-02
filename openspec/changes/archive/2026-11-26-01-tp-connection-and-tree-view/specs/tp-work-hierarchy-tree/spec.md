# Spec Delta: Vista de Árbol de Jerarquía de Trabajo en Targetprocess

## Purpose

Define el contrato de comportamiento para la vista de árbol de solo lectura en el Activity Bar de VS Code / Antigravity IDE que presenta la jerarquía de trabajo asignada al usuario autenticado en Targetprocess, con sus metadatos clave, refresco manual y estados claros en español.

## ADDED Requirements

### Requirement: Vista de árbol de jerarquía asignada en el Activity Bar
El sistema MUST exponer un contenedor en el Activity Bar con una vista de árbol que muestre únicamente el trabajo asignado al usuario autenticado, organizado en la jerarquía `Proyecto > Feature > User Story > Tasks / Bugs` mediante consultas HTTP de solo lectura (`GET`).

#### Scenario: Visualización de jerarquía completa asignada al usuario
- **GIVEN** el usuario está autenticado y tiene asignadas entidades en Targetprocess vinculadas a un Proyecto, una Feature, una User Story y Tasks/Bugs
- **WHEN** abre la vista de Targetprocess en el Activity Bar
- **THEN** el árbol muestra el nodo de Proyecto en el nivel raíz, expandible hacia sus Features, estas hacia sus User Stories y estas hacia sus Tasks y Bugs asignados

#### Scenario: Exclusión de entidades no asignadas al usuario autenticado
- **GIVEN** existen múltiples proyectos y entidades en Targetprocess asignadas a otros miembros del equipo
- **WHEN** el sistema carga la vista de árbol para el usuario autenticado
- **THEN** únicamente se muestran las ramas correspondientes a entidades asignadas al usuario autenticado (junto con sus nodos ancestros necesarios para preservar la jerarquía)

### Requirement: Resolución resiliente de entidades con jerarquía parcial
El sistema MUST agrupar de forma consistente las entidades asignadas que carezcan de algún nodo intermedio en Targetprocess (por ejemplo, una User Story sin Feature o un Bug/Task asignado sin User Story padre) para que ninguna actividad asignada al usuario quede oculta.

#### Scenario: User Story asignada sin Feature asociada
- **GIVEN** el usuario autenticado tiene asignada una User Story perteneciente a un Proyecto pero sin Feature asignada en Targetprocess
- **WHEN** se construye el árbol de actividades
- **THEN** la User Story se muestra bajo su Proyecto dentro de un nodo agrupador claro en español (por ejemplo, `Sin Feature`)

#### Scenario: Task o Bug asignado directamente sin User Story padre
- **GIVEN** el usuario autenticado tiene asignado un Bug a nivel de Proyecto o Feature sin User Story padre
- **WHEN** se construye el árbol de actividades
- **THEN** el Bug permanece visible bajo el ancestro disponible (Proyecto o Feature) dentro de un nodo agrupador claro en español (por ejemplo, `Sin User Story`)

### Requirement: Metadatos visibles en cada nodo del árbol
El sistema MUST mostrar en cada nodo de entidad su ID real de Targetprocess (formato `#<id>`, por ejemplo `#142121`), su código o título, su estado actual y su progreso o esfuerzo/horas cuando estos datos estén disponibles en la API.

#### Scenario: Renderizado de nodo con todos los metadatos disponibles
- **GIVEN** una User Story asignada con ID `142121`, título `Integrar autenticación`, estado `In Progress`, esfuerzo/horas `4h / 8h` (o progreso `50%`)
- **WHEN** el nodo se renderiza en la vista de árbol
- **THEN** el elemento muestra `#142121`, el título `Integrar autenticación`, el estado `In Progress` y la información de progreso/horas en su etiqueta/descripción y tooltip detallado

#### Scenario: Renderizado de nodo sin información de progreso u horas
- **GIVEN** una entidad asignada cuyos campos de progreso u horas no están presentes o son nulos en Targetprocess
- **WHEN** el nodo se renderiza en la vista de árbol
- **THEN** el elemento muestra su ID `#<id>`, título y estado actual sin errores de formato ni textos como `undefined` o `NaN`

### Requirement: Acción de refresco manual de actividades
El sistema MUST proveer el comando y botón de barra de título `TP: Actualizar Actividades` para recargar desde Targetprocess la jerarquía asignada al usuario autenticado.

#### Scenario: Actualización manual exitosa
- **GIVEN** el usuario tiene una sesión activa y la vista de árbol abierta
- **WHEN** hace clic en `TP: Actualizar Actividades` o ejecuta el comando desde la paleta
- **THEN** el sistema consulta nuevamente Targetprocess vía `GET` y actualiza los nodos del árbol con los datos más recientes

#### Scenario: Actualización solicitada sin sesión configurada
- **GIVEN** no existen credenciales configuradas en `vscode.SecretStorage`
- **WHEN** el usuario ejecuta `TP: Actualizar Actividades`
- **THEN** el sistema muestra un aviso en español indicando que debe configurar la conexión y ofrece iniciar `TP: Configurar Conexión`

### Requirement: Estados vacíos, sin conexión y de error claros en español
El sistema MUST presentar mensajes de estado claros en español cuando no exista conexión configurada, cuando el usuario no tenga actividades asignadas o cuando ocurra un error al consultar Targetprocess.

#### Scenario: Vista abierta por primera vez sin credenciales
- **GIVEN** no hay `API_KEY` guardado en `vscode.SecretStorage`
- **WHEN** el usuario abre la vista de Targetprocess en el Activity Bar por primera vez
- **THEN** la vista muestra un estado de bienvenida en español explicando que no hay conexión configurada, con una acción directa para ejecutar `TP: Configurar Conexión`

#### Scenario: Usuario autenticado sin actividades asignadas
- **GIVEN** el usuario está autenticado correctamente pero Targetprocess no devuelve entidades asignadas para su usuario
- **WHEN** se carga o refresca la vista de árbol
- **THEN** la vista muestra un mensaje de estado vacío claro en español indicando que no hay actividades asignadas actualmente

#### Scenario: Error de autenticación o red al cargar el árbol
- **GIVEN** el `API_KEY` expiró (`401`/`403`) o Targetprocess no responde al cargar las actividades
- **WHEN** falla la carga del árbol
- **THEN** la vista muestra un estado de error claro y sanitizado en español (sin exponer tokens ni URLs sensibles) con opción para reintentar o reconfigurar la conexión
