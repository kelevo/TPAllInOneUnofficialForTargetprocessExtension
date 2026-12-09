# Spec Delta: Generador de Comentarios Ejecutivos con IA

## Purpose

Define el botón `Generate` en el compositor `+ Add comment` para redactar borradores de avance en lenguaje claro y no técnico dirigido a directivos y otras áreas, combinando el título de la entidad, comentarios previos y cambios recientes de Git, siempre bajo revisión y publicación manual.

## ADDED Requirements

### Requirement: Botón Generate para borradores de comentarios ejecutivos no técnicos
El sistema MUST incluir un botón `Generate` dentro del compositor `+ Add comment` de `Feature`, `Task` y `UserStory` que sintetice el título, comentarios anteriores y cambios recientes de Git del workspace en un borrador claro para directivos y áreas no técnicas, sin publicar automáticamente ni incluir credenciales.

#### Scenario: Generación de borrador ejecutivo basado en título, comentarios previos y Git
- **GIVEN** el usuario abre `+ Add comment` en una `Feature` o `Task` dentro de un workspace con commits recientes en Git
- **WHEN** presiona el botón `Generate`
- **THEN** el sistema analiza el título, el historial de comentarios previos y los commits/archivos recientes de Git en modo lectura
- **AND** rellena el editor con un texto en español comprensible para directivos y personas no técnicas (evitando jerga de código crudo) sin ejecutar `POST /api/v1/Comments` hasta que el usuario pulse `Add comment`

#### Scenario: Fallback determinista cuando no hay modelo IA o no hay repositorio Git
- **GIVEN** el entorno del IDE no expone un modelo `vscode.lm` disponible o el workspace no tiene commits recientes
- **WHEN** el usuario presiona `Generate`
- **THEN** el sistema utiliza un sintetizador ejecutivo determinista local basado en el contexto disponible (título, estado y comentarios previos)
- **AND** no falla silenciosamente ni filtra tokens o información sensible
