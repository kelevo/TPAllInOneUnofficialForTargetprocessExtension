# Spec Delta: Sidebar Target Process All In One e Ícono Temático

## Purpose

Define el contrato de comportamiento de la vista principal `Target Process All In One` alojada directamente en el Sidebar (Activity Bar) de VS Code / Antigravity IDE con el ícono `LogoTP.svg` adaptado al tema, selector segmentado `Árbol completo` / `Asignaciones`, menú rápido en engrane `⚙`, pestañas anidadas, filtros tipo pill y tarjetas compactas en modo 100% solo lectura (`GET`).

## ADDED Requirements

### Requirement: Ícono temático LogoTP en el Activity Bar
El sistema MUST utilizar `resources/LogoTP.svg` como ícono del contenedor de la extensión en el Activity Bar (`Target Process All In One`), configurado con `currentColor` en trazos y rellenos para adaptarse automáticamente a temas claros, oscuros y de alto contraste.

#### Scenario: Renderizado del ícono en distintos temas del IDE
- **GIVEN** el usuario tiene activo un tema oscuro, claro o de alto contraste en VS Code / Antigravity IDE
- **WHEN** visualiza el Activity Bar
- **THEN** el ícono `LogoTP.svg` toma automáticamente los colores del tema activo sin quedar invisible en fondos oscuros o claros

### Requirement: Encabezado de bienvenida y menú rápido en el botón de engrane
El sistema MUST mostrar en la parte superior del Sidebar el saludo `Bienvenid@ <Nombre del usuario>` junto a un botón de engrane (`⚙`) que despliega un menú rápido con las acciones **Configurar conexión**, **Ver logs de diagnóstico** y **Cerrar sesión / Eliminar API Key**.

#### Scenario: Apertura del menú rápido desde el engrane
- **GIVEN** el usuario está autenticado en el Sidebar `Target Process All In One`
- **WHEN** hace clic en el botón de engrane (`⚙`)
- **THEN** el sistema despliega un menú rápido en español con las opciones `Configurar conexión`, `Ver logs de diagnóstico` y `Cerrar sesión / Eliminar API Key`

#### Scenario: Sidebar abierto sin sesión configurada
- **GIVEN** no existe un `API_KEY` guardado en `vscode.SecretStorage`
- **WHEN** el usuario abre el Sidebar `Target Process All In One`
- **THEN** el Sidebar muestra un estado de bienvenida en español con botón directo a `TP: Configurar Conexión`

### Requirement: Selector segmentado principal Árbol completo y Asignaciones en el Sidebar
El sistema MUST mostrar en el Sidebar un selector segmentado tipo pill con las pestañas **`Árbol completo`** (activa por defecto) y **`Asignaciones`**, junto con acciones de barra de título del Sidebar para actualizar, configurar conexión, colapsar/expandir todo y ver logs.

#### Scenario: Vista por defecto en Árbol completo con buscador y control de colapsar
- **GIVEN** el usuario está autenticado y abre `Target Process All In One` en el Sidebar
- **WHEN** se renderiza la vista inicial
- **THEN** aparece activa la pestaña `Árbol completo` con un campo de búsqueda tipo pill (`Buscar`), nodos jerárquicos compactos (`#ID`, título, estado, horas/progreso) y acción de colapsar/expandir todos los padres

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
