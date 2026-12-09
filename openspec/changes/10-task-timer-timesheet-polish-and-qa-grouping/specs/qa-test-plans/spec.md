# Delta Spec: qa-test-plans

## ADDED Requirements

### Requirement: Clasificación visual de Test Plans en Failed, Pending y Passed
La vista `Mis Test Plans (QA)` SHALL dividir los Test Plans en tres categorías diferenciadas por estado de resultado (**Fallidos / Bloqueados (`Failed`)**, **Pendientes / En proceso (`Pending`)** y **Aprobados (`Passed`)**) con contador por grupo para evitar mostrar todos los planes amontonados.

#### Scenario: Separación automática de Test Plans en Failed, Pending y Passed
- **GIVEN** el usuario tiene Test Plans creados con resultados variados: al menos uno con casos fallidos/bloqueados, uno pendiente o con casos `Not Run`, y uno 100% aprobado (`Passed > 0`, `Failed = 0`, `Blocked = 0`, `NotRun = 0`)
- **WHEN** abre la vista `Mis Test Plans (QA)`
- **THEN** los Test Plans SHALL mostrarse divididos en tres grupos claramente identificados (`Failed`, `Pending`, `Passed`) con su contador respectivo y agrupados ordenadamente sin mezclar aprobados con fallidos o pendientes.

#### Scenario: Categoría QA sin Test Plans
- **GIVEN** una de las categorías (`Failed`, `Pending` o `Passed`) no tiene Test Plans bajo el filtro actual
- **WHEN** se renderiza la vista QA
- **THEN** SHALL omitirse el bloque vacío o mostrarse con contador `0` limpio sin errores de renderizado.
