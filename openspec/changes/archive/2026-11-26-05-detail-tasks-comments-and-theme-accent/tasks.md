# Tasks

## 1. Capa de Dominio (`src/domain/`)

- [x] 1.1 Extender `src/domain/viewModels.ts` con `TpCommentItem`, `TpRelatedTaskItem` y los campos `relatedTasks` y `comments` en `TpActivityDetail` sin importar `vscode`; verificar con `npm run typecheck`.

## 2. Cliente REST Solo Lectura (`src/client/`)

- [x] 2.1 Extender `TargetprocessClient.getActivityDetail()` (`src/client/TargetprocessClient.ts`) para consultar vía `GET` las `Tasks` relacionadas cuando `kind === 'Feature'` (`GET /api/v1/Tasks?where=(UserStory.Feature.Id eq <id>)`, ordenadas alfabéticamente y con fallback seguro ante HTTP 400) y los `Comments` cuando `kind === 'Task' | 'Bug' | 'UserStory'` (`GET /api/v1/Comments?where=(General.Id eq <id>)`, con nombre de autor `Owner`, fecha y cuerpo pasado por `sanitizeTpHtml()`), con degradación elegante si una subconsulta falla (sin ocultar `401`/`403`), junto con pruebas unitarias en `test/client/TargetprocessClient.test.ts` verificando Tasks de Feature, comentarios con autor, sanitización XSS en comentarios y ausencia de fugas de `access_token`.

## 3. Capa de Presentación: Detalle y Acento del Tema (`src/views/`)

- [x] 3.1 Actualizar `src/views/detailHtmlBuilder.ts` y `src/views/TpDetailWebviewPanel.ts` para renderizar `Tasks relacionadas` (clickeables para abrir su detalle vía `openTask`) cuando `kind === 'Feature'`, `Comentarios` con nombre de autor, fecha y HTML sanitizado en `Task` (y entidades con comentarios), aplicar las variables CSS de color de acento del tema en botones e íconos (sin atributos `style=""` inline), y actualizar `test/views/detailHtmlBuilder.test.ts` y `test/views/TpDetailWebviewPanel.test.ts`; verificar ejecutando `npm test` sobre los tests de detalle.
- [x] 3.2 Actualizar `src/views/sidebarHtmlBuilder.ts` para usar las variables de color de acento del tema activo (`--vscode-activityBarBadge-background` / `--vscode-focusBorder` / `--vscode-textLink-foreground`) en todos los botones primarios/activos y en todos los íconos SVG (`Vector.svg`, `settings.svg`, `expand_more.svg`, íconos del árbol y acordeones) manteniendo cero atributos `style=""` inline; verificar actualizando `test/views/sidebarHtmlBuilder.test.ts`.

## 4. Verificación Integral

- [x] 4.1 Ejecutar `npm run typecheck`, `npm run compile`, suite completa `npm test` y auditoría estática confirmando `0` mutaciones HTTP (`POST`/`PUT`/`PATCH`/`DELETE`), `0` imports de `vscode` en `src/domain/` y `src/client/`, y `0` atributos `style=""` inline bloqueables por CSP.

## Workflow follow-up

- Validar visualmente en Extension Development Host (`F5`): detalle de una Feature listando sus Tasks (y navegación al hacer clic en una Task), detalle de un Task mostrando comentarios con autor, y color de acento del tema en botones e íconos.
- Archivar el cambio (`openspec archive`) una vez validado.
