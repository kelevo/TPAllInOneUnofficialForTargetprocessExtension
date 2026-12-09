# detail-entity-analytics Specification

## Purpose

Define el cálculo puro en dominio y la presentación de mini-gráficas temáticas embebidas en el panel de detalle de Proyectos, Features y User Stories (Top 3 tareas con más horas y 3 tareas trabajadas más recientemente) heredando la paleta del tema activo de VS Code / Antigravity.

## Requirements

### Requirement: Gráficas temáticas embebidas en detalle de Proyectos, Features y User Stories
El sistema SHALL calcular y mostrar una sección compacta de gráficas temáticas antes de la lista de entregables/tasks relacionadas al abrir el detalle de un `Project`, `Feature` o `UserStory`.

#### Scenario: Renderizado de Top 3 tareas con más horas y 3 tareas trabajadas recientemente
- **GIVEN** el usuario abre el detalle de un `Project`, `Feature` o `UserStory` que cuenta con tareas relacionadas con horas registradas y fechas de modificación
- **WHEN** se construye y renderiza la vista de detalle
- **THEN** antes de la sección `Tasks relacionadas` SHALL mostrarse un bloque visual con dos gráficas adaptadas a los colores del tema activo de VS Code / Antigravity:
  1. **Top 3 tareas con más horas** (ordenadas de mayor a menor `timeSpentHours`)
  2. **3 tareas trabajadas más recientemente** (ordenadas de más reciente a menos reciente por fecha de actividad/modificación)
- **AND** ningún elemento SHALL utilizar atributos `style=""` inline.

#### Scenario: Entidad sin tareas con horas o sin actividad reciente
- **GIVEN** el usuario abre un `Project`, `Feature` o `UserStory` cuyas tareas aún no registran horas o no existen tareas hijas
- **WHEN** se renderiza la vista de detalle
- **THEN** la sección de gráficas SHALL mostrar un estado vacío claro y no destructivo sin provocar errores de renderizado ni ocultar las demás secciones del detalle.

#### Scenario: Seguridad y sanitización en gráficas de detalle
- **GIVEN** un título de tarea contiene caracteres HTML especiales o ocurre un error HTTP que incluye `access_token=<secreto>` al consultar tareas relacionadas
- **WHEN** se renderizan las gráficas o se informa el error
- **THEN** todos los textos SHALL escaparse contra XSS y cualquier error SHALL sanitizarse antes de mostrarse o registrarse en logs, sin exponer jamás el `API_KEY`.
