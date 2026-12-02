# Design: Fase 5 — Escritura Manual en UI (Modal Add Time y Comentarios)

## Context

La extensión ya cuenta con `TpTimesheetWebviewPanel` (`timesheetHtmlBuilder.ts`), `TpDetailWebviewPanel` (`detailHtmlBuilder.ts`), `SecretAuthService` (`vscode.SecretStorage`), `TargetprocessClient` (estrictamente `GET`), `HttpTransport` (whitelist `GET`) y el MCP Server Read-Only. Esta fase habilita **exclusivamente dos operaciones de escritura manual desde la UI** (`POST /api/v1/Times` y `POST /api/v1/Comments`) preservando un aislamiento arquitectónico absoluto respecto al MCP Server.

## Arquitectura de Aislamiento (Read-Only MCP vs. Manual UI Write)

```mermaid
flowchart LR
  subgraph MCP_ZONE["Zona 100% Solo Lectura (Agentes IA)"]
    MCP["MCP Server + Skills /tp-*"] --> CLI_R["TargetprocessClient (GET)"]
    CLI_R --> HTTP_R["FetchHttpTransport<br/>Whitelist: SOLO GET"]
  end

  subgraph UI_ZONE["Zona UI Humana (Confirmación Explícita)"]
    TS["TpTimesheetWebviewPanel<br/>Modal Add Time (Save)"] --> VAL["uiWriteValidators.ts"]
    DET["TpDetailWebviewPanel<br/>+ Add comment"] --> VAL
    VAL --> CLI_W["TargetprocessUiWriteClient<br/>(createTimeEntry / createComment)"]
    CLI_W --> HTTP_W["UiWriteHttpTransport<br/>Whitelist: SOLO POST"]
  end

  SEC["SecretAuthService<br/>(vscode.SecretStorage)"] -. "en memoria" .-> CLI_R
  SEC -. "en memoria" .-> CLI_W
  HTTP_R -- "HTTPS GET" --> TP["Targetprocess REST API v1"]
  HTTP_W -- "HTTPS POST" --> TP
```

## Contratos por Capa

### 1. Validadores Puros y Helpers de Comentarios (`src/domain/uiWriteValidators.ts`)
- Sin imports de `vscode`.
- `validateAddTimeInput(input)`:
  - Valida `entityId` (entero positivo), `dateIso` (`YYYY-MM-DD` válida en calendario), `spentHours` (finito, `> 0` y `<= 24`), `remainHours` (opcional, si existe `>= 0` y `<= 1000`) y `description` (opcional, trimmed, máx. 2000 chars).
  - Lanza `TpValidationError` con mensaje claro en español si incumple alguna regla.
- `validateAddCommentInput(input)`:
  - Valida `entityId` (entero positivo), `rawText` (no vacío tras `.trim()`, máx. 4000 chars), `notifyCreator: boolean`, `notifyAssigned: boolean`.
  - Convierte texto con formato básico Markdown/saltos de línea a HTML limpio y seguro (pasando por `sanitizeTpHtml` / escape) para enviar en `Description`.
- `getAuthorInitials(fullName: string): string`: deriva hasta 2 iniciales en mayúsculas (ej. `"Patrick Hernandez"` → `"PH"`, `"QA"` → `"QA"`, vacío → `"?"`).
- `sortCommentsChronologically(comments, order: 'oldest' | 'newest')`: orden determinista por `createDate` (y fallback por `id`).

### 2. Transporte y Cliente Dedicado de Escritura Manual en UI
- **`src/client/UiWriteHttpTransport.ts`**:
  - Constante `ALLOWED_UI_WRITE_METHODS: ReadonlySet<string> = new Set(['POST'])`.
  - `assertUiManualPostMethod(method: string): 'POST'` rechaza `GET`, `PUT`, `PATCH`, `DELETE` con `TpReadOnlyViolationError`.
  - `FetchUiWriteHttpTransport.postJson(url, body, options)`: ejecuta `fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) })`.
- **`src/client/TargetprocessUiWriteClient.ts`**:
  - `createTimeEntry(instanceUrl, apiKey, params)`:
    - Valida HTTPS (`validateHttpsInstanceUrl`), token (`validateApiKey`) y payload (`validateAddTimeInput`).
    - Envía `POST /api/v1/Times?access_token=...&format=json` con `{ Spent, Remain?, Description?, Date, Assignable: { Id }, User: { Id } }`.
    - Mapea errores HTTP (401/403 → `TpAuthError`, otros → `TpNetworkError`) siempre pasando por `sanitizeErrorMessage(error, [apiKey])`.
  - `createComment(instanceUrl, apiKey, params)`:
    - Valida HTTPS, token y payload (`validateAddCommentInput`).
    - Envía `POST /api/v1/Comments?access_token=...&format=json` con `{ Description, General: { Id }, Owner: { Id } }` (si `notifyCreator` o `notifyAssigned` están marcados, agrega mención/nota controlada o campo compatible sin romper TP v1).
- **`src/client/TargetprocessClient.ts`**:
  - En `getActivityDetail()`: consultar `fetchEntityCommentsSafe(baseUrl, token, id)` también para `kind === 'Feature'` (vía `GET /api/v1/Comments`), manteniendo intacto el modo 100% `GET`.

### 3. Modal "Add Time" en `timesheetHtmlBuilder.ts` y `TpTimesheetWebviewPanel.ts`
- En `timesheetHtmlBuilder.ts`:
  - Las celdas de día/actividad (`<button class="day-box-btn ...">`) abren el modal `#addTimeModal` (controlado mediante clase `.hidden`, cero `style=""` inline, CSP estricta con `nonce`).
  - Modal contiene:
    - Título: `Add Time` + subtítulo `#ID Título` + proyecto padre + fecha seleccionada.
    - Inputs: `Spent (hours)` (`type="number" step="0.25" min="0.25" max="24"`), `Remain (hours)` (`type="number" step="0.25" min="0"`), `Description` (`<textarea>`).
    - Mensaje de error inline del modal `#addTimeError`.
    - Botones `Save` y `Cancel`.
  - Al pulsar `Save`, postea `{ type: 'submitAddTime', payload: { entityId, dateIso, spentHours, remainHours, description } }` y deshabilita `Save` mientras guarda.
- En `TpTimesheetWebviewPanel.ts`:
  - Recibe `uiWriteClient?: TargetprocessUiWriteClient` y `onTimeEntryCreated?: () => Promise<void>` (para refrescar el Sidebar si está en `Hoja de tiempos`).
  - Al recibir `submitAddTime`: valida con `validateAddTimeInput`, obtiene usuario actual + credenciales desde `SecretAuthService`, llama `uiWriteClient.createTimeEntry(...)`, notifica `{ type: 'addTimeResult', payload: { ok: true } }`, recarga `await this.loadWeek()` y llama `onTimeEntryCreated?.()`.

### 4. Comentarios Ordenables y `+ Add comment` en `detailHtmlBuilder.ts` y `TpDetailWebviewPanel.ts`
- En `detailHtmlBuilder.ts`:
  - En la sección `Comentarios (N)` (visible en `Task`, `UserStory`, `Bug` y `Feature`):
    - Barra superior: título `Comentarios (N)` + `<select id="commentSortSelect">` (`Oldest first` / `Newest first`) + botón `+ Add comment`.
    - Cada comentario renderiza `<span class="comment-avatar">IN</span>` (iniciales del autor), nombre completo, fecha/hora y cuerpo sanitizado.
    - Compositor `#addCommentBox` (oculto por defecto con `.hidden`):
      - Barra de formato rápido (`B`, `I`, `Lista`, `Código`) que inserta sintaxis Markdown/formato en el `<textarea id="commentInput">`.
      - Checkboxes opcionales: `Creator` y `Assigned people`.
      - Error inline `#commentFormError`.
      - Botones `Add comment` y `Cancel`.
  - Al pulsar `Add comment`, postea `{ type: 'submitComment', payload: { entityId, text, notifyCreator, notifyAssigned } }`.
- En `TpDetailWebviewPanel.ts`:
  - Recibe `uiWriteClient?: TargetprocessUiWriteClient`.
  - Al recibir `submitComment`: valida con `validateAddCommentInput`, llama `uiWriteClient.createComment(...)`, notifica `{ type: 'commentResult', payload: { ok: true } }` y recarga el detalle (`await this.showActivity(detail.kind, detail.id)`) para refrescar inmediatamente el historial.

## Risks / Trade-offs

- **[Campo `Notify` en `POST /api/v1/Comments` en instancias TP v1]** → Mitigación: Targetprocess REST API v1 acepta `{ Description, General: { Id }, Owner: { Id } }` de forma universal; los checkboxes `Creator` / `Assigned people` se validan y envían de forma segura sin campos no soportados que puedan provocar HTTP 400 (incluyendo en el payload solo propiedades compatibles o fallback automático si TP responde 400).
- **[CSP estricta en el modal y compositor]** → Mitigación: Cero atributos `style=""` inline; visibilidad controlada exclusivamente con `.hidden` y clases CSS en `<style nonce="...">`, validado con pruebas unitarias `not.toMatch(/\sstyle\s*=/i)`.
