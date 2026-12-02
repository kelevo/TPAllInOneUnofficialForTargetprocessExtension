# Spec Delta: Buscador General y Control de Colapsar/Expandir en Árbol Completo

## Purpose

Define el contrato de comportamiento para las herramientas de navegación de la pestaña `Árbol completo`: búsqueda general en tiempo real con preservación de jerarquía ancestro y botón para colapsar o expandir todos los nodos padre.

## ADDED Requirements

### Requirement: Buscador general en tiempo real sobre el Árbol completo
El sistema MUST proveer un buscador general en la parte superior de la pestaña `Árbol completo` que filtre la jerarquía `Proyecto > Feature > User Story > Tasks / Bugs` por `#ID`, título, estado o tipo de entidad de forma insensible a mayúsculas y acentos, conservando las ramas padre de cada nodo coincidente.

#### Scenario: Filtrado de árbol por ID o palabra clave conservando ancestros
- **GIVEN** el `Árbol completo` contiene múltiples proyectos, features, user stories y tasks/bugs
- **WHEN** el usuario escribe un `#ID` (por ejemplo `#142121`) o una palabra clave en el buscador general del árbol
- **THEN** el árbol muestra únicamente los nodos coincidentes junto con sus nodos padre (Proyecto, Feature, User Story) expandidos para mantener el contexto jerárquico

#### Scenario: Búsqueda sin coincidencias en el Árbol completo
- **GIVEN** el usuario escribe un texto que no coincide con ningún nodo del árbol
- **WHEN** se evalúa el filtro del árbol
- **THEN** el sistema muestra un estado vacío claro en español indicando que no hay nodos coincidentes y permite limpiar la búsqueda

### Requirement: Botón para colapsar o expandir todos los nodos padre
El sistema MUST proveer en la parte superior de la pestaña `Árbol completo`, junto al buscador general, un control para colapsar todos los nodos padre en un clic y volver a expandirlos cuando estén colapsados.

#### Scenario: Colapsar todos los nodos padre
- **GIVEN** el `Árbol completo` tiene nodos padre (Proyecto, Feature, User Story) expandidos
- **WHEN** el usuario hace clic en `Colapsar todo`
- **THEN** todos los nodos padre se contraen dejando visibles los nodos raíz y el botón cambia a `Expandir todo`

#### Scenario: Expandir todos los nodos padre
- **GIVEN** todos los nodos padre del `Árbol completo` están contraídos
- **WHEN** el usuario hace clic en `Expandir todo`
- **THEN** todos los nodos padre con hijos se expanden nuevamente y el botón cambia a `Colapsar todo`

### Requirement: Inspección de detalle de solo lectura desde el Árbol completo
El sistema MUST permitir seleccionar cualquier entidad (`Feature`, `UserStory`, `Task`, `Bug`) dentro de la pestaña `Árbol completo` para visualizar su detalle de solo lectura con HTML sanitizado, sin exponer controles de edición.

#### Scenario: Selección de un nodo de entidad en el Árbol completo
- **GIVEN** el usuario visualiza un `Task` o `UserStory` en la pestaña `Árbol completo`
- **WHEN** hace clic en el nodo de entidad
- **THEN** el sistema consulta su detalle vía `GET` y muestra su descripción sanitizada y metadatos en el panel de detalle de solo lectura
