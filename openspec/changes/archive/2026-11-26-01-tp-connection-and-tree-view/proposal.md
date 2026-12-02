# Proposal: Conexión Segura a Targetprocess y Vista de Árbol (Solo Lectura)

## Why

Los desarrolladores que trabajan con Targetprocess (`https://ptxit.tpondemand.com`) y flujos Spec-Driven Development (SDD) en VS Code / Antigravity IDE deben cambiar constantemente de contexto entre el navegador y el editor para consultar sus actividades asignadas, sus IDs reales, estados y jerarquía de negocio. Establecer una base segura de solo lectura dentro del IDE elimina esa fricción y prepara la plataforma para integraciones SDD posteriores sin exponer credenciales ni realizar modificaciones accidentales en Targetprocess.

## What Changes

- Se crea la estructura base de la extensión de VS Code / Antigravity IDE en TypeScript con arquitectura limpia desacoplada (`domain`, `auth`, `client`, `views`, `extension`).
- Se implementa el flujo de configuración y autenticación segura contra Targetprocess REST API v1 (`GET /api/v1/Users/loggeduser`), solicitando la URL de instancia (por defecto `https://ptxit.tpondemand.com`) y el `API_KEY` con entrada enmascarada (`password: true`), validando credenciales antes de persistirlas.
- Se agregan los comandos `TP: Configurar Conexión`, `TP: Cerrar Sesión / Eliminar API Key` y `TP: Actualizar Actividades`.
- Se incorpora una vista de árbol en el Activity Bar (`TreeDataProvider`) en modo estrictamente de solo lectura (`GET`) para mostrar la jerarquía asignada al usuario autenticado: `Proyecto > Feature > User Story > Tasks / Bugs`, con ID real (`#142121`), código/título, estado actual y progreso/horas cuando estén disponibles.
- Se incorporan estados vacíos, de carga, sin conexión y de error claros en español, con sanitización estricta de errores HTTP para evitar fugas de secretos.

## Capabilities

### New Capabilities

- `tp-auth-connection`: Gestión segura de conexión y credenciales hacia Targetprocess (validación estricta de URL HTTPS, solicitud enmascarada de `API_KEY`, verificación contra `/api/v1/Users/loggeduser`, almacenamiento exclusivo en `vscode.SecretStorage`, sanitización de logs/errores y limpieza de sesión).
- `tp-work-hierarchy-tree`: Visualización en modo solo lectura (`GET`) de la jerarquía de trabajo asignada al usuario autenticado (`Proyecto > Feature > User Story > Tasks / Bugs`) en el Activity Bar mediante `TreeDataProvider`, con metadatos de negocio, refresco manual y estados claros en español.

### Modified Capabilities

_(Ninguna — proyecto nuevo sin capacidades previas.)_

## Garantías de Seguridad

- **Almacenamiento exclusivo de secretos**: El `API_KEY` se guarda únicamente en `vscode.SecretStorage` (`context.secrets`). Nunca se escribe en `workspaceState`, `globalState`, `settings.json` ni archivos locales.
- **Cero fugas en logs y errores**: Ningún token, cabecera de autenticación ni URL con parámetros sensibles (`access_token`) se registra en `OutputChannel`, consola o notificaciones de UI. Todos los errores HTTP se sanitizan antes de mostrarse o registrarse.
- **Transporte seguro**: Se exige protocolo `HTTPS` estricto en la URL base de la instancia y validación sintáctica previa a cualquier petición.
- **Superficie de solo lectura**: En este cambio todas las llamadas a la API de Targetprocess utilizan exclusivamente el método HTTP `GET`.

## Fuera de alcance (Non-goals)

- Operaciones de escritura o mutación hacia Targetprocess (`POST`, `PUT`, `PATCH`, `DELETE`), como cambiar estados, registrar horas o crear/editar comentarios o entidades.
- Generación automática de especificaciones SDD, ramas Git o prompts a partir de nodos del árbol (se abordará en specs posteriores).
- Filtros avanzados, búsqueda global de entidades no asignadas al usuario actual o soporte multi-cuenta simultánea.
- Caché persistente en disco de entidades de Targetprocess o trabajo offline.

## Impact

- **Código nuevo**: Scaffolding completo de extensión VS Code (`package.json`, `tsconfig.json`, `src/domain/`, `src/auth/`, `src/client/`, `src/views/`, `src/extension.ts` y pruebas unitarias).
- **APIs externas**: Consumo en modo solo lectura (`GET`) de Targetprocess REST API v1 (`/api/v1/Users/loggeduser` y endpoints de entidades asignadas: `UserStories`, `Tasks`, `Bugs`, `Features`, `Projects`).
- **Dependencias**: API estándar de `vscode`, cliente HTTP nativo de Node.js (`fetch` de Node 18+) o adaptador inyectable sin dependencias innecesarias, y framework de pruebas unitarias para TypeScript.
