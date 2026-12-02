# Proposal: Interfaz Unificada con Pestañas Principales, Buscador de Árbol y Filtros Reorganizados

## Why

Actualmente la vista de árbol jerárquico (`Actividades Asignadas`) y el explorador de vistas/etapas viven en superficies separadas con un menú lateral adicional que consume ancho útil, y el árbol completo carece de búsqueda general y control rápido de colapsar/expandir cuando el usuario tiene muchas actividades. Unificar ambas experiencias en una sola interfaz clara con pestañas superiores (`Árbol completo` por defecto y `Vistas y etapas` con pestañas anidadas) y reorganizar los filtros en 3 filas limpias mejora drásticamente la legibilidad, densidad de información y velocidad de navegación en el día a día.

## What Changes

- Se unifica la experiencia principal tras la autenticación mostrando el encabezado **`Bienvenido "<Nombre del usuario>"`** y dos pestañas principales en la parte superior: **`Árbol completo`** (activa por defecto) y **`Vistas y etapas`**.
- En la pestaña **`Árbol completo`**:
  - Se muestra la jerarquía asignada al usuario (`Proyecto > Feature > User Story > Tasks / Bugs`).
  - Se agrega un **buscador general** en la parte superior para filtrar el árbol en tiempo real por `#ID`, título, estado o tipo, preservando automáticamente las ramas padre de los nodos coincidentes.
  - Se agrega un **botón para colapsar o expandir todos los nodos padre** en un clic.
- En la pestaña **`Vistas y etapas`**:
  - Se reemplaza el menú lateral por **pestañas anidadas horizontales** directamente debajo de las pestañas principales: **`Asignadas`**, **`Todas las User Stories`**, **`Seguimiento de bugs`**, **`Lista de tasks`** y **`Features activas`**.
  - Se reorganizan los filtros superiores en una estructura limpia de 3 filas encima de las pestañas de etapas:
    1. Fila 1: **Proyecto**.
    2. Fila 2: **Equipo / Área** | **Usuario** | Botón **"Mis actividades"** (junto con limpieza de filtros y contador).
    3. Fila 3: **Buscador general** (ancho completo).
    4. Separador y **pestañas de etapas** (`Todas`, `To Do (Abierto)`, `Planeado`, `En progreso`, `En pruebas`, `Preliberacion a QA`, `Terminado` y etapas adicionales).

## Capabilities

### New Capabilities

- `tp-unified-tabs-navigation`: Interfaz principal unificada con encabezado de bienvenida personalizado, pestañas superiores (`Árbol completo` por defecto y `Vistas y etapas`), pestañas anidadas de vista (`Asignadas`, `Todas las User Stories`, `Seguimiento de bugs`, `Lista de tasks`, `Features activas`) y layout reorganizado de filtros en 3 filas sobre las pestañas de etapas.
- `tp-tree-search-and-collapse`: Controles de productividad sobre la pestaña `Árbol completo`: buscador general en tiempo real con preservación de ramas ancestro y botón para colapsar/expandir todos los nodos padre.

### Modified Capabilities

_(Ninguna — las capacidades de autenticación `tp-auth-connection` y `tp-work-hierarchy-tree` del Activity Bar permanecen intactas y en modo solo lectura.)_

## Garantías de Seguridad

- **100% solo lectura (`GET`)**: No se introduce ninguna operación de escritura (`POST`, `PUT`, `PATCH`, `DELETE`) hacia Targetprocess.
- **Secretos aislados**: `API_KEY` permanece exclusivamente en `vscode.SecretStorage` dentro del Extension Host; nunca se envía al Webview ni se registra en logs.
- **CSP estricta y sanitización HTML**: El Webview mantiene `default-src 'none'` con `nonce` por render y sanitización allowlist para descripciones de detalle.

## Fuera de alcance (Non-goals)

- Operaciones de edición, cambio de etapa, registro de horas o comentarios en Targetprocess.
- Persistencia remota de pestañas o filtros personalizados en el servidor de Targetprocess.
- Eliminación del comando `TP: Configurar Conexión`, `TP: Cerrar Sesión / Eliminar API Key` o de la vista del Activity Bar.

## Impact

- **Dominio (`src/domain/`)**: Nuevo módulo puro `treeFilter.ts` para filtrado jerárquico del árbol preservando ancestros (sin dependencias de `vscode`).
- **UI (`src/views/`)**: Actualización de `webviewHtmlBuilder.ts` y `TpExplorerWebviewProvider.ts` para soportar el layout unificado de 2 pestañas principales, árbol interactivo con buscador y colapsar/expandir todo, pestañas anidadas y filtros en 3 filas.
- **Integración (`src/extension.ts`)**: Apertura directa del panel unificado tras autenticar (o mediante comando / Activity Bar) en la pestaña por defecto `Árbol completo`.
