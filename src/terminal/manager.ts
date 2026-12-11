import * as vscode from 'vscode';
import type { HcTerminal } from '../hc/types';
import type { HerdrHub } from '../hub/herdrHub';
import { NativeTerminalHandle, registerNativeTerminalLinkProvider } from './nativeTerminal';
import { formatTerminalDisplayName, type HerdrTerminalHandle, type TerminalLocation, type TerminalMode } from './types';
import { WebviewTerminalHandle } from './webviewTerminal';

const PERSISTED_NATIVE_TERMINALS_KEY = 'herdrBridge.openNativeTerminals.v1';

interface PersistedNativeTerminals {
  terminals: string[];
  activeTerminalId?: string;
  locations?: Record<string, TerminalLocation>;
}

export class TerminalManager implements vscode.Disposable {
  private readonly handles = new Map<string, HerdrTerminalHandle>();
  private readonly nativeRegistry = new WeakMap<vscode.Terminal, NativeTerminalHandle>();
  private readonly disposables: vscode.Disposable[] = [];
  private activeTerminalId: string | undefined;
  private isDisposing = false;

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly hub: HerdrHub,
    private readonly workspaceState?: vscode.Memento,
    private readonly resolveDisplayName?: (term: HcTerminal) => string,
    private readonly onUserInput?: (terminalId: string, data: string) => void,
    private readonly onTerminalClosed?: (terminalId: string) => void,
    private readonly onWebviewMenuAction?: (
      terminalId: string,
      action: 'sendSelection' | 'newAgent',
      selection: string
    ) => void
  ) {
    this.disposables.push(registerNativeTerminalLinkProvider(this.nativeRegistry));

    this.disposables.push(
      vscode.window.onDidChangeActiveTerminal((term) => {
        if (!term) {
          return;
        }
        const handle = this.nativeRegistry.get(term);
        if (handle) {
          this.activeTerminalId = handle.terminalId;
          handle.setFocused(true);
          void this.hub.markTerminalSeen(handle.terminalId);
          this.persistNativeTerminals();
        }
      })
    );
  }

  getPreferredMode(): TerminalMode {
    const mode = vscode.workspace
      .getConfiguration('herdrBridge')
      .get<string>('terminalMode', 'native');
    return mode === 'webview' ? 'webview' : 'native';
  }

  private getHistoryLines(): number {
    return vscode.workspace.getConfiguration('herdrBridge').get<number>('historyLines', 1000);
  }

  getLocation(): TerminalLocation {
    const loc = vscode.workspace
      .getConfiguration('herdrBridge')
      .get<string>('terminalLocation', 'editorBeside');
    return loc === 'panel' ? 'panel' : 'editorBeside';
  }

  getActiveTerminalId(): string | undefined {
    if (this.activeTerminalId && this.handles.has(this.activeTerminalId)) {
      return this.activeTerminalId;
    }
    const first = this.handles.keys().next();
    return first.done ? undefined : first.value;
  }

  getOpenHandles(): HerdrTerminalHandle[] {
    return Array.from(this.handles.values());
  }

  private displayNameFor(term: HcTerminal): string {
    return this.resolveDisplayName ? this.resolveDisplayName(term) : formatTerminalDisplayName(term);
  }

  refreshDisplayNames(): void {
    for (const [terminalId, handle] of this.handles) {
      const termInfo = this.hub.getTerminalById(terminalId);
      if (!termInfo) {
        continue;
      }
      handle.updateDisplayName?.(this.displayNameFor(termInfo));
    }
  }

  markFocusedTerminalSeen(): void {
    for (const [terminalId, handle] of this.handles) {
      if (handle.isFocused?.()) {
        void this.hub.markTerminalSeen(terminalId);
      }
    }
  }

  private persistNativeTerminals(): void {
    if (!this.workspaceState || this.isDisposing) {
      return;
    }
    const natives = Array.from(this.handles.values()).filter((h) => h.mode === 'native');
    const terminals = natives.map((h) => h.terminalId);
    const locations: Record<string, TerminalLocation> = {};
    for (const h of natives) {
      if (h.location) {
        locations[h.terminalId] = h.location;
      }
    }
    const active =
      this.activeTerminalId && terminals.includes(this.activeTerminalId)
        ? this.activeTerminalId
        : undefined;
    void this.workspaceState.update(PERSISTED_NATIVE_TERMINALS_KEY, {
      terminals,
      locations,
      activeTerminalId: active,
    } satisfies PersistedNativeTerminals);
  }

  async openTerminal(
    terminalId: string,
    modeOverride?: TerminalMode,
    options?: { preserveFocus?: boolean; location?: TerminalLocation }
  ): Promise<HerdrTerminalHandle> {
    const targetLocation = options?.location ?? this.getLocation();
    // WebviewPanels cannot live in the bottom panel area, so a panel request
    // always lands in a native terminal there, even if webview is preferred.
    const targetMode = targetLocation === 'panel' ? 'native' : (modeOverride ?? this.getPreferredMode());
    const existing = this.handles.get(terminalId);

    if (existing) {
      const locationMatches =
        existing.mode !== 'native' || !existing.location ||
        existing.location === targetLocation;
      if (existing.mode === targetMode && locationMatches) {
        this.activeTerminalId = terminalId;
        existing.reveal(options?.preserveFocus, targetLocation);
        if (!options?.preserveFocus) {
          void this.hub.markTerminalSeen(terminalId);
        }
        this.persistNativeTerminals();
        return existing;
      }
      // Close existing handle when explicitly switching mode or native placement.
      existing.dispose();
      this.handles.delete(terminalId);
    }

    let termInfo = this.hub.getTerminalById(terminalId);
    if (!termInfo) {
      termInfo = await this.hub.client.getTerminal(terminalId);
    }

    const historyLines = this.getHistoryLines();
    const initialDisplayName = this.displayNameFor(termInfo);
    let handle: HerdrTerminalHandle;

    if (targetMode === 'webview') {
      handle = new WebviewTerminalHandle(
        this.extensionUri,
        this.hub.client,
        termInfo,
        historyLines,
        (id) => {
          void this.openTerminal(id, 'native');
        },
        (id) => {
          this.activeTerminalId = id;
          void this.hub.markTerminalSeen(id);
        },
        undefined,
        initialDisplayName,
        (id, data) => {
          void this.hub.markTerminalSeen(id);
          this.onUserInput?.(id, data);
        },
        this.onWebviewMenuAction
      );
    } else {
      handle = new NativeTerminalHandle(
        this.hub.client,
        termInfo,
        historyLines,
        this.nativeRegistry,
        initialDisplayName,
        (id, data) => {
          void this.hub.markTerminalSeen(id);
          this.onUserInput?.(id, data);
        },
        targetLocation
      );
    }

    this.handles.set(terminalId, handle);
    this.activeTerminalId = terminalId;
    this.persistNativeTerminals();

    handle.onDidDispose(() => {
      if (this.handles.get(terminalId) === handle) {
        this.handles.delete(terminalId);
      }
      if (this.activeTerminalId === terminalId) {
        this.activeTerminalId = undefined;
      }
      this.onTerminalClosed?.(terminalId);
      this.persistNativeTerminals();
    });

    handle.reveal(options?.preserveFocus, targetLocation);
    if (!options?.preserveFocus) {
      void this.hub.markTerminalSeen(terminalId);
    }
    return handle;
  }

  async reviveWebviewPanel(panel: vscode.WebviewPanel, state: unknown): Promise<void> {
    const rawId = (state as { terminalId?: unknown } | undefined)?.terminalId;
    const terminalId = typeof rawId === 'string' && rawId ? rawId : undefined;
    if (!terminalId || this.handles.has(terminalId)) {
      panel.dispose();
      return;
    }

    let termInfo: HcTerminal | undefined = this.hub.getTerminalById(terminalId);
    if (!termInfo) {
      termInfo = await this.hub.client.getTerminal(terminalId).catch(() => undefined);
    }
    if (!termInfo || termInfo.state !== 'live') {
      panel.dispose();
      return;
    }

    const handle = new WebviewTerminalHandle(
      this.extensionUri,
      this.hub.client,
      termInfo,
      this.getHistoryLines(),
      (id) => {
        void this.openTerminal(id, 'native');
      },
      (id) => {
        this.activeTerminalId = id;
        void this.hub.markTerminalSeen(id);
      },
      panel,
      this.displayNameFor(termInfo),
      (id, data) => {
        void this.hub.markTerminalSeen(id);
        this.onUserInput?.(id, data);
      },
      this.onWebviewMenuAction,
    );

    this.handles.set(terminalId, handle);
    if (panel.active) {
      this.activeTerminalId = terminalId;
      void this.hub.markTerminalSeen(terminalId);
    }

    handle.onDidDispose(() => {
      if (this.handles.get(terminalId) === handle) {
        this.handles.delete(terminalId);
      }
      if (this.activeTerminalId === terminalId) {
        this.activeTerminalId = undefined;
      }
      this.onTerminalClosed?.(terminalId);
    });
  }

  async restoreNativeTerminals(): Promise<void> {
    const saved = this.workspaceState?.get<PersistedNativeTerminals>(PERSISTED_NATIVE_TERMINALS_KEY);
    if (!saved?.terminals?.length || this.isDisposing) {
      return;
    }

    const uniqueIds = Array.from(new Set(saved.terminals));
    for (const id of uniqueIds) {
      if (this.isDisposing || this.handles.has(id)) {
        continue;
      }
      const termInfo = this.hub.getTerminalById(id);
      if (!termInfo || termInfo.state !== 'live') {
        continue;
      }
      await this.openTerminal(id, 'native', {
        preserveFocus: id !== saved.activeTerminalId,
        location: saved.locations?.[id],
      }).catch(() => undefined);
    }

    if (saved.activeTerminalId && this.handles.has(saved.activeTerminalId)) {
      this.activeTerminalId = saved.activeTerminalId;
      this.handles.get(saved.activeTerminalId)?.reveal(false);
    }
    this.persistNativeTerminals();
  }

  async sendTextToTerminal(terminalId: string, text: string): Promise<void> {
    const openHandle = this.handles.get(terminalId);
    if (openHandle) {
      openHandle.sendText(text, true);
      openHandle.reveal();
      return;
    }
    await this.hub.client.sendText(terminalId, text);
  }

  /** Herdr terminal id behind a VS Code terminal, when it is one of ours. */
  getHerdrTerminalId(terminal: vscode.Terminal | undefined): string | undefined {
    return terminal ? this.nativeRegistry.get(terminal)?.terminalId : undefined;
  }

  /**
   * Inserts text into a terminal without submitting it, opening the terminal first
   * (preserving focus) when it is not already hosted in this window.
   */
  async prefillTerminal(terminalId: string, text: string): Promise<boolean> {
    if (!text) {
      return false;
    }
    let handle = this.handles.get(terminalId);
    if (!handle) {
      const termInfo = this.hub.getTerminalById(terminalId);
      if (!termInfo || termInfo.state !== 'live') {
        return false;
      }
      handle = await this.openTerminal(terminalId, undefined, { preserveFocus: true });
    }
    handle.reveal(true);
    handle.sendText(text, true);
    return true;
  }

  closeTerminal(terminalId: string): void {
    const openHandle = this.handles.get(terminalId);
    if (!openHandle) {
      return;
    }
    this.handles.delete(terminalId);
    if (this.activeTerminalId === terminalId) {
      this.activeTerminalId = undefined;
    }
    this.persistNativeTerminals();
    openHandle.dispose();
  }

  dispose(): void {
    this.isDisposing = true;
    for (const handle of this.handles.values()) {
      handle.dispose();
    }
    this.handles.clear();
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
