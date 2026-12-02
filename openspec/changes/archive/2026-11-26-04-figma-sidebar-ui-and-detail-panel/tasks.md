# Tasks

## 1. Ícono Temático y Manifiesto del Sidebar (`resources/`, `package.json`)

- [x] 1.1 Actualizar `resources/LogoTP.svg` reemplazando trazos/rellenos negros fijos por `currentColor` para que se adapte automáticamente a temas claros, oscuros y de alto contraste en VS Code / Antigravity IDE; verificar inspeccionando el SVG que no queden colores `#000` ni `black`.
- [x] 1.2 Actualizar `package.json` para registrar el contenedor `Target Process All In One` con `icon: "resources/LogoTP.svg"`, declarar la vista principal de tipo Webview (`tpAllInOneSidebar`, `type: "webview"`) y configurar las acciones de `menus.view/title` (`Actualizar`, `Configurar Conexión`, `Colapsar/Expandir Árbol` y `Ver Logs`); verificar que `package.json` sea JSON válido y sus comandos coincidan con `src/extension.ts`.

## 2. Sidebar All-in-One (`src/views/sidebarHtmlBuilder.ts`, `src/views/TpSidebarWebviewProvider.ts`)

- [x] 2.1 Implementar `src/views/sidebarHtmlBuilder.ts` replicando fielmente `Tab_arbol_completo.png` y `Tab_asignaciones.png` con variables de tema VS Code (`--vscode-*`), CSP estricta con `nonce`, encabezado `Bienvenid@ <Nombre>` + botón engrane (`⚙`), selector segmentado `Árbol completo` | `Asignaciones`, buscador + filas compactas de árbol, pestañas anidadas (`Asignadas`, `Todas`, `Bugs`, `Tasks`, `Features`), filtros en 3 filas (`Proyecto`; `Equipo / Área` + `Usuario` + `Limpiar filtros`; `Buscar`), pills de etapas con contadores y tarjetas compactas de actividad; verificar con pruebas unitarias en `test/views/sidebarHtmlBuilder.test.ts` (CSP con `nonce`, controles esperados y cero secretos).
- [x] 2.2 Implementar `TpSidebarWebviewProvider` (`src/views/TpSidebarWebviewProvider.ts`, `implements vscode.WebviewViewProvider`) reutilizando `SecretAuthService`, `TargetprocessClient`, `buildWorkHierarchy`, `filterWorkTree`, `applyActivityFilters`, gestionando `Árbol completo` (default), `Asignaciones` (carga perezosa con las 5 pestañas anidadas), toggle de colapsar/expandir todo, delegación de apertura de detalle al panel de editor y menú rápido de engrane `⚙`; verificar mediante pruebas unitarias en `test/views/TpSidebarWebviewProvider.test.ts` cubriendo estado no autenticado, árbol con búsqueda, pestaña `Asignaciones` con filtros, y cero fugas de `API_KEY`.

## 3. Panel de Detalle en Editor (`src/views/detailHtmlBuilder.ts`, `src/views/TpDetailWebviewPanel.ts`)

- [x] 3.1 Implementar `src/views/detailHtmlBuilder.ts` replicando `Tab_asignaciones_detalle.png` (badge de tipo, `#ID` + título, botón `×`, tabla de metadatos `Etapa`, `Proyecto`, `Equipo / Área`, `Entidad padre`, `Asignados`, `Progreso / Horas`, `Creado`, `Modificado`, enlace `Abrir en Targetprocess ↗` y descripción HTML sanitizada con CSP estricta y `nonce`), junto con pruebas unitarias en `test/views/detailHtmlBuilder.test.ts`; verificar que el HTML generado cumple CSP estricta y no contiene tokens.
- [x] 3.2 Implementar `TpDetailWebviewPanel` (`src/views/TpDetailWebviewPanel.ts`) para abrir o reutilizar un `WebviewPanel` en el área del editor (`ViewColumn.One`), cargar el detalle vía `GET` (`client.getActivityDetail`), manejar cierre desde el botón `×` y sanitizar cualquier error HTTP; verificar mediante pruebas unitarias en `test/views/TpDetailWebviewPanel.test.ts` confirmando que ningún error filtra `API_KEY` ni `access_token`.

## 4. Composition Root y Verificación Integral (`src/extension.ts`)

- [x] 4.1 Actualizar `src/extension.ts` para registrar `TpSidebarWebviewProvider` (`vscode.window.registerWebviewViewProvider('tpAllInOneSidebar', ...)`), `TpDetailWebviewPanel`, el menú rápido del engrane `⚙` (`Configurar conexión`, `Ver logs de diagnóstico`, `Cerrar sesión / Eliminar API Key`), el comando `tpExtension.toggleCollapseTree` y el refresco coordinado tras autenticar o cerrar sesión; verificar con `npm run typecheck` y `npm run compile`.
- [x] 4.2 Ejecutar verificación integral: `npm run typecheck`, `npm run compile`, suite completa `npm test` y auditoría estática confirmando `0` mutaciones HTTP (`POST`/`PUT`/`PATCH`/`DELETE`), `0` imports de `vscode` en `src/domain/` y `src/client/`, y `0` fugas de `API_KEY` o `access_token`.

## Workflow follow-up

- Validar visualmente en el Extension Development Host (`F5`) las 3 vistas contra Figma (`LogoTP.svg` en Activity Bar, `Árbol completo`, `Asignaciones` y panel de detalle a la derecha) en tema oscuro y claro.
- Archivar el cambio (`openspec archive`) una vez aprobada la implementación.
