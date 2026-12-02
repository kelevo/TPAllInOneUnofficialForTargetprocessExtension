# Tasks

## 1. Capa de Dominio: Modelos de Avatar y Hoja de Tiempos (`src/domain/`)

- [x] 1.1 Extender `TpUser` en `src/domain/models.ts` con `avatarUri?: string` y `avatarDataUri?: string` sin importar `vscode`; verificar con `npm run typecheck`.
- [x] 1.2 Implementar `src/domain/timesheetBuilder.ts` (`getWeekMondayIso()`, `shiftWeekIso()`, `buildWeeklyTimesheet()`) sin dependencias de `vscode`, calculando los 7 días (Lunes–Domingo), agrupando registros `/api/v1/Times` y asignaciones activas por entidad y día, filtrando por tipos (`Task`, `UserStory`, `Bug`) y calculando totales por fila, totales diarios, total semanal y horas restantes, junto con pruebas unitarias en `test/domain/timesheetBuilder.test.ts`; verificar ejecutando `npm test` sobre `timesheetBuilder`.

## 2. Cliente REST Solo Lectura: Avatar Binario y `/api/v1/Times` (`src/client/`)

- [x] 2.1 Extender `HttpTransport` (`src/client/HttpTransport.ts`) con `getBinary()` (estrictamente `GET` con timeout) y agregar en `TargetprocessClient` (`src/client/TargetprocessClient.ts`) `AvatarUri` en `validateConnection()`, `getUserAvatarDataUri()` (validando mismo origen `HTTPS`, MIME raster permitido `png`/`jpeg`/`webp`/`gif`, tamaño <= 256 KB y fallback seguro a `undefined`) y `getUserTimeEntries()` (`GET /api/v1/Times` con sanitización de errores); verificar mediante pruebas unitarias en `test/client/TargetprocessClient.test.ts` cubriendo descarga de avatar válido, rechazo de `svg+xml`/origen externo, consulta de `/api/v1/Times` y cero fugas de `access_token`.

## 3. Capa de Presentación: Sidebar (3 Tabs + Avatar + Hoja Compacta) y Tabla Completa en Editor (`src/views/`)

- [x] 3.1 Actualizar `src/views/sidebarHtmlBuilder.ts` y `src/views/TpSidebarWebviewProvider.ts` para mostrar 3 pestañas principales (`Árbol completo` | `Hoja de tiempos` | `Asignaciones`), renderizar el avatar circular del usuario antes de `Bienvenid@ <Nombre>` con fallback automático a `Vector.svg` (CSP `img-src ... data:`, cero atributos `style=""` inline), e implementar la vista compacta fija de `Hoja de tiempos` (navegación `< Anterior` / `Hoy` / `Siguiente >`, filtros `Tasks`/`User Stories`/`Bugs`, tira de totales diarios, tarjetas semanales y botón `Abrir tabla completa`); verificar actualizando `test/views/sidebarHtmlBuilder.test.ts` y `test/views/TpSidebarWebviewProvider.test.ts`.
- [x] 3.2 Implementar `src/views/timesheetHtmlBuilder.ts` y `src/views/TpTimesheetWebviewPanel.ts` para renderizar la tabla semanal completa de 7 días (`Proyecto`, `Tipo`, `Actividad`, `Estado`, `Lun..Dom`, `Total`, `Restante` y fila de totales diarios) en el área del editor con CSP estricta con `nonce`, color de acento del tema, navegación semanal y apertura de detalle al hacer clic en una actividad; verificar con pruebas unitarias en `test/views/timesheetHtmlBuilder.test.ts` y `test/views/TpTimesheetWebviewPanel.test.ts`.

## 4. Integración y Verificación Integral (`src/extension.ts`)

- [x] 4.1 Conectar `TpTimesheetWebviewPanel` en `src/extension.ts` con `TpSidebarWebviewProvider` y `TpDetailWebviewPanel` (limpiando también al cerrar sesión), y ejecutar `npm run typecheck`, `npm run compile`, suite completa `npm test` y auditoría estática confirmando `0` mutaciones HTTP (`POST`/`PUT`/`PATCH`/`DELETE`), `0` imports de `vscode` en `src/domain/` y `src/client/`, y `0` atributos `style=""` inline bloqueables por CSP.

## Workflow follow-up

- Validar visualmente en Extension Development Host (`F5`): avatar circular del usuario junto a `Bienvenid@`, barra de 3 pestañas (`Árbol completo` | `Hoja de tiempos` | `Asignaciones`), navegación semanal y tabla completa de 7 días en el editor.
- Archivar el cambio (`openspec archive`) una vez validado.
