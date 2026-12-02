# Proposal: Pestaña Hoja de Tiempos (Time Sheet Semanal) y Avatar de Perfil de Usuario

## Why

Los desarrolladores revisan semanalmente en Targetprocess Web (`Time Sheet`) cuántas horas han registrado por día en cada `User Story`, `Task` y `Bug` para validar su avance semanal (`Total` y `Remain`). Incorporar la pestaña **`Hoja de tiempos`** directamente en el Sidebar de la extensión (en modo 100% solo lectura `GET`, con opción de abrir la tabla semanal completa de 7 días en el editor) y mostrar la **imagen de perfil real del usuario** junto a `Bienvenid@ <Nombre>` ofrece una experiencia más completa, personalizada y fiel a Targetprocess sin salir del IDE.

## What Changes

- **Selector principal de 3 pestañas en el Sidebar**:
  - Se actualiza la barra segmentada superior del Sidebar a tres pestañas: **`Árbol completo`** | **`Hoja de tiempos`** | **`Asignaciones`** (manteniendo `Árbol completo` por defecto).
- **Nueva pestaña `Hoja de tiempos` (solo lectura `GET`)**:
  - Consulta las horas registradas del usuario autenticado por semana (Lunes a Domingo) vía `GET /api/v1/Times` combinadas con sus asignaciones activas (`Tasks`, `User Stories`, `Bugs`), mostrando:
    - Navegación semanal (`< Anterior`, rango de fechas ej. `23 Nov - 29 Nov`, `Siguiente >` y acceso rápido a `Hoy`).
    - Filtros por tipo de entidad (`Tasks`, `User Stories`, `Bugs`).
    - Totales por día (`Lun`..`Dom`), **Total semanal** y **Restante (`Remain`)**.
    - Listado compacto en el Sidebar con desglose diario por actividad + botón **`Abrir tabla completa`** para inspeccionar la matriz semanal completa de 7 columnas (`Proyecto`, `Tipo`, `Actividad`, `Estado`, `Lun..Dom`, `Total`, `Restante`, fila de totales diarios) en el área del editor.
    - Al hacer clic en cualquier actividad de la hoja de tiempos, se abre su panel de detalle de solo lectura.
- **Avatar de perfil del usuario en el encabezado del Sidebar**:
  - Se obtiene `AvatarUri` del usuario autenticado (`GET /api/v1/Users/loggeduser`) y se descarga la imagen binaria de forma segura desde el Extension Host (validando origen `HTTPS`, `Content-Type` raster seguro y tamaño máximo, convirtiéndola a `data:image/...;base64,...`) para mostrarla en círculo antes de `Bienvenid@ <Nombre>`.
  - Si el usuario no tiene avatar o falla su descarga, se muestra automáticamente el ícono de carita (`Vector.svg`) como fallback sin errores.

## Capabilities

### New Capabilities

- `tp-weekly-timesheet`: Visualización en modo solo lectura (`GET`) de la hoja de tiempos semanal del usuario autenticado (`Lun`..`Dom`), con desglose de horas por día por cada `Task`, `User Story` y `Bug`, navegación entre semanas, filtros por tipo, totales diarios/semanales/restantes y vista tabular completa en el editor.

### Modified Capabilities

- `tp-sidebar-all-in-one-ui`: El selector segmentado principal pasa a 3 pestañas (`Árbol completo` | `Hoja de tiempos` | `Asignaciones`) y el encabezado de bienvenida muestra el avatar de perfil del usuario descargado de forma segura (con fallback automático al ícono `Vector.svg`).

## Garantías de Seguridad

- **100% solo lectura (`GET`)**: Todas las consultas de tiempos (`/api/v1/Times`) y descarga de avatar usan exclusivamente `HTTP GET`. No se permite registrar, editar ni eliminar horas (`POST`/`PUT`/`PATCH`/`DELETE`).
- **Aislamiento de credenciales en avatar**: El Webview jamás recibe URLs con `access_token`; el Extension Host descarga la imagen en el mismo origen `HTTPS` configurado, valida que el `Content-Type` sea únicamente imagen raster segura (`image/png`, `image/jpeg`, `image/webp`, `image/gif`, rechazando `svg+xml` o HTML) y aplica límite de tamaño (`<= 256 KB`).
- **CSP estricta y sanitización**: Todos los Webviews mantienen CSP con `nonce` (`img-src ${cspSource} https: data:`), cero atributos `style=""` inline y errores sanitizados sin fugas de `API_KEY`.

## Fuera de alcance (Non-goals)

- Registrar, editar o eliminar horas en Targetprocess (`POST /api/v1/Times`, `Add Custom Activity` o celdas editables).
- Consultar la hoja de tiempos de otros usuarios distintos al usuario autenticado.
- Exportación a CSV/Excel de la hoja de tiempos.

## Impact

- **Dominio (`src/domain/`)**: Nuevo módulo puro `timesheetBuilder.ts` (cálculo de rango semanal Lunes–Domingo, agrupación de registros `/api/v1/Times` por entidad y día, totales por fila, por día y restantes, sin dependencias de `vscode`) y extensión de `TpUser` con `avatarDataUri?: string`.
- **Cliente REST (`src/client/`)**: Extensión de `HttpTransport` con `getBinary()` (solo lectura `GET`) y métodos `getUserAvatarDataUri()` y `getUserTimeEntries()` en `TargetprocessClient`.
- **UI (`src/views/`)**: Actualización de `sidebarHtmlBuilder.ts` y `TpSidebarWebviewProvider.ts` (3 tabs principales + vista compacta de `Hoja de tiempos` + avatar circular con fallback) y nuevo panel de tabla semanal completa `TpTimesheetWebviewPanel.ts` + `timesheetHtmlBuilder.ts`.
