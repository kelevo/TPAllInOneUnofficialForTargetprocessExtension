# Proposal: Fase 8 — Vista QA / Test Plans Creados por Mí, Notificaciones de Pruebas y Gráficas QA en Dashboard

## Why

Los desarrolladores crean **Test Plans** en Targetprocess asociados a sus Features y User Stories, y necesitan dar seguimiento puntual a qué casos fueron probados por QA (`Passed`, `Failed`, `Blocked`, `Not Run`), quién está asignado como tester, qué bugs se levantaron y qué comentarios dejó el tester, sin tener que cambiar constantemente al navegador web. Integrar una vista dedicada de **Pruebas QA / Test Plans** (100% solo lectura `GET`) accesible desde un ícono de bicho/QA en la cabecera del Sidebar —y conectar sus hallazgos tanto al centro de **Notificaciones** como al **Dashboard**— cierra el ciclo de visibilidad desarrollo ↔ QA directamente dentro del IDE.

## What Changes

1. **Botón con Ícono de Bug / QA en la Cabecera del Sidebar**:
   - Agregar un botón con ícono SVG de bicho/bug (`#tabQaTests`) ubicado entre el ícono del **Árbol** y el ícono del **Engrane** en `.welcome-right`.
   - Al hacer clic muestra la vista dedicada **Mis Test Plans (QA)** (`mainTab = 'QA_TESTS'`), manteniendo las 4 pestañas principales (`Tiempos | Asignaciones | Notificaciones | Dashboard`) con espacio completo.

2. **Consulta Solo Lectura (`GET`) de Test Plans Creados por el Usuario Autenticado**:
   - Consultar `GET /api/v1/TestPlans` filtrando por `Owner.Id eq <loggedUserId>` (creador del Test Plan, como `Creator: Patrick Hernandez` en Targetprocess), incluyendo `EntityState`, `Project`, `LinkedAssignable` (Feature/User Story vinculada), `Assignments` (tester / Ingeniero QA asignado) y sus `TestPlanRuns` recientes.
   - Para cada Test Plan, mostrar:
     - `#ID`, título, estado (`Proceso`, `Terminado`, etc.), proyecto y entidad vinculada (`Feature #142120 ...` con clic para abrir su detalle).
     - Tester / asignados (ej. `Orson Echave Castro`).
     - Resumen de ejecución del último run (`Passed`, `Failed`, `Not Run`, `Blocked`, número de bugs y fecha del run).
     - Acordeón expandible con el desglose de **Test Cases probados** (`GET /api/v1/TestCaseRuns`) indicando su resultado (`Passed` / `Failed` / `Not Run` / `Blocked`) y los **comentarios del tester** (sanitizados, más comentarios del propio Test Plan vía `GET /api/v1/Comments`).
   - Incluir filtro por texto y por estatus (`Todos`, `Con fallos`, `En proceso`, `Aprobados / 100% Passed`).

3. **Notificaciones Inteligentes de Pruebas QA**:
   - Extender `buildSmartNotifications` en `src/domain/smartNotifications.ts` con un grupo nuevo **`Pruebas QA`**:
     - Alerta cuando un Test Plan creado por el usuario tiene **casos fallidos (`Failed > 0`)** o **bloqueados (`Blocked > 0`)** en su último run → `"Pruebas fallidas en Test Plan — <Nombre> (X fallidos)"`, con clic para abrir la vista QA o la entidad vinculada.
     - Alerta cuando un Test Plan tiene **todos sus casos aprobados (`Passed > 0`, `Failed === 0`, `NotRun === 0`, `Blocked === 0`)** y sigue en estado abierto/en proceso → `"Test Plan aprobado al 100% — <Nombre>"`.
     - Contabiliza en el globo numérico (`view.badge`) de notificaciones sin leer.

4. **Gráficas QA en el Dashboard**:
   - Extender `buildDashboardMetrics` (`src/domain/dashboardMetrics.ts`) y la pestaña **Dashboard** del Sidebar con una tarjeta de **Resumen de Pruebas QA (Mis Test Plans)**:
     - Gráfica SVG temática (cero `style=""` inline, colores de variables VS Code/Antigravity) mostrando proporción de casos **Aprobados (`Passed`)**, **Fallidos (`Failed`)**, **Bloqueados (`Blocked`)** y **Pendientes (`Not Run`)**, tasa de aprobación (`% Pass Rate`) y Test Plans activos vs aprobados.

## Capabilities

### New Capabilities
- `qa-test-plans`: Vista dedicada de Test Plans creados por el usuario autenticado (accesible desde ícono de bug/QA entre el árbol y el engrane) con estado, asignados/tester, resultados por caso probado y comentarios del tester sanitizados, integrada con notificaciones inteligentes QA y gráficas temáticas en el Dashboard.

### Modified Capabilities
<!-- No se rompen requisitos existentes; todas las consultas QA son 100% solo lectura (`GET`). -->

## Garantías de Seguridad

- **100% Solo Lectura (`GET`)**: todas las consultas de `TestPlans`, `TestPlanRuns`, `TestCaseRuns` y `Comments` pasan exclusivamente por `TargetprocessClient` y `HttpTransport` (`GET` únicamente); cero mutaciones hacia Targetprocess y MCP Server intacto.
- **Almacenamiento Exclusivo en `SecretStorage`**: el `API_KEY` se obtiene únicamente desde `SecretAuthService`, nunca se persiste en `globalState` ni en logs; todos los errores pasan por `sanitizeErrorMessage`.
- **Sanitización HTML y CSP Estricta**: los comentarios del tester (tanto de `TestCaseRuns` como de `Comments`) pasan por `sanitizeTpHtml`; cero atributos `style=""` inline en Webviews ni en las gráficas SVG QA.
- **Validación HTTPS**: todas las URLs de Targetprocess se validan con `validateHttpsInstanceUrl`.

## Fuera de alcance (Non-goals)

- Crear, editar o ejecutar Test Plans o Test Plan Runs (`POST /api/v1/TestPlans`, `Create run`) desde la extensión.
- Modificar resultados de `TestCaseRuns` o crear Bugs desde la vista QA.
- Mostrar Test Plans creados por otros usuarios ajenos al `loggedUserId`.

## Impact

- **Dominio puro (`src/domain/`, cero `vscode`)**: nuevo `src/domain/qaTestPlans.ts` (modelos `TpTestPlanSummary`, `TpTestCaseRunItem`, cálculo de métricas QA `buildQaDashboardSummary`), extensión de `src/domain/smartNotifications.ts` (nivel `'qa'`) y `src/domain/dashboardMetrics.ts` (`qaSummary`).
- **Cliente HTTP (`src/client/`, cero `vscode`)**: `getMyCreatedTestPlans` y `getTestPlanRunDetails` en `src/client/TargetprocessClient.ts` (100% `GET`).
- **UI Webview (`src/views/`)**: `sidebarHtmlBuilder.ts` (ícono bug/QA entre árbol y engrane, vista `#qaSection`, grupo `Pruebas QA` en Notificaciones y gráfica SVG QA en Dashboard) y `TpSidebarWebviewProvider.ts` (tab `'QA_TESTS'`, carga lazy de Test Plans y detalle de runs/comentarios).
- **Pruebas Vitest (`test/`)**: cobertura para `qaTestPlans`, notificaciones QA, métricas QA en Dashboard, `TargetprocessClient` (mock `GET /api/v1/TestPlans` + `TestPlanRuns` + `TestCaseRuns`) y `sidebarHtmlBuilder`.
