# Spec Delta: Autenticación y Conexión Segura a Targetprocess

## Purpose

Define el contrato de comportamiento para configurar, validar, almacenar de forma segura y revocar la conexión de solo lectura entre la extensión de VS Code / Antigravity IDE y una instancia de Targetprocess mediante Access Token (`API_KEY`).

## ADDED Requirements

### Requirement: Configuración interactiva de conexión y comando dedicado
El sistema MUST permitir configurar la conexión a Targetprocess al abrir la vista de la extensión por primera vez sin credenciales y mediante el comando `TP: Configurar Conexión`, solicitando la URL de instancia con valor por defecto `https://ptxit.tpondemand.com` y el `API_KEY` con entrada enmascarada (`password: true`).

#### Scenario: Inicio del flujo de configuración mediante comando
- **GIVEN** el usuario tiene la extensión instalada en VS Code / Antigravity IDE
- **WHEN** ejecuta el comando `TP: Configurar Conexión`
- **THEN** el sistema muestra un cuadro de entrada para la URL de instancia prellenado con `https://ptxit.tpondemand.com`
- **AND** tras confirmar una URL válida solicita el `API_KEY` en un cuadro de entrada con enmascaramiento de contraseña (`password: true`)

#### Scenario: Cancelación del flujo de configuración por el usuario
- **GIVEN** el usuario inició el flujo de configuración de conexión
- **WHEN** presiona Escape o cancela cualquiera de los cuadros de entrada
- **THEN** el sistema aborta la operación sin modificar credenciales almacenadas ni realizar peticiones de red

### Requirement: Validación estricta de URL HTTPS y formato de entrada
El sistema MUST validar sintácticamente la URL base ingresada y exigir estrictamente el esquema `https:`, rechazando cualquier URL con protocolo `http:`, formato inválido o `API_KEY` vacío antes de ejecutar peticiones o guardar configuración.

#### Scenario: Rechazo de URL con protocolo HTTP inseguro
- **GIVEN** el usuario está ingresando la URL de instancia en el flujo de configuración
- **WHEN** ingresa `http://ptxit.tpondemand.com`
- **THEN** el sistema rechaza la entrada con un mensaje claro en español indicando que solo se permiten URLs `HTTPS`
- **AND** no ejecuta ninguna petición HTTP ni guarda la configuración

#### Scenario: Rechazo de URL malformada o API Key vacío
- **GIVEN** el usuario está completando el flujo de configuración
- **WHEN** ingresa una URL sin formato válido (por ejemplo `ptxit` o `ftp://servidor`) o deja el `API_KEY` vacío o con solo espacios
- **THEN** el sistema impide continuar mostrando un mensaje de validación en español

#### Scenario: Normalización de barra final en URL HTTPS válida
- **GIVEN** el usuario ingresa `https://ptxit.tpondemand.com/`
- **WHEN** el sistema valida la URL
- **THEN** acepta la URL y normaliza el prefijo base eliminando barras finales redundantes

### Requirement: Validación previa de credenciales contra Targetprocess
El sistema MUST validar la URL y el `API_KEY` realizando una petición HTTP `GET` al endpoint `/api/v1/Users/loggeduser` antes de persistir las credenciales.

#### Scenario: Credenciales válidas aceptadas por Targetprocess
- **GIVEN** el usuario ingresó una URL `HTTPS` válida y un `API_KEY` válido
- **WHEN** el sistema consulta `GET /api/v1/Users/loggeduser` y recibe respuesta exitosa con el perfil del usuario autenticado
- **THEN** el sistema persiste las credenciales de forma segura, muestra una confirmación en español con el nombre del usuario autenticado y actualiza la vista de árbol

#### Scenario: Credenciales rechazadas por Targetprocess (HTTP 401/403)
- **GIVEN** el usuario ingresó un `API_KEY` inválido o revocado
- **WHEN** la petición `GET /api/v1/Users/loggeduser` responde con error de autenticación (`401` o `403`)
- **THEN** el sistema MUST NOT guardar el `API_KEY`
- **AND** muestra un mensaje de error en español indicando que las credenciales son inválidas sin exponer el token

#### Scenario: Error de red o instancia inalcanzable durante validación
- **GIVEN** la instancia de Targetprocess no responde o ocurre un timeout de red
- **WHEN** falla la petición `GET /api/v1/Users/loggeduser`
- **THEN** el sistema MUST NOT guardar las credenciales y muestra un error sanitizado en español indicando problemas de conexión

### Requirement: Almacenamiento exclusivo del API Key en SecretStorage
El sistema MUST almacenar el `API_KEY` únicamente en `vscode.SecretStorage` (`context.secrets`) y MUST NOT escribirlo en `workspaceState`, `globalState`, `settings.json` ni archivos locales del workspace o del sistema.

#### Scenario: Persistencia segura tras validación exitosa
- **GIVEN** la validación contra `/api/v1/Users/loggeduser` fue exitosa
- **WHEN** el sistema guarda la configuración de conexión
- **THEN** almacena el `API_KEY` exclusivamente en `vscode.SecretStorage`
- **AND** ningún archivo de configuración (`settings.json`), `workspaceState`, `globalState` ni archivo local contiene el valor del `API_KEY`

### Requirement: Cierre de sesión y eliminación de credenciales
El sistema MUST proveer el comando `TP: Cerrar Sesión / Eliminar API Key` para eliminar de forma definitiva el `API_KEY` de `vscode.SecretStorage` y restablecer la vista a estado no autenticado.

#### Scenario: Cierre de sesión exitoso
- **GIVEN** existe una sesión configurada con un `API_KEY` almacenado en `vscode.SecretStorage`
- **WHEN** el usuario ejecuta `TP: Cerrar Sesión / Eliminar API Key`
- **THEN** el sistema elimina el `API_KEY` de `vscode.SecretStorage`, limpia el estado en memoria del árbol, actualiza la vista al estado sin conexión en español y notifica al usuario que la sesión fue cerrada

#### Scenario: Cierre de sesión cuando no había credenciales guardadas
- **GIVEN** no existe un `API_KEY` almacenado
- **WHEN** el usuario ejecuta `TP: Cerrar Sesión / Eliminar API Key`
- **THEN** el sistema completa la operación de forma idempotente e informa en español que no había una sesión activa

### Requirement: Sanitización estricta de errores y prohibición de fugas en logs
El sistema MUST sanitizar cualquier error HTTP, excepción o mensaje de diagnóstico antes de mostrarlo al usuario o registrarlo en `OutputChannel` o consola, garantizando que nunca aparezcan tokens, cabeceras de autenticación ni parámetros sensibles en URLs (como `access_token`).

#### Scenario: Error HTTP que incluye URL con parámetro access_token
- **GIVEN** ocurre un fallo HTTP o de red en una petición hacia Targetprocess cuya URL interna contiene `access_token=<secreto>`
- **WHEN** el sistema procesa el error para mostrar una notificación o escribir un registro en `OutputChannel`
- **THEN** el mensaje resultante reemplaza o elimina cualquier valor de `access_token`, cabecera `Authorization` o token literal
- **AND** ningún texto en `OutputChannel`, consola o UI contiene el `API_KEY`

### Requirement: Restricción estricta de solo lectura hacia Targetprocess
El sistema MUST utilizar exclusivamente el método HTTP `GET` en todas las peticiones enviadas a Targetprocess dentro del alcance de este cambio.

#### Scenario: Ejecución de cualquier operación contra la API
- **GIVEN** la extensión realiza validación de sesión o consulta de entidades
- **WHEN** emite solicitudes HTTP hacia la instancia configurada de Targetprocess
- **THEN** todas las solicitudes utilizan exclusivamente el método `GET` y nunca emiten `POST`, `PUT`, `PATCH` ni `DELETE`
