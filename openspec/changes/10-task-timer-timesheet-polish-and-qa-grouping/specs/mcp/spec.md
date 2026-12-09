# Delta Spec: mcp

## ADDED Requirements

### Requirement: Diagnóstico claro de solo lectura y ejecución confiable de /tp-analiza
La skill `/tp-analiza` y la herramienta MCP `tp_get_entity_detail` SHALL operar en modo solo lectura (`GET`) sin rechazar falsamente el análisis por estar en solo lectura, resolviendo de forma resiliente el tipo de entidad por `#ID` (incluyendo `Feature`, `UserStory`, `Task`, `Bug` y `Project`) y devolviendo mensajes de error claros y sanitizados cuando falten credenciales o conectividad.

#### Scenario: Ejecución exitosa de /tp-analiza sobre un #ID válido
- **GIVEN** el servidor MCP Read-Only está activo con credenciales válidas en `SecretStorage` y el usuario invoca `/tp-analiza #142121`
- **WHEN** el agente llama a `tp_get_entity_detail({ id: 142121 })`
- **THEN** el servidor MCP SHALL resolver el tipo de entidad vía `GET`, devolver el detalle en Markdown limpio y permitir completar las 6 secciones del análisis sin arrojar un error de bloqueo por modo solo lectura.

#### Scenario: Mensaje claro sin confusión de solo lectura cuando faltan credenciales o falla la red
- **GIVEN** no hay credenciales configuradas en `SecretStorage` o falla la consulta `GET` con un error que contiene `access_token=<secreto>`
- **WHEN** se invoca `tp_get_entity_detail`
- **THEN** la respuesta de error SHALL indicar explícitamente la causa real (credenciales faltantes o error de red sanitizado) sin sugerir que la herramienta está bloqueada por ser de solo lectura y sin exponer jamás el `API_KEY`.
