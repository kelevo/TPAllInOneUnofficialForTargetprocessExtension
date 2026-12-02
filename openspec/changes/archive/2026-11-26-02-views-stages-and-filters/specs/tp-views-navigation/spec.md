# Spec Delta: Navegación de Vistas y Favoritos de Targetprocess

## Purpose

Define el contrato de comportamiento para explorar vistas de Targetprocess en modo estrictamente de solo lectura (`GET`), alternando entre pestañas de `Favoritos` y `Todas las vistas`, con búsqueda rápida por nombre o carpeta y adaptación resiliente ante diferencias de endpoints en la instancia.

## ADDED Requirements

### Requirement: Navegación entre pestañas de Favoritos y Todas las vistas
El sistema MUST ofrecer dos pestañas principales para navegar las vistas disponibles en Targetprocess: **Favoritos** (`FAVORITES`) y **Todas las vistas** (`ALL VIEWS`), permitiendo alternar entre ellas sin recargar credenciales ni ejecutar escrituras hacia el servidor.

#### Scenario: Alternar entre Favoritos y Todas las vistas
- **GIVEN** el usuario está autenticado y tiene abierto el explorador de vistas
- **WHEN** cambia de la pestaña `Favoritos` a `Todas las vistas` y viceversa
- **THEN** el sistema muestra en `Favoritos` únicamente las vistas marcadas como favoritas y en `Todas las vistas` el catálogo completo organizado por carpeta o categoría

#### Scenario: Pestaña de Favoritos sin vistas marcadas
- **GIVEN** el usuario está autenticado pero no existen vistas favoritas remotas ni locales
- **WHEN** selecciona la pestaña `Favoritos`
- **THEN** el sistema muestra un estado vacío claro en español indicando que no hay vistas favoritas y ofrece cambiar a `Todas las vistas`

### Requirement: Búsqueda y filtrado rápido de vistas por nombre o carpeta
El sistema MUST incluir un campo de búsqueda rápida que filtre en tiempo real las vistas visibles en la pestaña activa por coincidencia insensible a mayúsculas y acentos en el nombre de la vista o en el nombre de su carpeta.

#### Scenario: Búsqueda por nombre de vista o carpeta
- **GIVEN** el catálogo contiene vistas como `Story Board x Usuario Fisc/Admon` y `Seguimiento BUGs por Desarrollador` dentro de carpetas de área
- **WHEN** el usuario escribe `fisc` o `bugs` en el buscador de vistas
- **THEN** el sistema muestra únicamente las vistas cuyo nombre o carpeta coincida con el término buscado

#### Scenario: Búsqueda sin coincidencias
- **GIVEN** el usuario escribe un texto que no coincide con ninguna vista ni carpeta
- **WHEN** se aplica el filtro de vistas
- **THEN** el sistema muestra un mensaje en español indicando que no se encontraron vistas coincidentes y permite limpiar la búsqueda

### Requirement: Carga de elementos de vista en modo solo lectura
El sistema MUST cargar los elementos asociados a la vista seleccionada utilizando exclusivamente peticiones HTTP `GET` y reutilizando las credenciales almacenadas en `vscode.SecretStorage` sin exponer tokens ni URLs sensibles.

#### Scenario: Selección de una vista del catálogo
- **GIVEN** el usuario está autenticado y visualiza el catálogo de vistas
- **WHEN** selecciona una vista (por ejemplo, `Seguimiento BUGs por Desarrollador`)
- **THEN** el sistema consulta Targetprocess exclusivamente mediante `GET`, actualiza la vista activa y carga sus actividades organizadas por etapas

#### Scenario: Apertura del explorador sin sesión configurada
- **GIVEN** no existen credenciales guardadas en `vscode.SecretStorage`
- **WHEN** el usuario abre el explorador de vistas
- **THEN** el sistema muestra un estado claro en español indicando que no hay conexión configurada y ofrece ejecutar `TP: Configurar Conexión`

### Requirement: Resolución resiliente de endpoints de vistas y favoritos
El sistema MUST adaptarse automáticamente si la instancia de Targetprocess (`https://ptxit.tpondemand.com`) no expone un endpoint específico de vistas o favoritos o devuelve respuestas vacías/restringidas, activando un fallback de solo lectura sin interrumpir la extensión.

#### Scenario: Instancia sin endpoint remoto de vistas o favoritos
- **GIVEN** los endpoints remotos de menú/vistas devuelven `404`, `403` o una lista vacía
- **WHEN** el sistema carga el catálogo de vistas
- **THEN** el sistema activa vistas predefinidas de solo lectura construidas a partir de los endpoints estándar `/api/v1/` y muestra un aviso informativo claro en español sin lanzar errores fatales

#### Scenario: Error de red o autenticación al cargar vistas
- **GIVEN** ocurre un fallo HTTP (`401`/`403`/timeout) al consultar el catálogo de vistas
- **WHEN** falla la carga
- **THEN** el sistema muestra un error sanitizado en español (sin tokens ni `access_token`), ofrece reintentar y nunca escribe secretos en `OutputChannel` ni consola

### Requirement: Prohibición absoluta de mutaciones sobre vistas o favoritos remotos
El sistema MUST operar en modo 100% solo lectura respecto a Targetprocess, sin emitir peticiones `POST`, `PUT`, `PATCH` ni `DELETE` para crear, editar o eliminar vistas ni favoritos en el servidor.

#### Scenario: Inspección de operaciones del navegador de vistas
- **GIVEN** el usuario navega, busca, refresca o selecciona vistas en el explorador
- **WHEN** se ejecutan comunicaciones hacia Targetprocess
- **THEN** todas las peticiones HTTP utilizan exclusivamente el método `GET`
