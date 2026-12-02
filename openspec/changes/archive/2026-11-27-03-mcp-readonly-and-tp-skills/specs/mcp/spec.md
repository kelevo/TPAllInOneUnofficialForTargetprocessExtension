# Spec Delta: Puente SDD — MCP Server Read-Only, Conversión Markdown, Skills `/tp-*` y Empaquetado `.vsix`

## Purpose

Define el contrato de comportamiento y seguridad para el Puente SDD de Fase 3 de la extensión `Target Process All In One`: servidor MCP local estrictamente de solo lectura (`GET`), whitelist HTTP en tiempo de ejecución, conversión sanitizada HTML a Markdown, 5 Skills `/tp-*` en kebab-case, auto-registro en memoria del MCP Server sin secretos en disco, auto-provisioning idempotente de skills y empaquetado privado `.vsix`.

## ADDED Requirements

### Requirement: Whitelist HTTP solo lectura (GET) en tiempo de ejecución
La capa de transporte HTTP (`HttpTransport`) MUST aplicar una whitelist explícita en tiempo de ejecución que permita únicamente el método HTTP `GET` y rechace con un error de dominio sanitizado (`TpReadOnlyViolationError`) cualquier intento de ejecutar `POST`, `PUT`, `PATCH`, `DELETE` u otro método HTTP.

#### Scenario: Rechazo de método HTTP de mutación en tiempo de ejecución
- **GIVEN** un consumidor intenta invocar la validación de método de `HttpTransport` con `POST`, `PUT`, `PATCH` o `DELETE`
- **WHEN** se ejecuta la validación de método en tiempo de ejecución
- **THEN** el transporte lanza `TpReadOnlyViolationError` sin abrir conexión de red ni exponer `API_KEY` o `access_token`

#### Scenario: Ejecución permitida para método GET sobre URL HTTPS válida
- **GIVEN** una solicitud válida hacia una instancia `HTTPS` de Targetprocess con método `GET`
- **WHEN** `HttpTransport` valida y ejecuta la petición
- **THEN** la petición `GET` se ejecuta normalmente y devuelve la respuesta HTTP

### Requirement: MCP Server Read-Only con exactamente 4 tools y anotaciones estándar
El servidor MCP embebido (`dist/mcp-server.js`) MUST registrar exclusivamente 4 tools de solo lectura: `tp_get_assignments`, `tp_get_entity_detail`, `tp_get_tree` y `tp_search_backlog`, cada una decorada con las anotaciones MCP `readOnlyHint: true`, `destructiveHint: false` e `idempotentHint: true`, prohibiendo estrictamente cualquier tool de mutación.

#### Scenario: Listado de tools disponibles en el servidor MCP
- **GIVEN** un cliente MCP (VS Code / Antigravity IDE) inicia sesión con el servidor MCP local
- **WHEN** solicita el catálogo de tools (`tools/list`)
- **THEN** el servidor devuelve exactamente las 4 tools `tp_get_assignments`, `tp_get_entity_detail`, `tp_get_tree` y `tp_search_backlog`
- **AND** cada tool expone las anotaciones `readOnlyHint: true`, `destructiveHint: false` e `idempotentHint: true`
- **AND** no existe ninguna tool de creación, edición o eliminación

#### Scenario: Ejecución de tool MCP con credenciales en memoria
- **GIVEN** el servidor MCP recibe `TP_API_KEY` y `TP_BASE_URL` en variables de entorno en memoria (sin archivos `.env` ni `.json`)
- **WHEN** el cliente invoca `tp_get_entity_detail` con un `#ID` válido
- **THEN** el servidor consulta Targetprocess exclusivamente vía `GET`, sanitiza y convierte la descripción y comentarios HTML a Markdown limpio y devuelve la respuesta estructurada
- **AND** ante un error HTTP o de red, sanitiza el mensaje redactando `TP_API_KEY` y `access_token`

#### Scenario: Arranque o invocación del servidor MCP sin credenciales o con URL no HTTPS
- **GIVEN** `TP_API_KEY` está ausente o `TP_BASE_URL` no cumple esquema `HTTPS` válido
- **WHEN** se invoca cualquiera de las 4 tools MCP
- **THEN** el servidor devuelve un error estructurado en español indicando que falta configurar la conexión segura en Targetprocess, sin intentar peticiones `HTTP` inseguras ni filtrar secretos

### Requirement: Conversión sanitizada de HTML de Targetprocess a Markdown limpio
El sistema MUST sanitizar el HTML proveniente de descripciones y comentarios de Targetprocess (eliminando `<script>`, `<iframe>`, manejadores `on*` y esquemas `javascript:`) y convertirlo a Markdown estructurado y legible, tanto en las respuestas del MCP Server como en la exportación/copiado Markdown del panel de detalle.

#### Scenario: Conversión de descripción HTML con elementos peligrosos a Markdown
- **GIVEN** una entidad de Targetprocess contiene HTML con encabezados, listas, enlaces, negritas y un nodo malicioso `<script>alert(1)</script>` o atributo `onclick`
- **WHEN** se ejecuta la conversión HTML a Markdown
- **THEN** el resultado conserva la estructura en Markdown limpio (`#`, `-`, `**`, enlaces seguros `https://`)
- **AND** elimina por completo scripts, etiquetas peligrosas y manejadores inline

### Requirement: Definición de las 5 Skills `/tp-*` en kebab-case y auto-provisioning idempotente
La extensión MUST incluir las plantillas de las 5 Skills en kebab-case estricto (`tp-audita`, `tp-analiza`, `tp-spec`, `tp-drift`, `tp-resumen`) y sincronizarlas automáticamente de forma idempotente en `.agents/skills/tp-*/SKILL.md` al activarse la extensión y mediante el comando manual `TP: Instalar / Actualizar Skills y MCP`.

#### Scenario: Sincronización automática e idempotente de las 5 Skills en el workspace
- **GIVEN** el usuario abre un workspace con la extensión instalada
- **WHEN** la extensión se activa o el usuario ejecuta `TP: Instalar / Actualizar Skills y MCP`
- **THEN** se crean o actualizan exactamente los 5 archivos `.agents/skills/tp-audita/SKILL.md`, `.agents/skills/tp-analiza/SKILL.md`, `.agents/skills/tp-spec/SKILL.md`, `.agents/skills/tp-drift/SKILL.md` y `.agents/skills/tp-resumen/SKILL.md`
- **AND** ejecutar la sincronización repetidas veces cuando los archivos no cambiaron no produce reescrituras innecesarias ni errores
- **AND** ningún archivo `SKILL.md` contiene tokens, contraseñas ni `API_KEY`

#### Scenario: Operación de los 5 modos de Skills sobre el MCP Read-Only
- **GIVEN** las 5 Skills `/tp-*` están instaladas y el servidor MCP Read-Only está registrado
- **WHEN** el usuario invoca `/tp-audita #ID`, `/tp-analiza #ID`, `/tp-spec #ID`, `/tp-drift` o `/tp-resumen`
- **THEN** cada skill orquesta exclusivamente las tools de lectura del MCP Server junto con Git/OpenSpec local sin realizar mutaciones en Targetprocess

### Requirement: Auto-registro en memoria del MCP Server y distribución privada `.vsix`
La extensión MUST auto-registrar el servidor MCP embebido (`dist/mcp-server.js`) en memoria mediante `vscode.lm.registerMcpServerDefinitionProvider` inyectando `TP_API_KEY` y `TP_BASE_URL` desde `vscode.SecretStorage` (sin escribir archivos de configuración con tokens en disco) y MUST empaquetarse en un archivo `.vsix` privado autosuficiente que incluya la extensión compilada, `dist/mcp-server.js` y las 5 plantillas de Skills.

#### Scenario: Auto-registro en memoria al autenticar o cerrar sesión
- **GIVEN** el usuario tiene credenciales válidas guardadas en `vscode.SecretStorage`
- **WHEN** el IDE consulta las definiciones de servidores MCP provistas por la extensión
- **THEN** el proveedor devuelve el servidor stdio apuntando a `dist/mcp-server.js` con `TP_API_KEY` y `TP_BASE_URL` en memoria y no crea ningún archivo `.json` ni `.env` con secretos en el disco
- **AND** si el usuario cierra sesión, el proveedor notifica el cambio y deja de exponer credenciales

#### Scenario: Empaquetado privado `.vsix` todo en uno
- **GIVEN** el desarrollador ejecuta el script de empaquetado privado del repositorio
- **WHEN** se genera el artefacto `.vsix`
- **THEN** el paquete contiene `out/extension.js`, `dist/mcp-server.js`, `resources/LogoTP.svg`, `resources/icons/` y las 5 plantillas `resources/skills/tp-*/SKILL.md` sin incluir `test/`, `openspec/` ni credenciales
