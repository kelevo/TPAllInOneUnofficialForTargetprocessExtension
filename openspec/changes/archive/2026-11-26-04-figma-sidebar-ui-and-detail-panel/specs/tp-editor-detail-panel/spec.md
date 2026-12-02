# Spec Delta: Panel de Detalle de Solo Lectura en el Área del Editor

## Purpose

Define el contrato de comportamiento del panel dedicado de detalle de solo lectura que se abre en el área del editor a la derecha al seleccionar cualquier actividad desde el Sidebar `Target Process All In One` (`Árbol completo` o `Asignaciones`), mostrando metadatos estructurados, enlace seguro a Targetprocess y descripción HTML sanitizada.

## ADDED Requirements

### Requirement: Apertura del panel de detalle en el editor desde el Sidebar
El sistema MUST abrir (o actualizar si ya está abierto) un panel de detalle de solo lectura en el área del editor a la derecha al seleccionar cualquier entidad (`Feature`, `UserStory`, `Task`, `Bug`) desde `Árbol completo` o `Asignaciones` en el Sidebar.

#### Scenario: Selección de una tarjeta en Asignaciones o un nodo en Árbol completo
- **GIVEN** el usuario visualiza la lista de tarjetas en `Asignaciones` o el árbol en `Árbol completo` dentro del Sidebar
- **WHEN** hace clic en una actividad (por ejemplo, `Task #161582`)
- **THEN** el sistema consulta su detalle vía `GET` y abre o actualiza el panel de detalle en el área del editor a la derecha mostrando su información de solo lectura

#### Scenario: Cierre del panel de detalle
- **GIVEN** el panel de detalle está abierto en el editor
- **WHEN** el usuario hace clic en el botón de cierre (`×`) o cierra la pestaña del editor
- **THEN** el panel se cierra limpiamente sin alterar los filtros ni el estado del Sidebar

### Requirement: Estructura de metadatos, enlace externo y descripción HTML sanitizada
El sistema MUST presentar en el panel de detalle: badge de tipo (`Task`, `US`, `Bug`, `Feature`), `#ID` y título, tabla de metadatos (`Etapa`, `Proyecto`, `Equipo / Área`, `Entidad padre`, `Asignados`, `Progreso / Horas`, `Creado`, `Modificado`), enlace `Abrir en Targetprocess ↗` (`https://`) y descripción HTML sanitizada (o `Sin descripción registrada` cuando esté vacía).

#### Scenario: Renderizado completo de detalle con descripción sanitizada
- **GIVEN** Targetprocess devuelve el detalle de `#161582` con metadatos completos y una descripción HTML que incluye etiquetas inseguras (`<script>`, `onclick`, `javascript:`)
- **WHEN** el panel de detalle renderiza la entidad
- **THEN** muestra todos los metadatos en español, el enlace `https://` a la entidad en Targetprocess y la descripción sanitizada sin scripts ni manejadores de eventos, bajo CSP estricta con `nonce`

#### Scenario: Error sanitizado al cargar detalle en el editor
- **GIVEN** falla la petición `GET` del detalle de `#161582` con un error que incluye `access_token=<secreto>`
- **WHEN** el panel de detalle presenta el fallo
- **THEN** muestra un mensaje claro en español sin exponer el token ni URLs con parámetros sensibles
