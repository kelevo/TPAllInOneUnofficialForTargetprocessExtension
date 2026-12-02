# Spec Delta: Instalador Multi-IDE y Multi-Tecnología para MCP y Skills

## Purpose

Define el asistente interactivo al instalar MCP Read-Only y Skills para soportar múltiples IDEs y tecnologías (Antigravity, VS Code Copilot, Cursor, Claude Code y Windsurf, con o sin OpenSpec) sin escribir nunca credenciales en disco.

## ADDED Requirements

### Requirement: Asistente interactivo Multi-IDE y Multi-Tecnología para MCP y Skills
El sistema MUST preguntar al usuario, al invocar `TP: Instalar / Actualizar Skills y MCP`, para qué IDE/agente (Antigravity, VS Code Copilot, Cursor, Claude Code, Windsurf) y modalidad (OpenSpec `/tp-*` o reglas/instrucciones genéricas sin OpenSpec) desea instalar las configuraciones y archivos de contexto, manteniendo siempre el servidor MCP en modo solo lectura (`GET`) y cero tokens en disco.

#### Scenario: Instalación seleccionada para Cursor o VS Code Copilot sin OpenSpec
- **GIVEN** el usuario ejecuta `TP: Instalar / Actualizar Skills y MCP` y elige `Cursor` o `VS Code (GitHub Copilot)` en modalidad sin OpenSpec
- **WHEN** el instalador genera los archivos de reglas/prompts y configuración MCP
- **THEN** escribe de forma idempotente las reglas correspondientes (`.cursor/rules/targetprocess-readonly.mdc` o `.github/copilot-instructions.md` / `.vscode/mcp.json`) apuntando al puente MCP local Read-Only
- **AND** nunca escribe el `API_KEY` ni tokens en ninguno de los archivos generados

#### Scenario: Compatibilidad preservada con Antigravity IDE y OpenSpec
- **GIVEN** el usuario elige `Antigravity IDE` con `OpenSpec (/tp-*)`
- **WHEN** el instalador ejecuta la sincronización
- **THEN** instala las 5 Skills `/tp-*` en `.agents/skills/` y sincroniza `~/.gemini/config/mcp_config.json` solo con la URL local sin secretos
