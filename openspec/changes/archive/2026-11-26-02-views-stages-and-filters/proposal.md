# Proposal: Navegación de Vistas, Etapas en Lista y Filtros Superiores (Solo Lectura)

## Why

Aunque el Spec 01 (`01-tp-connection-and-tree-view`) ya permite autenticarse de forma segura contra Targetprocess y visualizar la jerarquía básica asignada al usuario, en el trabajo diario los equipos navegan mediante vistas específicas (como *Story Board x Usuario Fisc/Admon* o *Seguimiento BUGs por Desarrollador*), agrupan actividades por etapa del flujo (`To Do`, `Planeado`, `En progreso`, `En pruebas`, `Preliberacion a QA`, `Terminado`) y filtran rápidamente por proyecto, equipo/área, usuario o ID. Incorporar estas capacidades en formato lista dentro del IDE —manteniendo modo 100% solo lectura— permite inspeccionar contexto completo de negocio y detalle de cada ítem sin abandonar VS Code / Antigravity IDE ni arriesgar mutaciones en Targetprocess.

## What Changes

- Se incorpora un navegador de vistas de Targetprocess con pestañas principales **Favoritos** (`FAVORITES`) y **Todas las vistas** (`ALL VIEWS`), más búsqueda/filtrado rápido por nombre de vista o carpeta.
- Se introduce un adaptador desacoplado de descubrimiento de vistas/favoritos (`TpViewsCatalogAdapter`) que soporta múltiples endpoints de solo lectura de Targetprocess (`/api/views/v1/*`, `/api/v1/Views`, `/api/v2/View`) y provee fallback resiliente sobre `/api/v1/` (`Projects`, `Teams`, `Users`, `EntityStates`, `UserStories`, `Tasks`, `Bugs`, `Features`) cuando la instancia no expone vistas o favoritos remotos.
- Se agrega una vista principal en formato **lista con pestañas de etapas** (`Todas`, `To Do (Abierto)`, `Planeado`, `En progreso`, `En pruebas`, `Preliberacion a QA`, `Terminado`, más manejo seguro de etapas adicionales o variantes de nombre en la instancia) que muestra ID (`#...`), código/título, tipo (`US`, `Task`, `Bug`, `Feature`), entidad padre, etapa actual, progreso/horas y fechas relevantes.
- Se agrega un panel/sección de **detalle de solo lectura** al seleccionar un ítem de la lista, con sanitización estricta de HTML proveniente de Targetprocess, metadatos y enlaces de referencia.
- Se agregan **filtros combinables en la barra superior**: Proyecto, Equipo/Área/Grupo, Usuario/Asignado (con acceso rápido a "Mis actividades") y Texto/ID, junto con botón de limpieza en un clic y contador de resultados visibles.

## Capabilities

### New Capabilities

- `tp-views-navigation`: Navegación de vistas de Targetprocess mediante tabs (`Favoritos` y `Todas las vistas`), búsqueda por nombre/carpeta, selección de vista en modo solo lectura (`GET`) y resolución resiliente ante variaciones de endpoints en `ptxit.tpondemand.com`.
- `tp-stage-list-and-detail`: Visualización de actividades en formato lista organizada por pestañas de etapas del flujo, con metadatos clave de solo lectura y vista de detalle con sanitización estricta de HTML.
- `tp-top-bar-filters`: Barra superior de filtros combinables (Proyecto, Equipo/Área/Grupo, Usuario/Asignado con acceso rápido "Mis actividades" y Texto/ID), reseteo en un clic y contador de resultados visibles.

### Modified Capabilities

_(Ninguna — las capacidades existentes `tp-auth-connection` y `tp-work-hierarchy-tree` se conservan intactas y se reutiliza `SecretAuthService`.)_

## Garantías de Seguridad

- **Zero writes (100% solo lectura)**: Todas las llamadas hacia Targetprocess usan exclusivamente `HTTP GET`. No se agregan endpoints ni comandos de escritura (`POST`, `PUT`, `PATCH`, `DELETE`).
- **Secretos intactos**: Se reutiliza `SecretAuthService` (`vscode.SecretStorage`). Ningún token, cabecera `Authorization` ni URL con parámetros sensibles (`access_token`) se registra en consola, `OutputChannel` ni mensajes al Webview.
- **Sanitización de HTML y CSP estricta**: Todo HTML de descripciones o comentarios proveniente de Targetprocess se sanitiza en una capa pura antes de enviarse al Webview, acompañado de una Content Security Policy (CSP) estricta con `nonce` y sin scripts inline no autorizados.
- **Aislamiento de credenciales respecto al Webview**: El `API_KEY` permanece exclusivamente en el Extension Host; el Webview nunca recibe credenciales ni realiza llamadas de red directas.

## Fuera de alcance (Non-goals)

- Cualquier operación de escritura o mutación en Targetprocess (`POST`, `PUT`, `PATCH`, `DELETE`): cambiar etapas/estados, editar horas, crear o editar comentarios, modificar vistas o guardar favoritos remotos en el servidor.
- Vista tipo tablero Kanban de tarjetas pesadas o arrastrar y soltar (*drag & drop*) entre columnas.
- Generación automática de especificaciones SDD, ramas Git o prompts desde el detalle de ítems (se abordará en un spec posterior).
- Edición de filtros guardados en el servidor de Targetprocess.

## Impact

- **Dominio (`src/domain/`)**: Nuevos modelos puros para vistas, carpetas, ítems enriquecidos con fechas/equipo/asignados/descripción, normalizador de etapas, motor de filtrado puro y sanitizador de HTML (sin dependencias de `vscode`).
- **Cliente REST (`src/client/`)**: Adaptador multi-endpoint de solo lectura para vistas/favoritos y consultas `GET` de catálogos (`Projects`, `Teams`, `Users`, `EntityStates`) e ítems detallados, con manejo sanitizado de errores y fallback explícito.
- **UI (`src/views/`)**: Panel Webview de lista por etapas, barra superior de filtros y detalle de solo lectura (con CSP estricta y comunicación tipada por mensajes), integrado con el Activity Bar / comandos de la extensión.
