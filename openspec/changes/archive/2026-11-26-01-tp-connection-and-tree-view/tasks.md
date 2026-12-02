# Tasks

## 1. Scaffolding de Extensión VS Code / TypeScript

- [x] 1.1 Inicializar `package.json` y `tsconfig.json` (`strict: true`) con dependencias de desarrollo de VS Code (`@types/vscode`, `typescript`, runner de pruebas unitarias como `vitest` o `node:test`) y scripts `compile`, `typecheck` y `test`; verificar ejecutando `npm install` y `npm run typecheck` sin errores.
- [x] 1.2 Declarar en `package.json` las contribuciones de UI en español: contenedor de Activity Bar (`viewsContainers.activitybar`), vista de árbol (`views`), vistas de bienvenida (`viewsWelcome` para estado no configurado, vacío y error), comandos (`TP: Configurar Conexión`, `TP: Cerrar Sesión / Eliminar API Key`, `TP: Actualizar Actividades`) y botón de refresco en `menus.view/title`; verificar validando el JSON y los identificadores de comandos/vistas.

## 2. Capa de Dominio (`src/domain/`)

- [x] 2.1 Definir modelos y errores de dominio puros (`src/domain/models.ts`, `src/domain/errors.ts`) para `TpUser`, `TpWorkNode`, `TpProgressInfo`, `TpCredentials`, `TpAuthError`, `TpValidationError` y `TpNetworkError` sin importar `vscode`; verificar que `npm run typecheck` pase y no existan imports de `vscode` en `src/domain/`.
- [x] 2.2 Implementar `validateHttpsInstanceUrl()` (`src/domain/urlValidator.ts`) con validación estricta de esquema `https:`, rechazo de `http:`, URLs malformadas, credenciales embebidas y normalización de barra final, junto con pruebas unitarias en `test/domain/urlValidator.test.ts`; verificar ejecutando la suite de pruebas de `urlValidator`.
- [x] 2.3 Implementar `sanitizeErrorMessage()` y `redactSensitiveData()` (`src/domain/errorSanitizer.ts`) para eliminar tokens literales, parámetros `access_token=...` y cabeceras `Authorization` de errores y mensajes de diagnóstico, junto con pruebas unitarias en `test/domain/errorSanitizer.test.ts`; verificar que ningún caso de prueba filtre el token en la salida.
- [x] 2.4 Implementar el ensamblador puro `buildWorkHierarchy()` (`src/domain/hierarchyBuilder.ts`) para construir el árbol `Proyecto > Feature > User Story > Tasks / Bugs`, deduplicar ancestros y agrupar elementos sin Feature o sin User Story (`Sin Feature` / `Sin User Story`), junto con pruebas unitarias en `test/domain/hierarchyBuilder.test.ts`; verificar ejecutando los tests de jerarquía completa y parcial.

## 3. Servicio de Autenticación Segura (`src/auth/`)

- [x] 3.1 Implementar `SecretAuthService` (`src/auth/SecretAuthService.ts`) almacenando el `API_KEY` exclusivamente en `context.secrets` (`vscode.SecretStorage`), gestionando la URL base no sensible en `context.globalState` (default `https://ptxit.tpondemand.com`), validando URL `HTTPS` antes de guardar y exponiendo `clearCredentials()`; verificar mediante pruebas unitarias en `test/auth/SecretAuthService.test.ts` con mocks de `SecretStorage` y `Memento` que `API_KEY` nunca se escribe fuera de `SecretStorage` y se elimina al cerrar sesión.

## 4. Cliente REST Solo Lectura (`src/client/`)

- [x] 4.1 Implementar la interfaz `HttpTransport` de solo lectura (`get` exclusivamente) y su adaptador por defecto basado en `fetch` nativo con timeout (`src/client/HttpTransport.ts`) sin importar `vscode`; verificar que la interfaz no exponga métodos de mutación y compile en modo estricto.
- [x] 4.2 Implementar `TargetprocessClient` (`src/client/TargetprocessClient.ts`) con `validateConnection()` (`GET /api/v1/Users/loggeduser`) y `getAssignedWorkItems()` (`GET` para `Features`, `UserStories`, `Tasks`, `Bugs` asignados al usuario, con paginación `Next` acotada), mapeo a modelos de dominio y sanitización obligatoria de todos los errores HTTP/red; verificar con pruebas unitarias en `test/client/TargetprocessClient.test.ts` cubriendo 200 OK, 401/403, timeout/red, solo método `GET` y ausencia total de `access_token` en errores lanzados.

## 5. Vista de Árbol y Presentación (`src/views/`)

- [x] 5.1 Implementar `TpTreeItem` (`src/views/TpTreeItem.ts`) para formatear cada nodo con `#<id>`, código/título, estado actual, progreso/horas si están disponibles (sin `NaN` ni `undefined`), iconos por tipo de entidad y tooltip detallado en español; verificar mediante pruebas unitarias en `test/views/TpTreeItem.test.ts`.
- [x] 5.2 Implementar `TargetprocessTreeDataProvider` (`src/views/TargetprocessTreeDataProvider.ts`) consumiendo `SecretAuthService`, `TargetprocessClient` y `buildWorkHierarchy()`, manejando estados (`unconfigured`, `loading`, `ready`, `empty`, `error`), claves de contexto `setContext` y `refresh()`/`reset()`, junto con pruebas unitarias en `test/views/TargetprocessTreeDataProvider.test.ts` cubriendo árbol jerárquico, estado vacío, sin sesión y error sanitizado en español.

## 6. Composition Root, Comandos y Verificación Integral (`src/extension.ts`)

- [x] 6.1 Implementar `src/extension.ts` como composition root inyectando dependencias, registrando `TargetprocessTreeDataProvider`, canal de salida sanitizado (`OutputChannel`) y los comandos `TP: Configurar Conexión` (con `showInputBox`, URL por defecto `https://ptxit.tpondemand.com`, `password: true` para `API_KEY` y validación previa contra `/api/v1/Users/loggeduser`), `TP: Cerrar Sesión / Eliminar API Key` y `TP: Actualizar Actividades`; verificar que la extensión compila limpiamente (`npm run compile`).
- [x] 6.2 Ejecutar verificación integral: `npm run typecheck`, suite completa de pruebas unitarias (`npm test`) y auditoría estática confirmando que no existen llamadas `POST`/`PUT`/`PATCH`/`DELETE`, no se persiste `API_KEY` fuera de `context.secrets` ni se loguean tokens o URLs con `access_token`.

## Workflow follow-up

- Archivar el cambio (`openspec archive`) una vez completada la implementación y validación del Spec 01.
- Verificar el resultado archivado en `openspec/specs/`.
