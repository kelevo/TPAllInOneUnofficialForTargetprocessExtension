# Design: Fase 8 — Vista QA / Test Plans Creados por Mí, Notificaciones QA y Gráficas en Dashboard

## Context

Ver [proposal.md](./proposal.md) para la motivación y alcance. La cabecera del Sidebar actualmente tiene en `.welcome-right` los iconos `[Info (i)] [Árbol] [Engrane]`, y las 4 tabs principales son `Tiempos | Asignaciones | Notificaciones | Dashboard`. Todo el tráfico hacia Targetprocess desde `TargetprocessClient` pasa por `HttpTransport` (`GET` estricto).

## Goals / Non-Goals

**Goals:**
- Colocar el botón de bicho/QA (`#tabQaTests`) exactamente entre el icono del Árbol y el icono del Engrane (`[Info (i)] [Árbol] [QA/Bug] [Engrane]`).
- Mantener la capa QA 100% solo lectura (`GET`) y sin imports de `vscode` en `src/domain/` ni `src/client/`.
- Cargar de forma resiliente `TestPlans`, `TestPlanRuns`, `TestCaseRuns` y `Comments` tolerando instancias de Targetprocess donde algún sub-recurso devuelva lista vacía o `HTTP 400` en `include` extendido (fallback a `include` mínimo seguro).

**Non-Goals:**
- Ninguna operación de escritura (`POST`/`PUT`/`PATCH`/`DELETE`) sobre Test Plans, Runs o Bugs.

## Decisions

### 1. Modelo de Dominio Puro (`src/domain/qaTestPlans.ts`, cero `vscode`)
- `TpTestCaseRunItem`: `{ id, testCaseId?, name, status: 'Passed' | 'Failed' | 'Blocked' | 'NotRun' | 'OnHold' | 'Unknown', sanitizedCommentHtml, commentPlainText }`.
- `TpTestPlanRunSummary`: `{ id, name, state, passedCount, failedCount, blockedCount, notRunCount, onHoldCount, bugsCount, startDate?, endDate?, assignees: TpAssigneeRef[] }`.
- `TpTestPlanSummary`:
  - `id`, `name`, `state`, `project?`, `linkedEntity?: { kind, id, name }`, `assignees: TpAssigneeRef[]`, `entityUrl`
  - `lastRun?: TpTestPlanRunSummary`
  - `totalRuns: number`
  - `caseRuns: readonly TpTestCaseRunItem[]` (cargados bajo demanda o para el último run)
  - `comments: readonly TpCommentItem[]` (comentarios del Test Plan / tester, sanitizados)
- `QaDashboardSummary` + `buildQaDashboardSummary(plans)`: agrega `totalPlans`, `plansWithFailures`, `plansFullyPassed`, `totalPassed`, `totalFailed`, `totalBlocked`, `totalNotRun`, `passRatePercent` y `statusBars`.

### 2. Consultas REST v1 en `TargetprocessClient.ts` (100% `GET`)
- `getMyCreatedTestPlans(instanceUrl, apiKey, userId)`:
  1. `GET /api/v1/TestPlans?where=(Owner.Id eq <userId>)&include=[Id,Name,EntityState[Name],Project[Id,Name],LinkedAssignable[Id,Name,EntityType[Name]],Assignments[GeneralUser[Id,FullName,FirstName,LastName,Login]],LastStatus,PassedCount,FailedCount,BlockedCount,NotRunCount,OnHoldCount,ModifyDate]&orderByDesc=ModifyDate` (con fallback a `include` mínimo si devuelve HTTP 400).
  2. `GET /api/v1/TestPlanRuns?where=(TestPlan.Owner.Id eq <userId>)&include=[Id,Name,EntityState[Name],TestPlan[Id],PassedCount,FailedCount,BlockedCount,NotRunCount,OnHoldCount,BugsCount,StartDate,EndDate,Assignments[GeneralUser[Id,FullName,FirstName,LastName,Login]]]&orderByDesc=CreateDate&take=100` para asociar a cada Test Plan su último run, conteo de runs y bugs.
- `getTestPlanDetails(instanceUrl, apiKey, testPlanId, lastRunId?)`:
  - Carga bajo demanda (al expandir un Test Plan en la vista QA) sus `TestCaseRuns` (`GET /api/v1/TestCaseRuns?where=(TestPlanRun.Id eq <lastRunId>)&include=[Id,Name,Status,Comment,TestCase[Id,Name]]`) y `Comments` (`GET /api/v1/Comments?where=(General.Id eq <testPlanId>)`), sanitizando todos los comentarios con `sanitizeTpHtml`.

### 3. Integración con Notificaciones y Dashboard
- `smartNotifications.ts`: añadir `level: 'qa'` y `testPlans?: readonly TpTestPlanSummary[]` en `SmartNotificationsInput`:
  - Si `failedCount > 0 || blockedCount > 0`: notificación `qa-failed-<plan.id>` (`"Pruebas fallidas en Test Plan — <name>"`) con `action: 'openQa'`.
  - Si `passedCount > 0 && failedCount === 0 && blockedCount === 0 && notRunCount === 0` y el Test Plan no está en `Terminado`: notificación `qa-passed-<plan.id>` (`"Test Plan aprobado al 100% — <name>"`) con `action: 'openQa'`.
- `dashboardMetrics.ts`: añadir `qaSummary: QaDashboardSummary` a `DashboardMetrics`, renderizado en `sidebarHtmlBuilder.ts` como gráfica SVG de barras horizontales/segmentadas con `--vscode-charts-green`, `--vscode-charts-red`, `--vscode-charts-orange` y `--tp-accent` (cero `style=""` inline).

### 4. UI en Sidebar (`sidebarHtmlBuilder.ts` + `TpSidebarWebviewProvider.ts`)
- Cabecera `.welcome-right`: `[Info (i)] [Árbol] [Bug/QA (#tabQaTests)] [Engrane]`.
- `SidebarMainTab` incluye `'QA_TESTS'`.
- Sección `#qaSection`: barra de búsqueda + filtro rápido (`Todos`, `Con fallos`, `En proceso`, `Aprobados`), tarjetas de Test Plan con pills de resultado (`✓ Passed`, `✕ Failed`, `⊘ Blocked`, `○ Not Run`), enlace clicable a la entidad vinculada (`Feature #ID`), asignados/tester, y botón `Ver casos y comentarios` que expande los `TestCaseRuns` y comentarios del tester cargados vía `GET`.

## Risks / Trade-offs

- **[Risk] Algunas instancias de Targetprocess v1 usan nombres de propiedades ligeramente distintos en `TestPlans` (ej. `LinkedAssignable` vs `LinkedTestPlan`)** → **Mitigation**: incluir fallback automático a `include` mínimo seguro cuando `GET /api/v1/TestPlans` o `TestPlanRuns` responda `HTTP 400`, mapeando de forma defensiva campos opcionales.
- **[Risk] Muchos Test Plans históricos podrían lentificar la carga si se consultan todos sus `TestCaseRuns` al inicio** → **Mitigation**: cargar primero los resúmenes (`TestPlans` + `TestPlanRuns`) en 2 peticiones `GET`, y cargar `TestCaseRuns` + `Comments` bajo demanda al expandir un Test Plan específico.
