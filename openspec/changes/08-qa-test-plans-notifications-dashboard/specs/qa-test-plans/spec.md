# Spec Delta: Vista QA / Test Plans Creados por Mí, Notificaciones QA y Gráficas en Dashboard

## Purpose

Define la vista dedicada de Pruebas QA (`Test Plans` creados por el usuario autenticado) accesible desde un ícono de bug/QA entre el árbol y el engrane en la cabecera del Sidebar, mostrando estatus, asignados/tester, resultados por caso probado y comentarios del tester sanitizados en modo 100% solo lectura (`GET`), junto con notificaciones inteligentes QA y gráficas temáticas en el Dashboard.

## ADDED Requirements

### Requirement: Botón de acceso QA / Bug en cabecera y listado de Test Plans creados por el usuario
El sistema MUST mostrar un botón con ícono de bug/QA entre el ícono de Árbol y el ícono de Engrane en la cabecera del Sidebar que abra la vista `Mis Test Plans (QA)`, consultando exclusivamente vía `GET` los `TestPlans` cuyo creador (`Owner.Id`) sea el usuario autenticado y mostrando estatus, proyecto, entidad vinculada, tester/asignados, resultados del último run, casos probados y comentarios del tester sanitizados.

#### Scenario: Visualización de Test Plans creados por el usuario con casos probados y comentarios del tester
- **GIVEN** el usuario autenticado creó el Test Plan `#151113` vinculado a la Feature `#142120` con tester asignado y un `TestPlanRun` con 3 aprobados y 1 fallido
- **WHEN** el usuario hace clic en el ícono de bug/QA en la cabecera del Sidebar
- **THEN** se muestra la vista `Mis Test Plans (QA)` listando únicamente los Test Plans creados por el usuario autenticado con su estatus, asignados, conteo `Passed / Failed / Not Run / Blocked` y comentarios sanitizados del tester
- **AND** al expandir un Test Plan se listan los casos probados (`TestCaseRuns`) con su resultado y comentario sin ejecutar ninguna petición distinta de `GET`

#### Scenario: Estado vacío, sin configurar y sanitización de errores en vista QA
- **GIVEN** el usuario no tiene Test Plans creados o falla `GET /api/v1/TestPlans` con un error que contiene `access_token=<secreto>`
- **WHEN** se carga la vista `Mis Test Plans (QA)`
- **THEN** muestra un estado vacío claro en español o un mensaje de error sanitizado (`[REDACTED]`) sin exponer el `API_KEY` de `SecretStorage`

### Requirement: Notificaciones inteligentes de Pruebas QA integradas en Notificaciones y badge numérico
El sistema MUST generar notificaciones bajo el grupo `Pruebas QA` cuando un Test Plan creado por el usuario tenga casos fallidos o bloqueados en su último run, o cuando esté aprobado al 100% y siga abierto, contabilizándolas en el badge numérico del Sidebar y navegando a la vista QA o entidad vinculada al hacer clic.

#### Scenario: Alerta por pruebas fallidas y alerta por Test Plan aprobado al 100%
- **GIVEN** el usuario tiene un Test Plan `#151113` con `Failed = 1` y otro Test Plan `#151200` en estado `Proceso` con `Passed = 4, Failed = 0, NotRun = 0, Blocked = 0`
- **WHEN** se evalúa el motor de notificaciones inteligentes
- **THEN** se generan alertas en el grupo `Pruebas QA` para ambos casos incrementando el contador de no leídas en el badge del Sidebar
- **AND** al hacer clic se marca como leída y abre la vista QA correspondiente

### Requirement: Gráfica de resultados QA en la pestaña Dashboard con colores del tema
El sistema MUST incluir en la pestaña `Dashboard` una sección de métricas de Pruebas QA con gráfica SVG (cero `style=""` inline) coloreada con variables CSS del tema activo de VS Code / Antigravity mostrando casos Aprobados (`Passed`), Fallidos (`Failed`), Bloqueados (`Blocked`), Pendientes (`Not Run`) y porcentaje de aprobación (`% Pass Rate`).

#### Scenario: Renderizado de gráfica QA temática en Dashboard
- **GIVEN** el usuario tiene Test Plans creados con resultados de ejecución cargados
- **WHEN** abre la pestaña `Dashboard`
- **THEN** se renderiza la tarjeta `Pruebas QA (Mis Test Plans)` con gráfica SVG usando variables CSS del tema (`--vscode-charts-green`, `--vscode-charts-red`, `--vscode-charts-orange`, `--tp-accent`) y cero atributos `style=""` inline
