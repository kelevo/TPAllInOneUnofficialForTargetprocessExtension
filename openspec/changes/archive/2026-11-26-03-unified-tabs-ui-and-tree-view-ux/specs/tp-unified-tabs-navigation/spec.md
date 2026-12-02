# Spec Delta: Navegación Unificada con Pestañas Principales, Pestañas Anidadas y Filtros en 3 Filas

## Purpose

Define el contrato de comportamiento de la interfaz principal unificada de solo lectura tras la autenticación en Targetprocess, con encabezado de bienvenida personalizado, pestañas superiores (`Árbol completo` y `Vistas y etapas`), pestañas anidadas por vista y distribución estructurada de filtros en 3 filas encima de las pestañas de etapas.

## ADDED Requirements

### Requirement: Encabezado de bienvenida y pestañas principales tras autenticación
El sistema MUST mostrar, al abrir la extensión con una sesión autenticada (o inmediatamente después de configurar el token), el encabezado `Bienvenido "<Nombre del usuario>"` y dos pestañas principales en la parte superior: **`Árbol completo`** (activa por defecto) y **`Vistas y etapas`**.

#### Scenario: Apertura por defecto en la pestaña Árbol completo
- **GIVEN** el usuario ha ingresado y validado su `API_KEY` contra Targetprocess
- **WHEN** se abre el panel principal de la extensión
- **THEN** el encabezado muestra `Bienvenido "<Nombre del usuario>"`
- **AND** se muestran las pestañas `Árbol completo` y `Vistas y etapas`, quedando seleccionada `Árbol completo` por defecto

#### Scenario: Cambio entre Árbol completo y Vistas y etapas
- **GIVEN** el usuario está visualizando el panel principal autenticado
- **WHEN** hace clic en la pestaña `Vistas y etapas` y luego regresa a `Árbol completo`
- **THEN** el sistema alterna el contenido principal sin perder la sesión ni emitir operaciones de escritura

#### Scenario: Panel abierto sin credenciales configuradas
- **GIVEN** no existe un `API_KEY` almacenado en `vscode.SecretStorage`
- **WHEN** el usuario abre el panel principal
- **THEN** el sistema muestra un estado no configurado en español con acceso directo a `TP: Configurar Conexión` sin mostrar pestañas vacías ni errores no sanitizados

### Requirement: Pestañas anidadas dentro de Vistas y etapas
El sistema MUST presentar, cuando la pestaña principal `Vistas y etapas` está activa, una barra horizontal de pestañas anidadas directamente debajo con las vistas **`Asignadas`**, **`Todas las User Stories`**, **`Seguimiento de bugs`**, **`Lista de tasks`** y **`Features activas`**.

#### Scenario: Selección de pestaña anidada en Vistas y etapas
- **GIVEN** el usuario tiene activa la pestaña principal `Vistas y etapas`
- **WHEN** selecciona cualquiera de las pestañas anidadas (`Asignadas`, `Todas las User Stories`, `Seguimiento de bugs`, `Lista de tasks` o `Features activas`)
- **THEN** el sistema marca esa pestaña anidada como activa y carga mediante HTTP `GET` únicamente las actividades correspondientes a esa vista

### Requirement: Distribución de filtros en 3 filas sobre las pestañas de etapas
El sistema MUST organizar los controles de filtrado dentro de `Vistas y etapas` en tres filas diferenciadas encima de las pestañas de etapas: fila 1 para **Proyecto**, fila 2 para **Equipo / Área**, **Usuario** y el botón **Mis actividades** (más limpieza y contador), y fila 3 para el **Buscador general**, seguido por las pestañas de etapas (`Todas`, `To Do (Abierto)`, `Planeado`, `En progreso`, `En pruebas`, `Preliberacion a QA`, `Terminado` y etapas adicionales).

#### Scenario: Uso combinado de filtros en el layout de 3 filas
- **GIVEN** el usuario está en la pestaña `Vistas y etapas` con actividades cargadas
- **WHEN** selecciona un `Proyecto` en la fila 1, un `Equipo / Área` o activa `Mis actividades` en la fila 2, escribe un término o `#ID` en el buscador general de la fila 3 y elige una etapa en la barra de etapas
- **THEN** la lista se filtra combinando todos los criterios activos y actualiza el contador de resultados visibles y los contadores por etapa

### Requirement: Restricción de solo lectura y seguridad de credenciales en el panel unificado
El sistema MUST mantener modo 100% solo lectura (`GET`), aislamiento total del `API_KEY` en `vscode.SecretStorage` (nunca enviado al Webview) y mensajes de error sanitizados en español.

#### Scenario: Error de red o HTTP al cargar datos del panel unificado
- **GIVEN** ocurre un fallo HTTP o de red al cargar el árbol o una vista anidada
- **WHEN** el panel muestra el error al usuario
- **THEN** el mensaje aparece en español sin exponer tokens, cabeceras ni `access_token`
