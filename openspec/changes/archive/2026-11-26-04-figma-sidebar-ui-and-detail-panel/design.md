# Design: Rediseño UI según Figma — Sidebar All-in-One, Panel de Detalle en Editor e Ícono Temático

## Context

Este rediseño alinea la extensión exactamente con las tres vistas de Figma (`resources/Tab_arbol_completo.png`, `resources/Tab_asignaciones.png`, `resources/Tab_asignaciones_detalle.png`) y el ícono `resources/LogoTP.svg`, manteniendo intacta la arquitectura limpia y las reglas de seguridad (solo lectura `GET`, `SecretAuthService`, `TargetprocessClient`, `htmlSanitizer`, `errorSanitizer`, `treeFilter`, `itemFilter`, `stageNormalizer`). Véase `proposal.md` para el alcance y las dos delta specs para los contratos observables.

Decisiones confirmadas por el usuario:
1. La interfaz principal **`Target Process All In One`** migra al **Sidebar izquierdo (Activity Bar)** como `vscode.WebviewViewProvider`, y al hacer clic en cualquier actividad el **detalle se abre en el área del editor a la derecha** como un `vscode.WebviewPanel`.
2. En la fila 2 de filtros de `Asignaciones`, el primer selector es **`Equipo / Área`** (`Team`), el segundo es **`Usuario`** (`User`) y a la derecha está el botón **`Limpiar filtros`**.
3. El botón de engrane (`⚙`) junto a `Bienvenid@ <Nombre>` despliega un **menú rápido (`vscode.window.showQuickPick`)** con: *Configurar conexión*, *Ver logs de diagnóstico* y *Cerrar sesión / Eliminar API Key*.

## Goals / Non-Goals

**Goals:**
- Replicar fielmente la estética limpia y compacta de Figma usando variables CSS nativas de VS Code (`--vscode-*`) para armonizar automáticamente con temas oscuros, claros y de alto contraste.
- Adaptar `resources/LogoTP.svg` a `currentColor` para que el Activity Bar aplique los colores del tema activo.
- Desacoplar la vista lateral (`TpSidebarWebviewProvider`) del panel de detalle en editor (`TpDetailWebviewPanel`), ambos en `src/views/` y consumiendo `SecretAuthService` + `TargetprocessClient` por inyección de dependencias.
- Conservar 100% `GET`, CSP estricta con `nonce` y cero fugas de `API_KEY`.

**Non-Goals:**
- Cambiar contratos de `src/domain/` o `src/client/` (solo se ajustará la etiqueta visible `Abierto` para la etapa `To Do (Abierto)` si conviene para el espacio compacto del Sidebar, manteniendo la normalización de dominio).
- Operaciones de escritura o generación SDD.

## Arquitectura por Capas y Módulos

```text
resources/
└── LogoTP.svg                        # [ACTUALIZADO] stroke/fill="currentColor" para temas VS Code
src/
├── domain/                           # (Reutilizado íntegro sin dependencias de vscode)
│   ├── hierarchyBuilder.ts
│   ├── treeFilter.ts
│   ├── itemFilter.ts
│   ├── stageNormalizer.ts
│   ├── htmlSanitizer.ts
│   └── errorSanitizer.ts
├── auth/
│   └── SecretAuthService.ts          # (Reutilizado sin cambios)
├── client/
│   └── TargetprocessClient.ts        # (Reutilizado: GET only)
├── views/
│   ├── sidebarHtmlBuilder.ts         # [NUEVO] HTML/CSS/JS del Sidebar (Tab_arbol_completo + Tab_asignaciones)
│   ├── TpSidebarWebviewProvider.ts   # [NUEVO] Implements vscode.WebviewViewProvider para Activity Bar
│   ├── detailHtmlBuilder.ts          # [NUEVO] HTML/CSS/JS del panel de detalle en editor (Tab_asignaciones_detalle)
│   └── TpDetailWebviewPanel.ts       # [NUEVO] Controlador singleton de WebviewPanel de detalle en editor
└── extension.ts                      # [ACTUALIZADO] Registra WebviewViewProvider, DetailPanel, menú ⚙ y comandos
```

### Contratos y Diseño Visual

1. **Adaptación de `resources/LogoTP.svg`**:
   - Reemplazar `stroke: #000;` por `stroke: currentColor;` y agregar `fill="currentColor"` en el grupo `<g>` de los `<path>` para que VS Code renderice el ícono monocromático con `activityBar.foreground` / `activityBar.inactiveForeground` en cualquier tema.

2. **Contribución en `package.json`**:
   - `viewsContainers.activitybar`:
     - `id: "targetprocess-sdd"`
     - `title: "Target Process All In One"`
     - `icon: "resources/LogoTP.svg"`
   - `views["targetprocess-sdd"]`:
     - `{ "type": "webview", "id": "tpAllInOneSidebar", "name": "Target Process All In One" }`
   - `menus.view/title` (cuando `view == tpAllInOneSidebar`):
     - `tpExtension.refreshActivities` (`$(refresh)`)
     - `tpExtension.configureConnection` (`$(plug)`)
     - `tpExtension.toggleCollapseTree` (`$(collapse-all)`)
     - `tpExtension.showLogs` (`$(output)`)

3. **Diseño Fiel a Figma en `sidebarHtmlBuilder.ts`**:
   - **Tema adaptativo con variables VS Code**:
     - Fondo: `var(--vscode-sideBar-background)`
     - Tarjetas: `var(--vscode-editor-background)` con borde sutil `var(--vscode-panel-border)` y `border-radius: 10px`
     - Acento (pills activas, botón `Limpiar filtros`, badge de etapa): `var(--vscode-button-background)` y `var(--vscode-button-foreground)` (se adapta al acento púrpura/azul del tema activo automáticamente!).
   - **Encabezado**:
     - Ícono smiley SVG inline (`currentColor`) + `Bienvenid@ <Nombre>` + botón engrane `⚙` (`post('openSettingsMenu')`).
   - **Selector segmentado principal**:
     - Contenedor pill redondeado (`border-radius: 999px`) con `Árbol completo` | `Asignaciones`.
   - **Vista `Árbol completo` (`Tab_arbol_completo.png`)**:
     - Input pill `Buscar` (`border-radius: 999px`).
     - Filas compactas con chevrón (`›` / `⌄`), ícono SVG minimalista por tipo, `#ID`, título truncado con ellipsis, estado y horas/progreso en tono atenuado (`--vscode-descriptionForeground`).
     - Soporta comando `toggleCollapseAll` invocado desde el botón de barra de título del Sidebar.
   - **Vista `Asignaciones` (`Tab_asignaciones.png`)**:
     - Línea divisoria sutil (`1px solid var(--vscode-button-background)` con baja opacidad).
     - Barra segmentada de 5 tabs anidados (`border-radius: 999px`): `Asignadas` | `Todas` | `Bugs` | `Tasks` | `Features`.
     - **Bloque de filtros (3 filas con bordes pill `border-radius: 999px`)**:
       - Fila 1: `Proyecto` (select 100%).
       - Fila 2: `Equipo / Área` (select) | `Usuario` (select) | botón pill `Limpiar filtros` (relleno acento).
       - Fila 3: `Buscar` (input 100%).
     - **Pills de etapas**: `Todas (N)`, `Abierto (N)`, `Planeado (N)`, `En progreso (N)`, `En pruebas (N)`, `Preliberacion a QA (N)`, `Terminado (N)` y cualquier etapa adicional (ej. `Implementacion y capacitacion (N)`).
     - **Tarjetas compactas**:
       - Fila superior: `#<id>` + badge pill tipo (`Task`, `US`, `Bug`, `Feature`) + título + badge pill de etapa a la derecha.
       - Fila media (muted): `<TipoPadre>: #<idPadre> <NombrePadre>` (o nombre de proyecto si no hay padre directo).
       - Fila inferior (muted): izquierda `<horas> - <progreso%>` | derecha `DD/MM/YYYY`.

4. **Panel de Detalle en Editor (`TpDetailWebviewPanel` + `detailHtmlBuilder.ts`)**:
   - Se abre en `vscode.ViewColumn.One` (área del editor, justo a la derecha del Sidebar como en `Tab_asignaciones_detalle.png`) y reutiliza la misma instancia si ya está abierta para no llenar el editor de pestañas repetidas.
   - Diseño exacto de `Tab_asignaciones_detalle.png`:
     - Cabecera: badge de tipo (`Task`) + `#161582 <Título>` + botón `×` (cierra el panel vía `post('close')`).
     - Separador horizontal fino.
     - Tabla de metadatos limpia (2 columnas): `Etapa:`, `Proyecto:`, `Equipo / Área:`, `Entidad padre:`, `Asignados:`, `Progreso / Horas:`, `Creado:`, `Modificado:`.
     - Separador horizontal fino.
     - Enlace `Abrir en Targetprocess ↗` (en color de enlace/acento).
     - Descripción HTML sanitizada (o `Sin descripción registrada`).

5. **Menú Rápido del Engrane (`⚙`) en `extension.ts`**:
   - Al recibir `openSettingsMenu` desde el Sidebar, invoca `vscode.window.showQuickPick` con:
     - `$(plug) Configurar conexión` → ejecuta `configureConnection()`
     - `$(output) Ver logs de diagnóstico` → ejecuta `showLogs()`
     - `$(sign-out) Cerrar sesión / Eliminar API Key` → ejecuta `signOut()`

## Risks / Trade-offs

- **[Ancho estrecho del Sidebar en pantallas pequeñas]** → Mitigación: Usar `flex-wrap` en la fila 2 de filtros y pills de etapas, `min-width: 0` + `text-overflow: ellipsis` en títulos de árbol y tarjetas, y abrir el detalle en el editor a la derecha para evitar comprimir el Sidebar.
- **[Etiqueta `Abierto` vs `To Do (Abierto)`]** → Mitigación: Mantener la clave canónica `'To Do (Abierto)'` en `stageNormalizer.ts` para compatibilidad con tests existentes y mostrar la etiqueta compacta `'Abierto'` en las pills del Sidebar cuando `key === 'To Do (Abierto)'`.
- **[Limpieza de código legado del `TreeDataProvider` / `TpExplorerWebviewProvider`]** → Mitigación: Mantener `TargetprocessTreeDataProvider` o remover su registro de vista duplicada en `package.json` para que el Activity Bar muestre únicamente la vista unificada `Target Process All In One`, evitando vistas duplicadas en el Sidebar.
