# Proposal: Tasks en Detalle de Feature, Comentarios con Autor en Tasks y Color de Acento del Tema

## Why

Al inspeccionar una `Feature` en el panel de detalle del editor, el desarrollador necesita ver rápidamente las `Tasks` asociadas a esa Feature sin volver a navegar el árbol; y al inspeccionar un `Task`, necesita leer los comentarios aplicados junto con el nombre de quien los escribió para entender el contexto técnico y de QA. Adicionalmente, en temas con color de acento personalizado (como temas oscuros con acento púrpura/azul), los botones e íconos del Sidebar y del panel de detalle deben tomar el color de acento real del tema activo en lugar de tonos neutros/grises.

## What Changes

- **Detalle de `Feature` → Lista de `Tasks` relacionadas (solo lectura `GET`)**:
  - Al abrir el detalle de una `Feature`, se consultan sus `Tasks` asociadas vía `GET /api/v1/Tasks?where=(UserStory.Feature.Id eq <featureId>)` y se muestran ordenadas alfabéticamente con su `#ID`, título, etapa, User Story padre y progreso/horas.
  - Al hacer clic en una `Task` dentro del detalle de la `Feature`, el panel navega al detalle de esa `Task` en modo solo lectura.
- **Detalle de `Task` (y entidades con comentarios) → Comentarios con autor (solo lectura `GET`)**:
  - Al abrir el detalle de un `Task` (y de forma consistente en `Bug` / `UserStory`), se consultan sus comentarios vía `GET /api/v1/Comments?where=(General.Id eq <entityId>)` y se renderizan en orden cronológico con el **nombre del autor** (`Owner`), la fecha y el cuerpo **HTML sanitizado**.
- **Color de acento del tema en botones e íconos**:
  - Se actualiza la paleta CSS del Sidebar (`sidebarHtmlBuilder.ts`) y del panel de detalle (`detailHtmlBuilder.ts`) para tomar la variable de color de acento del tema activo (`--vscode-activityBarBadge-background` / `--vscode-focusBorder` / `--vscode-textLink-foreground`, con fallback a `--vscode-button-background`) aplicándola de forma consistente en botones primarios/activos y en los íconos SVG (`Vector.svg`, `settings.svg`, `expand_more.svg`, íconos del árbol, acordeones y botón de cierre `close.svg`).

## Capabilities

### New Capabilities

_(Ninguna — se extienden dos capacidades existentes del proyecto.)_

### Modified Capabilities

- `tp-editor-detail-panel`: Se añaden requisitos para listar las `Tasks` asociadas al seleccionar una `Feature` (con navegación en un clic hacia su detalle), mostrar comentarios sanitizados con nombre de autor y fecha al seleccionar un `Task`, y aplicar el color de acento del tema en íconos y acciones del panel de detalle.
- `tp-sidebar-all-in-one-ui`: Se añade el requisito de aplicar el color de acento del tema activo de VS Code / Antigravity IDE de forma consistente en botones primarios/activos e íconos SVG del Sidebar.

## Garantías de Seguridad

- **100% solo lectura (`GET`)**: Las consultas de `Tasks` de una `Feature` y `Comments` de un `Task` usan exclusivamente `HTTP GET`. No se permite crear, editar ni eliminar comentarios ni tareas.
- **Sanitización obligatoria de HTML en comentarios**: Todo cuerpo de comentario proveniente de Targetprocess pasa por `sanitizeTpHtml()` antes de enviarse al Webview, bajo CSP estricta con `nonce`.
- **Cero fugas de secretos**: Se mantiene `SecretAuthService` (`vscode.SecretStorage`) y `sanitizeErrorMessage()` en todas las consultas nuevas; jamás se exponen `API_KEY` ni `access_token` en UI o logs.

## Fuera de alcance (Non-goals)

- Crear, editar o eliminar comentarios (`POST`/`PUT`/`DELETE` sobre `/api/v1/Comments`).
- Editar estado o progreso de `Tasks` desde el detalle de la `Feature`.
- Colores hexadecimales fijos que ignoren el tema activo del IDE.

## Impact

- **Dominio (`src/domain/`)**: Nuevos tipos puros `TpCommentItem` y `TpRelatedTaskItem` en `src/domain/viewModels.ts` extendiendo `TpActivityDetail` (`relatedTasks` y `comments`).
- **Cliente REST (`src/client/TargetprocessClient.ts`)**: Consultas `GET` auxiliares (`getFeatureTasks`, `getEntityComments`) integradas en `getActivityDetail()` con degradación elegante si el endpoint de comentarios/tasks falla sin romper el detalle principal.
- **UI (`src/views/`)**: Actualización de `detailHtmlBuilder.ts` (secciones de Tasks relacionadas y Comentarios con autor + navegación al hacer clic en Task + acento del tema), `TpDetailWebviewPanel.ts` (manejo de mensaje `openTask`) y `sidebarHtmlBuilder.ts` (color de acento del tema en botones e íconos).
