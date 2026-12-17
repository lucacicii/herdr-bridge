import * as vscode from 'vscode';
import type { HcTerminal } from '../hc/types';
import type { HerdrHub } from '../hub/herdrHub';
import { createHerdrWebviewTracker, type HerdrWebviewTracker } from './herdrWebviewTracker';
import { NativeTerminalHandle, registerNativeTerminalLinkProvider } from './nativeTerminal';
import {
  clearPersistedPanelHerdrTabs,
  EditorWebviewTerminalHost,
  extractPersistedWebviewAddresses,
  readPersistedPanelHerdrAddresses,
  type HerdrWebviewSessionCallbacks,
  TerminalPanelViewProvider,
} from './terminalPanelView';
import {
  TerminalWindowHost,
  type ArpTerminalInput,
  type ArpWindowHostProvider,
  type ArpWindowState,
} from './terminalWindowHost';
import {
  formatTerminalDisplayName,
  type HerdrTerminalHandle,
  type TerminalLocation,
  type TerminalMode,
} from './types';

const PERSISTED_NATIVE_TERMINALS_KEY = 'herdrBridge.persistedNativeTerminals.v1';

interface PersistedNativeTerminals {
  terminals: string[];
  activeTerminalId?: string;
  locations?: Record<string, TerminalLocation>;
}

export class TerminalManager implements vscode.Disposable {
  private readonly nativeHandles = new Map<string, NativeTerminalHandle>();
  private readonly nativeRegistry = new WeakMap<vscode.Terminal, NativeTerminalHandle>();
  private readonly disposables: vscode.Disposable[] = [];
  private readonly tracker: HerdrWebviewTracker;
  private readonly panelHost: TerminalPanelViewProvider;
  private readonly editorHost: EditorWebviewTerminalHost;
  private activeTerminalId: string | undefined;
  private isDisposing = false;
  private restoredPanelTabs = false;
  private restoredPersisted = false;
  private readonly windowHost?: TerminalWindowHost;
  private readonly arpHandles = new Map<string, ArpHostedTerminalHandle>();
  private arpActiveAddress: string | undefined;
  private arpHostContextActive = false;
  private arpConnectAttempt: Promise<void> | undefined;
  private restorePromise: Promise<void> | undefined;

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly hub: HerdrHub,
    private readonly workspaceState?: vscode.Memento,
    private readonly resolveDisplayName?: (term: HcTerminal) => string,
    private readonly onUserInput?: (terminalId: string, data: string) => void,
    private readonly onTerminalClosed?: (terminalId: string) => void,
    private readonly arpHostProvider?: ArpWindowHostProvider
  ) {
    this.tracker = createHerdrWebviewTracker(hub);
    this.panelHost = new TerminalPanelViewProvider();
    this.editorHost = new EditorWebviewTerminalHost();
    this.panelHost.setWorkspaceState(workspaceState);
    this.configureWebviewHosts();
    this.panelHost.setHistoryLinesProvider(() => this.getHistoryLines());
    this.editorHost.setHistoryLinesProvider(() => this.getHistoryLines());
    if (arpHostProvider) {
      this.windowHost = new TerminalWindowHost(arpHostProvider, {
        onWindowsChanged: (state) => this.handleArpWindowsChanged(state),
        onInput: (input) => this.handleArpTerminalInput(input),
      });
    }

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

  private configureWebviewHosts(): void {
    const callbacks: HerdrWebviewSessionCallbacks = {
      onInput: (address, data) => {
        this.activeTerminalId = address;
        void this.hub.markTerminalSeen(address);
        this.onUserInput?.(address, data);
      },
      onClosed: (address) => {
        if (
          this.activeTerminalId === address &&
          !this.nativeHandles.has(address) &&
          !this.arpHandles.has(address)
        ) {
          this.activeTerminalId = undefined;
        }
        this.onTerminalClosed?.(address);
        this.refreshArpHostContext();
      },
      onActiveChanged: (address) => {
        if (address) {
          this.activeTerminalId = address;
          void this.hub.markTerminalSeen(address);
        }
        this.refreshArpHostContext();
      },
    };
    this.panelHost.setSessionCallbacks(callbacks);
    this.editorHost.setSessionCallbacks(callbacks);
    this.panelHost.setTracker(this.tracker);
    this.editorHost.setTracker(this.tracker);
  }

  setExtensionContext(context: vscode.ExtensionContext): void {
    this.panelHost.setWorkspaceState(context.workspaceState);
    this.panelHost.setExtensionContext(context);
    this.editorHost.setExtensionContext(context);
  }

  getPanelViewProvider(): TerminalPanelViewProvider {
    return this.panelHost;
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

  private webviewHosts(): Array<TerminalPanelViewProvider | EditorWebviewTerminalHost> {
    return [this.panelHost, this.editorHost];
  }

  private webviewHostFor(location: TerminalLocation): TerminalPanelViewProvider | EditorWebviewTerminalHost {
    return location === 'panel' ? this.panelHost : this.editorHost;
  }

  private findWebviewHost(
    terminalId: string
  ): TerminalPanelViewProvider | EditorWebviewTerminalHost | undefined {
    return this.webviewHosts().find((host) => host.hasHerdr(terminalId));
  }

  private hasAnyHandle(terminalId: string): boolean {
    return (
      this.nativeHandles.has(terminalId) ||
      this.arpHandles.has(terminalId) ||
      Boolean(this.findWebviewHost(terminalId)) ||
      this.windowHost?.has(terminalId) === true
    );
  }

  getActiveTerminalId(): string | undefined {
    if (this.activeTerminalId && this.hasAnyHandle(this.activeTerminalId)) {
      return this.activeTerminalId;
    }
    const firstNative = this.nativeHandles.keys().next();
    if (!firstNative.done) {
      return firstNative.value;
    }
    return (
      this.editorHost.getActiveHerdrAddress() ??
      this.panelHost.getActiveHerdrAddress() ??
      this.windowHost?.getActive()
    );
  }

  getOpenHandles(): HerdrTerminalHandle[] {
    return Array.from(this.nativeHandles.values());
  }

  private displayNameFor(term: HcTerminal): string {
    return this.resolveDisplayName ? this.resolveDisplayName(term) : formatTerminalDisplayName(term);
  }

  refreshDisplayNames(): void {
    const resolveTitle = (terminalId: string): string | undefined => {
      const termInfo = this.hub.getTerminalById(terminalId);
      return termInfo ? this.displayNameFor(termInfo) : undefined;
    };
    for (const [terminalId, handle] of this.nativeHandles) {
      const title = resolveTitle(terminalId);
      if (title) {
        handle.updateDisplayName?.(title);
      }
    }
    this.editorHost.refreshHerdrTitles(resolveTitle);
    this.panelHost.refreshHerdrTitles(resolveTitle);
  }

  markFocusedTerminalSeen(): void {
    for (const [terminalId, handle] of this.nativeHandles) {
      if (handle.isFocused?.()) {
        void this.hub.markTerminalSeen(terminalId);
      }
    }
    for (const host of this.webviewHosts()) {
      const active = host.getActiveHerdrAddress();
      if (active && host.isHerdrFocused(active)) {
        void this.hub.markTerminalSeen(active);
      }
    }
    const arpActive = this.windowHost?.getActive();
    if (arpActive) {
      void this.hub.markTerminalSeen(arpActive);
    }
  }

  private persistNativeTerminals(): void {
    if (!this.workspaceState || this.isDisposing) {
      return;
    }
    const natives = Array.from(this.nativeHandles.values());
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

  private createNativeFallbackFactory(
    location: TerminalLocation
  ): (tracker: HerdrWebviewTracker, address: string, title: string) => () => void {
    return (_tracker, address) => () => {
      void this.openTerminal(address, 'native', { location }).catch(() => undefined);
    };
  }

  private async fetchTermInfo(terminalId: string): Promise<HcTerminal> {
    let termInfo = this.hub.getTerminalById(terminalId);
    if (!termInfo) {
      termInfo = await this.hub.client.getTerminal(terminalId);
    }
    return termInfo;
  }

  async openTerminal(
    terminalId: string,
    modeOverride?: TerminalMode,
    options?: { preserveFocus?: boolean; location?: TerminalLocation }
  ): Promise<HerdrTerminalHandle | undefined> {
    const viaArp = await this.tryOpenInArpHost(
      terminalId,
      modeOverride,
      options?.location,
      options
    );
    if (viaArp) {
      return viaArp;
    }
    const targetLocation = options?.location ?? this.getLocation();
    const targetMode = modeOverride ?? this.getPreferredMode();

    if (targetMode === 'webview') {
      return this.openWebviewTerminal(terminalId, targetLocation, options);
    }

    const existingNative = this.nativeHandles.get(terminalId);
    for (const host of this.webviewHosts()) {
      if (host.hasHerdr(terminalId)) {
        host.closeHerdr(terminalId);
      }
    }
    if (existingNative) {
      const locationMatches =
        !existingNative.location || existingNative.location === targetLocation;
      if (locationMatches) {
        this.activeTerminalId = terminalId;
        existingNative.reveal(options?.preserveFocus, targetLocation);
        if (!options?.preserveFocus) {
          void this.hub.markTerminalSeen(terminalId);
        }
        this.persistNativeTerminals();
        return existingNative;
      }
      existingNative.dispose();
      this.nativeHandles.delete(terminalId);
      if (this.activeTerminalId === terminalId) {
        this.activeTerminalId = undefined;
      }
    }

    const termInfo = await this.fetchTermInfo(terminalId);
    const historyLines = this.getHistoryLines();
    const initialDisplayName = this.displayNameFor(termInfo);
    const handle = new NativeTerminalHandle(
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

    this.nativeHandles.set(terminalId, handle);
    if (!options?.preserveFocus) {
      this.activeTerminalId = terminalId;
    }
    this.persistNativeTerminals();

    handle.onDidDispose(() => {
      if (this.nativeHandles.get(terminalId) === handle) {
        this.nativeHandles.delete(terminalId);
      }
      if (this.activeTerminalId === terminalId) {
        this.activeTerminalId = undefined;
      }
      this.onTerminalClosed?.(terminalId);
      this.persistNativeTerminals();
      this.refreshArpHostContext();
    });

    handle.reveal(options?.preserveFocus, targetLocation);
    if (!options?.preserveFocus) {
      void this.hub.markTerminalSeen(terminalId);
    }
    return handle;
  }

  private async openWebviewTerminal(
    terminalId: string,
    targetLocation: TerminalLocation,
    options?: { preserveFocus?: boolean; location?: TerminalLocation }
  ): Promise<undefined> {
    const existingNative = this.nativeHandles.get(terminalId);
    if (existingNative) {
      existingNative.dispose();
      this.nativeHandles.delete(terminalId);
      if (this.activeTerminalId === terminalId) {
        this.activeTerminalId = undefined;
      }
    }

    const targetHost = this.webviewHostFor(targetLocation);
    const otherHost = targetLocation === 'panel' ? this.editorHost : this.panelHost;
    if (otherHost.hasHerdr(terminalId)) {
      otherHost.closeHerdr(terminalId);
    }

    const termInfo = await this.fetchTermInfo(terminalId);
    const displayName = this.displayNameFor(termInfo);
    targetHost.openHerdr(
      this.tracker,
      terminalId,
      displayName,
      () => {
        void this.openTerminal(terminalId, 'native', {
          location: targetLocation,
          preserveFocus: false,
        }).catch(() => undefined);
      },
      true,
      true,
      options?.preserveFocus === true
    );

    if (!options?.preserveFocus) {
      this.activeTerminalId = terminalId;
      void this.hub.markTerminalSeen(terminalId);
    }
    this.persistNativeTerminals();
    return undefined;
  }

  restorePersistedWebviewTabs(skipAddresses?: Set<string>): void {
    if (this.restoredPanelTabs || this.isDisposing || this.hub.getConnectionState() !== 'connected') {
      return;
    }
    this.restoredPanelTabs = true;
    const live = new Set(
      this.hub
        .getTerminals()
        .filter((t) => t.state === 'live')
        .map((t) => t.address)
    );
    this.panelHost.restorePersistedHerdrTabs(
      this.tracker,
      live,
      this.createNativeFallbackFactory('panel'),
      skipAddresses
    );
  }

  syncArpHostAvailability(): void {
    if (!this.windowHost || this.isDisposing) {
      return;
    }
    const api = this.windowHost.getApi();
    if (api) {
      this.windowHost.syncFromApi(api);
      this.refreshArpHostContext();
      return;
    }
    if (this.arpConnectAttempt) {
      return;
    }
    this.arpConnectAttempt = this.windowHost
      .connect()
      .then((connected) => {
        this.arpConnectAttempt = undefined;
        if (connected) {
          this.windowHost?.syncFromApi(connected);
        }
        this.refreshArpHostContext();
      })
      .catch(() => {
        this.arpConnectAttempt = undefined;
        this.refreshArpHostContext();
      });
  }

  async restorePersistedTerminals(): Promise<void> {
    if (this.isDisposing || this.restoredPersisted || this.hub.getConnectionState() !== 'connected') {
      return;
    }
    this.restoredPersisted = true;
    this.restorePromise = this.runRestorePersistedTerminals().finally(() => {
      this.restorePromise = undefined;
    });
    return this.restorePromise;
  }

  private async runRestorePersistedTerminals(): Promise<void> {
    const api = this.windowHost
      ? this.windowHost.getApi() ?? (await this.windowHost.connect())
      : undefined;
    const arpActive = Boolean(api && this.windowHost?.canHost('', api));
    if (arpActive) {
      if (await this.restorePersistedTerminalsViaArp()) {
        this.refreshArpHostContext();
        return;
      }
      const hosted = new Set<string>();
      for (const id of this.collectPersistedTerminalAddresses()) {
        if (this.windowHost?.has(id)) {
          hosted.add(id);
        }
      }
      this.restorePersistedWebviewTabs(hosted);
      await this.restoreNativeTerminals(hosted);
      this.refreshArpHostContext();
      return;
    }
    this.restorePersistedWebviewTabs();
    await this.restoreNativeTerminals();
    this.refreshArpHostContext();
  }

  private collectPersistedTerminalAddresses(): string[] {
    const addresses: string[] = [];
    const saved = this.workspaceState?.get<PersistedNativeTerminals>(PERSISTED_NATIVE_TERMINALS_KEY);
    if (saved?.terminals?.length) {
      addresses.push(...saved.terminals);
    }
    addresses.push(...readPersistedPanelHerdrAddresses(this.workspaceState));
    return Array.from(new Set(addresses));
  }

  private async restorePersistedTerminalsViaArp(): Promise<boolean> {
    const saved = this.workspaceState?.get<PersistedNativeTerminals>(PERSISTED_NATIVE_TERMINALS_KEY);
    const live = new Set(
      this.hub
        .getTerminals()
        .filter((t) => t.state === 'live')
        .map((t) => t.address)
    );
    const addresses = this.collectPersistedTerminalAddresses().filter((id) => live.has(id));
    const unique = Array.from(new Set(addresses));
    const restored = await this.windowHost!.restore(unique);
    if (!restored) {
      return false;
    }
    if (this.workspaceState) {
      void this.workspaceState.update(PERSISTED_NATIVE_TERMINALS_KEY, undefined);
      clearPersistedPanelHerdrTabs(this.workspaceState);
    }
    const preferredActive =
      saved?.activeTerminalId && unique.includes(saved.activeTerminalId)
        ? saved.activeTerminalId
        : undefined;
    if (preferredActive) {
      this.activeTerminalId = preferredActive;
    }
    return true;
  }

  async reviveWebviewPanel(panel: vscode.WebviewPanel, state: unknown): Promise<void> {
    const addresses = extractPersistedWebviewAddresses(state);
    const live = new Set(
      this.hub
        .getTerminals()
        .filter((t) => t.state === 'live')
        .map((t) => t.address)
    );
    if (
      addresses.length > 0 &&
      this.windowHost &&
      this.hub.getConnectionState() === 'connected'
    ) {
      const api = this.windowHost.getApi() ?? (await this.windowHost.connect());
      if (api && this.windowHost.canHost('', api)) {
        const liveAddresses = addresses.filter((address) => live.has(address));
        if (liveAddresses.length > 0) {
          const restored = await this.windowHost.restore(liveAddresses);
          if (restored) {
            panel.dispose();
            this.refreshArpHostContext();
            return;
          }
        }
      }
    }
    const ownLive = new Set(
      Array.from(live).filter((address) => !this.windowHost?.has(address))
    );
    this.editorHost.restorePanel(
      panel,
      state,
      this.tracker,
      this.createNativeFallbackFactory('editorBeside'),
      ownLive
    );
  }

  async restoreNativeTerminals(skipAddresses?: Set<string>): Promise<void> {
    const saved = this.workspaceState?.get<PersistedNativeTerminals>(PERSISTED_NATIVE_TERMINALS_KEY);
    if (!saved?.terminals?.length || this.isDisposing) {
      return;
    }

    const uniqueIds = Array.from(new Set(saved.terminals));
    for (const id of uniqueIds) {
      if (this.isDisposing || this.nativeHandles.has(id) || skipAddresses?.has(id)) {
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

    if (saved.activeTerminalId && this.nativeHandles.has(saved.activeTerminalId)) {
      this.activeTerminalId = saved.activeTerminalId;
      this.nativeHandles.get(saved.activeTerminalId)?.reveal(false);
    }
    this.persistNativeTerminals();
  }

  async sendTextToTerminal(terminalId: string, text: string): Promise<void> {
    if (this.windowHost?.has(terminalId)) {
      if (await this.windowHost.prefill(terminalId, text)) {
        if (this.windowHost.focus(terminalId)) {
          this.activeTerminalId = terminalId;
          void this.hub.markTerminalSeen(terminalId);
        }
        return;
      }
    }
    const openHandle = this.nativeHandles.get(terminalId);
    if (openHandle) {
      openHandle.sendText(text, true);
      openHandle.reveal();
      return;
    }
    const host = this.findWebviewHost(terminalId);
    if (host) {
      if (await host.sendHerdrInput(terminalId, text)) {
        return;
      }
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
    if (this.windowHost?.has(terminalId)) {
      if (await this.windowHost.prefill(terminalId, text)) {
        return true;
      }
    }
    const existingNative = this.nativeHandles.get(terminalId);
    if (existingNative) {
      existingNative.reveal(true);
      existingNative.sendText(text, true);
      return true;
    }
    const existingHost = this.findWebviewHost(terminalId);
    if (existingHost) {
      return existingHost.sendHerdrInput(terminalId, text, true);
    }
    const termInfo = this.hub.getTerminalById(terminalId);
    if (!termInfo || termInfo.state !== 'live') {
      return false;
    }
    await this.openTerminal(terminalId, undefined, { preserveFocus: true });
    if (this.windowHost?.has(terminalId)) {
      return this.windowHost.prefill(terminalId, text);
    }
    const host = this.findWebviewHost(terminalId);
    if (host) {
      return host.sendHerdrInput(terminalId, text, true);
    }
    const handle = this.nativeHandles.get(terminalId);
    if (handle) {
      handle.reveal(true);
      handle.sendText(text, true);
      return true;
    }
    return false;
  }

  closeTerminal(terminalId: string): void {
    if (this.arpHandles.has(terminalId) || this.windowHost?.has(terminalId)) {
      const closed = this.windowHost?.close(terminalId) ?? false;
      const handle = this.arpHandles.get(terminalId);
      if (handle) {
        this.arpHandles.delete(terminalId);
        handle.markClosed();
      }
      if (this.activeTerminalId === terminalId) {
        this.activeTerminalId = undefined;
      }
      if (closed) {
        this.refreshArpHostContext();
        return;
      }
    }
    const openHandle = this.nativeHandles.get(terminalId);
    if (openHandle) {
      this.nativeHandles.delete(terminalId);
      if (this.activeTerminalId === terminalId) {
        this.activeTerminalId = undefined;
      }
      this.persistNativeTerminals();
      openHandle.dispose();
      return;
    }
    const host = this.findWebviewHost(terminalId);
    if (host) {
      host.closeHerdr(terminalId);
      if (this.activeTerminalId === terminalId) {
        this.activeTerminalId = undefined;
      }
    }
  }

  private handleArpWindowsChanged(state: ArpWindowState): void {
    const open = new Set(state.open);
    const previousActive = this.arpActiveAddress;
    this.arpActiveAddress = state.active;
    for (const [address, handle] of Array.from(this.arpHandles)) {
      if (!open.has(address)) {
        this.arpHandles.delete(address);
        handle.markClosed();
      }
    }
    if (state.active) {
      this.activeTerminalId = state.active;
      void this.hub.markTerminalSeen(state.active);
    } else if (
      previousActive &&
      this.activeTerminalId === previousActive &&
      !this.nativeHandles.has(previousActive) &&
      !this.findWebviewHost(previousActive)
    ) {
      this.activeTerminalId = undefined;
    }
    this.refreshArpHostContext();
  }

  private handleArpTerminalInput(input: ArpTerminalInput): void {
    if (!input.address || !input.data) {
      return;
    }
    this.activeTerminalId = input.address;
    void this.hub.markTerminalSeen(input.address);
    this.onUserInput?.(input.address, input.data);
  }

  private hasOwnHostedTabs(): boolean {
    if (this.nativeHandles.size > 0) {
      return true;
    }
    for (const host of this.webviewHosts()) {
      const open = host.getOpenHerdrAddresses?.();
      if (open && open.length > 0) {
        return true;
      }
    }
    return false;
  }

  private refreshArpHostContext(): void {
    const api = this.windowHost?.getApi();
    let canHost = false;
    if (api) {
      try {
        canHost = api.canHostHerdrTerminal('') === true;
      } catch {
        canHost = false;
      }
    }
    const active = Boolean(canHost && !this.hasOwnHostedTabs());
    if (active === this.arpHostContextActive) {
      return;
    }
    this.arpHostContextActive = active;
    void vscode.commands.executeCommand('setContext', 'herdrBridge.arpWindowHostActive', active);
  }

  private async tryOpenInArpHost(
    terminalId: string,
    modeOverride: TerminalMode | undefined,
    location: TerminalLocation | undefined,
    options?: { preserveFocus?: boolean; location?: TerminalLocation }
  ): Promise<HerdrTerminalHandle | undefined> {
    if (!this.windowHost) {
      return undefined;
    }
    const api = this.windowHost.getApi() ?? (await this.windowHost.connect());
    if (!api || !this.windowHost.canHost(terminalId, api)) {
      this.refreshArpHostContext();
      return undefined;
    }
    const arpOptions: {
      mode?: TerminalMode;
      location?: TerminalLocation;
      preserveFocus?: boolean;
    } = {};
    if (modeOverride) {
      arpOptions.mode = modeOverride;
    }
    if (location) {
      arpOptions.location = location;
    }
    if (options?.preserveFocus !== undefined) {
      arpOptions.preserveFocus = options.preserveFocus;
    }
    const result = await this.windowHost.open(terminalId, arpOptions);
    if (!result) {
      this.refreshArpHostContext();
      return undefined;
    }
    const existingNative = this.nativeHandles.get(terminalId);
    if (existingNative) {
      existingNative.dispose();
      this.nativeHandles.delete(terminalId);
    }
    for (const host of this.webviewHosts()) {
      if (host.hasHerdr(terminalId)) {
        host.closeHerdr(terminalId);
      }
    }
    if (!options?.preserveFocus) {
      this.activeTerminalId = terminalId;
      void this.hub.markTerminalSeen(terminalId);
    }
    const handle = this.getOrCreateArpHandle(
      terminalId,
      result.status === 'unhandled' ? 'native' : result.hostKind
    );
    this.refreshArpHostContext();
    return handle;
  }

  private getOrCreateArpHandle(terminalId: string, mode: TerminalMode): ArpHostedTerminalHandle {
    const existing = this.arpHandles.get(terminalId);
    if (existing) {
      return existing;
    }
    const handle = new ArpHostedTerminalHandle(terminalId, mode, {
      reveal: (preserveFocus) => {
        this.focusArpHostedTerminal(terminalId, preserveFocus);
      },
      sendText: (text) => {
        void this.windowHost?.prefill(terminalId, text);
      },
      close: () => {
        this.windowHost?.close(terminalId);
      },
    });
    handle.onDidDispose(() => {
      if (this.arpHandles.get(terminalId) === handle) {
        this.arpHandles.delete(terminalId);
      }
      if (
        this.activeTerminalId === terminalId &&
        !this.nativeHandles.has(terminalId) &&
        !this.findWebviewHost(terminalId)
      ) {
        this.activeTerminalId = undefined;
      }
      this.onTerminalClosed?.(terminalId);
      this.refreshArpHostContext();
    });
    this.arpHandles.set(terminalId, handle);
    return handle;
  }

  private focusArpHostedTerminal(terminalId: string, preserveFocus?: boolean): void {
    const api = this.windowHost?.getApi();
    if (!api) {
      return;
    }
    try {
      if (!api.hasHerdrTerminal(terminalId)) {
        return;
      }
      const focused = api.focusHerdrTerminal(terminalId);
      if (focused && !preserveFocus) {
        this.activeTerminalId = terminalId;
        void this.hub.markTerminalSeen(terminalId);
      }
    } catch {
      // Ignore host focus failures.
    }
  }

  dispose(): void {
    this.isDisposing = true;
    this.windowHost?.dispose();
    this.arpHandles.clear();
    for (const handle of this.nativeHandles.values()) {
      handle.dispose();
    }
    this.nativeHandles.clear();
    this.panelHost.disposeAll();
    this.editorHost.disposeAll();
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}

class ArpHostedTerminalHandle implements HerdrTerminalHandle {
  private readonly listeners = new Set<() => void>();
  private closed = false;

  constructor(
    readonly terminalId: string,
    readonly mode: TerminalMode,
    private readonly actions: {
      reveal(preserveFocus?: boolean): void;
      sendText(text: string): void;
      close(): void;
    }
  ) {}

  reveal(preserveFocus?: boolean): void {
    if (!this.closed) {
      this.actions.reveal(preserveFocus);
    }
  }

  sendText(text: string): void {
    if (!this.closed) {
      this.actions.sendText(text);
    }
  }

  onDidDispose(listener: () => void): vscode.Disposable {
    if (this.closed) {
      listener();
      return new vscode.Disposable(() => undefined);
    }
    this.listeners.add(listener);
    return new vscode.Disposable(() => {
      this.listeners.delete(listener);
    });
  }

  dispose(): void {
    if (!this.closed) {
      this.actions.close();
    }
  }

  markClosed(): void {
    if (this.closed) {
      return;
    }
    this.closed = true;
    for (const listener of Array.from(this.listeners)) {
      listener();
    }
    this.listeners.clear();
  }
}
