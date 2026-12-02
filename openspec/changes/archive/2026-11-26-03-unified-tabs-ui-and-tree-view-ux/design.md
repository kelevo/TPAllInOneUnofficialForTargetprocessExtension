# Design: Interfaz Unificada con Pestañas Principales, Buscador de Árbol y Filtros Reorganizados

## Context

Actualmente la extensión cuenta con:
- `SecretAuthService` (`vscode.SecretStorage`), `TargetprocessClient` (solo lectura `GET`), `buildWorkHierarchy()` y `TargetprocessTreeDataProvider` (Spec 01).
- `TpExplorerWebviewProvider`, `webviewHtmlBuilder.ts`, `stageNormalizer.ts`, `itemFilter.ts`, `htmlSanitizer.ts` y `TpViewsCatalogAdapter` (Spec 02).

Para la motivación de este ajuste UX véase `proposal.md`, y para los contratos observables véanse `specs/tp-unified-tabs-navigation/spec.md` y `specs/tp-tree-search-and-collapse/spec.md`.

**Suposición menor registrada:** En el boceto del usuario aparece `"Lista de tags"`, lo cual corresponde tipográficamente a **`Lista de tasks`** (entidad `Task` de Targetprocess ya existente en el dominio). La pestaña anidada se etiquetará como **`Lista de tasks`**.

## Goals / Non-Goals

**Goals:**
- Unificar `Árbol completo` (por defecto) y `Vistas y etapas` en un único panel Webview con saludo `Bienvenido "<Nombre del usuario>"` y sin sidebar izquierdo que reduzca el ancho útil.
- Añadir filtrado jerárquico puro en `src/domain/treeFilter.ts` (sin dependencias de `vscode`) para buscar en árboles grandes preservando ancestros.
- Reorganizar los controles de `Vistas y etapas` en 3 filas limpias encima de las pestañas de etapas.
- Abrir automáticamente el panel unificado en `Árbol completo` tras completar `TP: Configurar Conexión` y mantener la vista del Activity Bar como acceso complementario.

**Non-Goals:**
- Mutaciones HTTP (`POST`/`PUT`/`PATCH`/`DELETE`) ni edición de entidades.
- Cambios en `SecretAuthService` ni en la política de almacenamiento de `API_KEY`.

## Arquitectura por Capas y Cambios por Módulo

```text
src/
├── domain/
│   ├── treeFilter.ts                # [NUEVO] filterWorkTree(), countTreeNodes() (función pura, sin vscode)
│   ├── hierarchyBuilder.ts          # (Reutilizado sin cambios)
│   ├── itemFilter.ts                # (Reutilizado)
│   ├── stageNormalizer.ts           # (Reutilizado)
│   └── htmlSanitizer.ts             # (Reutilizado)
├── client/
│   ├── TargetprocessClient.ts       # (Reutilizado: getAssignedWorkItems, getFilterCatalogs, getViewActivities, getActivityDetail)
│   └── TpViewsCatalogAdapter.ts     # (Reutilizado)
├── views/
│   ├── webviewHtmlBuilder.ts        # [ACTUALIZADO] Header Bienvenido + 2 tabs principales + Árbol con buscador/colapsar + Vistas con tabs anidados + filtros en 3 filas
│   └── TpExplorerWebviewProvider.ts # [ACTUALIZADO] Estado unificado (`mainTab: 'TREE' | 'VIEWS'`, `treeNodes`, `treeSearch`, `nestedViewId`, detalle compartido)
└── extension.ts                     # [ACTUALIZADO] Abre el panel unificado tras autenticar correctamente
```

### Contratos de Interfaz

1. **Filtrado Jerárquico Puro (`src/domain/treeFilter.ts`)**:
   - `filterWorkTree(nodes: readonly TpWorkNode[], rawQuery: string): TpWorkNode[]`:
     - Si `rawQuery` está vacío, retorna `nodes` sin modificar.
     - Normaliza con `normalizeSearchToken(rawQuery)` (insensible a mayúsculas y acentos).
     - Un nodo coincide si su `#<id>`, `id`, `title`, `state` o `kind` contiene la consulta.
     - Si un nodo padre coincide, se conserva junto con su subárbol; si uno o más descendientes coinciden, el nodo padre se conserva conteniendo únicamente los hijos filtrados que coincidieron.
   - `countTreeNodes(nodes: readonly TpWorkNode[]): number`: cuenta nodos visibles para mostrar contador de coincidencias en el árbol.

2. **Estado Unificado en `TpExplorerWebviewProvider`**:
   - `mainTab: 'TREE' | 'VIEWS'` (por defecto `'TREE'`).
   - **Datos de `Árbol completo`**:
     - `rawTreeNodes: TpWorkNode[]` (obtenido de `client.getAssignedWorkItems(...)` → `buildWorkHierarchy(...)`).
     - `treeSearch: string` (filtrado mediante `filterWorkTree(rawTreeNodes, treeSearch)`).
     - El estado visual de expansión/colapso de nodos padre (`collapsedKeys: Set<string>` en el script del Webview) soporta:
       - Click individual en cualquier nodo padre para expandir/contraer.
       - Botón único en la barra superior del árbol: **`Colapsar todo`** / **`Expandir todo`** (cambia dinámicamente según si todos los padres están contraídos o no).
       - Cuando `treeSearch` no está vacío, las ramas filtradas se muestran expandidas automáticamente para que los resultados sean visibles de inmediato.
   - **Datos de `Vistas y etapas`**:
     - 5 pestañas anidadas fijas en orden exacto (mapeadas a vistas de solo lectura):
       1. `Asignadas` (`presetFilter: { userId: 'ME' }`, `['Feature', 'UserStory', 'Task', 'Bug']`)
       2. `Todas las User Stories` (`['UserStory']`)
       3. `Seguimiento de bugs` (`['Bug']`)
       4. `Lista de tasks` (`['Task']`)
       5. `Features activas` (`['Feature']`)
     - Carga perezosa (*lazy load*) al entrar por primera vez a `Vistas y etapas` o al cambiar de pestaña anidada, evitando peticiones innecesarias mientras el usuario trabaja en `Árbol completo`.

3. **Layout Visual en `webviewHtmlBuilder.ts`**:
   - **Encabezado superior**:
     - `Bienvenido "<Nombre del usuario>"` + badge `Solo lectura (GET)` + botones `Ver logs`, `Actualizar`, `Configurar Conexión`.
   - **Barra de pestañas principales**:
     - `Árbol completo` (por defecto) | `Vistas y etapas`.
   - **Contenido de `Árbol completo`**:
     - Barra superior: `<input type="search" placeholder="Buscar en el árbol por #ID, título o estado...">` + botón `Colapsar todo` / `Expandir todo` + contador de resultados.
     - Árbol indentado interactivo (`Proyecto > Feature > User Story > Tasks / Bugs`) con íconos/badges por tipo, `#ID`, estado y progreso/horas, más panel lateral de detalle sanitizado al seleccionar un nodo de entidad.
   - **Contenido de `Vistas y etapas`**:
     - **Barra de pestañas anidadas**: `Asignadas` | `Todas las User Stories` | `Seguimiento de bugs` | `Lista de tasks` | `Features activas`.
     - **Bloque de filtros en 3 filas exactas**:
       - Fila 1: `Proyecto` (selector ancho principal).
       - Fila 2: `Equipo / Área` | `Usuario` | Botón `Mis actividades` | `Limpiar filtros` | Contador (`Mostrando X de Y actividades`).
       - Fila 3: `Buscador general` (ancho completo).
     - **Separador horizontal** + **Tabs de etapas** (`Todas`, `To Do (Abierto)`, `Planeado`, `En progreso`, `En pruebas`, `Preliberacion a QA`, `Terminado`, + etapas personalizadas).
     - **Lista de actividades** + panel lateral de detalle sanitizado.

## Decisions

### Decision 1: Carga perezosa de `Vistas y etapas` al abrir en `Árbol completo`
- **Decisión**: Al abrir el panel unificado, cargar inmediatamente el usuario autenticado y el `Árbol completo` (`getAssignedWorkItems`), y diferir la carga de catálogos y actividades de `Vistas y etapas` hasta que el usuario seleccione la pestaña `Vistas y etapas` (o haga clic en `Actualizar` estando en ella).
- **Alternativas consideradas**:
  - *Cargar todo en paralelo al abrir*: Aumenta latencia inicial y número de llamadas `GET` innecesarias si el usuario solo consulta su árbol.

### Decision 2: Estado de colapsar/expandir nodos gestionado en el Webview con sincronización en búsqueda
- **Decisión**: Mantener el set de nodos colapsados en el estado de UI del Webview para respuesta instantánea sin round-trips al Extension Host, con un botón toggle `Colapsar todo` / `Expandir todo` que actúa sobre todos los nodos padre con hijos (`node.children.length > 0`).
- **Alternativas consideradas**:
  - *Round-trip al Extension Host en cada click de expandir/contraer*: Latencia perceptible en árboles grandes.

## Risks / Trade-offs

- **[Árboles muy grandes con cientos de nodos al renderizar en Webview]** → Mitigación: El buscador general (`filterWorkTree`) reduce instantáneamente el DOM visible y el botón `Colapsar todo` permite contraer el árbol a solo los proyectos raíz en un clic.
- **[Apertura automática del Webview tras `TP: Configurar Conexión`]** → Mitigación: Abrir el panel unificado en `ViewColumn.One` solo tras validación exitosa de credenciales; si el usuario cancela la configuración, no se abre ni modifica nada.
