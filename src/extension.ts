import * as os from 'os';
import * as vscode from 'vscode';
import { SecretAuthService } from './auth/SecretAuthService';
import { FetchHttpTransport } from './client/HttpTransport';
import { SanitizedLogger, TargetprocessClient } from './client/TargetprocessClient';
import { TargetprocessUiWriteClient } from './client/TargetprocessUiWriteClient';
import { FetchUiWriteHttpTransport } from './client/UiWriteHttpTransport';
import { redactSensitiveData, sanitizeErrorMessage } from './domain/errorSanitizer';
import {
  buildMonthlyExportModel,
  getMonthDateRange,
  parseYearMonth
} from './domain/monthlyTimesheetExport';
import { validateApiKey, validateHttpsInstanceUrl } from './domain/urlValidator';
import { writeMonthlyTimesheetXlsx } from './export/xlsxReportWriter';
import { LocalHttpMcpBridge } from './mcp/LocalHttpMcpBridge';
import { McpServerRegistrar } from './mcp/McpServerRegistrar';
import {
  SkillsProvisioner,
  SkillsWorkflowMode,
  TargetIdeProfile
} from './skills/SkillsProvisioner';
import { TpDetailWebviewPanel } from './views/TpDetailWebviewPanel';
import { TpSidebarWebviewProvider } from './views/TpSidebarWebviewProvider';
import { TpStatusBarAndReminder } from './views/TpStatusBarAndReminder';
import { TpTimesheetWebviewPanel } from './views/TpTimesheetWebviewPanel';
import { TpWelcomeWebviewPanel } from './views/TpWelcomeWebviewPanel';

const CMD_CONFIGURE = 'tpExtension.configureConnection';
const CMD_SIGN_OUT = 'tpExtension.signOut';
const CMD_REFRESH = 'tpExtension.refreshActivities';
const CMD_TOGGLE_COLLAPSE = 'tpExtension.toggleCollapseTree';
const CMD_SHOW_LOGS = 'tpExtension.showLogs';
const CMD_INSTALL_SKILLS_MCP = 'tpExtension.installSkillsAndMcp';
const CMD_SHOW_WELCOME = 'tpExtension.showWelcome';
const CMD_OPEN_TIMESHEET = 'tpExtension.openTimesheet';
const CMD_OPEN_NOTIFICATIONS = 'tpExtension.openNotifications';
const CMD_FOCUS_TIMER = 'tpExtension.focusActiveTimer';

function createSanitizedLogger(outputChannel: vscode.OutputChannel): SanitizedLogger {
  const writeLine = (level: 'INFO' | 'ERROR', message: string): void => {
    const timestamp = new Date().toISOString();
    outputChannel.appendLine(`[${timestamp}] [${level}] ${redactSensitiveData(message)}`);
  };

  return {
    info: (message) => writeLine('INFO', message),
    error: (message) => writeLine('ERROR', message)
  };
}

export function activate(context: vscode.ExtensionContext): void {
  const outputChannel = vscode.window.createOutputChannel('Targetprocess SDD');
  const logger = createSanitizedLogger(outputChannel);

  const authService = new SecretAuthService(context.secrets, context.globalState);
  const httpTransport = new FetchHttpTransport();
  const client = new TargetprocessClient(httpTransport, { logger });
  // Transporte/cliente de escritura manual EXCLUSIVO para paneles Webview (nunca inyectado en MCP)
  const uiWriteClient = new TargetprocessUiWriteClient(new FetchUiWriteHttpTransport(), logger);
  const mcpRegistrar = new McpServerRegistrar(context.extensionPath, authService, logger);
  mcpRegistrar.register();
  const localMcpBridge = new LocalHttpMcpBridge(authService, client, { logger });
  void localMcpBridge
    .start()
    .then(() => localMcpBridge.syncAntigravityMcpConfig())
    .catch((error) => {
      logger.error(`No se pudo iniciar el puente MCP local: ${sanitizeErrorMessage(error)}`);
    });
  const skillsProvisioner = new SkillsProvisioner(context.extensionPath);

  // Auto-provisioning silencioso e idempotente de las 5 Skills /tp-* al activar la extensión
  const primaryWorkspaceFolder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (primaryWorkspaceFolder) {
    void skillsProvisioner
      .syncToDirectory(primaryWorkspaceFolder)
      .then((res) => {
        if (res.written.length > 0) {
          logger.info(
            `Skills /tp-* sincronizadas en workspace: ${res.written.join(', ')}.`
          );
        }
      })
      .catch((error) => {
        logger.error(`Error al sincronizar Skills /tp-*: ${sanitizeErrorMessage(error)}`);
      });
  }

  const installSkillsAndMcp = async (): Promise<void> => {
    const idePick = await vscode.window.showQuickPick(
      [
        {
          label: '$(sparkle) Antigravity IDE',
          description: 'Configura MCP local (~/.gemini/config/mcp_config.json) y .agents/skills/',
          ide: 'antigravity' as TargetIdeProfile
        },
        {
          label: '$(github) VS Code + GitHub Copilot',
          description: 'Genera .vscode/mcp.json y .github/copilot-instructions.md',
          ide: 'vscode-copilot' as TargetIdeProfile
        },
        {
          label: '$(code) Cursor',
          description: 'Genera .cursor/mcp.json y .cursor/rules/targetprocess-readonly.mdc',
          ide: 'cursor' as TargetIdeProfile
        },
        {
          label: '$(terminal) Claude Code / Claude Desktop',
          description: 'Genera .mcp.json y CLAUDE.md',
          ide: 'claude-code' as TargetIdeProfile
        },
        {
          label: '$(rocket) Windsurf',
          description: 'Genera .windsurf/mcp.json y .windsurfrules',
          ide: 'windsurf' as TargetIdeProfile
        }
      ],
      {
        title: 'Instalar MCP Read-Only y Skills — Paso 1/2',
        placeHolder: 'Selecciona el IDE o agente donde deseas instalarlos'
      }
    );
    if (!idePick) {
      return;
    }

    const modePick = await vscode.window.showQuickPick(
      [
        {
          label: '$(checklist) OpenSpec (5 Skills /tp-*)',
          description: 'Instala /tp-analiza, /tp-spec, /tp-audita, /tp-drift y /tp-resumen',
          mode: 'openspec' as SkillsWorkflowMode
        },
        {
          label: '$(file-text) Estándar sin OpenSpec (Reglas portables)',
          description: 'Instala instrucciones ligeras de consulta Read-Only sin depender de OpenSpec',
          mode: 'generic' as SkillsWorkflowMode
        }
      ],
      {
        title: 'Instalar MCP Read-Only y Skills — Paso 2/2',
        placeHolder: 'Selecciona la modalidad de flujo'
      }
    );
    if (!modePick) {
      return;
    }

    const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    const targetDir = workspaceRoot ?? os.homedir();
    try {
      const bridgeUrl = await localMcpBridge.start();
      if (idePick.ide === 'antigravity') {
        await localMcpBridge.syncAntigravityMcpConfig();
      }
      const result = await skillsProvisioner.installForIde(
        targetDir,
        idePick.ide,
        modePick.mode,
        bridgeUrl
      );
      mcpRegistrar.notifyCredentialsChanged();
      logger.info(
        `Instalación Multi-IDE (${result.ide}, ${result.mode}): ${result.filesWritten.length} archivos listos.`
      );
      void vscode.window.showInformationMessage(
        `MCP Read-Only y configuración para ${idePick.label.replace(/\$\([^)]+\)\s*/, '')} listos (${result.filesWritten.length} archivos, cero tokens en disco).`
      );
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error);
      logger.error(`Error al instalar/actualizar Skills y MCP: ${sanitized}`);
      void vscode.window.showErrorMessage(`No se pudieron instalar las Skills /tp-*: ${sanitized}`);
    }
  };
  const detailPanel = new TpDetailWebviewPanel({
    authService,
    client,
    uiWriteClient,
    onEntityMutated: async () => {
      await sidebarProvider.refresh();
    },
    onStartTaskTimer: async (input) => {
      await sidebarProvider.startTimerForTask(input);
    },
    logger
  });
  let statusBarAndReminder: TpStatusBarAndReminder;
  const timesheetPanel = new TpTimesheetWebviewPanel({
    authService,
    client,
    uiWriteClient,
    onSelectActivity: async (kind, id) => {
      await detailPanel.showActivity(kind, id);
    },
    onTimeEntryCreated: async () => {
      await sidebarProvider.refresh();
      await statusBarAndReminder.refresh();
    },
    logger
  });

  const showLogs = (): void => {
    outputChannel.show(true);
  };

  let sidebarProvider: TpSidebarWebviewProvider;

  const configureConnection = async (): Promise<void> => {
    const currentUrl = authService.getInstanceUrl();
    const rawUrl = await vscode.window.showInputBox({
      title: 'TP: Configurar Conexión (Paso 1/2)',
      prompt: 'Ingresa la URL HTTPS de tu instancia de Targetprocess',
      value: currentUrl,
      placeHolder: 'https://ptxit.tpondemand.com',
      ignoreFocusOut: true,
      validateInput: (value) => {
        try {
          validateHttpsInstanceUrl(value);
          return undefined;
        } catch (error) {
          return sanitizeErrorMessage(error);
        }
      }
    });

    if (rawUrl === undefined) {
      return;
    }

    const rawApiKey = await vscode.window.showInputBox({
      title: 'TP: Configurar Conexión (Paso 2/2)',
      prompt: 'Ingresa tu API Key (Access Token) de Targetprocess',
      password: true,
      ignoreFocusOut: true,
      validateInput: (value) => {
        try {
          validateApiKey(value);
          return undefined;
        } catch (error) {
          return sanitizeErrorMessage(error);
        }
      }
    });

    if (rawApiKey === undefined) {
      return;
    }

    try {
      const normalizedUrl = validateHttpsInstanceUrl(rawUrl);
      const normalizedApiKey = validateApiKey(rawApiKey);

      const user = await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: 'Validando credenciales contra Targetprocess...',
          cancellable: false
        },
        async () => client.validateConnection(normalizedUrl, normalizedApiKey)
      );

      await authService.saveCredentials(normalizedUrl, normalizedApiKey);
      mcpRegistrar.notifyCredentialsChanged();
      await localMcpBridge
        .start()
        .then(() => localMcpBridge.syncAntigravityMcpConfig())
        .catch((mcpErr) => {
          logger.error(`Error al sincronizar MCP tras login: ${sanitizeErrorMessage(mcpErr)}`);
        });
      logger.info(`Conexión validada y guardada para usuario #${user.id}.`);
      void vscode.window.showInformationMessage(
        `Conexión exitosa con Targetprocess. Bienvenid@, ${user.fullName}.`
      );
      await sidebarProvider.refresh();
      await statusBarAndReminder.refresh();
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error, [rawApiKey]);
      logger.error(`Fallo al validar conexión: ${sanitized}`);
      void vscode.window.showErrorMessage(
        `No se pudo validar la conexión con Targetprocess: ${sanitized}`
      );
    }
  };

  const signOut = async (): Promise<void> => {
    const existed = await authService.clearCredentials();
    mcpRegistrar.notifyCredentialsChanged();
    detailPanel.close();
    timesheetPanel.close();
    sidebarProvider.reset();
    await statusBarAndReminder.refresh();

    if (existed) {
      logger.info('Credenciales eliminadas de SecretStorage.');
      void vscode.window.showInformationMessage(
        'Sesión cerrada y API Key eliminado de forma segura.'
      );
    } else {
      void vscode.window.showInformationMessage('No había una sesión activa de Targetprocess.');
    }
  };

  const verifyAndRepairMcp = async (): Promise<void> => {
    try {
      await localMcpBridge.start();
      const updated = await localMcpBridge.syncAntigravityMcpConfig();
      const health = await localMcpBridge.checkHealth();
      if (health.healthy && health.url) {
        const modeLabel =
          health.role === 'shared' ? 'compartido con otra ventana del IDE' : 'activo en esta ventana';
        const syncNote = updated
          ? ' Configuración ~/.gemini/config/mcp_config.json reparada.'
          : ' Configuración ~/.gemini/config/mcp_config.json al día.';
        void vscode.window.showInformationMessage(
          `MCP targetprocess-readonly saludable en ${health.url} (${modeLabel}).${syncNote} Si ya tenías un chat abierto en Antigravity, usa "… → MCP Servers → Refresh".`
        );
      } else {
        void vscode.window.showWarningMessage(
          'El puente MCP local no respondió /health. Revisa Output → Targetprocess SDD o recarga la ventana.'
        );
      }
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error);
      logger.error(`Error al verificar/reparar MCP local: ${sanitized}`);
      void vscode.window.showErrorMessage(`No se pudo reparar el puente MCP local: ${sanitized}`);
    }
  };

  const openSettingsMenu = async (): Promise<void> => {
    const choice = await vscode.window.showQuickPick(
      [
        {
          label: '$(plug) Configurar conexión',
          description: 'Cambiar URL HTTPS o API Key de Targetprocess',
          action: 'configure' as const
        },
        {
          label: '$(extensions) Instalar / Actualizar Skills y MCP',
          description: 'Sincroniza las 5 Skills /tp-* y refresca el servidor MCP Read-Only',
          action: 'installSkills' as const
        },
        {
          label: '$(pulse) Verificar / Reparar servidor MCP (Read-Only)',
          description: 'Comprueba http://127.0.0.1:48731/health y repara mcp_config.json',
          action: 'repairMcp' as const
        },
        {
          label: '$(book) Mostrar Pantalla de Bienvenida',
          description: 'Tour interactivo de capacidades y créditos',
          action: 'welcome' as const
        },
        {
          label: '$(output) Ver logs de diagnóstico',
          description: 'Abrir Output → Targetprocess SDD (sanitizado)',
          action: 'logs' as const
        },
        {
          label: '$(sign-out) Cerrar sesión / Eliminar API Key',
          description: 'Eliminar credenciales de SecretStorage',
          action: 'signOut' as const
        }
      ],
      {
        title: 'Target Process All In One — Opciones',
        placeHolder: 'Selecciona una acción'
      }
    );

    if (!choice) {
      return;
    }
    if (choice.action === 'configure') {
      await configureConnection();
    } else if (choice.action === 'installSkills') {
      await installSkillsAndMcp();
    } else if (choice.action === 'repairMcp') {
      await verifyAndRepairMcp();
    } else if (choice.action === 'welcome') {
      welcomePanel.show();
    } else if (choice.action === 'logs') {
      showLogs();
    } else if (choice.action === 'signOut') {
      await signOut();
    }
  };

  const exportMonthlyTimesheet = async (yearMonth: string): Promise<void> => {
    const parsed = parseYearMonth(yearMonth);
    if (!parsed) {
      void vscode.window.showWarningMessage('Selecciona un mes válido para exportar.');
      return;
    }

    const credentials = await authService.getCredentials();
    if (!credentials) {
      void vscode.window.showWarningMessage(
        'No hay credenciales configuradas para exportar la Hoja de tiempos.'
      );
      return;
    }

    const range = getMonthDateRange(parsed.year, parsed.month);
    try {
      const model = await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: `Consultando actividades con tiempo registrado en ${range.monthNameTitle} ${range.year}...`,
          cancellable: false
        },
        async () => {
          const user = await client.validateConnection(credentials.instanceUrl, credentials.apiKey);
          const entries = await client.getMonthlyTimeEntriesWithParents(
            credentials.instanceUrl,
            credentials.apiKey,
            user.id,
            range.startIso,
            range.endIso
          );
          return buildMonthlyExportModel({
            year: parsed.year,
            month: parsed.month,
            collaboratorName: user.fullName,
            timeEntries: entries
          });
        }
      );

      if (model.rows.length === 0) {
        void vscode.window.showInformationMessage(
          `No hay actividades con horas registradas en ${range.monthNameTitle} ${range.year}.`
        );
        return;
      }

      const defaultFileName = `HojaDeTiempos_${range.monthNameTitle}_${range.year}.xlsx`;
      const saveUri = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.file(defaultFileName),
        filters: { 'Excel (*.xlsx)': ['xlsx'] },
        saveLabel: 'Guardar reporte mensual'
      });
      if (!saveUri) {
        return;
      }

      const bytes = await writeMonthlyTimesheetXlsx(model);
      await vscode.workspace.fs.writeFile(saveUri, bytes);
      logger.info(
        `Reporte mensual exportado (${range.monthNameTitle} ${range.year}, ${model.rows.length} actividades, ${model.summary.totalHours}h).`
      );
      void vscode.window.showInformationMessage(
        `Reporte mensual guardado correctamente (${model.rows.length} actividades, ${model.summary.totalHours}h).`
      );
    } catch (error) {
      const sanitized = sanitizeErrorMessage(error, [credentials.apiKey]);
      logger.error(`Error al exportar reporte mensual: ${sanitized}`);
      void vscode.window.showErrorMessage(`No se pudo exportar el reporte mensual: ${sanitized}`);
    }
  };

  sidebarProvider = new TpSidebarWebviewProvider({
    authService,
    client,
    uiWriteClient,
    globalState: context.globalState,
    getLatestLoggedDateIso: () => statusBarAndReminder?.getLatestLoggedDateIso() ?? null,
    onRequestConfigure: configureConnection,
    onOpenSettingsMenu: openSettingsMenu,
    onSelectActivity: async (kind, id) => {
      await detailPanel.showActivity(kind, id);
    },
    onSelectTestCase: async (id) => {
      await detailPanel.showTestCase(id);
    },
    onUnreadCountChanged: (count) => {
      statusBarAndReminder?.setUnreadNotificationsCount(count);
    },
    onActiveTimerChanged: (timer) => {
      statusBarAndReminder?.setActiveTimer(timer);
    },
    onTimerTimeSaved: async () => {
      await statusBarAndReminder.refresh();
    },
    onOpenFullTimesheet: async (weekStartIso, enabledKinds) => {
      await timesheetPanel.open(weekStartIso, enabledKinds);
    },
    onExportMonthlyTimesheet: exportMonthlyTimesheet,
    logger
  });

  const extensionVersion =
    typeof context.extension?.packageJSON?.version === 'string'
      ? context.extension.packageJSON.version
      : '0.1.0';

  const openTimesheet = async (): Promise<void> => {
    await timesheetPanel.open();
  };

  const welcomePanel = new TpWelcomeWebviewPanel({
    globalState: context.globalState,
    version: extensionVersion,
    onConfigureConnection: configureConnection,
    onOpenTimesheet: openTimesheet,
    onInstallSkillsAndMcp: installSkillsAndMcp
  });

  statusBarAndReminder = new TpStatusBarAndReminder({
    authService,
    client,
    globalState: context.globalState,
    openTimesheetCommand: CMD_OPEN_TIMESHEET,
    openNotificationsCommand: CMD_OPEN_NOTIFICATIONS,
    focusTimerCommand: CMD_FOCUS_TIMER,
    onOpenTimesheet: openTimesheet,
    logger
  });
  statusBarAndReminder.setActiveTimer(sidebarProvider.getActiveTimer());

  const openNotifications = async (): Promise<void> => {
    await vscode.commands.executeCommand('workbench.view.extension.targetprocess-sdd');
    await sidebarProvider.openNotificationsTab();
  };

  const focusActiveTimer = async (): Promise<void> => {
    await vscode.commands.executeCommand('workbench.view.extension.targetprocess-sdd');
  };

  const refreshActivities = async (): Promise<void> => {
    const hasCredentials = await authService.hasCredentials();
    if (!hasCredentials) {
      const selection = await vscode.window.showWarningMessage(
        'No hay credenciales configuradas para Targetprocess.',
        'Configurar Conexión'
      );
      if (selection === 'Configurar Conexión') {
        await configureConnection();
      }
      return;
    }
    await sidebarProvider.refresh();
    await statusBarAndReminder.refresh();
  };

  const toggleCollapseTree = (): void => {
    sidebarProvider.toggleCollapseTree();
  };

  const showWelcome = (): void => {
    welcomePanel.show();
  };

  const timerSyncInterval = setInterval(() => {
    sidebarProvider.syncActiveTimerFromGlobalState();
  }, 3_000);
  timerSyncInterval.unref?.();

  context.subscriptions.push(
    outputChannel,
    mcpRegistrar,
    localMcpBridge,
    detailPanel,
    timesheetPanel,
    welcomePanel,
    statusBarAndReminder,
    { dispose: () => clearInterval(timerSyncInterval) },
    vscode.window.onDidChangeWindowState((windowState) => {
      if (windowState.focused) {
        sidebarProvider.syncActiveTimerFromGlobalState();
      }
    }),
    vscode.window.registerWebviewViewProvider(
      TpSidebarWebviewProvider.viewType,
      sidebarProvider,
      { webviewOptions: { retainContextWhenHidden: true } }
    ),
    vscode.commands.registerCommand(CMD_CONFIGURE, configureConnection),
    vscode.commands.registerCommand(CMD_SIGN_OUT, signOut),
    vscode.commands.registerCommand(CMD_REFRESH, refreshActivities),
    vscode.commands.registerCommand(CMD_TOGGLE_COLLAPSE, toggleCollapseTree),
    vscode.commands.registerCommand(CMD_SHOW_LOGS, showLogs),
    vscode.commands.registerCommand(CMD_INSTALL_SKILLS_MCP, installSkillsAndMcp),
    vscode.commands.registerCommand(CMD_SHOW_WELCOME, showWelcome),
    vscode.commands.registerCommand(CMD_OPEN_TIMESHEET, openTimesheet),
    vscode.commands.registerCommand(CMD_OPEN_NOTIFICATIONS, openNotifications),
    vscode.commands.registerCommand(CMD_FOCUS_TIMER, focusActiveTimer)
  );

  // Arranque no bloqueante: pantalla de bienvenida en nueva versión + Status Bar + precarga de notificaciones
  void welcomePanel.showIfNewVersion();
  void statusBarAndReminder.refresh().then(() => {
    statusBarAndReminder.startDailyTimer();
    void statusBarAndReminder.evaluateReminder();
    void sidebarProvider.preloadNotificationsInBackground();
  });
}

export function deactivate(): void {
  // Los recursos registrados en context.subscriptions se liberan automáticamente.
}
