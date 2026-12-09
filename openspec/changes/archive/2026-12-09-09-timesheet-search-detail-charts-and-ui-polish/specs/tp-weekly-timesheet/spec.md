# Delta Spec: tp-weekly-timesheet

## ADDED Requirements

### Requirement: Buscador en tiempo real en la tabla semanal de Hoja de tiempos
La vista de editor `Hoja de tiempos semanal` SHALL incluir un campo de búsqueda en tiempo real ubicado entre la barra de filtros (`Bugs`, `Tasks`, `User Stories`, selector de estado) y el encabezado de la tabla.

#### Scenario: Filtrado instantáneo por coincidencia en la tabla semanal
- **GIVEN** el usuario tiene abierta la `Hoja de tiempos semanal` con múltiples actividades agrupadas por proyecto
- **WHEN** escribe texto en el buscador (por `#ID`, nombre de actividad, proyecto, entidad padre o estado)
- **THEN** la tabla SHALL filtrar en tiempo real manteniendo únicamente las filas y grupos de proyecto que coincidan con la búsqueda, sin recargar datos remotos.

#### Scenario: Búsqueda sin coincidencias en la tabla semanal
- **GIVEN** el usuario escribe un término en el buscador que no coincide con ninguna actividad visible
- **WHEN** se actualiza la tabla en tiempo real
- **THEN** SHALL mostrarse un estado vacío claro indicando que no hay coincidencias para el filtro de búsqueda actual.

### Requirement: Estado vacío accionable en la pestaña Tiempos del Sidebar con "Busca para agregar"
Cuando el día seleccionado en la pestaña `Tiempos` del Sidebar (por defecto el día actual) no tenga horas registradas, el sistema SHALL mostrar un estado vacío centrado y un buscador rápido para localizar una `Task` y capturar horas de inmediato.

#### Scenario: Día actual sin horas capturadas en el Sidebar
- **GIVEN** el usuario abre la extensión en la pestaña `Tiempos` en el día actual y no existen horas registradas para ese día
- **WHEN** se renderiza la lista de actividades del día
- **THEN** SHALL mostrarse un estado vacío centrado vertical y horizontalmente con un ícono relleno monocromático (carita triste / sin registros) y un texto indicando que aún no hay horas capturadas hoy
- **AND** debajo SHALL mostrarse un buscador con placeholder `"Busca para agregar"`.

#### Scenario: Buscar una Task desde "Busca para agregar" y abrirla para capturar horas
- **GIVEN** el usuario escribe en el buscador `"Busca para agregar"` del estado vacío de `Tiempos`
- **WHEN** aparecen las `Tasks` coincidentes en tiempo real y el usuario hace clic en una de ellas
- **THEN** el sistema SHALL abrir el panel de detalle de esa `Task` con la opción de captura inmediata de horas disponible en `Progreso / Horas`.

#### Scenario: Seguridad al consultar y filtrar tiempos
- **GIVEN** falla la consulta de tiempos o tareas sobre `HTTPS` con un error que incluye `access_token=<secreto>` o el usuario no ha configurado credenciales en `SecretStorage`
- **WHEN** se intenta cargar la pestaña `Tiempos`
- **THEN** si no hay credenciales SHALL mostrarse el estado no configurado, y ante error HTTP el mensaje SHALL sanitizarse eliminando cualquier token o credencial.
