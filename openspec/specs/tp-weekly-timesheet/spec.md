# tp-weekly-timesheet Specification

## Purpose

Define el contrato de comportamiento para la vista de solo lectura (`GET`) de la hoja de tiempos semanal (`Hoja de tiempos`) del usuario autenticado en Targetprocess, mostrando horas registradas por día (Lunes a Domingo), total semanal y horas restantes por cada `Task`, `User Story` y `Bug`, con navegación entre semanas y vista tabular completa en el editor.

## Requirements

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
El sistema MUST permitir navegar entre semanas (`< Prev` / `Next >` / `Hoy`), saltar a **meses pasados o futuros** (`« Mes ant.` / `Mes sig. »`) y elegir cualquier fecha mediante un **selector de fecha/calendario**, además de filtrar las filas visibles por tipo de entidad (`Bugs`, `Tasks`, `User Stories`) siempre en modo solo lectura (`GET`).

#### Scenario: Cambio a la semana anterior o siguiente
- **GIVEN** el usuario está visualizando la `Hoja de tiempos` de la semana actual
- **WHEN** hace clic en `< Prev` o `Next >` (en la barra superior o inline en la fila de días)
- **THEN** el rango de fechas se desplaza exactamente 7 días (Lunes a Domingo) y recarga vía `GET` las horas correspondientes a esa semana

#### Scenario: Navegación a meses pasados o salto directo por fecha
- **GIVEN** el usuario desea auditar horas registradas en un mes anterior
- **WHEN** hace clic en `« Mes ant.` o selecciona una fecha específica en el selector de fecha del calendario
- **THEN** el calendario posiciona la vista en la semana (Lunes–Domingo) correspondiente a esa fecha y recarga vía `GET /api/v1/Times` los registros históricos

#### Scenario: Filtrado por tipo de entidad en Hoja de tiempos
- **GIVEN** la hoja de tiempos contiene filas de `Tasks`, `User Stories` y `Bugs`
- **WHEN** el usuario desmarca `Bugs` y deja activos `Tasks` y `User Stories`
- **THEN** la hoja de tiempos muestra únicamente `Tasks` y `User Stories` y recalcula los totales diarios y semanales visibles

### Requirement: Calendario con fila de días fija y scroll exclusivo en actividades
El sistema MUST estructurar la `Hoja de tiempos` en formato de calendario semanal donde la barra de filtros/navegación, la **fila de cabecera de columnas y días (`Lun`..`Dom`)** y la **fila de totales diarios** permanezcan fijas mientras el scroll vertical afecta únicamente a las filas de actividades (`US`, `Tasks`, `Bugs`).

#### Scenario: Scroll sobre un listado extenso de actividades
- **GIVEN** el usuario tiene múltiples `User Stories`, `Tasks` y `Bugs` que exceden la altura visible de la ventana
- **WHEN** desplaza verticalmente el listado de actividades en la `Hoja de tiempos`
- **THEN** la fila de días (`23 Nov Lun` .. `29 Nov Dom`), las columnas de cabecera y la fila de totales permanecen fijas en pantalla mientras únicamente se desplazan las filas de actividades

### Requirement: Vista compacta en Sidebar y tabla semanal completa en el editor
El sistema MUST ofrecer una vista compacta legible dentro del Sidebar (con la semana actual, tabs interactivos por día, footer fijo de totales y controles para abrir la `Tabla completa` y exportar el reporte mensual a `.xlsx`) y un panel en el editor con la tabla semanal completa agrupada por proyecto (sin repetir el badge `Solo lectura (GET)` ya mostrado globalmente en el Sidebar).

#### Scenario: Apertura de tabla semanal completa en el editor
- **GIVEN** el usuario está en la pestaña `Hoja de tiempos` del Sidebar
- **WHEN** hace clic en `Tabla completa`
- **THEN** se abre (o enfoca) el panel en el editor con la matriz semanal agrupada por proyecto, fila de días fija, fila de totales diarios fija y CSP estricta con `nonce`
- **AND** la barra superior del panel no duplica el label `Solo lectura (GET)`

### Requirement: Exportación mensual de actividades con tiempo registrado a Excel (.xlsx)
El sistema MUST mostrar en la pestaña `Hoja de tiempos` del Sidebar, junto al botón `Tabla completa`, un **selector de mes** y un **botón de exportación con ícono de Excel sin texto** que consulte vía `GET` todas las entradas de tiempo del usuario autenticado correspondientes al mes seleccionado y genere un archivo `.xlsx` únicamente con las actividades que tengan horas registradas (`> 0`) en dicho mes.

#### Scenario: Exportación mensual exitosa a .xlsx con actividades que tienen horas
- **GIVEN** el usuario autenticado está en la pestaña `Hoja de tiempos` del Sidebar y tiene registros de tiempo (`spentHours > 0`) durante el mes seleccionado
- **WHEN** elige un mes en el selector de mes y hace clic en el botón con ícono de Excel (sin texto)
- **THEN** el sistema consulta Targetprocess exclusivamente vía `GET` para el rango completo del mes (día 1 al último día del mes)
- **AND** solicita al usuario la ubicación de guardado mediante el diálogo nativo de VS Code (`HojaDeTiempos_<Mes>_<Año>.xlsx`)
- **AND** genera un archivo `.xlsx` con la hoja única `Detalle Diario` (`PROYECTO`, `ID HISTORIA DE USUARIO` —mostrando `BUG` cuando un Bug no tiene US—, `ACTIVIDADES` y columnas de días `1..31` coloreadas en verde cuando hubo actividad y gris cuando no hubo actividad, sin números de horas y con altura ajustada al texto) incluyendo únicamente actividades con horas registradas en ese mes

#### Scenario: Mes seleccionado sin horas registradas
- **GIVEN** el usuario selecciona un mes en el que no registró horas en Targetprocess
- **WHEN** hace clic en el botón de exportar a Excel
- **THEN** el sistema informa mediante un aviso claro en español que no existen actividades con horas registradas en ese mes y no genera un archivo vacío ni expone secretos

### Requirement: Seguridad solo lectura y sanitización de errores en Hoja de tiempos
El sistema MUST ejecutar exclusivamente peticiones `GET` hacia Targetprocess, aislar el `API_KEY` en `vscode.SecretStorage` y sanitizar cualquier error HTTP antes de mostrarlo en español o registrarlo en logs.

#### Scenario: Error HTTP al consultar /api/v1/Times
- **GIVEN** falla la consulta `GET /api/v1/Times` con un error que contiene `access_token=<secreto>`
- **WHEN** la interfaz informa el error
- **THEN** el mensaje aparece en español sin exponer el token ni URLs con parámetros sensibles
