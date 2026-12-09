# Delta Spec: tp-editor-detail-panel

## ADDED Requirements

### Requirement: Captura de horas con edición de Remain en Tasks, User Stories, Bugs y Features
El panel de detalle SHALL habilitar la acción `Agregar horas` (con `Spent (hours)`, `Remain (hours)` editable con descuento automático, `Fecha (DD/MM/AAAA)` con calendario y `Descripción`) en `Task`, `UserStory`, `Bug` y `Feature`.

#### Scenario: Registrar horas y modificar Remain desde el detalle de un Feature o User Story
- **GIVEN** el usuario abre el detalle de una `Task`, `UserStory`, `Bug` o `Feature`
- **WHEN** pulsa `Agregar horas`, captura `Spent = 2`, ajusta `Remain = 8` y confirma con `Guardar horas`
- **THEN** el sistema SHALL enviar `POST /api/v1/Times` con `Spent = 2`, `Remain = 8` y el `Assignable.Id` de esa entidad usando credenciales de `SecretStorage`, actualizar el detalle y refrescar Sidebar y Status Bar.

#### Scenario: Error sanitizado al registrar horas en Feature/UserStory/Bug/Task
- **GIVEN** falla el envío de horas hacia Targetprocess con un error que incluye `access_token=<secreto>`
- **WHEN** la UI muestra el error
- **THEN** el mensaje SHALL aparecer sanitizado sin exponer el token ni credenciales.
