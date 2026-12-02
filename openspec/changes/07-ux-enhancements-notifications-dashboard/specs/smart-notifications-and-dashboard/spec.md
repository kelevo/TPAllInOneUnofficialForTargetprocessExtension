# Spec Delta: Notificaciones Inteligentes, Filtros Avanzados de Tiempos, Créditos Discretos y Dashboard

## Purpose

Define la navegación de 5 pestañas principales (`Árbol | Tiempos | Asignaciones | Notificaciones | Dashboard`), el centro de notificaciones inteligentes por niveles con badge numérico, las mejoras de `Add Time` y filtros de `Tiempos`, la simplificación discreta de créditos en Bienvenida y el Dashboard de gráficas temáticas.

## ADDED Requirements

### Requirement: Navegación de 5 tabs y Centro de Notificaciones Inteligentes con badge numérico
El sistema MUST organizar el Sidebar en 5 pestañas principales (`Árbol | Tiempos | Asignaciones | Notificaciones | Dashboard`), mostrar un badge numérico en el icono de la extensión con las notificaciones sin leer, y generar alertas inteligentes por niveles (Tasks sin horas restantes, User Stories/Features listas para cerrar y recordatorio diario 17:00 hrs) con redirección al hacer clic.

#### Scenario: Alertas inteligentes por niveles (Tasks, User Stories y Features) y redirección
- **GIVEN** el usuario tiene una Task en progreso con `Remain === 0` (`Spent > 0`), o una User Story/Feature cuyas actividades hijas están concluidas pero la entidad sigue abierta
- **WHEN** se evalúa el motor de notificaciones inteligentes
- **THEN** la pestaña `Notificaciones` muestra alertas accionables (por ejemplo `"Termina la tarea — <Nombre>"`) y actualiza el badge numérico del icono con el total sin leer
- **AND** al hacer clic en una notificación se abre el detalle de la entidad correspondiente y se marca como leída

#### Scenario: Integración del recordatorio diario 17:00 hrs en Notificaciones
- **GIVEN** es día hábil a partir de las 17:00 hrs y no hay horas registradas para hoy
- **WHEN** se dispara el recordatorio diario
- **THEN** aparece la notificación en la pestaña `Notificaciones` (incrementando el badge si no se ha leído) y permite abrir directamente la `Hoja de tiempos`

### Requirement: Descuento automático de Remain en Add Time y filtros avanzados en Tiempos
El sistema MUST descontar automáticamente de `Remain (hours)` las horas capturadas en `Spent (hours)` dentro del modal `Add Time`, MUST inicializar la pestaña `Tiempos` del Sidebar filtrada al día corriente, y MUST ofrecer filtros por estado en Sidebar y tabla semanal preservando cualquier actividad `Terminado` que tenga horas registradas en la semana seleccionada.

#### Scenario: Descuento automático de Remain al capturar Spent en Add Time
- **GIVEN** el usuario abre el modal `Add Time` sobre una actividad con `Remain = 10` horas
- **WHEN** escribe `5` en `Spent (hours)`
- **THEN** el campo `Remain (hours)` se actualiza automáticamente a `5` (y nunca baja de `0`), manteniéndose editable manualmente

#### Scenario: Filtro inicial por día corriente y filtro por estado preservando terminadas con horas
- **GIVEN** el usuario abre la pestaña `Tiempos` en el Sidebar o la tabla semanal `Hoja de tiempos`
- **WHEN** carga inicialmente `Tiempos` en Sidebar, o aplica un filtro de estado (por ejemplo `En progreso`) en la tabla semanal donde existe una actividad `Terminado` con 4 horas en esa semana
- **THEN** el Sidebar inicia seleccionado en el día corriente
- **AND** en la tabla semanal la actividad `Terminado` con horas en esa semana permanece visible mientras las `Terminado` con 0 horas en la semana se ocultan

### Requirement: Dashboard de métricas con gráficas adaptadas al tema del IDE y créditos discretos
El sistema MUST ofrecer la pestaña `Dashboard` con gráficas SVG (sin `style=""` inline) que adopten dinámicamente los colores del tema de VS Code / Antigravity mostrando horas por día (resaltando el día pico), top tareas con más horas y distribución por Feature/Proyecto, y MUST mostrar en Bienvenida únicamente `"Créditos: Patrick J. Hernandez"` al final en texto blanco discreto.

#### Scenario: Renderizado del Dashboard temático y pie de créditos discreto en Bienvenida
- **GIVEN** el usuario abre la pestaña `Dashboard` con datos semanales y abre la Pantalla de Bienvenida
- **WHEN** se generan los HTML de ambos Webviews
- **THEN** el Dashboard muestra KPIs y gráficas SVG (día con más horas, top tareas y horas por Feature/Proyecto) usando variables CSS del tema activo sin `style=""` inline
- **AND** la Pantalla de Bienvenida muestra al pie únicamente `"Créditos: Patrick J. Hernandez"` en texto blanco discreto sin tarjeta resaltada
