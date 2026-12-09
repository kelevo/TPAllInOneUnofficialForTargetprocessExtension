# Delta Spec: tp-weekly-timesheet

## ADDED Requirements

### Requirement: Botones de semana anterior y siguiente en la tira de días del Sidebar Tiempos
La pestaña `Tiempos` del Sidebar SHALL mostrar un botón de semana anterior (`<`) inmediatamente antes de **Lunes** y un botón de semana siguiente (`>`) inmediatamente después de **Domingo** para cambiar de semana sin abrir la tabla completa.

#### Scenario: Navegación a semana anterior y siguiente desde el Sidebar Tiempos
- **GIVEN** el usuario visualiza la pestaña `Tiempos` del Sidebar en la semana actual (`Lunes` a `Domingo`)
- **WHEN** hace clic en el botón anterior (`<`) a la izquierda de `Lunes` o en el botón siguiente (`>`) a la derecha de `Domingo`
- **THEN** el Sidebar SHALL desplazar la semana exactamente 7 días atrás o adelante, recargar vía `GET` las horas registradas de esa semana y actualizar el rango de fechas y totales diarios.

### Requirement: Filtrado estricto a entidades asignadas al usuario en Hoja de tiempos
La `Hoja de tiempos` (tabla semanal y Sidebar `Tiempos`) SHALL mostrar exclusivamente Proyectos, Features, User Stories, Tasks y Bugs donde el usuario autenticado esté asignado (`assignees` incluye su ID) o donde haya registrado horas en esa semana.

#### Scenario: Exclusión de entidades no asignadas al usuario autenticado
- **GIVEN** la consulta remota devuelve actividades de otros colaboradores en las que el usuario autenticado no está asignado ni registró horas
- **WHEN** se construye el modelo de `Hoja de tiempos`
- **THEN** el sistema SHALL excluir cualquier entidad donde el usuario autenticado no figure como asignado ni tenga registros de tiempo propios en esa semana.

### Requirement: Resaltado visual distintivo para actividades con horas registradas
Las filas de la tabla semanal y las tarjetas de la pestaña `Tiempos` que ya cuenten con horas registradas (`> 0`) SHALL mostrarse con un color de fondo distintivo derivado del tema activo de VS Code / Antigravity (sin atributos `style=""` inline).

#### Scenario: Actividad con horas registradas resaltada frente a actividad sin horas
- **GIVEN** la `Hoja de tiempos` muestra una actividad con `4h` registradas en la semana y otra con `0h`
- **WHEN** se renderiza la vista
- **THEN** la actividad con `4h` SHALL mostrar una clase CSS de fondo distintivo temático (`.has-logged-hours`) que la diferencie visualmente de las actividades sin horas.
