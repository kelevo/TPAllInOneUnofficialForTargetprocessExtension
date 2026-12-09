# Tasks

## 1. Dominio Puro (Sin `vscode`): Modelos QA, Métricas Dashboard y Notificaciones QA

- [x] 1.1 Implementar `src/domain/qaTestPlans.ts` (modelos `TpTestPlanSummary`, `TpTestPlanRunSummary`, `TpTestCaseRunItem`, `QaDashboardSummary` y `buildQaDashboardSummary`), extender `src/domain/smartNotifications.ts` con alertas de nivel `'qa'` (casos fallidos/bloqueados y Test Plans aprobados al 100%) y `src/domain/dashboardMetrics.ts` con `qaSummary`; cubrir con pruebas unitarias en `test/domain/qaTestPlans.test.ts`, `test/domain/smartNotifications.test.ts` y `test/domain/dashboardMetrics.test.ts`.

## 2. Cliente REST Solo Lectura (`GET`) para Test Plans, Runs y Comentarios del Tester

- [x] 2.1 Implementar `getMyCreatedTestPlans` (`GET /api/v1/TestPlans?where=(Owner.Id eq <userId>)` + `GET /api/v1/TestPlanRuns` con fallback resiliente en HTTP 400) y `getTestPlanDetails` (`GET /api/v1/TestCaseRuns` + `GET /api/v1/Comments` sanitizados) en `src/client/TargetprocessClient.ts` (100% `GET`), agregando pruebas unitarias en `test/client/TargetprocessClient.test.ts`.

## 3. Vista QA en Sidebar (Ícono Bug entre Árbol y Engrane), Notificaciones QA y Gráfica QA en Dashboard

- [x] 3.1 Actualizar `src/views/sidebarHtmlBuilder.ts` y `src/views/TpSidebarWebviewProvider.ts` para añadir el botón de ícono bug/QA (`#tabQaTests`) entre el ícono de Árbol y el de Engrane, la vista `#qaSection` (filtros de búsqueda/estatus, tarjetas de Test Plans con asignados, resultados `Passed/Failed/Blocked/NotRun`, enlace a entidad vinculada y despliegue bajo demanda de casos probados + comentarios sanitizados del tester), el grupo `Pruebas QA` en Notificaciones y la gráfica SVG de Pruebas QA en Dashboard (cero `style=""` inline); actualizar pruebas en `test/views/sidebarHtmlBuilder.test.ts` y `test/views/TpSidebarWebviewProvider.test.ts`.

## 4. Auditoría, Suite Completa Vitest y Empaquetado `.vsix`

- [x] 4.1 Ejecutar `npm run typecheck`, `npm test`, `npm run build:all`, auditoría estática (`0` mutaciones en `src/mcp/`, `HttpTransport.ts` y `TargetprocessClient.ts`, `0` imports de `vscode` en `src/domain/`, `src/client/`, `src/export/`, `0` `style=""` inline en Webviews) y generar el paquete `.vsix` actualizado con `npx @vscode/vsce package --allow-missing-repository`.

## Workflow follow-up

- Probar visualmente en Extension Development Host (`F5`): ícono de bug/QA entre el árbol y el engrane, listado de Test Plans creados por el usuario, expansión de casos probados y comentarios del tester, alertas QA en Notificaciones y gráfica QA en Dashboard.
- Archivar los cambios pendientes (`07-ux-enhancements-notifications-dashboard` y `08-qa-test-plans-notifications-dashboard`) una vez validados.
