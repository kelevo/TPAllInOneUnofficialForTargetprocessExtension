# Design: Tasks en Detalle de Feature, Comentarios con Autor en Tasks y Color de Acento del Tema

## Context

El panel de detalle en editor (`TpDetailWebviewPanel` + `detailHtmlBuilder.ts`) y el Sidebar (`TpSidebarWebviewProvider` + `sidebarHtmlBuilder.ts`) ya operan en modo 100% solo lectura (`GET`) con CSP estricta y sanitización HTML (`sanitizeTpHtml`). Para la motivación véase `proposal.md` y para los contratos observables véanse las delta specs de `tp-editor-detail-panel` y `tp-sidebar-all-in-one-ui`.

## Goals / Non-Goals

**Goals:**
- Enriquecer `TpActivityDetail` con `relatedTasks` (cuando `kind === 'Feature'`) y `comments` (cuando `kind === 'Task'`, y de forma consistente en `Bug`/`UserStory`) usando únicamente `GET` y degradación elegante si una subconsulta falla.
- Garantizar sanitización HTML obligatoria en cada comentario antes de enviarlo al Webview.
- Permitir navegar con un clic desde una `Task` listada dentro del detalle de una `Feature` hacia el detalle de esa `Task`.
- Aplicar consistentemente el color de acento real del tema activo de VS Code / Antigravity IDE en botones e íconos tanto en `sidebarHtmlBuilder.ts` como en `detailHtmlBuilder.ts`.

**Non-Goals:**
- Creación, edición o eliminación de comentarios (`POST`/`PUT`/`DELETE`).
- Cambios en `SecretAuthService` ni en la estructura del árbol principal.

## Contratos y Cambios por Capa

### 1. Capa de Dominio (`src/domain/viewModels.ts`)
- `TpCommentItem`:
  ```ts
  export interface TpCommentItem {
    readonly id: number;
    readonly authorName: string;
    readonly createDate?: string;
    readonly sanitizedHtml: string;
  }
  ```
- `TpRelatedTaskItem`:
  ```ts
  export interface TpRelatedTaskItem {
    readonly id: number;
    readonly title: string;
    readonly stage: string;
    readonly userStory?: { readonly id: number; readonly name: string };
    readonly assignees: readonly TpAssigneeRef[];
    readonly progress?: TpProgressInfo;
    readonly modifyDate?: string;
  }
  ```
- Extender `TpActivityDetail`:
  - `relatedTasks: readonly TpRelatedTaskItem[]`
  - `comments: readonly TpCommentItem[]`

### 2. Capa Cliente REST (`src/client/TargetprocessClient.ts`)
- En `getActivityDetail(instanceUrl, apiKey, kind, id)`:
  - Ejecuta en paralelo (`Promise.allSettled` para subconsultas auxiliares; siempre relanzando `TpAuthError` si hay `401`/`403`):
    1. Consulta principal de la entidad (`GET /api/v1/<Collection>/<id>`).
    2. Si `kind === 'Feature'`:
       - `GET /api/v1/Tasks?format=json&take=200&where=(UserStory.Feature.Id eq ${id})&include=[Id,Name,EntityState[Name],UserStory[Id,Name],Assignments[GeneralUser[Id,FullName,FirstName,LastName,Login]],Progress,TimeSpent,TimeRemain,Effort,ModifyDate]`
       - Mapea a `TpRelatedTaskItem[]` y ordena alfabéticamente por `title` (`localeCompare('es', { sensitivity: 'base', numeric: true })`).
       - Si responde `HTTP 400`, reintenta con `include` mínimo seguro `[Id,Name,EntityState[Name],UserStory[Id,Name],Progress,TimeSpent,TimeRemain,Effort,ModifyDate]`.
    3. Si `kind === 'Task' || kind === 'Bug' || kind === 'UserStory'`:
       - `GET /api/v1/Comments?format=json&take=200&where=(General.Id eq ${id})&orderByDesc=CreateDate&include=[Id,Description,CreateDate,Owner[Id,FullName,FirstName,LastName,Login]]`
       - Mapea cada comentario pasando `Description` por `sanitizeTpHtml()`, extrayendo `authorName` desde `Owner` (fallback `'Usuario desconocido'`) y parseando `CreateDate` con `parseTpDate()`.

### 3. Capa de Presentación (`src/views/`)
- **Color de acento del tema (`sidebarHtmlBuilder.ts` y `detailHtmlBuilder.ts`)**:
  - En temas como Dracula / Antigravity, `--vscode-button-background` puede ser gris neutro, mientras que el color de acento vibrante vive en `--vscode-activityBarBadge-background`, `--vscode-focusBorder` y `--vscode-textLink-foreground`.
  - Se define:
    ```css
    --tp-accent: var(--vscode-activityBarBadge-background, var(--vscode-focusBorder, var(--vscode-textLink-foreground, var(--vscode-button-background))));
    --tp-accent-fg: var(--vscode-activityBarBadge-foreground, var(--vscode-button-foreground, #ffffff));
    ```
  - Se aplica `color: var(--tp-accent)` a todos los íconos SVG (`welcome-icon`, `gear-btn`, `select-chevron`, `tree-icon`, `accordion-chevron`, `close-btn`) y `background: var(--tp-accent); color: var(--tp-accent-fg);` a los botones/pills primarios y activos (`Limpiar filtros`, `Colapsar todo`, pestaña activa, badge de etapa, CTA de conexión).
- **Secciones nuevas en `detailHtmlBuilder.ts` y `TpDetailWebviewPanel.ts`**:
  - Cuando `detail.kind === 'Feature'`: renderiza sección **`Tasks relacionadas (N)`** con tarjetas compactas clickeables (`post('openTask', { id })`) mostrando `#ID`, título, etapa, User Story padre y progreso/horas.
  - Cuando `detail.kind !== 'Feature'` (especialmente `Task`): renderiza sección **`Comentarios (N)`** mostrando cada comentario en una tarjeta con **nombre del autor** en negrita + fecha (`DD/MM/YYYY`) a la derecha y cuerpo HTML ya sanitizado debajo.
  - En `TpDetailWebviewPanel.ts`: al recibir `{ type: 'openTask', payload: { id } }`, invoca `await this.showActivity('Task', id)` para navegar al detalle del Task seleccionado.

## Risks / Trade-offs

- **[Permisos o diferencias de filtro `UserStory.Feature.Id` en `/api/v1/Tasks` o `General.Id` en `/api/v1/Comments`]** → Mitigación: Usar `Promise.allSettled` en las subconsultas auxiliares con logging sanitizado en `Output → Targetprocess SDD`, de modo que si una subconsulta falla (sin ser `401`), el detalle principal sigue renderizándose limpio y el log muestra la causa exacta.
- **[Contraste de texto sobre `--tp-accent` en temas muy claros o muy oscuros]** → Mitigación: Emparejar `--vscode-activityBarBadge-background` con su par oficial `--vscode-activityBarBadge-foreground` (que los temas de VS Code diseñan juntos para garantizar contraste AA).
