# Design: Conexión Segura a Targetprocess y Vista de Árbol (Solo Lectura)

## Context

Este es un proyecto greenfield de extensión para VS Code / Antigravity IDE en TypeScript (`strict: true`). Para la motivación y el alcance funcional, véase `proposal.md` (secciones *Why* y *What Changes*), y para los contratos observables de comportamiento y seguridad, véanse `specs/tp-auth-connection/spec.md` y `specs/tp-work-hierarchy-tree/spec.md`.

El diseño debe garantizar:
1. Separación limpia entre modelos de dominio, gestión de secretos, cliente HTTP y vista de VS Code.
2. Cero dependencias de `vscode` en el dominio y el cliente HTTP para habilitar pruebas unitarias rápidas y deterministas.
3. Seguridad por defecto en almacenamiento de secretos, validación `HTTPS`, sanitización de errores y restricción de solo lectura (`GET`).

## Goals / Non-Goals

**Goals:**
- Establecer una arquitectura modular y extensible en TypeScript que soporte futuras fases SDD sin acoplar la lógica de Targetprocess a la API de VS Code.
- Definir contratos de interfaz claros entre `SecretAuthService`, `TargetprocessClient`, `HierarchyBuilder` y `TargetprocessTreeDataProvider`.
- Garantizar mediante diseño e invariantes de código que el `API_KEY` nunca salga de `vscode.SecretStorage` hacia otros almacenes, logs o mensajes de error.
- Construir un árbol resiliente `Proyecto > Feature > User Story > Tasks / Bugs` a partir de las respuestas de Targetprocess REST API v1.

**Non-Goals:**
- Implementar clientes HTTP de escritura (`POST`/`PUT`/`PATCH`/`DELETE`) o capa de caché persistente en disco.
- Implementar comandos o vistas de generación de artefactos SDD (reservado para specs posteriores).
- Soportar múltiples perfiles o cuentas activas simultáneas.

## Arquitectura por Capas y Contratos

```text
src/
├── domain/
│   ├── models.ts             # TpUser, TpEntityType, TpWorkItem, TpTreeNode, TpConnectionConfig
│   ├── errors.ts             # TpDomainError, TpAuthError, TpValidationError, TpNetworkError
│   ├── urlValidator.ts       # validateHttpsInstanceUrl()
│   ├── errorSanitizer.ts     # sanitizeErrorMessage(), redactSensitiveData()
│   └── hierarchyBuilder.ts   # buildWorkHierarchy() (función pura)
├── auth/
│   └── SecretAuthService.ts  # Wrapper de vscode.SecretStorage + URL en globalState
├── client/
│   ├── HttpTransport.ts      # Interfaz inyectable para GET HTTP (implementación por defecto: fetch)
│   └── TargetprocessClient.ts# Cliente REST v1 solo lectura (GET) + mapeo DTO -> dominio
├── views/
│   ├── TpTreeItem.ts         # Representación visual vscode.TreeItem (ID, título, estado, horas/progreso)
│   └── TargetprocessTreeDataProvider.ts # TreeDataProvider + estados vacío/error/no configurado
└── extension.ts              # Composition root: DI, registro de comandos, TreeView y setContext
```

### Contratos de Interfaz Principales

1. **Modelos de Dominio (`src/domain/models.ts`)**:
   - `TpUser`: `{ id: number; fullName: string; login?: string; email?: string }`
   - `TpEntityKind`: `'Project' | 'Feature' | 'UserStory' | 'Task' | 'Bug' | 'Group'`
   - `TpProgressInfo`: `{ progressPercent?: number; timeSpentHours?: number; timeRemainHours?: number; effortHours?: number }`
   - `TpWorkNode`: `{ kind: TpEntityKind; id?: number; title: string; state?: string; progress?: TpProgressInfo; children: TpWorkNode[] }`
   - `TpCredentials`: `{ instanceUrl: string; apiKey: string }`

2. **`SecretAuthService` (`src/auth/SecretAuthService.ts`)**:
   - Único módulo con acceso a `context.secrets` (`vscode.SecretStorage`).
   - Clave de secreto: `'targetprocess.apiKey'`.
   - Clave de URL no sensible en `context.globalState`: `'targetprocess.instanceUrl'` (por defecto `'https://ptxit.tpondemand.com'`).
   - Métodos:
     - `getInstanceUrl(): string`
     - `getApiKey(): Promise<string | undefined>`
     - `getCredentials(): Promise<TpCredentials | undefined>`
     - `saveCredentials(instanceUrl: string, apiKey: string): Promise<void>` (valida URL HTTPS antes de persistir)
     - `clearCredentials(): Promise<void>` (elimina el secreto de `context.secrets`)
     - `hasCredentials(): Promise<boolean>`

3. **`TargetprocessClient` (`src/client/TargetprocessClient.ts`)**:
   - Sin importaciones de `vscode`. Recibe `HttpTransport` inyectable.
   - Solo expone operaciones de lectura (`GET`):
     - `validateConnection(instanceUrl: string, apiKey: string): Promise<TpUser>` → `GET /api/v1/Users/loggeduser`
     - `getAssignedWorkItems(instanceUrl: string, apiKey: string, userId: number): Promise<TpRawAssignedData>` → consultas `GET` filtradas por asignación al `userId`.
   - Todas las excepciones de transporte o códigos HTTP no-2xx se capturan, se clasifican (`TpAuthError` para `401`/`403`, `TpNetworkError` para red/timeout/5xx) y se pasan por `sanitizeErrorMessage()` antes de relanzarse.

4. **`TargetprocessTreeDataProvider` (`src/views/TargetprocessTreeDataProvider.ts`)**:
   - Implementa `vscode.TreeDataProvider<TpTreeItem>`.
   - Recibe `SecretAuthService`, `TargetprocessClient` y un logger sanitizado opcional (sin acceso directo a `context.secrets` ni a `fetch`).
   - Gestiona estado en memoria (`idle | unconfigured | loading | ready | empty | error`), actualiza contextos de VS Code (`tpExtension.isAuthenticated`, `tpExtension.hasError`, `tpExtension.isEmpty`) para habilitar `viewsWelcome` declarativos en `package.json`, y expone `refresh(): Promise<void>` y `reset(): void`.

## Decisions

### Decision 1: Almacenamiento del `API_KEY` en `vscode.SecretStorage` y URL en `globalState`
- **Decisión**: Persistir el `API_KEY` exclusivamente en `context.secrets` (`vscode.SecretStorage`) y la URL base de instancia (dato público/no sensible) en `context.globalState`, con default `https://ptxit.tpondemand.com`.
- **Alternativas consideradas**:
  - *Guardar ambos en `settings.json`*: Descartado porque `settings.json` se guarda en texto plano y suele sincronizarse o versionarse, violando la regla de seguridad obligatoria.
  - *Guardar la URL también en `SecretStorage`*: Válido, pero innecesario al no ser un secreto y dificulta ofrecerla como valor prellenado síncrono al reconfigurar; mantenerla en `globalState` (nunca junto al token) mantiene la frontera clara y auditable.

### Decision 2: Transporte HTTP nativo (`fetch`) detrás de interfaz `HttpTransport` de solo lectura
- **Decisión**: Utilizar `fetch` nativo de Node.js (disponible en el runtime de VS Code / Electron moderno) envuelto en una interfaz `HttpTransport` que únicamente expone `get(url: string, options?: { timeoutMs?: number; headers?: Record<string, string> })`.
- **Alternativas consideradas**:
  - *Agregar `axios` o `node-fetch`*: Descartado para evitar dependencias de terceros innecesarias, reducir superficie de ataque y evitar objetos de error complejos (`AxiosError.config`) que suelen serializar URLs y cabeceras con credenciales.
- **Beneficio de seguridad**: La propia firma de `HttpTransport` hace estructuralmente imposible emitir `POST`/`PUT`/`PATCH`/`DELETE` en Spec 01.

### Decision 3: Autenticación contra Targetprocess REST API v1 y sanitización defensiva
- **Decisión**: Enviar el Access Token de Targetprocess mediante el parámetro estándar `access_token` de Targetprocess REST API v1 (con `format=json`), centralizando la construcción de la URL dentro de `TargetprocessClient` y aplicando `redactSensitiveData(text, knownToken?)` a cualquier error, stack trace o mensaje de diagnóstico antes de propagarlo.
- **Alternativas consideradas**:
  - *Basic Auth (`username:password`)*: Descartado porque el requisito especifica explícitamente Access Token (`API_KEY`), que en Targetprocess API v1 se autentica con `access_token`.
- **Mecanismo de sanitización**:
  - Redacta mediante expresiones regulares cualquier ocurrencia de `access_token=[^&\s"']+`, cabeceras `Authorization:\s*[^\r\n]+`, `token=[^&\s"']+` y coincidencias exactas del `apiKey` activo, sustituyéndolas por `[REDACTED]`.
  - El `OutputChannel` de diagnóstico solo registra ruta lógica sin query string (ej. `GET /api/v1/Users/loggeduser -> 200`), nunca la URL completa ni cabeceras.

### Decision 4: Estrategia de consulta y ensamblaje de jerarquía en `HierarchyBuilder`
- **Decisión**: Consultar en paralelo vía `GET` las entidades asignadas al `loggedUser.id` (`Features`, `UserStories`, `Tasks`, `Bugs`) usando Targetprocess REST API v1 con filtro `where=(Assignments.GeneralUser.Id eq <userId>)`, `format=json`, `take=200` (con soporte de paginación `Next` si existe) e `include` explícito de sus ancestros inmediatos (`Project`, `Feature`, `UserStory`, `EntityState`, `Progress`, `TimeSpent`, `TimeRemain`, `Effort`). Luego ensamblar el árbol en una función pura `buildWorkHierarchy()` en `src/domain/hierarchyBuilder.ts`.
- **Alternativas consideradas**:
  - *Consultar `/api/v1/Assignables` únicamente*: Aunque `Assignables` devuelve todos los tipos mezclados, no siempre incluye de forma uniforme la relación `UserStory` de las `Tasks` ni `Feature` de las `UserStories` en una sola proyección; consultar los 4 tipos concretos en paralelo (4 `GET` ligeros con `include` acotado) garantiza tipado exacto y relaciones padre completas.
  - *Cargar todos los proyectos y filtrar en cliente*: Descartado por rendimiento y exceso de datos transferidos.
- **Resiliencia ante jerarquías parciales**:
  - Si una `UserStory` no tiene `Feature`, se agrupa bajo un nodo virtual `Sin Feature` dentro de su `Project`.
  - Si una `Task` o `Bug` no tiene `UserStory`, se agrupa bajo `Sin User Story` dentro de su `Feature` (o bajo `Sin Feature > Sin User Story` dentro de su `Project`).
  - Se deduplican ancestros por `id` de Targetprocess y se ordenan los nodos de forma determinista (por ID o título).

### Decision 5: Estados de UI nativos con `viewsWelcome` y `setContext`
- **Decisión**: Declarar vistas de bienvenida (`viewsWelcome` en `package.json`) controladas por claves de contexto (`tpExtension.isAuthenticated`, `tpExtension.isEmpty`, `tpExtension.hasError`) junto con una vista de árbol que dispara un aviso inicial o muestra el botón `Configurar Conexión` al abrirse sin credenciales.
- **Alternativas consideradas**:
  - *Renderizar nodos ficticios del árbol para todos los estados*: Menos idiomático en VS Code y dificulta botones primarios de acción; `viewsWelcome` permite botones nativos de VS Code (`[Configurar Conexión](command:tpExtension.configureConnection)`) y se complementa con nodos de estado de error si se requiere mostrar detalle sanitizado.

### Decision 6: Validación de URL HTTPS estricta
- **Decisión**: `validateHttpsInstanceUrl(rawUrl: string)` en `src/domain/urlValidator.ts` usa `new URL(trimmed)` y verifica:
  - `parsed.protocol === 'https:'` (rechaza `http:`, `javascript:`, `file:`, etc.).
  - `parsed.hostname` no vacío y sin credenciales embebidas (`!parsed.username && !parsed.password`).
  - Sin query string ni fragmento (`!parsed.search && !parsed.hash`).
  - Normaliza eliminando barras finales (`/`).

## Risks / Trade-offs

- **[Parámetro `access_token` en URL podría quedar expuesto en excepciones de red de Node.js]** → Mitigación: Nunca pasar URLs con query params a logs; toda excepción de `fetch` se atrapa en `TargetprocessClient` y pasa obligatoriamente por `sanitizeErrorMessage(err, apiKey)` que reemplaza cualquier `access_token=...` y el token literal por `[REDACTED]`. Pruebas unitarias dedicadas verifican que el token nunca aparece en mensajes de error ni logs.
- **[Diferencias en el esquema de campos de progreso/horas entre proyectos de Targetprocess]** → Mitigación: Tratar `Progress`, `TimeSpent`, `TimeRemain` y `Effort` como campos opcionales en el mapeo DTO → dominio y formatear en `TpTreeItem` únicamente los valores numéricos finitos presentes, evitando `NaN` o `undefined`.
- **[Volumen alto de entidades asignadas que supere `take=200`]** → Mitigación: Implementar seguimiento acotado de paginación `Next` (con límite de páginas de seguridad, ej. máx. 5 páginas por tipo) en `TargetprocessClient` para evitar truncamiento silencioso y bucles infinitos.
- **[Primera apertura de la vista sin credenciales: abrir `InputBox` automáticamente vs. `viewsWelcome`]** → Mitigación: Al abrir la vista por primera vez sin credenciales se muestra `viewsWelcome` en español con botón directo a `TP: Configurar Conexión` y, opcionalmente en la primera resolución de la vista de la sesión, se ofrece el flujo de configuración sin entrar en bucles si el usuario cancela.
