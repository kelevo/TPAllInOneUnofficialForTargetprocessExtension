# Spec Delta: Hoja de Tiempos Semanal (Time Sheet Solo Lectura)

## Purpose

Define el contrato de comportamiento para la vista de solo lectura (`GET`) de la hoja de tiempos semanal (`Hoja de tiempos`) del usuario autenticado en Targetprocess, mostrando horas registradas por día (Lunes a Domingo), total semanal y horas restantes por cada `Task`, `User Story` y `Bug`, con navegación entre semanas y vista tabular completa en el editor.

## ADDED Requirements

### Requirement: Visualización semanal de horas por día y actividad (solo lectura)
El sistema MUST consultar vía `GET` las horas registradas (`/api/v1/Times`) y asignaciones activas del usuario autenticado para la semana seleccionada (Lunes a Domingo), mostrando por cada `Task`, `User Story` y `Bug` su proyecto, tipo, `#ID`, título, entidad padre, estado, horas por día (`Lun`..`Dom`), total semanal (`Total`) y horas restantes (`Remain`), sin controles de edición ni mutaciones.

#### Scenario: Carga de la semana actual con registros de horas
- **GIVEN** el usuario autenticado tiene registros de tiempo en la semana actual para varias Tasks y User Stories
- **WHEN** abre la pestaña `Hoja de tiempos`
- **THEN** el sistema consulta Targetprocess exclusivamente vía `GET` para el rango Lunes–Domingo actual
- **AND** muestra las horas por día, el total semanal por fila, las horas restantes y la fila de totales diarios

#### Scenario: Semana sin registros de horas
- **GIVEN** el usuario no tiene horas registradas durante la semana seleccionada
- **WHEN** visualiza la pestaña `Hoja de tiempos`
- **THEN** el sistema muestra los totales diarios en `0` / `-` y un mensaje claro en español si tampoco hay actividades aplicables, sin errores ni valores `NaN`

### Requirement: Navegación entre semanas y filtros por tipo de entidad
El sistema MUST permitir navegar entre semanas mediante controles `< Anterior`, `Siguiente >` y retorno rápido a `Semana actual`, así como filtrar las filas visibles por tipo de entidad (`Tasks`, `User Stories`, `Bugs`).

#### Scenario: Cambio a la semana anterior o siguiente
- **GIVEN** el usuario está visualizando la `Hoja de tiempos` de la semana actual
- **WHEN** hace clic en `< Anterior` o `Siguiente >`
- **THEN** el rango de fechas se desplaza exactamente 7 días (Lunes a Domingo) y recarga vía `GET` las horas correspondientes a esa semana

#### Scenario: Filtrado por tipo de entidad en Hoja de tiempos
- **GIVEN** la hoja de tiempos contiene filas de `Tasks`, `User Stories` y `Bugs`
- **WHEN** el usuario desmarca `Bugs` y deja activos `Tasks` y `User Stories`
- **THEN** la hoja de tiempos muestra únicamente `Tasks` y `User Stories` y recalcula los totales diarios y semanales visibles

### Requirement: Vista compacta en Sidebar y tabla semanal completa en el editor
El sistema MUST ofrecer una vista compacta legible dentro del Sidebar y un botón para abrir la tabla semanal completa de 7 días en el área del editor (con resaltado de hoy y fin de semana, totales diarios y acceso al detalle de cada actividad al hacer clic).

#### Scenario: Apertura de tabla semanal completa en el editor
- **GIVEN** el usuario está en la pestaña `Hoja de tiempos` del Sidebar
- **WHEN** hace clic en `Abrir tabla completa`
- **THEN** se abre (o enfoca) un panel en el editor con la matriz completa de 7 columnas (`Lun`..`Dom`), columnas `Total` y `Restante`, fila de totales diarios y CSP estricta con `nonce`

### Requirement: Seguridad solo lectura y sanitización de errores en Hoja de tiempos
El sistema MUST ejecutar exclusivamente peticiones `GET` hacia Targetprocess, aislar el `API_KEY` en `vscode.SecretStorage` y sanitizar cualquier error HTTP antes de mostrarlo en español o registrarlo en logs.

#### Scenario: Error HTTP al consultar /api/v1/Times
- **GIVEN** falla la consulta `GET /api/v1/Times` con un error que contiene `access_token=<secreto>`
- **WHEN** la interfaz informa el error
- **THEN** el mensaje aparece en español sin exponer el token ni URLs con parámetros sensibles
