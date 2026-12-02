# Proposal: Fase 5 — Escritura Manual en UI: Modal "Add Time" y Comentarios (`05-ui-manual-time-and-comments`)

## Why

Hasta la Fase 4 toda la extensión ha operado en modo 100% solo lectura (`GET`), lo cual es indispensable para el **MCP Server** y las **Skills `/tp-*`** (evitando que agentes de IA modifiquen Targetprocess automáticamente). Sin embargo, en el flujo diario del desarrollador dentro de VS Code / Antigravity IDE, las dos interacciones más frecuentes en Targetprocess Web son:
1. **Imputar horas** en la Hoja de tiempos semanal (`Add Time`).
2. **Leer en orden cronológico y publicar comentarios** en `Tasks`, `User Stories`, `Bugs` y `Features` (`+ Add comment`).

Habilitar estas **dos escrituras manuales exclusivamente desde la interfaz visual (Webviews)** mediante confirmación humana explícita (`Save` / `Add comment`), manteniendo al mismo tiempo un **aislamiento arquitectónico total** que garantiza que el servidor MCP y las Skills `/tp-*` sigan 100% blindados en modo solo lectura (`GET`), elimina el cambio de contexto al navegador sin sacrificar seguridad.

## What Changes

1. **Aislamiento Estricto de Capas (MCP Read-Only vs. Escritura Manual en UI)**:
   - `HttpTransport` (`src/client/HttpTransport.ts`), `TargetprocessClient`, `dist/mcp-server.js`, `LocalHttpMcpBridge` y las 5 Skills `/tp-*` permanecen **100% inalterados en modo solo lectura (`GET` únicamente)** con su whitelist `ALLOWED_HTTP_METHODS = new Set(['GET'])` y sus 4 tools con `readOnlyHint: true`.
   - Se introduce una capa de escritura separada y exclusiva para UI: `UiWriteHttpTransport` (whitelist estricta `POST` únicamente, prohibiendo `PUT`/`PATCH`/`DELETE`) y `TargetprocessUiWriteClient` (`createTimeEntry` → `POST /api/v1/Times`, `createComment` → `POST /api/v1/Comments`), inyectada únicamente en los paneles Webview (`TpTimesheetWebviewPanel` y `TpDetailWebviewPanel`).
   - Validadores puros en `src/domain/uiWriteValidators.ts` (sin `vscode`) para validar horas, fechas y cuerpos de comentarios antes de enviar cualquier petición.

2. **Modal "Add Time" en la Hoja de Tiempos Semanal**:
   - Al hacer clic en cualquier celda de día/actividad de la tabla en `Hoja de tiempos`, se despliega un modal equivalente a "Add Time" de Targetprocess Web con la actividad (`#ID`, título, proyecto padre) y la fecha preseleccionadas.
   - Campos editables: `Spent (hours)` (obligatorio `> 0`), `Remain (hours)` (opcional `>= 0`) y `Description` (opcional).
   - Ejecuta `POST /api/v1/Times` únicamente tras la confirmación manual con el botón `Save` y recarga inmediatamente la semana actualizando totales por fila, por día y semanal.

3. **Historial de Comentarios y Publicación en Entidades (`Tasks`, `User Stories`, `Bugs` y `Features`)**:
   - Se habilita la consulta `GET` de comentarios también para `Features` (además de `Tasks`, `User Stories` y `Bugs`).
   - En el panel de detalle (`detailHtmlBuilder.ts` + `TpDetailWebviewPanel.ts`), la sección de comentarios incorpora:
     - Selector de orden cronológico **`Oldest first`** / **`Newest first`**.
     - Avatar circular del autor con fallback seguro a **iniciales** (p. ej. `PH`), nombre completo, fecha/hora y cuerpo HTML sanitizado.
     - Acción **`+ Add comment`** que despliega un editor con formato básico (negrita, cursiva, lista, código), checkboxes opcionales de notificación (`Creator` / `Assigned people`) y botones `Add comment` / `Cancel`.
   - Ejecuta `POST /api/v1/Comments` únicamente tras presionar `Add comment` y refresca de inmediato el historial de comentarios.

4. **Cobertura de Pruebas (Vitest)**:
   - Pruebas unitarias y de integración validando imputación de horas, validación de payloads, renderizado/ordenamiento/publicación de comentarios, sanitización HTML, cero `style=""` inline (CSP estricta) y la inalterabilidad del blindaje `GET` en el MCP Server.

## Capabilities

### New Capabilities

- `ui-write`: Define el contrato de escritura manual controlada exclusivamente desde la UI Webview (`POST /api/v1/Times` mediante modal `Add Time` y `POST /api/v1/Comments` mediante `+ Add comment`), las validaciones de dominio, el aislamiento arquitectónico frente al MCP Server Read-Only y la sanitización de errores/HTML.

### Modified Capabilities

_(Ninguna — la capacidad `mcp` permanece 100% solo lectura `GET` y las capacidades existentes del editor/timesheet se extienden a través de la nueva capacidad cohesiva `ui-write`.)_

## Garantías de Seguridad

- **MCP Server y Skills `/tp-*` 100% Read-Only**: Ningún archivo bajo `src/mcp/` o `resources/skills/` importa `TargetprocessUiWriteClient` ni `UiWriteHttpTransport`; `HttpTransport` conserva su whitelist `GET` únicamente.
- **Consentimiento humano explícito**: Las peticiones `POST` solo se disparan al hacer clic en `Save` (modal Add Time) o `Add comment` (editor de comentarios), nunca automáticamente ni desde agentes.
- **Prohibición de `PUT`/`PATCH`/`DELETE`**: `UiWriteHttpTransport` rechaza en runtime cualquier verbo distinto de `POST`.
- **Secretos aislados y CSP estricta**: `API_KEY` continúa exclusivamente en `vscode.SecretStorage`; todos los errores pasan por `sanitizeErrorMessage`; cero atributos `style=""` inline en Webviews.

## Fuera de alcance (Non-goals)

- Edición o eliminación de registros de tiempo existentes (`PUT`/`DELETE /api/v1/Times/:id`).
- Edición o eliminación de comentarios existentes (`PUT`/`DELETE /api/v1/Comments/:id`).
- Cambio de estados/etapas de entidades desde la UI o desde el MCP Server.
- Cualquier tool de escritura en el MCP Server.

## Impact

- **Dominio (`src/domain/`)**: `uiWriteValidators.ts` (validación de `Add Time` / comentarios, iniciales de avatar y ordenamiento cronológico).
- **Cliente (`src/client/`)**: `UiWriteHttpTransport.ts` (whitelist `POST` exclusiva de UI), `TargetprocessUiWriteClient.ts` (`POST /api/v1/Times`, `POST /api/v1/Comments`) y carga `GET` de comentarios para `Feature` en `TargetprocessClient.ts`.
- **Vistas (`src/views/`)**: `timesheetHtmlBuilder.ts`, `TpTimesheetWebviewPanel.ts`, `detailHtmlBuilder.ts`, `TpDetailWebviewPanel.ts` y `extension.ts`.
- **Pruebas (`test/`)**: Cobertura unitaria e integración en `test/domain/`, `test/client/`, `test/views/` y `test/integration/`.
