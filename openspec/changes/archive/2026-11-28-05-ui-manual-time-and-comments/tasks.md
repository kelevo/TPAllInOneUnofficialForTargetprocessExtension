# Tasks

## 1. Validadores de Dominio y Transporte/Cliente Dedicado de Escritura Manual en UI

- [x] 1.1 Implementar `src/domain/uiWriteValidators.ts` (sin dependencias de `vscode`: `validateAddTimeInput`, `validateAddCommentInput`, `getAuthorInitials`, `sortCommentsChronologically`) y pruebas unitarias en `test/domain/uiWriteValidators.test.ts`.
- [x] 1.2 Implementar `src/client/UiWriteHttpTransport.ts` (whitelist estricta `POST`, rechazando `GET`/`PUT`/`PATCH`/`DELETE`) y `src/client/TargetprocessUiWriteClient.ts` (`createTimeEntry` → `POST /api/v1/Times`, `createComment` → `POST /api/v1/Comments` con errores sanitizados), y habilitar consulta `GET` de comentarios también para `Feature` en `src/client/TargetprocessClient.ts`; agregar pruebas en `test/client/TargetprocessUiWriteClient.test.ts`.

## 2. Modal "Add Time" en la Hoja de Tiempos Semanal

- [x] 2.1 Actualizar `src/views/timesheetHtmlBuilder.ts` y `src/views/TpTimesheetWebviewPanel.ts` para hacer clicables las celdas día/actividad, desplegar el modal "Add Time" (actividad y fecha preseleccionadas, `Spent (hours)`, `Remain (hours)`, `Description`, `Save` / `Cancel`, cero `style=""` inline), enviar `POST /api/v1/Times` únicamente al pulsar `Save` y recargar totales al instante; actualizar pruebas en `test/views/timesheetHtmlBuilder.test.ts` y `test/views/TpTimesheetWebviewPanel.test.ts`.

## 3. Historial de Comentarios Ordenable y `+ Add comment` en Panel de Detalle

- [x] 3.1 Actualizar `src/views/detailHtmlBuilder.ts`, `src/views/TpDetailWebviewPanel.ts` y `src/extension.ts` para mostrar comentarios en `Tasks`, `User Stories`, `Bugs` y `Features` con selector `Oldest first` / `Newest first`, avatar con iniciales de fallback, botón `+ Add comment` con editor formateado, checkboxes `Creator` / `Assigned people`, botones `Add comment` / `Cancel` y refresco inmediato tras `POST /api/v1/Comments`; conectar `TargetprocessUiWriteClient` solo en los paneles Webview (nunca en MCP) y actualizar pruebas en `test/views/detailHtmlBuilder.test.ts` y `test/views/TpDetailWebviewPanel.test.ts`.

## 4. Pruebas de Aislamiento MCP, Compilación y Empaquetado `.vsix`

- [x] 4.1 Agregar `test/integration/mcpReadOnlyIsolation.test.ts` verificando que `HttpTransport` y el servidor MCP mantienen intacta la whitelist `GET` y las 4 tools read-only; ejecutar `npm run typecheck`, `npm run build:all`, `npm test`, `npm run package:vsix` y auditoría estática confirmando `0` mutaciones en `src/mcp/` y `HttpTransport.ts`, `0` imports de `vscode` en `src/domain/`, `src/client/` y `src/export/`, y `0` `style=""` inline.

## Workflow follow-up

- Probar visualmente en Extension Development Host (`F5`): registrar horas desde el modal `Add Time` verificando actualización instantánea de totales, y publicar un comentario desde `+ Add comment` verificando ordenamiento `Oldest first` / `Newest first`.
- Archivar el cambio (`openspec archive`) una vez validado.
