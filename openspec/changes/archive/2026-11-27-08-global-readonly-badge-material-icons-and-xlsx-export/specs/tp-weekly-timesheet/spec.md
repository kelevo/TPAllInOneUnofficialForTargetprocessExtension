# Spec Delta: Exportación Mensual a Excel (.xlsx) y Limpieza de Badge Local en Hoja de Tiempos

## MODIFIED Requirements

### Requirement: Vista compacta en Sidebar y tabla semanal completa en el editor
El sistema MUST ofrecer una vista compacta legible dentro del Sidebar (con la semana actual, tabs interactivos por día, footer fijo de totales y controles para abrir la `Tabla completa` y exportar el reporte mensual a `.xlsx`) y un panel en el editor con la tabla semanal completa agrupada por proyecto (sin repetir el badge `Solo lectura (GET)` ya mostrado globalmente en el Sidebar).

#### Scenario: Apertura de tabla semanal completa en el editor
- **GIVEN** el usuario está en la pestaña `Hoja de tiempos` del Sidebar
- **WHEN** hace clic en `Tabla completa`
- **THEN** se abre (o enfoca) el panel en el editor con la matriz semanal agrupada por proyecto, fila de días fija, fila de totales diarios fija y CSP estricta con `nonce`
- **AND** la barra superior del panel no duplica el label `Solo lectura (GET)`

## ADDED Requirements

### Requirement: Exportación mensual de actividades con tiempo registrado a Excel (.xlsx)
El sistema MUST mostrar en la pestaña `Hoja de tiempos` del Sidebar, junto al botón `Tabla completa`, un **selector de mes** y un **botón de exportación con ícono de Excel sin texto** que consulte vía `GET` todas las entradas de tiempo del usuario autenticado correspondientes al mes seleccionado y genere un archivo `.xlsx` únicamente con las actividades que tengan horas registradas (`> 0`) en dicho mes.

#### Scenario: Exportación mensual exitosa a .xlsx con actividades que tienen horas
- **GIVEN** el usuario autenticado está en la pestaña `Hoja de tiempos` del Sidebar y tiene registros de tiempo (`spentHours > 0`) durante el mes seleccionado
- **WHEN** elige un mes en el selector de mes y hace clic en el botón con ícono de Excel (sin texto)
- **THEN** el sistema consulta Targetprocess exclusivamente vía `GET` para el rango completo del mes (día 1 al último día del mes)
- **AND** solicita al usuario la ubicación de guardado mediante el diálogo nativo de VS Code (`HojaDeTiempos_<Mes>_<Año>.xlsx`)
- **AND** genera un archivo `.xlsx` con la hoja `Concentrado` (totales mensuales y desglose por complejidad) y la hoja `Detalle Diario` (leyenda de estados, `#`, `COLABORADOR`, `PROYECTO`, `ID HISTORIA DE USUARIO`, `GRADO DE COMPLEJIDAD`, `ACTIVIDADES` y columnas de días `1..31` del mes) incluyendo únicamente actividades con horas registradas en ese mes

#### Scenario: Mes seleccionado sin horas registradas
- **GIVEN** el usuario selecciona un mes en el que no registró horas en Targetprocess
- **WHEN** hace clic en el botón de exportar a Excel
- **THEN** el sistema informa mediante un aviso claro en español que no existen actividades con horas registradas en ese mes y no genera un archivo vacío ni expone secretos
