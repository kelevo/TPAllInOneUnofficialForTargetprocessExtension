# Casos de Prueba — Fase 5: Escritura Manual en UI (Modal Add Time y Comentarios)

## Matriz Resumen

| ID | Categoría | Componente | Objetivo |
| --- | --- | --- | --- |
| TC-01 | Seguridad / Aislamiento | `HttpTransport` + MCP | Confirmar que MCP Server y `HttpTransport` siguen 100% `GET` y rechazan `POST`/`PUT`/`PATCH`/`DELETE` |
| TC-02 | Seguridad / Negativo | `UiWriteHttpTransport` | Confirmar que el transporte de UI rechaza `PUT`, `PATCH` y `DELETE` |
| TC-03 | Positivo | `uiWriteValidators` + `TargetprocessUiWriteClient` | Enviar `POST /api/v1/Times` válido y refrescar totales diarios/semanales en `TpTimesheetWebviewPanel` |
| TC-04 | Negativo / Borde | `uiWriteValidators` | Rechazar `Spent <= 0`, `Spent > 24`, `Remain < 0` o fecha inválida sin emitir petición HTTP |
| TC-05 | Seguridad | `TargetprocessUiWriteClient` | Sanitizar errores HTTP de `POST /api/v1/Times` y `POST /api/v1/Comments` sin exponer `API_KEY` |
| TC-06 | Positivo | `detailHtmlBuilder` + `uiWriteValidators` | Renderizar comentarios con avatar de iniciales, ordenar `Oldest first` / `Newest first` y sanitizar HTML |
| TC-07 | Positivo | `TpDetailWebviewPanel` | Publicar comentario vía `POST /api/v1/Comments` con `+ Add comment` y refrescar inmediatamente el historial |
| TC-08 | Regresión / CSP | `timesheetHtmlBuilder` + `detailHtmlBuilder` | Verificar CSP estricta con `nonce` y `0` atributos `style=""` inline en modal Add Time y compositor de comentarios |

---

## Detalle de Casos de Prueba

### TC-01: Inalterabilidad del blindaje Read-Only en MCP Server
- **Precondición**: `HttpTransport` y `registerReadOnlyMcpTools` tras implementar Fase 5.
- **Pasos**:
  1. Verificar `ALLOWED_HTTP_METHODS` y ejecutar `assertReadOnlyHttpMethod('POST')`.
  2. Verificar `ALLOWED_MCP_TOOL_NAMES` y anotaciones de las 4 tools.
- **Resultado esperado**:
  - `HttpTransport` lanza `TpReadOnlyViolationError` para `POST`, `PUT`, `PATCH`, `DELETE`.
  - El MCP Server registra exactamente 4 tools (`tp_get_assignments`, `tp_get_entity_detail`, `tp_get_tree`, `tp_search_backlog`), todas con `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`.

### TC-02: Whitelist estricta `POST` en `UiWriteHttpTransport`
- **Precondición**: Función `assertUiManualPostMethod`.
- **Pasos**: Invocar con `'POST'`, `'PUT'`, `'PATCH'`, `'DELETE'`, `'GET'`.
- **Resultado esperado**: Solo `'POST'` es permitido; el resto lanza `TpReadOnlyViolationError`.

### TC-03: Registro de tiempo desde Modal "Add Time" y actualización instantánea
- **Precondición**: `TpTimesheetWebviewPanel` abierto con `uiWriteClient` mockeado.
- **Pasos**: Enviar mensaje `submitAddTime` con `{ entityId: 142234, dateIso: '2026-11-26', spentHours: 3, remainHours: 2, description: 'Avance pruebas' }`.
- **Resultado esperado**:
  - Se invoca `POST /api/v1/Times` con `Spent: 3`, `Remain: 2`, `Date: '2026-11-26'`, `Assignable: { Id: 142234 }`.
  - Se recarga la semana (`loadWeek()`) actualizando totales diarios y semanales.

### TC-04: Validación de límites y cancelación en Modal "Add Time"
- **Precondición**: `validateAddTimeInput`.
- **Pasos**: Validar `spentHours: 0`, `spentHours: -1`, `spentHours: 25`, `remainHours: -2`, `dateIso: '2026-02-31'`.
- **Resultado esperado**: Todos lanzan `TpValidationError` en español sin invocar red.

### TC-05: Sanitización de errores en escrituras manuales
- **Precondición**: `UiWriteHttpTransport` mockeado devolviendo HTTP 500 con `access_token=secreto-ui-write`.
- **Pasos**: Invocar `createTimeEntry` y `createComment`.
- **Resultado esperado**: Error sanitizado contiene `[REDACTED]` y jamás expone `secreto-ui-write`.

### TC-06: Historial de comentarios ordenable y avatares con iniciales
- **Precondición**: Lista de 2 comentarios (`2026-11-20` y `2026-11-26`) y autores `"Patrick Hernandez"` y `"Ana"`.
- **Pasos**: Ejecutar `sortCommentsChronologically(..., 'oldest')`, `'newest'` y `getAuthorInitials(...)`.
- **Resultado esperado**:
  - `'oldest'` coloca primero `2026-11-20`; `'newest'` coloca primero `2026-11-26`.
  - Iniciales: `"PH"` y `"A"`.

### TC-07: Publicación de comentario desde `+ Add comment` y refresco inmediato
- **Precondición**: `TpDetailWebviewPanel` mostrando `#142234` con `uiWriteClient` mockeado.
- **Pasos**: Enviar mensaje `submitComment` con `{ entityId: 142234, text: 'Validado en QA', notifyCreator: true, notifyAssigned: false }`.
- **Resultado esperado**:
  - Se ejecuta `POST /api/v1/Comments` con `General: { Id: 142234 }` y descripción sanitizada.
  - Se recarga inmediatamente el detalle de `#142234` refrescando los comentarios.

### TC-08: CSP estricta y cero `style=""` inline en ambos Webviews
- **Precondición**: `buildTimesheetWebviewHtml` y `buildDetailWebviewHtml`.
- **Pasos**: Inspeccionar el HTML generado.
- **Resultado esperado**:
  - Contiene `addTimeModal`, `Spent (hours)`, `Remain (hours)`, `Oldest first`, `Newest first`, `Add comment`, `Creator`, `Assigned people`.
  - Cumple `expect(html).not.toMatch(/\sstyle\s*=/i)` y `expect(html).not.toContain('access_token')`.
