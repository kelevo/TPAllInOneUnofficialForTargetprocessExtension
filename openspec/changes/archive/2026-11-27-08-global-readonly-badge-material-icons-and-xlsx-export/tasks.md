# Tasks

## 1. Badge Global "Solo lectura" y Unificación Total a Material Icons

- [x] 1.1 Crear los íconos SVG locales de Material Icons (Filled) en `resources/icons/light/` y `resources/icons/dark/` y actualizar `package.json` para que todos los comandos usen esos SVGs (conservando `resources/LogoTP.svg` en el Activity Bar); mover el badge `Solo lectura` al encabezado global de `src/views/sidebarHtmlBuilder.ts` (antes del engrane) y eliminar el label `Solo lectura (GET)` de `src/views/timesheetHtmlBuilder.ts` y `src/views/webviewHtmlBuilder.ts`; actualizar pruebas en `test/views/sidebarHtmlBuilder.test.ts` y `test/views/timesheetHtmlBuilder.test.ts`.

## 2. Modelo Mensual y Generador de Reporte Excel (.xlsx)

- [x] 2.1 Instalar `exceljs` en `package.json`, implementar `src/domain/monthlyTimesheetExport.ts` (sin dependencias de `vscode` ni `exceljs`: opciones de mes, filtrado exclusivo de actividades con horas > 0, agrupación/ordenamiento, complejidad y resumen mensual) y `src/export/xlsxReportWriter.ts` (generación de `.xlsx` con hojas `Concentrado` y `Detalle Diario` con columnas `1..31`, leyenda y estilos); agregar pruebas unitarias en `test/domain/monthlyTimesheetExport.test.ts` y `test/export/xlsxReportWriter.test.ts`.

## 3. Consulta Mensual Solo Lectura y UI de Exportación en Sidebar

- [x] 3.1 Extender `src/client/TargetprocessClient.ts` para consulta mensual paginada (`GET /api/v1/Times`) y enriquecimiento de `UserStory`/`Project` vía `GET` para actividades con tiempo registrado; actualizar `src/views/sidebarHtmlBuilder.ts`, `src/views/TpSidebarWebviewProvider.ts` y `src/extension.ts` para añadir el selector de mes y el botón icon-only de Excel junto a `Tabla completa` en `Hoja de tiempos`, abriendo `vscode.window.showSaveDialog` y guardando el `.xlsx`; actualizar pruebas en `test/client/TargetprocessClient.test.ts` y `test/views/TpSidebarWebviewProvider.test.ts`.

## 4. Verificación Integral

- [x] 4.1 Ejecutar `npm run typecheck`, `npm run compile`, suite completa `npm test` y auditoría estática confirmando `0` mutaciones HTTP (`POST`/`PUT`/`PATCH`/`DELETE`), `0` imports de `vscode` en `src/domain/`, `src/client/` y `src/export/`, y `0` atributos `style=""` inline bloqueables por CSP.

## Workflow follow-up

- Validar visualmente en Extension Development Host (`F5`): verificar el badge global `Solo lectura` junto al engrane, los íconos Material Icons en la barra de título, seleccionar un mes en `Hoja de tiempos`, exportar el `.xlsx` y abrirlo en Excel para confirmar ambas hojas (`Concentrado` y `Detalle Diario`).
- Archivar el cambio (`openspec archive`) una vez validado.
