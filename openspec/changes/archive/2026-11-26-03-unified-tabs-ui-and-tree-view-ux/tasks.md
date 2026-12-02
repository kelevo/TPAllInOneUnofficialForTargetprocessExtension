# Tasks

## 1. Capa de Dominio: Filtrado Jerárquico de Árbol (`src/domain/`)

- [x] 1.1 Implementar `src/domain/treeFilter.ts` (`filterWorkTree()` y `countTreeNodes()`) sin dependencias de `vscode`, soportando búsqueda insensible a mayúsculas y acentos por `#ID`, título, estado o tipo y preservando los nodos ancestros de cualquier coincidencia, junto con pruebas unitarias en `test/domain/treeFilter.test.ts`; verificar ejecutando `npm test` sobre `treeFilter`.

## 2. Capa de Presentación: Layout Unificado de Pestañas, Árbol y Filtros en 3 Filas (`src/views/`)

- [x] 2.1 Actualizar `src/views/webviewHtmlBuilder.ts` para renderizar: encabezado `Bienvenido "<Nombre del usuario>"`, dos pestañas principales (`Árbol completo` activa por defecto y `Vistas y etapas`), vista `Árbol completo` con buscador general + botón `Colapsar todo` / `Expandir todo` + árbol interactivo con selección de detalle, y vista `Vistas y etapas` con pestañas anidadas horizontales (`Asignadas`, `Todas las User Stories`, `Seguimiento de bugs`, `Lista de tasks`, `Features activas`), filtros distribuidos en 3 filas (`Proyecto`; `Equipo / Área | Usuario | Mis actividades`; `Buscador general`) y pestañas de etapas debajo; verificar actualizando `test/views/webviewHtmlBuilder.test.ts` (incluyendo CSP estricta con `nonce` y cero secretos).
- [x] 2.2 Actualizar `src/views/TpExplorerWebviewProvider.ts` para gestionar `mainTab: 'TREE' | 'VIEWS'` (default `'TREE'`), carga del árbol completo vía `getAssignedWorkItems` + `buildWorkHierarchy` + `filterWorkTree`, carga perezosa de `Vistas y etapas` con las 5 pestañas anidadas (`Asignadas`, `Todas las User Stories`, `Seguimiento de bugs`, `Lista de tasks`, `Features activas`), selección de detalle desde ambas pestañas y cero exposición de `API_KEY`; verificar actualizando `test/views/TpExplorerWebviewProvider.test.ts`.

## 3. Integración y Verificación Integral (`src/extension.ts`)

- [x] 3.1 Actualizar `src/extension.ts` para abrir automáticamente el panel unificado en `Árbol completo` tras completar `TP: Configurar Conexión` y mantener todos los comandos existentes (`TP: Abrir Explorador de Vistas y Etapas`, `TP: Actualizar Actividades`, `TP: Cerrar Sesión / Eliminar API Key`, `TP: Ver Logs de Diagnóstico`); verificar que `npm run typecheck` y `npm run compile` pasen sin errores.
- [x] 3.2 Ejecutar verificación integral: `npm run typecheck`, `npm run compile`, suite completa `npm test` y auditoría estática confirmando `0` mutaciones HTTP (`POST`/`PUT`/`PATCH`/`DELETE`), `0` imports de `vscode` en `src/domain/` y `src/client/`, y `0` fugas de `API_KEY` o `access_token`.

## Workflow follow-up

- Validar visualmente el flujo completo en el Extension Development Host (`F5`): autenticación → `Bienvenido "<Usuario>"` → `Árbol completo` (buscador + colapsar/expandir) → `Vistas y etapas` (pestañas anidadas + filtros en 3 filas + etapas).
- Archivar el cambio (`openspec archive`) una vez aprobada la implementación.
