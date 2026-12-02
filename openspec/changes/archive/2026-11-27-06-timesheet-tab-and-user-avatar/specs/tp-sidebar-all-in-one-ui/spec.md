# Spec Delta: Sidebar — Pestaña Hoja de Tiempos y Avatar de Perfil

## MODIFIED Requirements

### Requirement: Selector segmentado principal Árbol completo y Asignaciones en el Sidebar
El sistema MUST mostrar en el Sidebar un selector segmentado tipo pill con tres pestañas principales en este orden: **`Árbol completo`** (activa por defecto), **`Hoja de tiempos`** y **`Asignaciones`**, junto con acciones de barra de título del Sidebar para actualizar, configurar conexión, colapsar/expandir todo y ver logs.

#### Scenario: Vista por defecto en Árbol completo con buscador y control de colapsar
- **GIVEN** el usuario está autenticado y abre `Target Process All In One` en el Sidebar
- **WHEN** se renderiza la vista inicial
- **THEN** aparece activa la pestaña `Árbol completo` junto a `Hoja de tiempos` y `Asignaciones`, con un campo de búsqueda tipo pill (`Buscar`), nodos jerárquicos compactos (`#ID`, título, estado, horas/progreso) y acción de colapsar/expandir todos los padres

#### Scenario: Cambio a la pestaña Hoja de tiempos desde el selector principal
- **GIVEN** el usuario está autenticado en el Sidebar
- **WHEN** hace clic en la pestaña `Hoja de tiempos`
- **THEN** el selector marca `Hoja de tiempos` como activa y muestra el resumen semanal de horas con controles fijos en la parte superior

## ADDED Requirements

### Requirement: Avatar de perfil del usuario en el encabezado de bienvenida
El sistema MUST intentar obtener la imagen de perfil del usuario autenticado desde Targetprocess vía `GET` dentro del Extension Host (validando origen `HTTPS`, tipo MIME de imagen raster segura y tamaño máximo, sin enviar `access_token` al Webview) para mostrarla en formato circular antes de `Bienvenid@ <Nombre>`, con fallback automático al ícono de carita si no existe avatar o falla la descarga.

#### Scenario: Usuario con imagen de perfil válida en Targetprocess
- **GIVEN** el perfil del usuario autenticado en Targetprocess expone un `AvatarUri` válido y la descarga binaria `GET` devuelve una imagen `image/png`, `image/jpeg`, `image/webp` o `image/gif` dentro del límite de tamaño
- **WHEN** se renderiza el encabezado del Sidebar
- **THEN** el sistema muestra la imagen de perfil circular antes de `Bienvenid@ <Nombre>` sin exponer `access_token` en el DOM ni en el Webview

#### Scenario: Usuario sin avatar o fallo al descargar la imagen
- **GIVEN** el usuario no tiene `AvatarUri` o la descarga del avatar devuelve error HTTP, contenido no raster (`svg+xml`/HTML) o supera el límite de tamaño
- **WHEN** se renderiza el encabezado del Sidebar
- **THEN** el sistema muestra automáticamente el ícono de carita (`Vector.svg`) con el color de acento del tema sin interrumpir la carga del Sidebar
