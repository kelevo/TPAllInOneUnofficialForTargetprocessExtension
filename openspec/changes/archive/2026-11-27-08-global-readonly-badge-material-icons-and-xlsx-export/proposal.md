# Proposal: Badge Global "Solo lectura", Unificación Total a Material Icons y Exportación Mensual a Excel (.xlsx)

## Why

1. **Indicador global de solo lectura**: Actualmente el badge `Solo lectura (GET)` aparece dentro del encabezado de la tabla de `Hoja de tiempos` (y de forma redundante en otras vistas). Consolidarlo como un único badge discreto **`Solo lectura`** en el encabezado global del Sidebar —delante del nombre del usuario y justo antes del icono de engrane— comunica de forma limpia que toda la extensión opera en modo solo lectura y libera espacio en las barras de herramientas.
2. **Consistencia visual con Material Icons (Filled)**: Aunque los Webviews ya migraron a Material Icons Filled, los comandos de la barra de título del Sidebar definidos en `package.json` (`refreshActivities`, `configureConnection`, `toggleCollapseTree`, `showLogs`, `signOut`) aún usan Codicons (`$(refresh)`, `$(plug)`, etc.). Reemplazarlos por SVGs locales de **Material Icons (Filled)** con soporte claro/oscuro unifica al 100% la iconografía de toda la extensión.
   - *Nota sobre el ícono de la extensión en el Activity Bar*: La librería Material Icons de Google no contiene logotipos de marcas de terceros como Targetprocess, por lo que se conserva el logotipo oficial temático [LogoTP.svg](file:///c:/Users/patri/Desktop/code-projects/tp-extension-vsc-atg/resources/LogoTP.svg) en `viewsContainers.activitybar`.
3. **Exportación mensual de Hoja de tiempos a `.xlsx`**: El usuario necesita generar su reporte mensual de actividades con horas registradas en formato Excel (`.xlsx`) directamente desde el Sidebar de `Hoja de tiempos`, replicando la estructura del concentrado mensual adjunto (`Resumen Mensual` + `Detalle Diario` por días `1..31` con proyecto, ID de User Story, grado de complejidad y actividades que tuvieron tiempo registrado en el mes seleccionado).

## What Changes

- **Badge global `Solo lectura`**:
  - Se elimina el badge `Solo lectura (GET)` de `timesheetHtmlBuilder.ts` y de cualquier otra vista secundaria.
  - Se agrega el badge global `Solo lectura` en el encabezado `welcome-row` del Sidebar (`sidebarHtmlBuilder.ts`), ubicado a la derecha de `Bienvenid@ <Usuario>` y justo antes del botón de engrane (`⚙`).
- **Unificación total de íconos a Material Icons (Filled)**:
  - Se agregan SVGs locales de Material Icons Filled (`light` y `dark`) en `resources/icons/light/` y `resources/icons/dark/` para los comandos de `package.json` (`refresh`, `settings_input_component` / `link`, `unfold_less`, `terminal` / `description`, `logout`) y se referencian desde `package.json`.
  - Se verifica que ningún Webview mantenga íconos de trazo o Codicons remanentes.
- **Exportación mensual a Excel (`.xlsx`) desde el Sidebar `Hoja de tiempos`**:
  - En los controles fijos de `Hoja de tiempos` del Sidebar, junto al botón `Tabla completa`, se añade un **selector de mes** (p. ej. últimos 12 meses en español: `Noviembre 2026`, `Octubre 2026`, ...) y un **botón icon-only con ícono de Excel (sin texto)** para descargar/guardar el reporte mensual `.xlsx`.
  - Se consulta todo el mes seleccionado vía `GET /api/v1/Times` (100% solo lectura, con paginación y enriquecimiento de `Project` y `UserStory` vía `GET`), filtrando únicamente las actividades que registraron tiempo (`spentHours > 0`) durante ese mes.
  - Se genera un archivo `.xlsx` con **dos hojas** siguiendo el archivo de referencia adjunto:
    1. **`Concentrado`**: Título `CONCENTRADO - TOTAL DE ACTIVIDADES MENSUAL`, mes, colaborador autenticado, total de actividades, desglose por complejidad (`ALTO`, `MEDIO`, `BAJO`), duración promedio estimada y total de horas del mes.
    2. **`Detalle Diario`**: Leyenda superior de estados (`Actividad concluida`, `Actividad en desarrollo`, `Actividad pendiente`, `Actividad con dependencia`, `Día no laborable`) y matriz con columnas `#`, `COLABORADOR`, `PROYECTO`, `ID HISTORIA DE USUARIO`, `GRADO DE COMPLEJIDAD`, `ACTIVIDADES` y días del mes **`1` a `28/29/30/31`** con horas registradas y sombreado por estado/fin de semana.
  - El archivo se guarda mediante `vscode.window.showSaveDialog` con nombre sugerido `HojaDeTiempos_<Mes>_<Año>.xlsx`.

## Capabilities

### New Capabilities

_(Ninguna — se extienden las capacidades existentes `tp-sidebar-all-in-one-ui` y `tp-weekly-timesheet`.)_

### Modified Capabilities

- `tp-sidebar-all-in-one-ui`: Incorpora el badge global `Solo lectura` en el encabezado de bienvenida (antes del engrane) y exige la unificación de los íconos de comandos/acciones a Material Icons (Filled), conservando `LogoTP.svg` para el Activity Bar.
- `tp-weekly-timesheet`: Elimina el badge local `Solo lectura (GET)` de la tabla completa y agrega la exportación mensual a Excel (`.xlsx`) con selector de mes y botón de ícono de Excel sin texto en el Sidebar, incluyendo únicamente actividades con horas registradas en el mes.

## Garantías de Seguridad

- **100% solo lectura (`GET`) hacia Targetprocess**: La exportación mensual consulta únicamente `/api/v1/Times` y metadatos de entidades vía `GET`. Jamás ejecuta `POST`/`PUT`/`PATCH`/`DELETE`.
- **Escritura local controlada por el usuario**: El archivo `.xlsx` solo se escribe en la ruta elegida explícitamente por el usuario mediante `vscode.window.showSaveDialog`.
- **Sin exposición de secretos**: El `API_KEY` permanece exclusivamente en `vscode.SecretStorage`; nunca se escribe en el `.xlsx`, logs ni mensajes de error.
- **CSP estricta y cero `style=""` inline**: Todos los controles nuevos (badge global, selector de mes, botón de Excel) usan clases CSS bajo `<style nonce="...">`.

## Fuera de alcance (Non-goals)

- Reportes multi-colaborador o consolidación por PM/LT de terceros (el reporte exporta las actividades del usuario autenticado).
- Envío por correo o carga automática del `.xlsx` a servidores externos.
- Reemplazo del logotipo oficial de Targetprocess (`LogoTP.svg`) por un ícono genérico de Material Icons.

## Impact

- **Dependencias**: Se agrega `exceljs` en `package.json` para generación confiable de `.xlsx` con estilos y múltiples hojas en Node.js.
- **Recursos (`resources/icons/`)**: SVGs Material Icons Filled (`light`/`dark`) para los comandos en `package.json`.
- **Dominio (`src/domain/monthlyTimesheetExport.ts`)**: Modelo puro de datos y cálculo del reporte mensual (sin dependencias de `vscode`).
- **Exportador (`src/export/xlsxReportWriter.ts`)**: Generador del `Buffer` `.xlsx` con `exceljs` desacoplado de `vscode`.
- **Cliente (`src/client/TargetprocessClient.ts`)**: Consulta mensual `GET` con paginación y enriquecimiento de `UserStory`/`Project` para entradas con horas > 0.
- **Vistas (`src/views/`)**: Actualización de `sidebarHtmlBuilder.ts`, `TpSidebarWebviewProvider.ts`, `timesheetHtmlBuilder.ts` y pruebas unitarias.
