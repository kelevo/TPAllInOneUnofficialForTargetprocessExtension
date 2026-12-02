# Spec Delta: Badge Global Solo Lectura e Íconos Material Icons Unificados

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Unificación de íconos de comandos y vistas a Material Icons (Filled)
El sistema MUST utilizar íconos vectoriales de estilo **Material Icons (Filled)** tanto en los Webviews internos como en los comandos de la barra de título registrados en `package.json` (con variantes `light` y `dark`), conservando únicamente `resources/LogoTP.svg` para el ícono de marca de Targetprocess en el Activity Bar.

#### Scenario: Comandos de barra de título y controles con Material Icons
- **GIVEN** la extensión está cargada en VS Code / Antigravity IDE con tema claro u oscuro
- **WHEN** el usuario visualiza los botones de la barra de título de la vista y los botones internos del Sidebar y paneles
- **THEN** todos los íconos corresponden a Material Icons (Filled) adaptados al tema activo y el ícono del Activity Bar conserva `resources/LogoTP.svg`
