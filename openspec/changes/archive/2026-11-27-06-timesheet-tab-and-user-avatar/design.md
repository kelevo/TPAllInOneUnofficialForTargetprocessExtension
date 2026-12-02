# Design: Pestaña Hoja de Tiempos (Time Sheet Semanal) y Avatar de Perfil

## Context

Este cambio extiende el Sidebar `Target Process All In One` (`TpSidebarWebviewProvider` + `sidebarHtmlBuilder.ts`) y `TargetprocessClient` con dos nuevas capacidades 100% de solo lectura (`GET`):
1. Pestaña **`Hoja de tiempos`** entre `Árbol completo` y `Asignaciones`, con vista compacta en el Sidebar y tabla completa semanal (7 días) en el área del editor (`TpTimesheetWebviewPanel`).
2. Carga segura del **avatar de perfil** del usuario autenticado desde Targetprocess con fallback automático al ícono `Vector.svg`.

Véase `proposal.md` y las delta specs `tp-weekly-timesheet` y `tp-sidebar-all-in-one-ui` para el alcance y requisitos observables.

## Goals / Non-Goals

**Goals:**
- Mantener toda la lógica de cálculo de semanas (Lunes–Domingo), agrupación de horas diarias, totales por fila/día y filtrado por tipo en un módulo puro `src/domain/timesheetBuilder.ts` sin dependencias de `vscode`.
- Obtener el avatar del usuario de forma segura en el Extension Host (`HttpTransport.getBinary`) sin enviar jamás `access_token` al Webview y rechazando tipos MIME no raster (`svg+xml`, `text/html`).
- Soportar navegación semanal (`< Anterior`, `Semana actual`, `Siguiente >`), filtros por tipo (`Tasks`, `User Stories`, `Bugs`) y apertura de tabla completa en el editor + apertura de detalle al hacer clic en cualquier actividad.

**Non-Goals:**
- Escritura de horas (`POST /api/v1/Times`) o edición de celdas.
- Consulta de tiempos de otros usuarios.

## Arquitectura por Capas y Contratos

```text
src/
├── domain/
│   ├── models.ts                  # [ACTUALIZADO] TpUser + avatarUri?, avatarDataUri?
│   └── timesheetBuilder.ts        # [NUEVO] getWeekRange(), shiftWeek(), buildWeeklyTimesheet() (puro, sin vscode)
├── client/
│   ├── HttpTransport.ts           # [ACTUALIZADO] + getBinary(url, options): Promise<HttpBinaryResponse> (GET only)
│   └── TargetprocessClient.ts     # [ACTUALIZADO] validateConnection incluye AvatarUri; + getUserAvatarDataUri(), + getUserTimeEntries()
├── views/
│   ├── sidebarHtmlBuilder.ts      # [ACTUALIZADO] 3 tabs principales + avatar circular con fallback + vista compacta Hoja de tiempos
│   ├── TpSidebarWebviewProvider.ts# [ACTUALIZADO] mainTab: 'TREE' | 'TIMESHEET' | 'VIEWS' + carga perezosa de semana + avatar
│   ├── timesheetHtmlBuilder.ts    # [NUEVO] Tabla semanal completa de 7 días (Lun..Dom) para el editor (CSP con nonce)
│   └── TpTimesheetWebviewPanel.ts # [NUEVO] Panel singleton de tabla semanal completa en el editor
└── extension.ts                   # [ACTUALIZADO] Inyecta TpTimesheetWebviewPanel y coordina navegación a detalle
```

### Contratos Clave

1. **Avatar Seguro en Extension Host**:
   - `validateConnection()` consulta `GET /api/v1/Users/loggeduser?format=json&include=[Id,FullName,FirstName,LastName,Login,Email,AvatarUri]` (y si `AvatarUri` no viene en la respuesta, intenta fallback `/avatar.ashx?UserId=<id>&size=64`).
   - `getUserAvatarDataUri(instanceUrl, apiKey, userId, avatarUri?)`:
     - Resuelve `avatarUri` contra `baseUrl` validando estrictamente `protocol === 'https:'` y `origin === new URL(baseUrl).origin` (previene SSRF o fuga del token a terceros!).
     - Adjunta `access_token` en el Extension Host y ejecuta `transport.getBinary(url, { timeoutMs: 8000 })`.
     - Valida `status === 200`, `contentType` en `['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']` y `data.byteLength > 0 && data.byteLength <= 262_144` (256 KB).
     - Retorna `data:${mime};base64,${Buffer.from(data).toString('base64')}`, o `undefined` en cualquier fallo (fallback silencioso a `Vector.svg` con log informativo sanitizado).

2. **Consulta de Tiempos (`GET /api/v1/Times`)**:
   - `getUserTimeEntries(instanceUrl, apiKey, userId, weekStartIso, weekEndIso)`:
     - Consulta `GET /api/v1/Times?format=json&take=200&where=(User.Id eq ${userId} and Date gte '${weekStartIso}' and Date lte '${weekEndIso}')&include=[Id,Spent,Remain,Date,Assignable[Id,Name,EntityType[Name],EntityState[Name],Project[Id,Name]],Description]`.
     - Mapea cada registro a `TpTimeEntry` (`id`, `dateIso` normalizada a `YYYY-MM-DD`, `spentHours`, `remainHours?`, `entityId`, `entityKind`, `entityName`, `entityState?`, `project?`).
   - En `buildWeeklyTimesheet(params)`:
     - Recibe `weekStartDate` (Lunes `YYYY-MM-DD`), `todayDate` (`YYYY-MM-DD`), `timeEntries: TpTimeEntry[]`, `assignedItems: TpActivityItem[]` (para mostrar también asignaciones activas con `0` horas en la semana, tal como Targetprocess Web!) y `enabledKinds: readonly ('Task' | 'UserStory' | 'Bug')[]`.
     - Genera los 7 días (`Lun`..`Dom`) con `dateKey` (`YYYY-MM-DD`), etiqueta (`23 Nov`), día corto (`Lun`), `isToday`, `isWeekend`.
     - Agrupa horas por `(entityKind, entityId)` y `dateKey`, calcula `rowTotalHours`, `remainHours`, `dailyTotals[0..6]`, `weeklyTotalHours` y `totalRemainHours`.
     - Ordena filas por Proyecto y luego alfabéticamente por título.

3. **CSP Actualizada para Avatar `data:`**:
   - En `sidebarHtmlBuilder.ts`: `img-src ${cspSource} https: data:;` (solo permite imágenes seguras; `script-src 'nonce-...'` y `style-src ... 'nonce-...'` siguen estrictos sin `style=""` inline).

## Risks / Trade-offs

- **[Ancho limitado del Sidebar para 7 columnas de días]** → Mitigación: En el Sidebar se muestra una tira compacta de totales diarios (`L M X J V S D`), el total semanal y tarjetas compactas con chips de días con horas; además se ofrece un botón prominente **`Abrir tabla completa`** que abre `TpTimesheetWebviewPanel` en el editor con la matriz completa de 7 columnas idéntica a Targetprocess Web.
- **[Diferencia de formato de filtro de fecha en `/api/v1/Times` entre zonas horarias]** → Mitigación: Usar fechas ISO `YYYY-MM-DD` (Lunes a Domingo + margen de 1 día en la consulta y filtrado exacto por `YYYY-MM-DD` en `timesheetBuilder.ts`) para evitar perder registros por desfase horario UTC/local.
- **[Avatares externos o `AvatarUri` sin permisos]** → Mitigación: Restringir la descarga del avatar exclusivamente al mismo origen `HTTPS` de la instancia de Targetprocess y degradar silenciosamente al ícono `Vector.svg` cuando falle o no sea imagen raster válida.
