# Proposal: Rediseño UI según Figma — Sidebar All-in-One, Panel de Detalle en Editor e Ícono Temático

## Why

Las tres vistas diseñadas en Figma (`resources/Tab_arbol_completo.png`, `resources/Tab_asignaciones.png` y `resources/Tab_asignaciones_detalle.png`) establecen una experiencia nativa mucho más limpia y ergonómica para VS Code / Antigravity IDE: la vista principal **`Target Process All In One`** vive directamente en el **Sidebar izquierdo (Activity Bar)** —liberando el área del editor para código y abriendo el detalle de la actividad seleccionada como un panel dedicado a la derecha— y utiliza el ícono oficial de la extensión (`resources/LogoTP.svg`) adaptado dinámicamente a los colores del tema activo.

## What Changes

- **Ícono temático en Activity Bar**: Se adapta `resources/LogoTP.svg` reemplazando trazos/rellenos negros fijos por `currentColor` y se registra en `package.json` como ícono del contenedor de Activity Bar (`Target Process All In One`).
- **Migración de la UI principal al Sidebar (`WebviewViewProvider`)**:
  - Encabezado con ícono de bienvenida, **`Bienvenid@ <Nombre del usuario>`** y botón de engrane (`⚙`) que abre un menú rápido con **Configurar conexión**, **Ver logs de diagnóstico** y **Cerrar sesión / Eliminar API Key**.
  - Selector segmentado tipo pill con dos pestañas principales: **`Árbol completo`** (por defecto) y **`Asignaciones`**.
  - Acciones en la barra de título del Sidebar: actualizar, configurar conexión, colapsar/expandir todo y ver logs.
- **Pestaña `Árbol completo` (`Tab_arbol_completo.png`)**:
  - Buscador tipo pill (`Buscar`) y árbol compacto con chevrones, íconos de tipo, `#ID`, título, estado y horas/progreso, con soporte para colapsar/expandir todos los nodos padre desde la barra del Sidebar y abrir el detalle en el editor al seleccionar una entidad.
- **Pestaña `Asignaciones` (`Tab_asignaciones.png`)**:
  - Pestañas anidadas tipo pill segmentado: **`Asignadas`**, **`Todas`**, **`Bugs`**, **`Tasks`**, **`Features`**.
  - Filtros tipo pill en 3 filas:
    1. Fila 1: **`Proyecto`** (ancho completo).
    2. Fila 2: **`Equipo / Área`** | **`Usuario`** | Botón **`Limpiar filtros`**.
    3. Fila 3: **`Buscar`** (ancho completo).
  - Pills de etapas con contadores (`Todas`, `Abierto`, `Planeado`, `En progreso`, `En pruebas`, `Preliberacion a QA`, `Terminado` y etapas adicionales personalizadas como `Implementacion y capacitacion`).
  - Tarjetas compactas de lista con `#ID`, badge de tipo (`Task`, `US`, `Bug`, `Feature`), título, badge de etapa a la derecha, línea secundaria con entidad padre (`User Story: #...`), y línea inferior con progreso/horas a la izquierda y fecha (`DD/MM/YYYY`) a la derecha.
- **Panel de Detalle en Editor (`Tab_asignaciones_detalle.png`)**:
  - Al seleccionar cualquier actividad desde `Árbol completo` o `Asignaciones`, se abre (o reutiliza) un `WebviewPanel` limpio en el área del editor a la derecha con badge de tipo, `#ID` + título, botón cerrar (`×`), tabla de metadatos (`Etapa`, `Proyecto`, `Equipo / Área`, `Entidad padre`, `Asignados`, `Progreso / Horas`, `Creado`, `Modificado`), enlace **`Abrir en Targetprocess ↗`** y descripción con HTML sanitizado.

## Capabilities

### New Capabilities

- `tp-sidebar-all-in-one-ui`: Vista principal `Target Process All In One` en el Sidebar (Activity Bar) como `WebviewViewProvider`, con ícono `LogoTP.svg` adaptado al tema, menú rápido en engrane `⚙`, selector segmentado `Árbol completo` / `Asignaciones`, pestañas anidadas (`Asignadas`, `Todas`, `Bugs`, `Tasks`, `Features`), filtros en 3 filas (`Proyecto`; `Equipo / Área` + `Usuario` + `Limpiar filtros`; `Buscar`), pills de etapas y tarjetas compactas en modo 100% solo lectura (`GET`).
- `tp-editor-detail-panel`: Panel dedicado de detalle de solo lectura en el área del editor a la derecha (`WebviewPanel`) con metadatos estructurados, enlace externo `https://` a Targetprocess y descripción HTML sanitizada con CSP estricta.

### Modified Capabilities

_(Ninguna — las capacidades de autenticación `tp-auth-connection`, cliente REST solo lectura, filtros y sanitización se reutilizan sin romper contratos previos.)_

## Garantías de Seguridad

- **100% solo lectura (`GET`)**: Cero operaciones `POST`, `PUT`, `PATCH` o `DELETE` hacia Targetprocess.
- **Secretos aislados**: `API_KEY` permanece exclusivamente en `vscode.SecretStorage`; ni el `WebviewView` del Sidebar ni el `WebviewPanel` de detalle reciben credenciales ni ejecutan llamadas de red.
- **CSP estricta y sanitización HTML**: Ambos Webviews aplican `default-src 'none'` con `nonce` único por render; toda descripción HTML se sanitiza en `src/domain/htmlSanitizer.ts` antes de enviarse al panel de detalle.

## Fuera de alcance (Non-goals)

- Edición de entidades, cambio de estados, registro de horas o comentarios en Targetprocess.
- Acciones de generación SDD / Git desde el panel de detalle (reservado para un spec posterior).
- Colores fijos hardcodeados que ignoren el tema claro/oscuro activo de VS Code / Antigravity IDE.

## Impact

- **Recursos**: Actualización de `resources/LogoTP.svg` a `currentColor` para soporte automático de temas.
- **Manifiesto (`package.json`)**: Contenedor de Activity Bar `Target Process All In One` con `icon: "resources/LogoTP.svg"` y vista `type: "webview"` (`tpAllInOneSidebar`).
- **Presentación (`src/views/`)**: Nuevos builders/providers desacoplados para el Sidebar (`TpSidebarWebviewProvider` + `sidebarHtmlBuilder.ts`) y el panel de detalle en editor (`TpDetailWebviewPanel` + `detailHtmlBuilder.ts`), manteniendo intacta la capa pura `src/domain/` y `src/client/`.
- **Composition Root (`src/extension.ts`)**: Registro del `WebviewViewProvider`, `TpDetailWebviewPanel`, menú rápido del engrane `⚙` y acciones de la barra de título del Sidebar.
