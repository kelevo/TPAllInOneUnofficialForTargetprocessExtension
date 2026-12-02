# Tasks

## 1. Capa de Dominio: Vistas, Etapas, Filtros y Sanitización HTML (`src/domain/`)

- [x] 1.1 Definir modelos puros en `src/domain/viewModels.ts` (`TpViewDefinition`, `TpViewsCatalogResult`, `TpActivityItem`, `TpActivityDetail`, `TpFilterState`, `TpFilterCatalogs`) y parser defensivo de fechas de Targetprocess (`/Date(...)/` e ISO 8601) sin importar `vscode`; verificar que `npm run typecheck` pase y no existan imports de `vscode` en `src/domain/`.
- [x] 1.2 Implementar `src/domain/stageNormalizer.ts` con las etapas canónicas ordenadas (`Todas`, `To Do (Abierto)`, `Planeado`, `En progreso`, `En pruebas`, `Preliberacion a QA`, `Terminado`), mapa de alias insensible a mayúsculas/acentos y soporte dinámico seguro para etapas adicionales, junto con pruebas unitarias en `test/domain/stageNormalizer.test.ts`; verificar ejecutando la suite de `stageNormalizer`.
- [x] 1.3 Implementar `src/domain/itemFilter.ts` para filtrado combinable puro por Proyecto, Equipo/Área/Grupo, Usuario/Asignado (incluyendo modo `'ME'` / "Mis actividades"), Texto/ID (`#142121`, `US-...`, `T-...`, palabras clave), búsqueda rápida de vistas por nombre/carpeta y cálculo de contadores por etapa y totales visibles, junto con pruebas unitarias en `test/domain/itemFilter.test.ts`; verificar ejecutando la suite de `itemFilter`.
- [x] 1.4 Implementar `src/domain/htmlSanitizer.ts` (`sanitizeTpHtml()`) basado en lista blanca estricta que elimine `<script>`, `<style>`, `<iframe>`, `on*` y esquemas `javascript:`/`data:` preservando formato legible y enlaces `https://` seguros, junto con pruebas unitarias de payloads XSS en `test/domain/htmlSanitizer.test.ts`; verificar que ningún payload inseguro sobreviva en las pruebas.

## 2. Adaptador de Vistas y Cliente REST Solo Lectura (`src/client/`)

- [x] 2.1 Implementar `TpViewsCatalogAdapter` (`src/client/TpViewsCatalogAdapter.ts`) sin dependencias de `vscode`, con estrategia en cascada estrictamente `GET` (`/api/views/v1/menu` y `/api/views/v1/views` → `/api/v1/Views` → `/api/v2/View` → fallback a vistas predefinidas de solo lectura sobre `/api/v1/`), propagación de `401` como `TpAuthError` sanitizado y fusión de favoritos remotos/locales, junto con pruebas unitarias en `test/client/TpViewsCatalogAdapter.test.ts` cubriendo cada rama del adaptador y ausencia de fugas de token.
- [x] 2.2 Extender `TargetprocessClient` (`src/client/TargetprocessClient.ts`) en modo estrictamente `GET` con `getFilterCatalogs()` (`Projects`, `Teams`, `Users`, `EntityStates` con degradación elegante si `Teams` o `EntityStates` falla/vacío), `getViewActivities()` (consulta ligera sin `Description` con `Team`, `Assignments`, fechas y progreso) y `getActivityDetail()` (consulta bajo demanda con `Description` pasada por `sanitizeTpHtml()`), junto con pruebas unitarias en `test/client/TargetprocessClient.test.ts` verificando solo `GET`, degradación resiliente y sanitización de errores.

## 3. Capa de Presentación: Webview de Lista, Etapas, Filtros y Detalle (`src/views/`)

- [x] 3.1 Implementar `src/views/webviewHtmlBuilder.ts` para generar el HTML del explorador con CSP estricta (`default-src 'none'`, `nonce` aleatorio por render), variables de tema VS Code (`--vscode-*`), pestañas `Favoritos` / `Todas las vistas` con buscador por nombre/carpeta, barra superior de filtros (Proyecto, Equipo/Área, Usuario + botón rápido `Mis actividades`, Texto/ID, botón `Limpiar filtros` y contador de resultados), pestañas de etapas en formato lista y panel de detalle de solo lectura; verificar mediante pruebas unitarias en `test/views/webviewHtmlBuilder.test.ts` que la CSP incluye `nonce`, no existen controles de escritura ni tokens embebidos.
- [x] 3.2 Implementar `TpExplorerWebviewProvider` (`src/views/TpExplorerWebviewProvider.ts`) reutilizando `SecretAuthService`, `TpViewsCatalogAdapter`, `TargetprocessClient` y favoritos locales no sensibles en `globalState`, con protocolo tipado de mensajes Webview ↔ Extension Host, manejo de estados en español (sin configurar, cargando, vacío, error sanitizado) y garantía de que `API_KEY` nunca se envía al Webview; verificar mediante pruebas unitarias en `test/views/TpExplorerWebviewProvider.test.ts`.

## 4. Integración en Manifiesto, Composition Root y Verificación Integral

- [x] 4.1 Registrar en `package.json` y `src/extension.ts` el comando `TP: Abrir Explorador de Vistas y Etapas` (`tpExtension.openViewsExplorer`) y su acceso rápido en `menus.view/title` de `tpWorkHierarchy`, inyectando `TpViewsCatalogAdapter` y `TpExplorerWebviewProvider` desde el composition root; verificar que `npm run compile` y `npm run typecheck` pasen sin errores.
- [x] 4.2 Ejecutar verificación integral: `npm run typecheck`, `npm run compile`, suite completa `npm test` y auditoría estática confirmando `0` llamadas `POST`/`PUT`/`PATCH`/`DELETE`, `0` imports de `vscode` en `src/domain/` y `src/client/`, y `0` fugas de `API_KEY` o `access_token` en logs, errores o mensajes al Webview.

## Workflow follow-up

- Revisar el explorador en el Extension Development Host contra `https://ptxit.tpondemand.com` y verificar qué estrategia del adaptador de vistas responde en la instancia real.
- Archivar el cambio (`openspec archive`) una vez completada la implementación y validación del Spec 02.
