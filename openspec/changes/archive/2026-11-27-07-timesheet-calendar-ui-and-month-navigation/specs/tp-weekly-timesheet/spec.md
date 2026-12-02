# Spec Delta: Calendario de Hoja de Tiempos con Días Fijos y Navegación Mensual

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Calendario con fila de días fija y scroll exclusivo en actividades
El sistema MUST estructurar la `Hoja de tiempos` en formato de calendario semanal donde la barra de filtros/navegación, la **fila de cabecera de columnas y días (`Lun`..`Dom`)** y la **fila de totales diarios** permanezcan fijas mientras el scroll vertical afecta únicamente a las filas de actividades (`US`, `Tasks`, `Bugs`).

#### Scenario: Scroll sobre un listado extenso de actividades
- **GIVEN** el usuario tiene múltiples `User Stories`, `Tasks` y `Bugs` que exceden la altura visible de la ventana
- **WHEN** desplaza verticalmente el listado de actividades en la `Hoja de tiempos`
- **THEN** la fila de días (`23 Nov Lun` .. `29 Nov Dom`), las columnas de cabecera y la fila de totales permanecen fijas en pantalla mientras únicamente se desplazan las filas de actividades
