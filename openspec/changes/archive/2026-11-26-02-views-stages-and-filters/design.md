# Design: Navegación de Vistas, Etapas en Lista y Filtros Superiores (Solo Lectura)

## Context

Este diseño extiende la base de arquitectura limpia establecida en el Spec 01 (`SecretAuthService`, `HttpTransport`, `TargetprocessClient`, `urlValidator`, `errorSanitizer`). Véase `proposal.md` para la motivación y las tres delta specs (`tp-views-navigation`, `tp-stage-list-and-detail`, `tp-top-bar-filters`) para los contratos de comportamiento observables.

Restricción crítica de verificación de endpoints: durante la fase de planificación no se dispone de un `API_KEY` de usuario para consultar rutas autenticadas en `https://ptxit.tpondemand.com` (y nunca deben solicitarse ni registrarse tokens en planificación). En instancias Cloud de Targetprocess (`*.tpondemand.com`), los endpoints públicos `/api/v1/` de entidades de dominio (`Users`, `Projects`, `Teams`, `EntityStates`, `Features`, `UserStories`, `Tasks`, `Bugs`, `Assignables`) son estables, mientras que las rutas de menú/vistas/favoritos (`/api/views/v1/*`, `/api/v1/Views`, `/api/v2/View`) varían según versión y permisos del token. Por ello, este diseño incorpora un **adaptador multi-estrategia con descubrimiento en tiempo de ejecución y fallback resiliente**.

## Goals / Non-Goals

**Goals:**
- Mantener la separación estricta de capas: lógica de dominio, normalización de etapas, filtrado puro y sanitización de HTML en `src/domain/` sin dependencias de `vscode`.
- Implementar un adaptador desacoplado (`TpViewsCatalogAdapter`) que no dependa de un único endpoint rígido para vistas/favoritos y degrade elegantemente hacia vistas predefinidas sobre `/api/v1/`.
- Proveer una UI rápida, densa y legible en formato **lista con pestañas de etapas**, barra superior de filtros y panel de detalle de solo lectura dentro de un Webview con CSP estricta.
- Preservar `zero writes` (`GET` exclusivamente) y aislamiento total del `API_KEY` dentro del Extension Host.

**Non-Goals:**
- Mutaciones en Targetprocess (`POST`, `PUT`, `PATCH`, `DELETE`), drag-and-drop tipo Kanban o edición inline.
- Caché persistente en disco de entidades o HTML de Targetprocess.
- Llamadas HTTP desde el navegador del Webview (toda comunicación de red ocurre exclusivamente en el Extension Host vía `TargetprocessClient`).

## Arquitectura por Capas y Contratos

```text
src/
├── domain/
│   ├── models.ts                 # (Existente) + TpTeamRef, TpAssigneeRef, TpActivityItem, TpActivityDetail
│   ├── viewModels.ts             # TpViewDefinition, TpViewsCatalogResult, TpFilterOptions, TpFilterState
│   ├── stageNormalizer.ts        # normalizeStage(), groupItemsByStage(), CANONICAL_STAGES (función pura)
│   ├── itemFilter.ts             # applyActivityFilters(), extractFilterOptions() (función pura)
│   └── htmlSanitizer.ts          # sanitizeTpHtml() (allowlist pura, sin dependencias de vscode)
├── auth/
│   └── SecretAuthService.ts      # (Existente) Reutilizado sin cambios en almacenamiento de API_KEY
├── client/
│   ├── HttpTransport.ts          # (Existente) Interfaz estrictamente GET
│   ├── TpViewsCatalogAdapter.ts  # Adaptador multi-endpoint para vistas/favoritos + fallback resiliente
│   └── TargetprocessClient.ts    # (Extendido) GET catálogos (Projects, Teams, Users, EntityStates), actividades y detalle
├── views/
│   ├── TargetprocessTreeDataProvider.ts # (Existente) Conserva árbol del Spec 01
│   ├── webviewHtmlBuilder.ts     # Generador de HTML + CSP estricta con nonce y estilos nativos VS Code
│   └── TpExplorerWebviewProvider.ts # Controlador del panel/webview (protocolo tipado de mensajes, cero secretos)
└── extension.ts                  # Composition root: registra comando `TP: Abrir Explorador de Vistas y Etapas`
```

### Contratos de Interfaz Clave

1. **Modelos de Vistas y Actividades (`src/domain/viewModels.ts`)**:
   - `TpViewSource`: `'views-api' | 'v1-views' | 'v2-view' | 'fallback-virtual'`
   - `TpViewDefinition`: `{ id: string; name: string; folder?: string; isFavorite: boolean; isRemoteFavorite: boolean; entityTypes: readonly TpEntityKind[]; source: TpViewSource; presetFilter?: Partial<TpFilterState> }`
   - `TpViewsCatalogResult`: `{ views: readonly TpViewDefinition[]; source: TpViewSource; fallbackNotice?: string }`
   - `TpActivityItem`: `{ id: number; kind: 'Feature' | 'UserStory' | 'Task' | 'Bug'; typeBadge: 'Feature' | 'US' | 'Task' | 'Bug'; title: string; rawStage: string; canonicalStage: string; project?: TpProjectRef; team?: { id: number; name: string }; parent?: { kind: TpEntityKind; id: number; name: string }; assignees: readonly { id: number; fullName: string; login?: string }[]; progress?: TpProgressInfo; createDate?: string; modifyDate?: string; plannedStartDate?: string; plannedEndDate?: string; entityUrl: string }`
   - `TpActivityDetail`: `TpActivityItem & { sanitizedDescriptionHtml: string; hasDescription: boolean }`
   - `TpFilterState`: `{ projectId: number | 'ALL'; teamId: number | 'ALL'; userId: number | 'ALL' | 'ME'; searchText: string; stageKey: string }`

2. **Adaptador de Catálogo de Vistas (`src/client/TpViewsCatalogAdapter.ts`)**:
   - Interfaz `ViewsCatalogPort`:
     - `getViewsCatalog(instanceUrl: string, apiKey: string, localFavoriteIds: ReadonlySet<string>): Promise<TpViewsCatalogResult>`
   - Estrategia en cascada (`GET` únicamente):
     1. **Estrategia A (`GET /api/views/v1/menu` y/o `GET /api/views/v1/views`)**: Si responde `200` con JSON reconocible de vistas/carpetas, extrae nombre, carpeta, tipo de entidad y marca `isFavorite`/`isPinned`.
     2. **Estrategia B (`GET /api/v1/Views?format=json&take=200`)**: Si Estrategia A responde `404`/`403`/`501` o formato no reconocido, consulta `/api/v1/Views`.
     3. **Estrategia C (`GET /api/v2/View?select={Id,Name,ResourceType}&take=200`)**: Si `/api/v1/Views` no está habilitado, intenta `/api/v2/View`.
     4. **Estrategia Fallback (`fallback-virtual`)**: Si ningún endpoint remoto de vistas está disponible o devuelve vacío, construye vistas virtuales útiles de solo lectura (*"Mis actividades asignadas"*, *"Todas las User Stories"*, *"Seguimiento de BUGs"*, *"Todas las Tasks"*, *"Features activas"*) y retorna `fallbackNotice` en español explicando que se muestran vistas predefinidas de solo lectura.
   - **Nota sobre `401`**: Un error `401` (token inválido/expirado) NO dispara fallback silencioso; se propaga inmediatamente como `TpAuthError` sanitizado para que el usuario reconfigure su sesión.

3. **Consultas de Catálogos, Lista y Detalle en `TargetprocessClient`**:
   - Todos los métodos usan exclusivamente `this.transport.get(...)` y sanitizan errores con `sanitizeErrorMessage(err, [apiKey])`:
     - `getFilterCatalogs(instanceUrl, apiKey)` → ejecuta en paralelo (`Promise.allSettled` para degradación elegante si `Teams` o `EntityStates` falla o está vacío):
       - `GET /api/v1/Projects?format=json&take=200&include=[Id,Name,IsActive]`
       - `GET /api/v1/Teams?format=json&take=200&include=[Id,Name]`
       - `GET /api/v1/Users?format=json&take=200&where=(IsActive eq 'true')&include=[Id,FullName,FirstName,LastName,Login]`
       - `GET /api/v1/EntityStates?format=json&take=200&include=[Id,Name,NumericPriority,EntityType[Name]]`
     - `getViewActivities(instanceUrl, apiKey, view, loggedUserId)` → consulta `GET` en paralelo las colecciones relevantes para la vista (`Features`, `UserStories`, `Tasks`, `Bugs`) con `include` acotado (sin `Description` para mantener respuestas ligeras).
     - `getActivityDetail(instanceUrl, apiKey, kind, id)` → consulta `GET /api/v1/<Collection>/<id>?format=json&include=[...,Description]` bajo demanda y aplica `sanitizeTpHtml()` antes de entregar el modelo `TpActivityDetail`.

## Decisions

### Decision 1: Webview Panel de VS Code para Lista por Etapas + Filtros + Detalle
- **Decisión**: Implementar el explorador de vistas, tabs de etapas, barra superior de filtros y panel de detalle dentro de un `vscode.WebviewPanel` (`TpExplorerWebviewProvider`) abierto mediante el comando `TP: Abrir Explorador de Vistas y Etapas` (con botón de acceso rápido desde el título del TreeView existente).
- **Alternativas consideradas**:
  - *Usar únicamente `TreeDataProvider` nativo de VS Code*: Descartado porque VS Code TreeView no soporta pestañas horizontales (`Favoritos`/`Todas las vistas` y tabs de etapas), barra superior de filtros combinables (dropdowns + buscador + contador + botón limpiar) ni panel de detalle HTML sanitizado.
- **Aislamiento de seguridad**: El Webview utiliza CSP estricta (`default-src 'none'; style-src ... 'nonce-...'; script-src 'nonce-...';`) y se comunica mediante mensajes tipados (`ExtensionToWebviewMessage` / `WebviewToExtensionMessage`). El `API_KEY` nunca sale del Extension Host.

### Decision 2: Normalización de Etapas con Soporte Dinámico para Etapas Adicionales
- **Decisión**: Definir en `src/domain/stageNormalizer.ts` las 6 etapas canónicas ordenadas (`To Do (Abierto)`, `Planeado`, `En progreso`, `En pruebas`, `Preliberacion a QA`, `Terminado`) más `Todas`. Un mapa de alias insensible a mayúsculas y acentos mapea variantes comunes (ej. `Open`/`To Do`/`New` → `To Do (Abierto)`, `Planned` → `Planeado`, `In Progress`/`En Progreso` → `En progreso`, `In Testing`/`Testing`/`En Pruebas` → `En pruebas`, `Preliberación a QA`/`Ready for QA` → `Preliberacion a QA`, `Done`/`Closed`/`Terminado` → `Terminado`). Cualquier etapa de la instancia que no coincida con el mapa se agrega dinámicamente como pestaña adicional al final con su nombre original.
- **Alternativas consideradas**:
  - *Descartar ítems fuera de las 6 etapas fijas*: Descartado porque ocultaría trabajo real si un proyecto usa estados personalizados (ej. `Bloqueado`, `En revisión`).

### Decision 3: Sanitización Pura de HTML por Lista Blanca (Allowlist)
- **Decisión**: Implementar `sanitizeTpHtml(rawHtml: string)` en `src/domain/htmlSanitizer.ts` basado en lista blanca estricta de etiquetas de formato seguro (`p`, `br`, `div`, `span`, `ul`, `ol`, `li`, `b`, `strong`, `i`, `em`, `u`, `s`, `code`, `pre`, `blockquote`, `h1`-`h6`, `a`, `table`, `thead`, `tbody`, `tr`, `th`, `td`, `hr`) y atributos permitidos (`href` solo `https://`, `http://` o `mailto:` en `<a>`, forzando `target="_blank" rel="noopener noreferrer"`). Elimina completamente bloques `<script>`, `<style>`, `<iframe>`, `<object>`, `<embed>`, `<form>`, `<svg>` y cualquier atributo `on*` o esquema `javascript:`/`data:`.
- **Alternativas consideradas**:
  - *Renderizar texto plano eliminando todo el HTML*: Pierde legibilidad de listas, bloques de código y enlaces de Targetprocess.
  - *Agregar `dompurify` + `jsdom`*: Agrega peso innecesario de dependencias en Node; una allowlist estricta en dominio + CSP `default-src 'none'` en el Webview provee defensa en profundidad sin dependencias pesadas.

### Decision 4: Motor de Filtrado Puro en Cliente sobre los Ítems de la Vista Activa
- **Decisión**: Ejecutar los filtros de barra superior (`projectId`, `teamId`, `userId` / `'ME'`, `searchText`, `stageKey`) en `src/domain/itemFilter.ts` sobre los ítems cargados de la vista activa. Esto proporciona respuesta instantánea al teclear IDs (`142121`, `#142121`, `US-142121`, `T-...`) o alternar pestañas de etapa sin emitir ráfagas de peticiones HTTP.
- **Alternativas consideradas**:
  - *Re-consultar Targetprocess en cada pulsación de tecla*: Mayor latencia, riesgo de rate-limiting y peor experiencia UX.

### Decision 5: Favoritos Locales de Solo Lectura como Complemento a Favoritos Remotos
- **Decisión**: Cuando la instancia expone favoritos remotos vía el adaptador, se reflejan en la pestaña `Favoritos`. Además, se permite marcar/desmarcar vistas como favoritas localmente en `context.globalState` (`targetprocess.localFavoriteViews`, guardando únicamente IDs no sensibles de vistas, sin ninguna llamada HTTP a Targetprocess) para que la pestaña `Favoritos` siempre sea útil incluso cuando la API de Targetprocess no expone favoritos del usuario.

## Risks / Trade-offs

- **[Variación de esquema en `/api/views/v1/*` o falta de permisos en `ptxit.tpondemand.com`]** → Mitigación: `TpViewsCatalogAdapter` prueba estrategias en orden y, ante `404`/`403`/esquema incompatible, activa el fallback de vistas predefinidas sobre `/api/v1/` con un aviso claro en español; pruebas unitarias verifican cada rama del adaptador.
- **[Volumen alto de ítems en vistas amplias como "Todas las vistas"]** → Mitigación: Mantener paginación acotada (`take=200`, `maxPages=5`), omitir `Description` HTML en la carga de lista (cargarlo bajo demanda solo al seleccionar un ítem) y mostrar un aviso si se alcanzó el límite de páginas.
- **[Fechas de Targetprocess en formato Microsoft JSON `/Date(1700000000000-0600)/` o ISO 8601]** → Mitigación: Crear un parser defensivo de fechas en dominio que soporte ambos formatos (`/Date(...)/` e ISO) y devuelva `undefined` de forma segura ante valores nulos o inválidos.
- **[XSS vía HTML proveniente de descripciones de Targetprocess]** → Mitigación: Doble capa de defensa: sanitización allowlist en `src/domain/htmlSanitizer.ts` (cubierta con pruebas unitarias de payloads XSS) + CSP estricta con `nonce` en el Webview.
