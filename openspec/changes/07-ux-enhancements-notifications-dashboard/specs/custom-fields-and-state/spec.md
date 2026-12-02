# Spec Delta: Campos Personalizados y Cambio de Estado en Detalle

## Purpose

Define la visualización de la sección `Custom fields` en el detalle de `Feature`, `Task`, `UserStory` y `Bug`, la edición manual segura únicamente de `Comentarios Estatus` y `Objetivo`, y el cambio manual de estado (`EntityState`) desde el panel de detalle manteniendo el MCP Server en modo solo lectura.

## ADDED Requirements

### Requirement: Visualización de Custom fields y edición restringida a Comentarios Estatus y Objetivo
El sistema MUST mostrar en el panel de detalle de `Feature`, `Task`, `UserStory` y `Bug` la sección desplegable `Custom fields` con los campos personalizados devueltos por Targetprocess, permitiendo editar manualmente únicamente `Comentarios Estatus` y `Objetivo` y guardando mediante `POST /api/v1/<Collection>/<id>` solo tras pulsar Guardar.

#### Scenario: Renderizado de Custom fields con solo dos campos editables
- **GIVEN** el usuario abre el detalle de una `Feature` o `Task` con campos personalizados (`FU Target Q`, `Asignado`, `Prioridad Area`, `Comentarios Estatus`, `Objetivo`, `SpecRef`)
- **WHEN** el panel de detalle renderiza la sección `Custom fields`
- **THEN** muestra todos los campos personalizados con sus valores actuales sanitizados
- **AND** únicamente `Comentarios Estatus` y `Objetivo` ofrecen controles de edición y botón Guardar

#### Scenario: Rechazo de edición de Custom fields no autorizados y sanitización de errores
- **GIVEN** una solicitud para actualizar campos personalizados en una entidad
- **WHEN** se intenta modificar un campo distinto de `Comentarios Estatus` u `Objetivo`, o falla `POST /api/v1/<Collection>/<id>` con un error que contiene `access_token`
- **THEN** cualquier campo no autorizado es rechazado antes de abrir conexión HTTP
- **AND** cualquier error se muestra sanitizado (`[REDACTED]`) sin exponer el `API_KEY` de `SecretStorage`

### Requirement: Cambio manual de estado (EntityState) en el panel de detalle
El sistema MUST ofrecer en el panel de detalle un selector de estado (`EntityState`) con los estados válidos de la entidad (por ejemplo `Abierto`, `Planeado`, `En Progreso`, `En Pruebas`, `Terminado`), aplicando el cambio vía `POST /api/v1/<Collection>/<id>` solo tras confirmación explícita del usuario y con bloqueo `inFlight` anti-doble envío.

#### Scenario: Cambio manual exitoso de estado con refresco inmediato
- **GIVEN** el usuario abre el detalle de una `Task`, `UserStory`, `Bug` o `Feature` actualmente en `En Pruebas`
- **WHEN** selecciona `Terminado` en el selector de estado y confirma la actualización
- **THEN** el sistema envía `POST /api/v1/<Collection>/<id>` únicamente para ese `entityId` único usando el `API_KEY` de `SecretStorage`
- **AND** refresca el detalle, el Sidebar y el motor de notificaciones inteligentes

#### Scenario: Protección anti-stale y aislamiento del MCP Server Read-Only
- **GIVEN** el usuario cambia rápidamente a otra actividad o se inspecciona el servidor MCP
- **WHEN** llega una petición de cambio de estado para un `entityId` distinto al detalle abierto o se evalúa `HttpTransport` del MCP
- **THEN** el cambio desfasado es rechazado sin ejecutar peticiones HTTP
- **AND** el servidor MCP permanece 100% `GET` sin ninguna tool de mutación
