import * as vscode from 'vscode';
import { createHerdrBridgeApi, type HerdrBridgeApi } from './api';
import {
  ArpSessionResolver,
  invokeArpActionForTerminal,
  isArpInstalled,
  linkTerminalToArpSession,
  openAcpChatInArp,
  syncArpContext,
  unlinkTerminalFromArpSession,
} from './commands/arpBridge';
import { sendEditorReferenceToTerminal } from './commands/editorRefs';
import { startNewAgent } from './commands/newAgent';
import {
  consumePendingSessionRestore,
  restoreSessionInNewWindow,
} from './commands/sessionRestore';
import { sendNativeTerminalSelection } from './commands/terminalSelection';
import { findHcBinary } from './hc/detector';
import type { HcTerminal, HerdrSpace } from './hc/types';
import { isLocalHerdrAcpTerminal } from './hub/acpTerminal';
import { initI18n, t } from './i18n';
import { HerdrHub } from './hub/herdrHub';
import { collectClearableIdle, isClearableIdleTerminal } from './hub/idleCleanup';
import {
  getEffectiveAgentState,
  SessionTransitionWatcher,
  type NotificationLevel,
} from './hub/sessionMonitor';
import { SettingsPanelController } from './settings/settingsPanel';
import { openSupportPanel, refreshSupportPanel } from './support/supportPanel';
import { TerminalManager } from './terminal/manager';
import { HERDR_WEBVIEW_VIEW_TYPE, TERMINAL_PANEL_VIEW_ID } from './terminal/terminalPanelView';
import { formatTerminalDisplayName, type TerminalLocation, type TerminalMode } from './terminal/types';
import { SidebarWebviewProvider } from './views/sidebarWebviewProvider';
import { HerdrStatusBar } from './views/statusBar';

function getConfiguredSocketPath(): string {
  return vscode.workspace.getConfiguration('herdrBridge').get<string>('socketPath', '').trim();
}

function getAutoStartConfig(): boolean {
  return vscode.workspace.getConfiguration('herdrBridge').get<boolean>('autoStartDaemon', true);
}

function getSessionBadge(hub: HerdrHub): vscode.ViewBadge | undefined {
  const summary = hub.getSessionSummary();
  if (summary.needsYou > 0) {
    return {
      value: summary.needsYou,
      tooltip: `${summary.needsYou} session(s) need attention`,
    };
  }
  if (summary.working > 0) {
    return {
      value: summary.working,
      tooltip: `${summary.working} session(s) working`,
    };
  }
  return undefined;
}

function resolveSpaceFromArg(hub: HerdrHub, arg: unknown): HerdrSpace | undefined {
  if (arg && typeof arg === 'object' && 'space' in arg) {
    return (arg as { space?: HerdrSpace }).space;
  }
  if (typeof arg === 'string' && arg) {
    return hub.getSpaces().find((s) => s.id === arg);
  }
  return undefined;
}

function resolveTerminalIdArg(arg: unknown): string | undefined {
  if (typeof arg === 'string' && arg) {
    return arg;
  }
  if (arg && typeof arg === 'object' && 'terminalId' in arg) {
    const id = arg.terminalId;
    if (typeof id === 'string' && id) {
      return id;
    }
  }
  if (arg && typeof arg === 'object' && 'terminal' in arg) {
    return (arg as { terminal?: HcTerminal }).terminal?.address;
  }
  return undefined;
}

function resolveLocationArg(arg: unknown): TerminalLocation | undefined {
  if (arg && typeof arg === 'object' && 'location' in arg) {
    const loc = arg.location;
    if (loc === 'panel' || loc === 'editorBeside') {
      return loc;
    }
  }
  return undefined;
}

function resolveTerminalFromArg(hub: HerdrHub, arg: unknown): HcTerminal | undefined {
  if (arg && typeof arg === 'object' && 'terminal' in arg) {
    return (arg as { terminal?: HcTerminal }).terminal;
  }
  const id = resolveTerminalIdArg(arg);
  return id ? hub.getTerminalById(id) : undefined;
}

export async function activate(context: vscode.ExtensionContext): Promise<HerdrBridgeApi> {
  initI18n();
  const hub = new HerdrHub(getConfiguredSocketPath());
  const arpResolver = new ArpSessionResolver();
  arpResolver.setTerminalSource(() => hub.getTerminals());
  const arpLabelTarget = {
    getTerminal: (address: string) => hub.client.getTerminal(address).catch(() => undefined),
    refresh: () => hub.refresh(),
  };
  const terminalLabel = (term: HcTerminal): string =>
    formatTerminalDisplayName(term, arpResolver.resolveForTerminal(term)?.title);
  const terminalManager = new TerminalManager(
    context.extensionUri,
    hub,
    context.workspaceState,
    terminalLabel,
    (address, data) => arpResolver.handleTerminalInput(address, data),
    (address) => arpResolver.clearTerminalInput(address),
    arpResolver
  );
  terminalManager.setExtensionContext(context);
  let hubInitPromise: Promise<void> | undefined;
  const sidebarProvider = new SidebarWebviewProvider({
    context,
    hub,
    terminals: terminalManager,
    resolveArpSession: (t) => arpResolver.resolveForTerminal(t),
  });
  const statusBar = new HerdrStatusBar(hub, terminalManager);
  const settingsPanel = new SettingsPanelController({
    context,
    hub,
    onDidSave: () => {
      statusBar.update();
      sidebarProvider.scheduleRefresh();
    },
  });

  const openTerminalById = async (
    terminalId: string,
    mode?: TerminalMode,
    location?: TerminalLocation
  ): Promise<void> => {
    if (mode === undefined && isArpInstalled()) {
      const term =
        hub.getTerminalById(terminalId) ??
        (await hub.client.getTerminal(terminalId).catch(() => undefined));
      const acpMeta = term ? isLocalHerdrAcpTerminal(term) : undefined;
      if (acpMeta) {
        void hub.markTerminalSeen(term!.address);
        if (await openAcpChatInArp(acpMeta.chatId)) {
          return;
        }
      }
    }
    await terminalManager.openTerminal(
      terminalId,
      mode,
      location ? { location } : undefined
    );
  };

  const watcher = new SessionTransitionWatcher(
    () =>
      vscode.workspace
        .getConfiguration('herdrBridge')
        .get<NotificationLevel>('notifications', 'all'),
    (term) => hub.getSpaceNameForTerminal(term),
    (address) => {
      void openTerminalById(address);
    }
  );

  let clearingIdleSessions = false;

  const updateMonitoring = (): void => {
    terminalManager.syncArpHostAvailability();
    void terminalManager.restorePersistedTerminals();
    terminalManager.markFocusedTerminalSeen();
    arpResolver.syncNow(false);
    sidebarProvider.setBadge(getSessionBadge(hub));
    watcher.process(hub.getTerminals());
    terminalManager.refreshDisplayNames();
    sidebarProvider.scheduleRefresh();
  };

  context.subscriptions.push(
    hub,
    arpResolver,
    terminalManager,
    sidebarProvider,
    settingsPanel,
    statusBar,
    vscode.window.registerWebviewViewProvider(SidebarWebviewProvider.viewId, sidebarProvider, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    vscode.window.registerWebviewViewProvider(
      TERMINAL_PANEL_VIEW_ID,
      terminalManager.getPanelViewProvider(),
      { webviewOptions: { retainContextWhenHidden: true } }
    ),
    hub.onDidChange(updateMonitoring),
    hub.onDidChange(() => {
      settingsPanel.postConnectionStatus();
      settingsPanel.postMachinesState();
    }),
    arpResolver.onDidChange(() => {
      terminalManager.refreshDisplayNames();
      sidebarProvider.scheduleRefresh();
    }),
    vscode.extensions.onDidChange(() => {
      void syncArpContext().then(() => sidebarProvider.scheduleRefresh());
      void arpResolver
        .refreshConnection()
        .then(() => terminalManager.syncArpHostAvailability());
    }),
    vscode.window.registerWebviewPanelSerializer(HERDR_WEBVIEW_VIEW_TYPE, {
      async deserializeWebviewPanel(panel, state) {
        await hubInitPromise?.catch(() => undefined);
        await terminalManager.reviveWebviewPanel(panel, state);
      },
    }),
    vscode.window.registerWebviewPanelSerializer('herdrBridge.xtermTerminal', {
      async deserializeWebviewPanel(panel, state) {
        await hubInitPromise?.catch(() => undefined);
        await terminalManager.reviveWebviewPanel(panel, state);
      },
    }),
    vscode.window.registerWebviewPanelSerializer(SettingsPanelController.viewType, {
      async deserializeWebviewPanel(panel) {
        await settingsPanel.restore(panel);
      },
    })
  );

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('herdrBridge.language')) {
        initI18n();
        statusBar.update();
        sidebarProvider.reloadForLocaleChange();
        void settingsPanel.reloadForLocaleChange();
        refreshSupportPanel(context);
      }
      if (e.affectsConfiguration('herdrBridge.socketPath')) {
        hub.setSocketPath(getConfiguredSocketPath());
      }
      if (e.affectsConfiguration('herdrBridge.terminalMode')) {
        statusBar.update();
        sidebarProvider.scheduleRefresh();
      }
      if (
        e.affectsConfiguration('herdrBridge.terminalMenu') ||
        e.affectsConfiguration('herdrBridge.spaceMenu')
      ) {
        sidebarProvider.scheduleRefresh();
      }
      if (e.affectsConfiguration('herdrBridge')) {
        void settingsPanel.refreshFromExternalConfigChange();
      }
    })
  );

  const pickLiveTerminalId = async (): Promise<string | undefined> => {
    const terms = hub.getTerminals();
    if (terms.length === 0) {
      void vscode.window.showInformationMessage('No active herdr-core terminals found.');
      return undefined;
    }
    const picked = await vscode.window.showQuickPick(
      terms.map((t) => ({
        label: terminalLabel(t),
        description: `${t.address} · ${t.status ? getEffectiveAgentState(t) : t.state}`,
        detail: t.cwd,
        terminalId: t.address,
      })),
      { placeHolder: 'Select a herdr-core terminal' }
    );
    return picked?.terminalId;
  };

  const openWithMode = async (arg: unknown, mode?: TerminalMode): Promise<void> => {
    const terminalId = resolveTerminalIdArg(arg) ?? (await pickLiveTerminalId());
    const location = resolveLocationArg(arg);
    if (!terminalId) {
      return;
    }
    if (mode === undefined && isArpInstalled()) {
      if (await arpResolver.focusOpenHerdrTerminal(terminalId)) {
        void hub.markTerminalSeen(terminalId);
        return;
      }
    }
    try {
      await openTerminalById(terminalId, mode, location);
    } catch (err) {
      void vscode.window.showErrorMessage(
        `Failed to open terminal ${terminalId}: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  };

  context.subscriptions.push(
    vscode.commands.registerCommand('herdrBridge.refresh', () => hub.refresh()),

    vscode.commands.registerCommand('herdrBridge.startDaemon', async () => {
      const hcPath = findHcBinary();
      if (!hcPath) {
        const action = await vscode.window.showWarningMessage(
          'herdr-core (hc) CLI was not found on this machine.',
          'Install herdr-core'
        );
        if (action === 'Install herdr-core') {
          await vscode.commands.executeCommand('herdrBridge.installCore');
        }
        return;
      }
      try {
        const started = await hub.startLocalDaemon();
        if (started) {
          void vscode.window.showInformationMessage('herdr-core daemon started.');
        } else {
          void vscode.window.showWarningMessage(
            `Ran ${hcPath} server start, but socket is still unreachable.`
          );
        }
      } catch (err) {
        void vscode.window.showErrorMessage(
          `Failed to start herdr-core daemon: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }),

    vscode.commands.registerCommand('herdrBridge.installCore', async () => {
      const term = vscode.window.createTerminal({ name: 'Install herdr-core' });
      term.show();
      if (process.platform === 'win32') {
        term.sendText('irm https://releases.herdr.dev/core/install.ps1 | iex; hc server start');
      } else {
        term.sendText('curl -fsSL https://releases.herdr.dev/core/install.sh | sh && hc server start');
      }
      void vscode.window
        .showInformationMessage(
          'Installing herdr-core in terminal. Click Refresh once complete.',
          'Refresh'
        )
        .then((choice) => {
          if (choice === 'Refresh') {
            void hub.refresh();
          }
        });
    }),

    vscode.commands.registerCommand('herdrBridge.switchMode', async () => {
      const current = terminalManager.getPreferredMode();
      const picked = await vscode.window.showQuickPick(
        [
          {
            label: 'Native Terminal (Mode A)',
            description: current === 'native' ? 'Current' : 'vscode.Pseudoterminal',
            mode: 'native' as const,
          },
          {
            label: 'GPU Webview (Mode B)',
            description: current === 'webview' ? 'Current' : 'Embedded restty WebView',
            mode: 'webview' as const,
          },
        ],
        { placeHolder: 'Choose default Herdr terminal mode' }
      );
      if (!picked || picked.mode === current) {
        return;
      }
      await vscode.workspace
        .getConfiguration('herdrBridge')
        .update('terminalMode', picked.mode, vscode.ConfigurationTarget.Global);
      statusBar.update();
      sidebarProvider.scheduleRefresh();
    }),

    vscode.commands.registerCommand('herdrBridge.newTerminal', async () => {
      const machines = hub.getMachines(false);
      if (machines.length > 0) {
        const picked = await vscode.window.showQuickPick(
          [
            {
              label: '$(device-desktop) This Computer',
              description: 'Local machine',
              machineName: undefined as string | undefined,
            },
            ...machines.map((m) => ({
              label: `$(server) ${m.name}`,
              description: `${m.state} · ${m.target}`,
              machineName: m.name as string | undefined,
            })),
          ],
          { placeHolder: 'Choose where to start the new terminal' }
        );
        if (!picked) {
          return;
        }
        if (picked.machineName) {
          await vscode.commands.executeCommand(
            'herdrBridge.newTerminalOnMachine',
            picked.machineName
          );
          return;
        }
      }

      const defaultCwd = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || process.env.HOME || '/';
      const cmdLine = await vscode.window.showInputBox({
        prompt: 'Command to run in new herdr-core terminal (leave empty for default shell)',
        placeHolder: 'e.g. zsh, claude, omp',
      });
      if (cmdLine === undefined) {
        return;
      }
      try {
        const created = await hub.client.runTerminal({
          cwd: defaultCwd,
          line: cmdLine.trim() || undefined,
          keep: true,
        });
        await hub.refresh();
        await terminalManager.openTerminal(created.address);
      } catch (err) {
        void vscode.window.showErrorMessage(
          `Failed to create terminal: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }),

    vscode.commands.registerCommand('herdrBridge.openTerminal', (arg) => openWithMode(arg)),
    vscode.commands.registerCommand('herdrBridge.openTerminalNative', (arg) =>
      openWithMode(arg, 'native')
    ),
    vscode.commands.registerCommand('herdrBridge.openTerminalWebview', (arg) =>
      openWithMode(arg, 'webview')
    ),

    vscode.commands.registerCommand('herdrBridge.interruptTerminal', async (arg) => {
      const terminalId = resolveTerminalIdArg(arg);
      if (!terminalId) {
        return;
      }
      try {
        await hub.client.interruptTerminal(terminalId);
      } catch (err) {
        void vscode.window.showErrorMessage(
          `Failed to interrupt ${terminalId}: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }),

    vscode.commands.registerCommand('herdrBridge.killTerminal', async (arg) => {
      const terminalId = resolveTerminalIdArg(arg);
      if (!terminalId) {
        return;
      }
      try {
        await hub.client.killTerminal(terminalId);
        terminalManager.closeTerminal(terminalId);
        await hub.refresh();
      } catch (err) {
        void vscode.window.showErrorMessage(
          `Failed to kill ${terminalId}: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }),

    vscode.commands.registerCommand('herdrBridge.clearIdleSessions', async (arg) => {
      if (clearingIdleSessions) {
        return;
      }
      const scoped =
        typeof arg === 'string' || (arg !== null && typeof arg === 'object' && 'space' in arg);
      const requestedSpace = resolveSpaceFromArg(hub, arg);
      const space = requestedSpace
        ? hub.getSpaces().find((sp) => sp.id === requestedSpace.id)
        : undefined;
      if (scoped && !space) {
        return;
      }
      const candidates = scoped
        ? space!.terminals
        : [...hub.getSpaces().flatMap((sp) => sp.terminals), ...hub.getUnassignedTerminals()];
      const targets = collectClearableIdle(candidates);
      if (targets.length === 0) {
        void vscode.window.showInformationMessage(t('No idle sessions to clear.'));
        return;
      }

      const choice = await vscode.window.showWarningMessage(
        space
          ? t(
              'Clear {0} idle session(s) in "{1}"? This ends their terminal processes.',
              targets.length,
              space.name
            )
          : t(
              'Clear {0} idle session(s) across all Spaces? This ends their terminal processes.',
              targets.length
            ),
        { modal: true },
        t('Clear')
      );
      if (choice !== t('Clear')) {
        return;
      }

      clearingIdleSessions = true;
      let cleared = 0;
      let skipped = 0;
      let firstError: string | undefined;
      try {
        await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: t('Clearing idle sessions…'),
          },
          async (progress) => {
            for (const { address } of targets) {
              // Re-resolve after the modal: the snapshot may be stale and a session may have
              // flipped to working while the confirmation was open.
              const current = hub.getTerminalById(address);
              if (!current || !isClearableIdleTerminal(current)) {
                skipped++;
                progress.report({ increment: 100 / targets.length });
                continue;
              }
              try {
                await hub.client.killTerminal(address);
                terminalManager.closeTerminal(address);
                cleared++;
              } catch (err) {
                if (firstError === undefined) {
                  firstError = err instanceof Error ? err.message : String(err);
                }
              }
              progress.report({ increment: 100 / targets.length });
            }
            await hub.refresh();
          }
        );
      } finally {
        clearingIdleSessions = false;
      }

      const failed = targets.length - cleared - skipped;
      if (failed > 0) {
        void vscode.window.showWarningMessage(
          t(
            'Cleared {0} session(s); {1} skipped, {2} failed: {3}',
            cleared,
            skipped,
            failed,
            firstError ?? ''
          )
        );
      } else if (skipped > 0) {
        void vscode.window.showInformationMessage(
          t('Cleared {0} idle session(s); {1} skipped (state changed).', cleared, skipped)
        );
      } else {
        void vscode.window.showInformationMessage(t('Cleared {0} idle session(s).', cleared));
      }
    }),

    vscode.commands.registerCommand('herdrBridge.newSpace', async () => {
      if (!hub.herdrApp.isAvailable()) {
        void vscode.window.showWarningMessage(
          'Herdr app CLI (herdr-app) was not found. Install Herdr.app or set HERDR_APP_BIN to create Spaces.'
        );
        return;
      }
      const pickedFolder = await vscode.window.showOpenDialog({
        canSelectFiles: false,
        canSelectFolders: true,
        canSelectMany: false,
        defaultUri: vscode.workspace.workspaceFolders?.[0]?.uri,
        openLabel: 'Select Folder for Space',
      });
      if (!pickedFolder || pickedFolder.length === 0) {
        return;
      }
      const folder = pickedFolder[0].fsPath;
      const defaultName = folder.split('/').filter(Boolean).pop() || 'space';
      const name = await vscode.window.showInputBox({
        prompt: 'Space name',
        value: defaultName,
      });
      if (name === undefined) {
        return;
      }
      try {
        await hub.herdrApp.createSpace(name, folder);
        await hub.refresh();
      } catch (err) {
        void vscode.window.showErrorMessage(
          `Failed to create space: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }),

    vscode.commands.registerCommand('herdrBridge.newTerminalInSpace', async (arg) => {
      const space = resolveSpaceFromArg(hub, arg);
      const remoteMachine = space?.machine?.trim() || undefined;
      const cwd = remoteMachine
        ? space?.folder || undefined
        : space?.folder || vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || process.env.HOME || '/';
      const cmdLine = await vscode.window.showInputBox({
        prompt: space
          ? `Command to run in Space "${space.name}"${remoteMachine ? ` (@${remoteMachine})` : ''} (leave empty for default shell)`
          : 'Command to run in new terminal',
        placeHolder: 'e.g. zsh, claude, omp',
      });
      if (cmdLine === undefined) {
        return;
      }
      try {
        const created = await hub.client.runTerminal({
          on: remoteMachine,
          cwd,
          line: cmdLine.trim() || undefined,
          keep: true,
        });
        if (space) {
          try {
            await hub.assignTerminalToSpace(created.address, space.id, space.folder);
          } catch (assignErr) {
            void vscode.window.showWarningMessage(
              `Created terminal ${created.address}, but could not add to Space "${space.name}" in Herdr.app: ${
                assignErr instanceof Error ? assignErr.message : String(assignErr)
              }`
            );
          }
        }
        await hub.refresh();
        await terminalManager.openTerminal(created.address);
      } catch (err) {
        void vscode.window.showErrorMessage(
          `Failed to create terminal in space: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }),

    vscode.commands.registerCommand('herdrBridge.renameSpace', async (arg) => {
      const space = resolveSpaceFromArg(hub, arg);
      if (!space) {
        return;
      }
      if (!hub.herdrApp.isAvailable()) {
        void vscode.window.showWarningMessage('Herdr app CLI (herdr-app) is required to rename Spaces.');
        return;
      }
      const nextName = await vscode.window.showInputBox({
        prompt: 'New Space name (leave empty to derive from folder)',
        value: space.name,
      });
      if (nextName === undefined) {
        return;
      }
      try {
        await hub.herdrApp.renameSpace(space.id, nextName.trim());
        await hub.refresh();
      } catch (err) {
        void vscode.window.showErrorMessage(
          `Failed to rename space: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }),

    vscode.commands.registerCommand('herdrBridge.openSpaceFolder', async (arg) => {
      const space = resolveSpaceFromArg(hub, arg);
      if (!space?.folder) {
        return;
      }
      await vscode.commands.executeCommand('vscode.openFolder', vscode.Uri.file(space.folder), {
        forceNewWindow: true,
      });
    }),

    vscode.commands.registerCommand('herdrBridge.adoptTerminalToSpace', async (arg) => {
      const terminalId = resolveTerminalIdArg(arg);
      if (!terminalId) {
        return;
      }
      const spaces = hub.getSpaces();
      if (spaces.length === 0) {
        void vscode.window.showInformationMessage('No Herdr Spaces found. Create a Space first.');
        return;
      }
      const picked = await vscode.window.showQuickPick(
        spaces.map((sp) => ({
          label: sp.name,
          description: `${sp.terminals.length} terminals`,
          detail: sp.folder,
          spaceId: sp.id,
        })),
        { placeHolder: `Adopt terminal ${terminalId} into which Space?` }
      );
      if (!picked) {
        return;
      }
      try {
        await hub.assignTerminalToSpace(terminalId, picked.spaceId, picked.detail);
        await hub.refresh();
      } catch (err) {
        void vscode.window.showErrorMessage(
          `Failed to adopt terminal: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }),

    vscode.commands.registerCommand('herdrBridge.previewInArp', (arg) =>
      invokeArpActionForTerminal(resolveTerminalFromArg(hub, arg), 'preview', arpResolver)
    ),
    vscode.commands.registerCommand('herdrBridge.openNoteInArp', (arg) =>
      invokeArpActionForTerminal(resolveTerminalFromArg(hub, arg), 'note', arpResolver)
    ),
    vscode.commands.registerCommand('herdrBridge.setGtdInArp', (arg) =>
      invokeArpActionForTerminal(resolveTerminalFromArg(hub, arg), 'gtd', arpResolver)
    ),
    vscode.commands.registerCommand('herdrBridge.linkToArpSession', (arg) =>
      linkTerminalToArpSession(arpLabelTarget, resolveTerminalFromArg(hub, arg), arpResolver)
    ),
    vscode.commands.registerCommand('herdrBridge.unlinkFromArpSession', (arg) =>
      unlinkTerminalFromArpSession(arpLabelTarget, resolveTerminalFromArg(hub, arg), arpResolver)
    ),

    vscode.commands.registerCommand('herdrBridge.restoreInNewWindow', async (arg) => {
      const term = resolveTerminalFromArg(hub, arg);
      if (!term) {
        void vscode.window.showWarningMessage(t('Session is no longer available.'));
        return;
      }
      const arpSession = arpResolver.resolveForTerminal(term);
      if (arpSession && isArpInstalled()) {
        try {
          await vscode.commands.executeCommand('agentResume.openProject', arpSession);
          return;
        } catch {
          // Older Agent Resume Panel builds lack openProject; fall through to live restore.
        }
      }
      await restoreSessionInNewWindow({
        state: context.globalState,
        term,
        arpProjectPath: arpSession?.projectPath,
      });
    }),

    vscode.commands.registerCommand('herdrBridge.sendSelectionToTerminal', (arg?: unknown) =>
      sendEditorReferenceToTerminal(hub, terminalManager, context.globalState, terminalLabel, arg)
    ),
    vscode.commands.registerCommand('herdrBridge.sendTerminalSelection', (arg?: unknown) =>
      sendNativeTerminalSelection(
        hub,
        terminalManager,
        context.globalState,
        arg,
        terminalLabel
      )
    ),
    vscode.commands.registerCommand('herdrBridge.newAgent', (arg?: unknown) =>
      startNewAgent(hub, terminalManager, arg)
    ),
    vscode.commands.registerCommand('herdrBridge.support', () => openSupportPanel(context)),
    vscode.commands.registerCommand('herdrBridge.openSettings', () => settingsPanel.open()),
    vscode.commands.registerCommand('herdrBridge.addMachine', () => settingsPanel.open('machines')),
    vscode.commands.registerCommand('herdrBridge.manageMachines', () =>
      settingsPanel.open('machines')
    ),
    vscode.commands.registerCommand('herdrBridge.newTerminalOnMachine', async (arg?: unknown) => {
      let machineName = typeof arg === 'string' && arg.trim() ? arg.trim() : undefined;
      if (!machineName) {
        const machines = hub.getMachines(false);
        if (machines.length === 0) {
          const action = await vscode.window.showInformationMessage(
            'No remote machines added yet.',
            'Add Machine'
          );
          if (action === 'Add Machine') {
            await settingsPanel.open('machines');
          }
          return;
        }
        const picked = await vscode.window.showQuickPick(
          machines.map((m) => ({
            label: m.name,
            description: `${m.state} · ${m.target}`,
            machineName: m.name,
          })),
          { placeHolder: 'Select a remote machine' }
        );
        machineName = picked?.machineName;
      }
      if (!machineName) {
        return;
      }
      const cmdLine = await vscode.window.showInputBox({
        prompt: `Command to run on "${machineName}" (leave empty for default shell)`,
        placeHolder: 'e.g. zsh, claude, omp',
      });
      if (cmdLine === undefined) {
        return;
      }
      try {
        const created = await hub.client.runTerminal({
          on: machineName,
          line: cmdLine.trim() || undefined,
          keep: true,
        });
        await hub.refresh();
        await terminalManager.openTerminal(created.address);
      } catch (err) {
        void vscode.window.showErrorMessage(
          `Failed to create terminal on ${machineName}: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
      }
    }),
    vscode.commands.registerCommand('herdrBridge.configureTerminalMenu', () =>
      settingsPanel.open('terminalMenu')
    ),
    vscode.commands.registerCommand('herdrBridge.configureSpaceMenu', () =>
      settingsPanel.open('spaceMenu')
    )
  );

  void syncArpContext();
  void arpResolver.initialize();
  terminalManager.syncArpHostAvailability();
  hubInitPromise = hub.initialize(getAutoStartConfig());
  void hubInitPromise
    .then(async () => {
      terminalManager.syncArpHostAvailability();
      await terminalManager.restorePersistedTerminals();
      await consumePendingSessionRestore({
        state: context.globalState,
        hub,
        openTerminal: (address) => terminalManager.openTerminal(address),
      });
    })
    .catch(() => undefined);
  return createHerdrBridgeApi(hub, terminalManager);
}

export function deactivate(): void {
  // All resources are registered in context.subscriptions.
}
