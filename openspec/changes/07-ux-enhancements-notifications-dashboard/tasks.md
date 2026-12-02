# Tasks

## 1. Dominio Puro (Sin `vscode`): Notificaciones Inteligentes, Métricas Dashboard, Sintetizador Ejecutivo y Validadores

- [x] 1.1 Implementar `src/domain/smartNotifications.ts` (motor por niveles: Tasks con `Remain === 0`, User Stories/Features listas para cerrar y recordatorio diario 17:00 hrs) y `src/domain/dashboardMetrics.ts` (día con más horas, top tareas, horas por Feature/Proyecto y resumen por estado), con pruebas unitarias en `test/domain/smartNotifications.test.ts` y `test/domain/dashboardMetrics.test.ts`.
- [x] 1.2 Implementar `src/domain/executiveCommentSynthesizer.ts` (prompt ejecutivo no técnico + fallback determinista local) y extender `src/domain/uiWriteValidators.ts` (`validateCustomFieldsUpdate` restringido a `Comentarios Estatus` y `Objetivo`, `validateEntityStateChange`, `calculateUpdatedRemain`) y `src/domain/timesheetBuilder.ts` (filtro por estado preservando terminadas con horas en la semana), con pruebas en `test/domain/executiveCommentSynthesizer.test.ts`, `test/domain/uiWriteValidators.test.ts` y `test/domain/timesheetBuilder.test.ts`.

## 2. Cliente REST (Lectura `GET` y Escritura Manual Unitaria `POST`)

- [x] 2.1 Ampliar `src/client/TargetprocessClient.ts` (`GET`) para incluir `CustomFields` y estados disponibles (`availableStates`) en `getActivityDetail` sin mutaciones, y ampliar `src/client/TargetprocessUiWriteClient.ts` (`POST` unitario) con `updateCustomFields` (`Comentarios Estatus` / `Objetivo`) y `updateEntityState` (`EntityState`), agregando pruebas en `test/client/TargetprocessUiWriteClient.test.ts` y `test/client/TargetprocessClient.test.ts`.

## 3. Detalle de Entidades: Custom Fields Editables, Cambio de Estado y Botón `Generate`

- [x] 3.1 Actualizar `src/views/detailHtmlBuilder.ts` y `src/views/TpDetailWebviewPanel.ts` para renderizar la sección desplegable `Custom fields` (con edición manual solo para `Comentarios Estatus` y `Objetivo`), selector de cambio de estado (`EntityState` con confirmación + bloqueo `inFlight` anti-*stale*) y botón `Generate` en `+ Add comment` (leyendo título, comentarios previos y `git log` con `vscode.lm` + fallback ejecutivo no técnico); actualizar pruebas en `test/views/detailHtmlBuilder.test.ts` y `test/views/TpDetailWebviewPanel.test.ts`.

## 4. Hoja de Tiempos, Sidebar 5 Tabs (Notificaciones + Badge + Dashboard), Créditos Discretos e Instalador Multi-IDE

- [x] 4.1 Actualizar `src/views/timesheetHtmlBuilder.ts` (descuento automático de `Remain` al capturar `Spent` + filtro por estado preservando terminadas con horas en la semana) y `src/views/welcomeHtmlBuilder.ts` (pie de página discreto `"Créditos: Patrick J. Hernandez"` en texto blanco sin resaltar), actualizando pruebas en `test/views/timesheetHtmlBuilder.test.ts` y `test/views/welcomeHtmlBuilder.test.ts`.
- [x] 4.2 Actualizar `src/views/sidebarHtmlBuilder.ts` y `src/views/TpSidebarWebviewProvider.ts` con las 5 tabs principales (`Árbol | Tiempos | Asignaciones | Notificaciones | Dashboard`), `view.badge` numérico de no leídas, filtro inicial al día corriente + filtro por estado en `Tiempos`, centro de notificaciones accionable y gráficas SVG temáticas en `Dashboard` (cero `style=""` inline); actualizar pruebas en `test/views/sidebarHtmlBuilder.test.ts` y `test/views/TpSidebarWebviewProvider.test.ts`.
- [x] 4.3 Extender `src/skills/SkillsProvisioner.ts` y `src/extension.ts` con el asistente interactivo Multi-IDE / Multi-Tecnología (Antigravity, VS Code Copilot, Cursor, Claude Code, Windsurf; modalidad OpenSpec `/tp-*` o reglas genéricas sin OpenSpec, cero secretos en disco), conectar refrescos de notificaciones/estado en `src/extension.ts` y agregar pruebas en `test/skills/SkillsProvisioner.test.ts`.

## 5. Auditoría Integral, Suite Vitest y Empaquetado `.vsix`

- [x] 5.1 Ejecutar `npm run typecheck`, `npm test`, `npm run build:all`, auditoría estática (`0` mutaciones en `src/mcp/` y `HttpTransport.ts`, `0` imports de `vscode` en `src/domain/`, `src/client/`, `src/export/`, `0` `style=""` inline en Webviews) y generar el paquete `.vsix` actualizado con `npx @vscode/vsce package --allow-missing-repository`.

## Workflow follow-up

- Probar visualmente en Extension Development Host (`F5`): Custom fields editables, botón `Generate`, cambio de estado, las 5 tabs (Notificaciones + badge + Dashboard), descuento automático de `Remain`, filtros de `Tiempos` y el instalador Multi-IDE.
- Archivar el cambio (`/openspec-archive-change 07-ux-enhancements-notifications-dashboard`) una vez validado.
