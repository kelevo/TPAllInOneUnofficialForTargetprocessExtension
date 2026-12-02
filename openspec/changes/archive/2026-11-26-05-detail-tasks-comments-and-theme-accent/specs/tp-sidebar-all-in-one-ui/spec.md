# Spec Delta: Color de Acento del Tema en Botones e Íconos del Sidebar

## ADDED Requirements

### Requirement: Uso consistente del color de acento del tema en botones e íconos del Sidebar
El sistema MUST utilizar las variables CSS de color de acento del tema activo de VS Code / Antigravity IDE en los botones activos/primarios (`Árbol completo` / `Asignaciones` activo, pestañas anidadas activas, `Limpiar filtros`, pills de etapa activas, botón de configuración) y en los íconos SVG del Sidebar (ícono de bienvenida, engrane de opciones, flechas de selectores, íconos de árbol y flechas de acordeón).

#### Scenario: Botones e íconos reflejando el acento del tema activo
- **GIVEN** el usuario tiene activo un tema de VS Code / Antigravity IDE con color de acento configurado (por ejemplo, tema oscuro o claro con acento personalizado)
- **WHEN** visualiza el Sidebar `Target Process All In One` en `Árbol completo` o `Asignaciones`
- **THEN** los botones activos/primarios y los íconos SVG toman el color de acento del tema activo manteniendo contraste legible en el texto
