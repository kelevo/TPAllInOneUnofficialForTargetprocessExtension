# Spec Delta: Fase 5 — Escritura Manual en UI (Modal Add Time y Comentarios)

## Purpose

Define el contrato de comportamiento y seguridad para las operaciones de escritura manual iniciadas exclusivamente por el usuario humano desde la UI Webview de la extensión (`POST /api/v1/Times` mediante modal `Add Time` en la Hoja de tiempos semanal y `POST /api/v1/Comments` mediante `+ Add comment` en el panel de detalle), manteniendo el aislamiento estricto de solo lectura (`GET`) en el MCP Server y las Skills `/tp-*`.

## ADDED Requirements

### Requirement: Aislamiento estricto entre escritura manual en UI y MCP Server Read-Only
El sistema MUST mantener el transporte HTTP de lectura (`HttpTransport`), el servidor MCP (`dist/mcp-server.js` y puente local) y todas las Skills `/tp-*` estrictamente en modo solo lectura (`GET` únicamente, 4 tools `readOnlyHint: true`), habilitando únicamente peticiones `POST` a través de un transporte dedicado (`UiWriteHttpTransport`) invocado exclusivamente por acciones explícitas del usuario en los paneles Webview, prohibiendo `PUT`, `PATCH` y `DELETE`.

#### Scenario: Rechazo de métodos de mutación en HttpTransport del MCP Server
- **GIVEN** el servidor MCP y `HttpTransport` están activos junto con la nueva capa de escritura en UI
- **WHEN** se inspeccionan las tools del servidor MCP o se intenta validar `POST`, `PUT`, `PATCH` o `DELETE` en `HttpTransport`
- **THEN** `HttpTransport` rechaza cualquier método distinto de `GET` con `TpReadOnlyViolationError`
- **AND** el servidor MCP expone exactamente las 4 tools de solo lectura sin ninguna tool de escritura

#### Scenario: Rechazo de verbos no autorizados en UiWriteHttpTransport
- **GIVEN** el transporte dedicado de escritura manual en UI (`UiWriteHttpTransport`)
- **WHEN** se intenta ejecutar un método `PUT`, `PATCH` o `DELETE`
- **THEN** el transporte bloquea la operación en tiempo de ejecución antes de abrir conexión HTTP

### Requirement: Modal "Add Time" en la Hoja de tiempos semanal
El sistema MUST abrir un modal "Add Time" al hacer clic en cualquier celda de día/actividad en la tabla de `Hoja de tiempos`, preseleccionando la actividad (`#ID`, título, proyecto padre) y la fecha elegida, permitiendo editar `Spent (hours)`, `Remain (hours)` y `Description`, y ejecutando `POST /api/v1/Times` exclusivamente tras pulsar `Save` para actualizar de inmediato los totales diarios y semanales.

#### Scenario: Registro manual exitoso de horas mediante modal Add Time
- **GIVEN** el usuario autenticado visualiza la tabla semanal de `Hoja de tiempos` y hace clic en la celda de una actividad `#142234` para la fecha `2026-11-26`
- **WHEN** el modal "Add Time" se abre con `#142234` y `2026-11-26` preseleccionados, el usuario ingresa `Spent (hours) = 2.5`, `Remain (hours) = 1.5` y `Description = "Pruebas unitarias"`, y presiona `Save`
- **THEN** el sistema envía `POST /api/v1/Times` con `API_KEY` obtenido desde `vscode.SecretStorage`
- **AND** cierra el modal y recarga la semana actualizando al instante los totales de la fila, del día y de la semana

#### Scenario: Validación de horas inválidas o cancelación del modal Add Time
- **GIVEN** el usuario abre el modal "Add Time"
- **WHEN** presiona `Cancel` o intenta pulsar `Save` con `Spent (hours) <= 0` o `Remain (hours) < 0`
- **THEN** no se envía ninguna petición HTTP a Targetprocess y, en caso de datos inválidos, se muestra un mensaje de validación en español

#### Scenario: Error HTTP sanitizado al guardar tiempo
- **GIVEN** `POST /api/v1/Times` falla con un error HTTP que contiene `access_token=<secreto>`
- **WHEN** la interfaz muestra o registra el error
- **THEN** el mensaje aparece sanitizado en español (`[REDACTED]`) sin exponer el token ni cerrar silenciosamente sin aviso

### Requirement: Historial de comentarios ordenable y publicación manual en entidades
El sistema MUST mostrar en el panel de detalle de `Tasks`, `User Stories`, `Bugs` y `Features` el historial de comentarios con selector de orden `Oldest first` / `Newest first`, avatar del autor con fallback seguro a iniciales, nombre completo, fecha y cuerpo HTML sanitizado, así como la acción `+ Add comment` con editor formateado, checkboxes opcionales de notificación (`Creator` / `Assigned people`) y envío `POST /api/v1/Comments` únicamente al confirmar con `Add comment`.

#### Scenario: Ordenamiento cronológico y renderizado seguro de comentarios
- **GIVEN** una entidad (`Feature`, `User Story`, `Task` o `Bug`) tiene múltiples comentarios con distintas fechas y HTML con etiquetas potencialmente inseguras
- **WHEN** el usuario visualiza la sección de comentarios y alterna entre `Oldest first` y `Newest first`
- **THEN** los comentarios se reordenan cronológicamente según la opción elegida
- **AND** cada comentario muestra avatar con iniciales de fallback, nombre completo, fecha y cuerpo HTML sanitizado libre de `<script>`

#### Scenario: Publicación manual de un nuevo comentario con refresco inmediato
- **GIVEN** el usuario abre el panel de detalle de una entidad `#142234` y hace clic en `+ Add comment`
- **WHEN** redacta un comentario no vacío, opcionalmente marca `Creator` o `Assigned people` y presiona `Add comment`
- **THEN** el sistema ejecuta `POST /api/v1/Comments` con el cuerpo sanitizado y credenciales desde `vscode.SecretStorage`
- **AND** limpia el editor y recarga inmediatamente la lista de comentarios mostrando el nuevo comentario

#### Scenario: Cancelación o intento de publicar comentario vacío
- **GIVEN** el compositor `+ Add comment` está abierto
- **WHEN** el usuario presiona `Cancel` o intenta enviar un texto vacío o solo espacios
- **THEN** no se ejecuta ninguna petición `POST /api/v1/Comments`
