# Spec Delta: Filtros de Barra Superior sobre Actividades

## Purpose

Define el contrato de comportamiento para la barra superior de filtros combinables (Proyecto, Equipo/Área/Grupo, Usuario/Asignado con acceso rápido a "Mis actividades" y Texto/ID), el contador de resultados visibles y la limpieza en un clic.

## ADDED Requirements

### Requirement: Controles de filtrado combinables en la barra superior
El sistema MUST proveer en la parte superior de la vista de actividades filtros combinables por **Proyecto** (`Todos` o proyecto específico), **Equipo / Área / Grupo** (`Todos` o equipo disponible), **Usuario / Asignado** (`Todos`, usuario específico o acceso rápido `"Mis actividades"`) y **Texto / ID** (búsqueda por ID numérico, código `US-...`/`T-...` o palabra clave).

#### Scenario: Filtrado combinado por Proyecto, Equipo y Texto/ID
- **GIVEN** la vista activa contiene actividades de múltiples proyectos y equipos (por ejemplo, `DesarrolloTI`)
- **WHEN** el usuario selecciona un Proyecto específico, el equipo `DesarrolloTI` y escribe `#142121` o una palabra clave en Texto/ID
- **THEN** la lista muestra únicamente las actividades que cumplen simultáneamente todos los criterios seleccionados y actualiza los contadores de etapas y resultados visibles

#### Scenario: Acceso rápido "Mis actividades" en filtro de Usuario/Asignado
- **GIVEN** el usuario está autenticado en Targetprocess y visualiza actividades de todo el equipo
- **WHEN** activa el acceso rápido `Mis actividades`
- **THEN** el filtro de Usuario/Asignado se fija en el usuario autenticado y la lista muestra únicamente las actividades asignadas a él

### Requirement: Limpieza de filtros en un clic y contador de resultados visibles
El sistema MUST mostrar un contador actualizado de resultados visibles respecto al total cargado y ofrecer un control de un clic para limpiar y restablecer todos los filtros a su estado inicial (`Todos` y búsqueda vacía).

#### Scenario: Limpieza de filtros con un clic
- **GIVEN** el usuario tiene activos filtros de Proyecto, Equipo y Texto/ID que reducen los resultados visibles
- **WHEN** hace clic en `Limpiar filtros`
- **THEN** todos los filtros vuelven a `Todos` / texto vacío y el contador y la lista restauran la totalidad de ítems de la vista y etapa activas

#### Scenario: Actualización del contador de resultados visibles
- **GIVEN** la vista activa tiene 24 ítems y al aplicar filtros quedan 5 coincidencias
- **WHEN** se aplican los filtros
- **THEN** la barra superior muestra de forma clara el contador de resultados visibles (por ejemplo, `Mostrando 5 de 24 actividades`)

### Requirement: Resiliencia ante catálogos de filtros vacíos o no aplicables
El sistema MUST manejar de forma segura la ausencia de datos en catálogos opcionales de filtros (como Equipo/Área/Grupo) sin bloquear el resto de los filtros ni generar errores de interfaz.

#### Scenario: Instancia o vista sin equipos configurados
- **GIVEN** la consulta `GET /api/v1/Teams` devuelve una lista vacía o las actividades cargadas no tienen equipo asociado
- **WHEN** se renderiza la barra superior de filtros
- **THEN** el selector de Equipo/Área/Grupo permanece en `Todos` (o indica que no hay equipos disponibles) mientras los filtros de Proyecto, Usuario y Texto/ID funcionan con normalidad
