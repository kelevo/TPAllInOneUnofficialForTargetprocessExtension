# tp-sidebar-all-in-one-ui Specification

## Purpose

Define el contrato de comportamiento de la vista principal `Target Process All In One` alojada directamente en el Sidebar (Activity Bar) de VS Code / Antigravity IDE con el ícono `LogoTP.svg` adaptado al tema, selector segmentado `Árbol completo` / `Asignaciones`, menú rápido en engrane `⚙`, pestañas anidadas, filtros tipo pill y tarjetas compactas en modo 100% solo lectura (`GET`).

## Requirements

### Requirement: Ícono temático LogoTP en el Activity Bar
El sistema MUST utilizar `resources/LogoTP.svg` como ícono del contenedor de la extensión en el Activity Bar (`Target Process All In One`), configurado con `currentColor` en trazos y rellenos para adaptarse automáticamente a temas claros, oscuros y de alto contraste.

#### Scenario: Renderizado del ícono en distintos temas del IDE
- **GIVEN** el usuario tiene activo un tema oscuro, claro o de alto contraste en VS Code / Antigravity IDE
- **WHEN** visualiza el Activity Bar
- **THEN** el ícono `LogoTP.svg` toma automáticamente los colores del tema activo sin quedar invisible en fondos oscuros o claros

### Requirement: Encabezado de bienvenida y menú rápido en el botón de engrane
El sistema MUST mostrar en la parte superior del Sidebar el saludo `Bienvenid@ <Nombre del usuario>`, seguido del indicador global **`Solo lectura`** ubicado antes del botón de engrane (`⚙`), y el botón de engrane que despliega un menú rápido con las acciones **Configurar conexión**, **Ver logs de diagnóstico** y **Cerrar sesión / Eliminar API Key**. El indicador de solo lectura NO debe duplicarse en las barras secundarias de la extensión.

#### Scenario: Visualización del indicador global Solo lectura junto al engrane
- **GIVEN** el usuario está autenticado en el Sidebar `Target Process All In One`
- **WHEN** visualiza el encabezado superior del Sidebar
- **THEN** aparece `Bienvenid@ <Nombre del usuario>`, el badge global `Solo lectura` delante del nombre y antes del ícono de engrane (`⚙`)
- **AND** ninguna otra pestaña o panel secundario duplica el label `Solo lectura (GET)`

#### Scenario: Apertura del menú rápido desde el engrane
- **GIVEN** el usuario está autenticado en el Sidebar `Target Process All In One`
- **WHEN** hace clic en el botón de engrane (`⚙`)
- **THEN** el sistema despliega un menú rápido en español con las opciones `Configurar conexión`, `Ver logs de diagnóstico` y `Cerrar sesión / Eliminar API Key`

#### Scenario: Sidebar abierto sin sesión configurada
- **GIVEN** no existe un `API_KEY` guardado en `vscode.SecretStorage`
- **WHEN** el usuario abre el Sidebar `Target Process All In One`
- **THEN** el Sidebar muestra un estado de bienvenida en español con botón directo a `TP: Configurar Conexión`

### Requirement: Unificación de íconos de comandos y vistas a Material Icons (Filled)
El sistema MUST utilizar íconos vectoriales de estilo **Material Icons (Filled)** tanto en los Webviews internos como en los comandos de la barra de título registrados en `package.json` (con variantes `light` y `dark`), conservando únicamente `resources/LogoTP.svg` para el ícono de marca de Targetprocess en el Activity Bar.

#### Scenario: Comandos de barra de título y controles con Material Icons
- **GIVEN** la extensión está cargada en VS Code / Antigravity IDE con tema claro u oscuro
- **WHEN** el usuario visualiza los botones de la barra de título de la vista y los botones internos del Sidebar y paneles
- **THEN** todos los íconos corresponden a Material Icons (Filled) adaptados al tema activo y el ícono del Activity Bar conserva `resources/LogoTP.svg`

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

### Requirement: Pestaña Asignaciones con tabs anidados, filtros en 3 filas, etapas y tarjetas compactas
El sistema MUST presentar en la pestaña `Asignaciones` del Sidebar: pestañas anidadas (`Asignadas`, `Todas`, `Bugs`, `Tasks`, `Features`), filtros tipo pill en 3 filas (`Proyecto`; `Equipo / Área` + `Usuario` + `Limpiar filtros`; `Buscar`), pills de etapas con contadores (`Todas`, `Abierto`, `Planeado`, `En progreso`, `En pruebas`, `Preliberacion a QA`, `Terminado` y etapas personalizadas) y tarjetas compactas de actividad de solo lectura.

#### Scenario: Renderizado de tarjetas compactas y filtros en Asignaciones
- **GIVEN** el usuario selecciona la pestaña `Asignaciones` y tiene actividades cargadas
- **WHEN** filtra por `Proyecto`, `Equipo / Área`, `Usuario`, `Buscar` o una pill de etapa
- **THEN** cada tarjeta visible muestra `#ID`, badge de tipo (`Task`, `US`, `Bug`, `Feature`), título, badge de etapa a la derecha, línea de entidad padre (`User Story: #...`), progreso/horas a la izquierda y fecha (`DD/MM/YYYY`) a la derecha
- **AND** el botón `Limpiar filtros` restablece todos los filtros en un clic

### Requirement: Seguridad estricta de solo lectura y aislamiento de credenciales en el Sidebar
El sistema MUST operar exclusivamente con peticiones HTTP `GET`, mantener el `API_KEY` aislado en `vscode.SecretStorage` sin enviarlo jamás al Webview del Sidebar y aplicar CSP estricta con `nonce` y errores sanitizados en español.

#### Scenario: Error HTTP sanitizado dentro del Sidebar
- **GIVEN** ocurre un fallo HTTP o de red al cargar datos en el Sidebar
- **WHEN** se informa el error en la interfaz o en los logs
- **THEN** el mensaje aparece en español sin contener tokens, cabeceras ni `access_token`

### Requirement: Uso consistente del color de acento del tema en botones e íconos del Sidebar
El sistema MUST utilizar las variables CSS de color de acento del tema activo de VS Code / Antigravity IDE en los botones activos/primarios (`Árbol completo` / `Asignaciones` activo, pestañas anidadas activas, `Limpiar filtros`, pills de etapa activas, botón de configuración) y en los íconos SVG del Sidebar (ícono de bienvenida, engrane de opciones, flechas de selectores, íconos de árbol y flechas de acordeón).

#### Scenario: Botones e íconos reflejando el acento del tema activo
- **GIVEN** el usuario tiene activo un tema de VS Code / Antigravity IDE con color de acento configurado (por ejemplo, tema oscuro o claro con acento personalizado)
- **WHEN** visualiza el Sidebar `Target Process All In One` en `Árbol completo` o `Asignaciones`
- **THEN** los botones activos/primarios y los íconos SVG toman el color de acento del tema activo manteniendo contraste legible en el texto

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

### Requirement: Pestaña inicial en Tiempos (día actual) y precarga de notificaciones al iniciar el IDE
Al abrir la extensión, el Sidebar SHALL abrir directamente en la pestaña `Tiempos` enfocada en el día corriente, y las notificaciones pendientes SHALL evaluarse automáticamente al iniciar el IDE sin requerir que el usuario abra primero el panel lateral.

#### Scenario: Apertura inicial de la extensión en Tiempos del día actual
- **GIVEN** el usuario tiene credenciales válidas configuradas en `SecretStorage`
- **WHEN** abre por primera vez el panel lateral de la extensión en una sesión
- **THEN** la pestaña activa por defecto SHALL ser `Tiempos` (no `Árbol completo`) con el día actual seleccionado.

#### Scenario: Notificaciones visibles desde el arranque del IDE sin abrir el Sidebar
- **GIVEN** el usuario abre VS Code / Antigravity IDE con credenciales válidas almacenadas en `SecretStorage` y tiene notificaciones sin leer (tareas con 0h restantes, US/Features listas para cerrar, alertas QA o recordatorio diario)
- **WHEN** finaliza la activación de la extensión (`onStartupFinished`) antes de abrir el Sidebar
- **THEN** el sistema SHALL precargar las notificaciones en segundo plano mediante `GET`, mostrar de inmediato el contador de notificaciones sin leer en la barra de estado y emitir las notificaciones nativas deduplicadas del IDE
- **AND** al abrir posteriormente el Sidebar, el `view.badge` SHALL reflejar inmediatamente el conteo precargado sin demora.

#### Scenario: Estado no configurado y fallo de red en precarga de notificaciones
- **GIVEN** no existe `API_KEY` en `SecretStorage` o falla la precarga en segundo plano con un error que contiene `access_token=<secreto>`
- **WHEN** se ejecuta la activación de la extensión
- **THEN** si no hay credenciales no SHALL mostrarse ningún contador ni error intrusivo, y si ocurre un fallo HTTP SHALL registrarse en el canal de logs de forma sanitizada sin exponer secretos.

### Requirement: Uniformidad de íconos monocromáticos rellenos (`fill`) en toda la extensión
Todos los íconos SVG de la interfaz de la extensión (Sidebar, Hoja de tiempos, Detalle, Bienvenida y comandos) SHALL utilizar trazos rellenos (`fill="currentColor"`) en lugar de íconos de contorno (`fill="none"` / `stroke="currentColor"`).

#### Scenario: Auditoría de íconos fill en todos los Webviews
- **GIVEN** se generan los HTML de Sidebar, Hoja de tiempos, Detalle y Bienvenida
- **WHEN** se inspeccionan los elementos `<svg>` de íconos de interfaz
- **THEN** todos los íconos SHALL emplear estilo relleno monocromático `fill` (sin íconos de interfaz con `fill="none"` ni `stroke="currentColor"`).
