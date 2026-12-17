import * as crypto from "node:crypto";
import { TextDecoder } from "node:util";
import * as vscode from "vscode";
import type { HcAttachStream } from "../hc/client";
import { t } from "../i18n";
import type { HerdrWebviewTracker } from "./herdrWebviewTracker";
import {
  BracketedPasteTracker,
  formatTerminalPaste,
  type KittyMediaRewriteState,
  OutputBatcher,
  resolveLocalTerminalFonts,
  rewriteKittyFileMediaToDirect
} from "./herdrTerminalHost";
import {
  onDidChangeWebviewTerminalConfig,
  readWebviewTerminalConfig,
  type WebviewTerminalConfig
} from "./webviewTerminalConfig";

export const TERMINAL_PANEL_VIEW_ID = "herdrBridge.terminalPanel";
export const HERDR_WEBVIEW_VIEW_TYPE = "herdrBridge.herdrTerminal";

export function extractPersistedWebviewAddresses(state: unknown): string[] {
  const parsed = state as PersistedEditorState | undefined;
  const addresses: string[] = [];
  if (Array.isArray(parsed?.herdrTabs)) {
    for (const item of parsed.herdrTabs) {
      const address = typeof item?.address === "string" ? item.address.trim() : "";
      if (address) {
        addresses.push(address);
      }
    }
  } else if (typeof parsed?.address === "string" && parsed.address.trim()) {
    addresses.push(parsed.address.trim());
  } else if (typeof parsed?.terminalId === "string" && parsed.terminalId.trim()) {
    addresses.push(parsed.terminalId.trim());
  }
  return Array.from(new Set(addresses));
}

export function readPersistedPanelHerdrAddresses(state: vscode.Memento | undefined): string[] {
  if (!state) {
    return [];
  }
  const saved = state.get<Array<{ address?: string; title?: string }>>(
    PERSISTED_PANEL_HERDR_TABS_KEY
  );
  if (!saved?.length) {
    return [];
  }
  return Array.from(
    new Set(
      saved
        .map((item) => (typeof item?.address === "string" ? item.address.trim() : ""))
        .filter(Boolean)
    )
  );
}

export function clearPersistedPanelHerdrTabs(state: vscode.Memento | undefined): void {
  if (!state) {
    return;
  }
  void state.update(PERSISTED_PANEL_HERDR_TABS_KEY, []);
}

interface PersistedEditorState {
  herdrTabs?: Array<{ address: string; title: string }>;
  activeTabId?: string | null;
  // Legacy single-tab state shape
  address?: string;
  title?: string;
  terminalId?: string;
}

type ConnectionState = "connecting" | "connected" | "detached";

interface IncomingPanelMessage {
  type: string;
  tabId?: string;
  data?: string;
  cols?: number;
  rows?: number;
  focused?: boolean;
  reason?: string;
}

interface BasePanelSession {
  tabId: string;
  title: string;
  shortTitle: string;
  connectionState: ConnectionState;
  seq: number;
  dims: { cols: number; rows: number };
  batcher?: OutputBatcher;
  kittyState?: KittyMediaRewriteState;
  bracketedPaste: BracketedPasteTracker;
  onFallbackToNative: () => void;
}

interface HerdrPanelSession extends BasePanelSession {
  kind: "herdr";
  address: string;
  tracker: HerdrWebviewTracker;
  stream?: HcAttachStream;
  decoder?: TextDecoder;
  pendingPrefill: string[];
  prefillTimer?: ReturnType<typeof setTimeout>;
  waitingForDaemon: boolean;
}

type PanelSession = HerdrPanelSession;

interface MultiTabSurfaceAdapter {
  readonly persistHerdrState: boolean;
  readonly closeContainerOnLastTab: boolean;
  readonly defaultRows: number;
  ensureSurfaceVisible(preserveFocus?: boolean): void;
  isSurfaceVisible(): boolean;
  onLastTabClosed?(): void;
  onHerdrTabsChanged?(tabs: Array<{ address: string; title: string }>): void;
  onHerdrInput?(address: string, data: string): void;
  onHerdrClosed?(address: string): void;
  onHerdrActiveChanged?(address: string | undefined): void;
}

export interface HerdrWebviewSessionCallbacks {
  onInput?(address: string, data: string): void;
  onClosed?(address: string): void;
  onActiveChanged?(address: string | undefined): void;
}

function buildMultiTabWebviewHtml(
  webview: vscode.Webview,
  extensionUri: vscode.Uri,
  fontUris: string[],
  config: WebviewTerminalConfig,
  persistHerdrState: boolean
): string {
  const nonce = crypto.randomBytes(16).toString("hex");
  const resttyUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "vendor", "restty.esm.js"));
  const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "media", "terminalPanelView.js"));
  const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "media", "terminalPanelView.css"));

  const bootstrap = JSON.stringify({
    resttyUri: resttyUri.toString(),
    fontUrls: fontUris,
    fontSize: config.fontSize,
    renderer: config.renderer,
    ligatures: config.ligatures,
    fontHinting: config.fontHinting,
    maxScrollbackBytes: config.maxScrollbackBytes,
    persistHerdrState,
    strings: {
      switchToNative: t("Switch to native terminal"),
      reconnect: t("Reconnect"),
      connecting: t("Connecting to herdr-core..."),
      detached: t("Disconnected"),
      emptyHint: t("No GPU Webview terminal is open. Set Terminal Location to Panel and open a session to show it here."),
      find: t("Find"),
      findTooltip: t("Find in terminal"),
      searchPlaceholder: t("Search scrollback"),
      searchClear: t("Clear"),
      copy: t("Copy"),
      paste: t("Paste"),
      mouseHint: t("Terminal is receiving mouse input: hold Shift and drag to select text, or right-click for the menu."),
      mouseMenuHint: t("Hold Shift and drag to select text"),
      mouseHintDismiss: t("Dismiss")
    }
  }).replace(/</g, "\\u003c");

  const csp = [
    "default-src 'none'",
    `style-src ${webview.cspSource} 'unsafe-inline'`,
    `script-src 'nonce-${nonce}' 'wasm-unsafe-eval' ${webview.cspSource}`,
    `connect-src ${webview.cspSource} data: blob:`,
    `img-src ${webview.cspSource} data: blob:`,
    `font-src ${webview.cspSource} data:`
  ].join("; ");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="Content-Security-Policy" content="${csp}" />
  <link rel="stylesheet" href="${styleUri.toString()}" />
  <title>Herdr Terminal</title>
</head>
<body>
  <div id="tabbar" class="tabbar" hidden>
    <div id="tabs" class="tabs" role="tablist"></div>
    <div class="tabbar-actions">
      <span id="backend-badge" class="backend-badge"></span>
      <button id="btn-find" type="button" disabled title="${t("Find in terminal")}" aria-label="${t("Find")}">${t("Find")}</button>
      <button id="btn-reconnect" type="button" hidden>${t("Reconnect")}</button>
      <button id="btn-native" type="button">${t("Switch to native terminal")}</button>
    </div>
  </div>
  <div id="stage" class="stage">
    <div id="empty-state" class="empty-state">${t("No GPU Webview terminal is open. Set Terminal Location to Panel and open a session to show it here.")}</div>
  </div>
  <script nonce="${nonce}" id="terminal-panel-bootstrap" type="application/json">${bootstrap}</script>
  <script nonce="${nonce}" type="module" src="${scriptUri.toString()}"></script>
</body>
</html>`;
}

class MultiTabWebviewTerminalHost {
  readonly sessions = new Map<string, PanelSession>();
  activeTabId: string | undefined;
  private webview: vscode.Webview | undefined;
  private webviewMessageDisposable: vscode.Disposable | undefined;
  private viewReady = false;
  protected extensionUri: vscode.Uri | undefined;
  protected tracker: HerdrWebviewTracker | undefined;
  private trackerListener: vscode.Disposable | undefined;
  private themeListener: vscode.Disposable | undefined;
  private configListener: vscode.Disposable | undefined;
  private lastNotifiedActiveAddress: string | undefined;
  private webviewFocused = false;
  private lastSurfaceFocused: boolean | undefined;
  private historyLinesProvider: () => number = () => 1000;

  constructor(private readonly surface: MultiTabSurfaceAdapter) {}

  setHistoryLinesProvider(provider: (() => number) | undefined): void {
    this.historyLinesProvider = provider ?? (() => 1000);
  }

  setExtensionContext(context: vscode.ExtensionContext | undefined): void {
    this.extensionUri = context?.extensionUri;
    this.themeListener?.dispose();
    this.configListener?.dispose();
    this.themeListener = undefined;
    this.configListener = undefined;

    if (!context) {
      return;
    }
    this.themeListener = vscode.window.onDidChangeActiveColorTheme(() => {
      if (this.webview && this.viewReady) {
        void this.webview.postMessage({ type: "syncTheme" });
      }
    });
    this.configListener = onDidChangeWebviewTerminalConfig((config, fontFamilyChanged) => {
      if (!this.webview || !this.viewReady) {
        return;
      }
      let fontUrls: string[] | undefined;
      if (fontFamilyChanged && this.extensionUri) {
        const fonts = resolveLocalTerminalFonts(config.fontFamily);
        this.webview.options = {
          enableScripts: true,
          localResourceRoots: [
            vscode.Uri.joinPath(this.extensionUri, "media"),
            vscode.Uri.joinPath(this.extensionUri, "vendor"),
            ...fonts.resourceRoots
          ]
        };
        fontUrls = fonts.fontPaths.map((p) =>
          this.webview!.asWebviewUri(vscode.Uri.file(p)).toString()
        );
      }
      void this.webview.postMessage({ type: "updateConfig", config, ...(fontUrls ? { fontUrls } : {}) });
    });
  }

  setTracker(tracker: HerdrWebviewTracker | undefined): void {
    this.trackerListener?.dispose();
    this.trackerListener = undefined;
    this.tracker = tracker;
    if (!tracker) {
      return;
    }
    this.trackerListener = tracker.onDidChange(() => {
      if (!tracker.isDaemonAvailable()) {
        return;
      }
      for (const session of this.sessions.values()) {
        if (session.kind === "herdr" && session.waitingForDaemon && !session.stream) {
          session.waitingForDaemon = false;
          void this.attachHerdrSession(session);
        }
      }
    });
  }

  attachWebview(webview: vscode.Webview, fontResourceRoots?: vscode.Uri[]): void {
    const extensionUri = this.extensionUri;
    if (!extensionUri) {
      return;
    }

    this.webviewMessageDisposable?.dispose();
    this.webview = webview;
    this.viewReady = false;
    this.webviewFocused = false;
    this.lastSurfaceFocused = undefined;

    const config = readWebviewTerminalConfig();
    const fonts = resolveLocalTerminalFonts(config.fontFamily);
    webview.options = {
      enableScripts: true,
      localResourceRoots: [
        vscode.Uri.joinPath(extensionUri, "media"),
        vscode.Uri.joinPath(extensionUri, "vendor"),
        ...(fontResourceRoots ?? fonts.resourceRoots)
      ]
    };

    const fontUris = fonts.fontPaths.map((p) =>
      webview.asWebviewUri(vscode.Uri.file(p)).toString()
    );
    webview.html = buildMultiTabWebviewHtml(
      webview,
      extensionUri,
      fontUris,
      config,
      this.surface.persistHerdrState
    );

    this.webviewMessageDisposable = webview.onDidReceiveMessage((msg: IncomingPanelMessage) => {
      if (!msg || typeof msg.type !== "string") {
        return;
      }
      this.handleMessage(msg);
    });
  }

  detachWebview(closeAllSessions: boolean): void {
    this.webviewMessageDisposable?.dispose();
    this.webviewMessageDisposable = undefined;
    this.webview = undefined;
    this.viewReady = false;
    this.webviewFocused = false;
    this.lastSurfaceFocused = undefined;
    if (closeAllSessions) {
      for (const session of this.sessions.values()) {
        session.seq += 1;
        this.teardownSession(session);
      }
      this.sessions.clear();
      this.activeTabId = undefined;
      this.lastNotifiedActiveAddress = undefined;
      this.surface.onHerdrActiveChanged?.(undefined);
      return;
    }
    // Bottom panel WebviewView disposed: tear down streams while preserving tab entries for re-attach.
    for (const session of this.sessions.values()) {
      session.seq += 1;
      this.teardownSession(session);
    }
    if (!this.activeTabId && this.sessions.size > 0) {
      this.activeTabId = this.sessions.keys().next().value;
    }
    this.notifyActiveHerdrChanged(true);
  }

  hasHerdr(address: string): boolean {
    return this.sessions.has(this.herdrTabId(address));
  }

  revealHerdr(address: string, preserveFocus = false): boolean {
    const tabId = this.herdrTabId(address);
    if (!this.sessions.has(tabId)) {
      return false;
    }
    this.activateTab(tabId);
    this.surface.ensureSurfaceVisible(preserveFocus);
    return true;
  }

  async sendHerdrInput(
    address: string,
    text: string,
    preserveFocus = false
  ): Promise<boolean> {
    const session = this.sessions.get(this.herdrTabId(address));
    if (!session || session.kind !== "herdr" || !text) {
      return false;
    }
    if (!preserveFocus) {
      this.activateTab(session.tabId);
      this.surface.ensureSurfaceVisible(false);
    }
    if (session.stream && session.connectionState === "connected" && !session.prefillTimer) {
      session.stream.writeData(formatTerminalPaste(text, session.bracketedPaste.enabled));
      return true;
    }
    if (session.connectionState === "connecting" || session.prefillTimer) {
      session.pendingPrefill.push(text);
      return true;
    }
    if (session.connectionState === "detached") {
      const tracker = this.tracker ?? session.tracker;
      if (!tracker || !tracker.isDaemonAvailable()) {
        return false;
      }
      session.pendingPrefill.push(text);
      void this.attachHerdrSession(session);
      return true;
    }
    return false;
  }

  openHerdr(
    tracker: HerdrWebviewTracker,
    address: string,
    title: string,
    onFallbackToNative: () => void,
    activate = true,
    revealSurface = true,
    preserveFocus = false
  ): void {
    const tabId = this.herdrTabId(address);
    if (this.sessions.has(tabId)) {
      this.updateHerdrTitle(address, title);
      if (activate) {
        this.activateTab(tabId);
        if (revealSurface) {
          this.surface.ensureSurfaceVisible(preserveFocus);
        }
      }
      return;
    }

    const session: HerdrPanelSession = {
      kind: "herdr",
      tabId,
      address,
      title: `Herdr: ${title} (${address})`,
      shortTitle: title,
      tracker,
      connectionState: "connecting",
      seq: 0,
      dims: { cols: 120, rows: this.surface.defaultRows },
      bracketedPaste: new BracketedPasteTracker(),
      pendingPrefill: [],
      waitingForDaemon: false,
      onFallbackToNative
    };
    this.sessions.set(tabId, session);
    if (activate || !this.activeTabId) {
      this.activeTabId = tabId;
    }
    this.notifyHerdrTabsChanged();
    this.notifyWebviewTabOpened(session, activate);
    if (activate && revealSurface) {
      this.surface.ensureSurfaceVisible(preserveFocus);
    }
    this.notifyActiveHerdrChanged();
  }

  getActiveHerdrAddress(): string | undefined {
    if (!this.webviewFocused || !this.surface.isSurfaceVisible()) {
      return undefined;
    }
    const session = this.activeTabId ? this.sessions.get(this.activeTabId) : undefined;
    return session && session.kind === "herdr" ? session.address : undefined;
  }

  getOpenHerdrAddresses(): string[] {
    const addresses: string[] = [];
    for (const session of this.sessions.values()) {
      if (session.kind === "herdr") {
        addresses.push(session.address);
      }
    }
    return addresses;
  }

  isHerdrFocused(address: string): boolean {
    const session = this.sessions.get(this.herdrTabId(address));
    return Boolean(
      session &&
      this.webviewFocused &&
      this.surface.isSurfaceVisible() &&
      this.activeTabId === session.tabId
    );
  }

  closeHerdr(address: string): boolean {
    const tabId = this.herdrTabId(address);
    if (!this.sessions.has(tabId)) {
      return false;
    }
    this.closeSession(tabId, false);
    return true;
  }

  updateHerdrTitle(address: string, title: string): void {
    const session = this.sessions.get(this.herdrTabId(address));
    if (!session || session.kind !== "herdr" || !title) {
      return;
    }
    const fullTitle = `Herdr: ${title} (${address})`;
    if (session.title === fullTitle && session.shortTitle === title) {
      return;
    }
    session.title = fullTitle;
    session.shortTitle = title;
    this.notifyHerdrTabsChanged();
    if (this.webview && this.viewReady) {
      void this.webview.postMessage({
        type: "openTab",
        tab: { tabId: session.tabId, title: session.title, shortTitle: session.shortTitle },
        activate: false
      });
    }
  }

  refreshHerdrTitles(resolveTitle: (address: string) => string | undefined): void {
    for (const session of this.sessions.values()) {
      if (session.kind === "herdr") {
        const title = resolveTitle(session.address);
        if (title) {
          this.updateHerdrTitle(session.address, title);
        }
      }
    }
  }

  syncHerdrFocus(): void {
    const focused = this.webviewFocused && this.surface.isSurfaceVisible();
    for (const session of this.sessions.values()) {
      if (session.kind === "herdr") {
        session.stream?.focus(focused && session.tabId === this.activeTabId);
      }
    }
    if (focused !== this.lastSurfaceFocused) {
      this.lastSurfaceFocused = focused;
      this.notifyActiveHerdrChanged(true);
    }
  }

  disposeAll(): void {
    this.trackerListener?.dispose();
    this.themeListener?.dispose();
    this.configListener?.dispose();
    this.trackerListener = undefined;
    this.themeListener = undefined;
    this.configListener = undefined;
    this.detachWebview(true);
  }

  private herdrTabId(address: string): string {
    return `herdr:${address}`;
  }

  private activateTab(tabId: string): void {
    if (!this.sessions.has(tabId)) {
      return;
    }
    this.activeTabId = tabId;
    if (this.webview && this.viewReady) {
      void this.webview.postMessage({ type: "activateTab", tabId });
    }
    this.syncHerdrFocus();
    this.notifyActiveHerdrChanged();
  }

  private notifyActiveHerdrChanged(force = false): void {
    const address = this.getActiveHerdrAddress();
    if (!force && address === this.lastNotifiedActiveAddress) {
      return;
    }
    this.lastNotifiedActiveAddress = address;
    this.surface.onHerdrActiveChanged?.(address);
  }

  private notifyHerdrTabsChanged(): void {
    if (!this.surface.onHerdrTabsChanged) {
      return;
    }
    const herdrTabs: Array<{ address: string; title: string }> = [];
    for (const session of this.sessions.values()) {
      if (session.kind === "herdr") {
        herdrTabs.push({ address: session.address, title: session.shortTitle });
      }
    }
    this.surface.onHerdrTabsChanged(herdrTabs);
  }

  private notifyWebviewTabOpened(session: PanelSession, activate: boolean): void {
    if (!this.webview || !this.viewReady) {
      return;
    }
    void this.webview.postMessage({
      type: "openTab",
      tab: { tabId: session.tabId, title: session.title, shortTitle: session.shortTitle },
      activate
    });
  }

  private handleMessage(msg: IncomingPanelMessage): void {
    switch (msg.type) {
      case "surfaceFocus": {
        if (!this.webviewFocused) {
          this.webviewFocused = true;
          this.syncHerdrFocus();
        }
        return;
      }
      case "surfaceBlur": {
        if (this.webviewFocused) {
          this.webviewFocused = false;
          this.syncHerdrFocus();
        }
        return;
      }
      case "viewReady": {
        this.viewReady = true;
        const tabs = Array.from(this.sessions.values()).map((s) => ({
          tabId: s.tabId,
          title: s.title,
          shortTitle: s.shortTitle
        }));
        void this.webview?.postMessage({
          type: "syncTabs",
          tabs,
          activeTabId: this.activeTabId ?? tabs[0]?.tabId ?? null
        });
        return;
      }
      case "selectTab": {
        if (typeof msg.tabId === "string" && this.sessions.has(msg.tabId)) {
          this.activeTabId = msg.tabId;
          this.syncHerdrFocus();
          this.notifyActiveHerdrChanged();
        }
        return;
      }
      case "closeTab": {
        if (typeof msg.tabId === "string") {
          this.closeSession(msg.tabId, false);
        }
        return;
      }
      case "hibernateTab": {
        const session = typeof msg.tabId === "string" ? this.sessions.get(msg.tabId) : undefined;
        if (!session) {
          return;
        }
        session.seq += 1;
        this.teardownSession(session);
        return;
      }
      case "tabReady": {
        const session = typeof msg.tabId === "string" ? this.sessions.get(msg.tabId) : undefined;
        if (!session) {
          return;
        }
        const cols = typeof msg.cols === "number" && msg.cols > 0 ? Math.floor(msg.cols) : 120;
        const rows =
          typeof msg.rows === "number" && msg.rows > 0 ? Math.floor(msg.rows) : this.surface.defaultRows;
        session.dims = { cols, rows };
        void this.attachHerdrSession(session);
        return;
      }
      case "input": {
        const session = typeof msg.tabId === "string" ? this.sessions.get(msg.tabId) : undefined;
        if (!session || typeof msg.data !== "string" || !msg.data) {
          return;
        }
        if (session.connectionState !== "connected") {
          return;
        }
        this.surface.onHerdrInput?.(session.address, msg.data);
        session.stream?.writeData(msg.data);
        return;
      }
      case "resize": {
        const session = typeof msg.tabId === "string" ? this.sessions.get(msg.tabId) : undefined;
        if (!session) {
          return;
        }
        const cols = typeof msg.cols === "number" && msg.cols > 0 ? Math.floor(msg.cols) : 0;
        const rows = typeof msg.rows === "number" && msg.rows > 0 ? Math.floor(msg.rows) : 0;
        if (cols > 0 && rows > 0) {
          session.dims = { cols, rows };
          session.stream?.resize(cols, rows);
        }
        return;
      }
      case "reconnect": {
        const session = typeof msg.tabId === "string" ? this.sessions.get(msg.tabId) : undefined;
        if (!session) {
          return;
        }
        void this.attachHerdrSession(session);
        return;
      }
      case "switchToNative": {
        const tabId = typeof msg.tabId === "string" ? msg.tabId : this.activeTabId;
        if (tabId) {
          this.closeSession(tabId, true);
        }
        return;
      }
      case "initFailed": {
        const tabId = typeof msg.tabId === "string" ? msg.tabId : this.activeTabId;
        const reason = typeof msg.reason === "string" && msg.reason ? msg.reason : "GPU/WASM error";
        void vscode.window.showWarningMessage(t("GPU Webview terminal failed to initialize ({0}); falling back to the VS Code built-in PTY.", reason));
        if (tabId) {
          this.closeSession(tabId, true);
        }
        return;
      }
    }
  }

  private closeSession(tabId: string, fallbackToNative: boolean): void {
    const session = this.sessions.get(tabId);
    if (!session) {
      return;
    }
    const orderedKeys = Array.from(this.sessions.keys());
    const closedIdx = orderedKeys.indexOf(tabId);

    session.seq += 1;
    this.teardownSession(session);
    this.sessions.delete(tabId);
    if (session.kind === "herdr") {
      this.notifyHerdrTabsChanged();
    }

    if (this.activeTabId === tabId) {
      const remaining = orderedKeys.filter((k) => k !== tabId);
      this.activeTabId =
        remaining.length > 0 ? remaining[Math.min(Math.max(0, closedIdx), remaining.length - 1)] : undefined;
    }
    if (this.webview && this.viewReady) {
      void this.webview.postMessage({
        type: "removeTab",
        tabId,
        nextActiveTabId: this.activeTabId ?? null
      });
    }
    if (this.sessions.size === 0 && this.surface.closeContainerOnLastTab) {
      this.surface.onLastTabClosed?.();
    }
    this.notifyActiveHerdrChanged();
    this.surface.onHerdrClosed?.(session.address);
    if (fallbackToNative) {
      session.onFallbackToNative();
    }
  }

  private teardownSession(session: PanelSession): void {
    session.batcher?.dispose();
    session.batcher = undefined;
    session.kittyState = undefined;
    session.bracketedPaste.reset();
    if (session.prefillTimer) {
      clearTimeout(session.prefillTimer);
      session.prefillTimer = undefined;
    }
    session.stream?.close();
    session.stream = undefined;
    session.connectionState = "detached";
    session.decoder = undefined;
  }

  private async attachHerdrSession(session: HerdrPanelSession): Promise<void> {
    const seq = ++session.seq;
    this.teardownSession(session);
    if (!this.sessions.has(session.tabId)) {
      return;
    }

    session.connectionState = "connecting";
    session.waitingForDaemon = false;
    const tracker = this.tracker ?? session.tracker;

    if (!tracker.isDaemonAvailable()) {
      const ready = await tracker.ensureDaemonReady();
      if (session.seq !== seq || !this.sessions.has(session.tabId)) {
        return;
      }
      if (!ready.available) {
        session.connectionState = "detached";
        session.waitingForDaemon = true;
        void this.webview?.postMessage({
          type: "detached",
          tabId: session.tabId,
          reason: t("Local herdr-core (hc) daemon is not running. Start hc or Herdr.app first.")
        });
        return;
      }
    }

    const decoder = new TextDecoder("utf-8");
    const kittyState: KittyMediaRewriteState = { remainder: "" };
    const batcher = new OutputBatcher((merged) => {
      if (session.seq === seq && this.sessions.has(session.tabId)) {
        void this.webview?.postMessage({
          type: "output",
          tabId: session.tabId,
          data: merged
        });
      }
    });
    session.decoder = decoder;
    session.kittyState = kittyState;
    session.batcher = batcher;

    try {
      const attached = await tracker.client.attach({
        terminal: session.address,
        cols: session.dims.cols,
        rows: session.dims.rows,
        history: Math.max(0, Math.floor(this.historyLinesProvider())),
        resize_notifications: true
      });
      if (session.seq !== seq || !this.sessions.has(session.tabId)) {
        attached.close();
        return;
      }
      session.stream = attached;
      // Re-apply dims that changed while attach was in flight.
      attached.resize(session.dims.cols, session.dims.rows);
      session.connectionState = "connected";
      attached.focus(
        this.webviewFocused &&
        this.surface.isSurfaceVisible() &&
        this.activeTabId === session.tabId
      );
      void this.webview?.postMessage({ type: "connected", tabId: session.tabId });

      const flushPendingPrefill = (): void => {
        if (session.prefillTimer) {
          clearTimeout(session.prefillTimer);
          session.prefillTimer = undefined;
        }
        if (
          session.seq !== seq ||
          session.stream !== attached ||
          session.connectionState !== "connected" ||
          session.pendingPrefill.length === 0
        ) {
          return;
        }
        const queued = session.pendingPrefill.splice(0, session.pendingPrefill.length);
        for (const text of queued) {
          attached.writeData(formatTerminalPaste(text, session.bracketedPaste.enabled));
        }
      };

      const allowLocalFileMedia = !session.address.includes("/");
      let chunkQueue = Promise.resolve();

      attached.on("data", (chunk: Buffer) => {
        if (session.stream !== attached || session.seq !== seq) {
          return;
        }
        const text = decoder.decode(chunk, { stream: true });
        if (!text) {
          return;
        }
        session.bracketedPaste.feed(text);
        if (session.pendingPrefill.length > 0 && session.bracketedPaste.enabled) {
          flushPendingPrefill();
        }
        chunkQueue = chunkQueue
          .then(async () => {
            if (session.seq !== seq || !this.sessions.has(session.tabId)) {
              return;
            }
            const rewritten = allowLocalFileMedia
              ? await rewriteKittyFileMediaToDirect(text, kittyState)
              : text;
            if (rewritten && session.seq === seq && this.sessions.has(session.tabId)) {
              batcher.push(rewritten);
            }
          })
          .catch(() => undefined);
      });

      attached.on("close", (reason: string) => {
        if (session.stream !== attached || session.seq !== seq) {
          return;
        }
        if (session.prefillTimer) {
          clearTimeout(session.prefillTimer);
          session.prefillTimer = undefined;
        }
        session.stream = undefined;
        session.connectionState = "detached";
        const tail = decoder.decode();
        chunkQueue = chunkQueue
          .then(() => {
            if (session.seq !== seq || !this.sessions.has(session.tabId)) {
              return;
            }
            const remaining = kittyState.remainder ? `${kittyState.remainder}${tail}` : tail;
            kittyState.remainder = "";
            if (remaining) {
              batcher.push(remaining);
            }
            batcher.flush();
            void this.webview?.postMessage({
              type: "detached",
              tabId: session.tabId,
              reason
            });
          })
          .catch(() => undefined);
      });

      if (session.pendingPrefill.length > 0) {
        session.prefillTimer = setTimeout(() => {
          flushPendingPrefill();
        }, 80);
      }
    } catch (err) {
      if (session.seq !== seq || !this.sessions.has(session.tabId)) {
        return;
      }
      session.connectionState = "detached";
      const msg = err instanceof Error ? err.message : String(err);
      void this.webview?.postMessage({
        type: "detached",
        tabId: session.tabId,
        reason: msg
      });
    }
  }
}

const PERSISTED_PANEL_HERDR_TABS_KEY = "agentResume.openHerdrPanelTabs.v1";

/** Bottom Panel WebviewView host (`terminalLocation === "panel"`). */
export class TerminalPanelViewProvider implements vscode.WebviewViewProvider {
  private view: vscode.WebviewView | undefined;
  private pendingPreserveFocusReveal = false;
  private workspaceState: vscode.Memento | undefined;
  private isDisposing = false;
  private sessionCallbacks: HerdrWebviewSessionCallbacks = {};
  private readonly host: MultiTabWebviewTerminalHost;

  constructor() {
    this.host = new MultiTabWebviewTerminalHost({
      persistHerdrState: false,
      closeContainerOnLastTab: false,
      defaultRows: 24,
      ensureSurfaceVisible: (preserveFocus) => {
        if (this.view) {
          this.view.show(preserveFocus === true);
          return;
        }
        if (preserveFocus === true) {
          this.pendingPreserveFocusReveal = true;
          return;
        }
        void vscode.commands.executeCommand(`${TERMINAL_PANEL_VIEW_ID}.focus`);
      },
      isSurfaceVisible: () => Boolean(this.view?.visible),
      onHerdrTabsChanged: (tabs) => {
        if (this.workspaceState && !this.isDisposing) {
          void this.workspaceState.update(PERSISTED_PANEL_HERDR_TABS_KEY, tabs);
        }
      },
      onHerdrInput: (address, data) => this.sessionCallbacks.onInput?.(address, data),
      onHerdrClosed: (address) => this.sessionCallbacks.onClosed?.(address),
      onHerdrActiveChanged: (address) => this.sessionCallbacks.onActiveChanged?.(address)
    });
  }

  setSessionCallbacks(callbacks: HerdrWebviewSessionCallbacks | undefined): void {
    this.sessionCallbacks = callbacks ?? {};
  }

  getActiveHerdrAddress(): string | undefined {
    return this.host.getActiveHerdrAddress();
  }

  getOpenHerdrAddresses(): string[] {
    return this.host.getOpenHerdrAddresses();
  }

  isHerdrFocused(address: string): boolean {
    return this.host.isHerdrFocused(address);
  }

  closeHerdr(address: string): boolean {
    return this.host.closeHerdr(address);
  }

  setHistoryLinesProvider(provider: (() => number) | undefined): void {
    this.host.setHistoryLinesProvider(provider);
  }

  setWorkspaceState(state: vscode.Memento | undefined): void {
    this.workspaceState = state;
    this.isDisposing = false;
  }

  restorePersistedHerdrTabs(
    tracker: HerdrWebviewTracker,
    liveAddresses: Set<string>,
    createNativeFallback: (
      tracker: HerdrWebviewTracker,
      address: string,
      title: string
    ) => () => void,
    skipAddresses?: Set<string>
  ): void {
    if (!this.workspaceState || this.isDisposing) {
      return;
    }
    const saved = this.workspaceState.get<Array<{ address: string; title: string }>>(
      PERSISTED_PANEL_HERDR_TABS_KEY
    );
    if (!saved?.length || liveAddresses.size === 0) {
      return;
    }
    const valid = saved.filter((item) => item?.address && liveAddresses.has(item.address));
    if (valid.length !== saved.length) {
      void this.workspaceState.update(PERSISTED_PANEL_HERDR_TABS_KEY, valid);
    }
    for (const item of valid) {
      if (!this.host.hasHerdr(item.address) && !skipAddresses?.has(item.address)) {
        const title = item.title || item.address;
        this.host.openHerdr(
          tracker,
          item.address,
          title,
          createNativeFallback(tracker, item.address, title),
          item === valid[0],
          false
        );
      }
    }
  }

  setExtensionContext(context: vscode.ExtensionContext | undefined): void {
    this.host.setExtensionContext(context);
  }

  setTracker(tracker: HerdrWebviewTracker | undefined): void {
    this.host.setTracker(tracker);
  }

  resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    this.host.attachWebview(webviewView.webview);
    if (this.pendingPreserveFocusReveal) {
      this.pendingPreserveFocusReveal = false;
      webviewView.show(true);
    }
    webviewView.onDidChangeVisibility(() => {
      this.host.syncHerdrFocus();
    });
    webviewView.onDidDispose(() => {
      if (this.view === webviewView) {
        this.view = undefined;
        this.host.detachWebview(false);
      }
    });
  }

  hasHerdr(address: string): boolean {
    return this.host.hasHerdr(address);
  }

  revealHerdr(address: string, preserveFocus = false): boolean {
    return this.host.revealHerdr(address, preserveFocus);
  }

  sendHerdrInput(address: string, text: string, preserveFocus = false): Promise<boolean> {
    return this.host.sendHerdrInput(address, text, preserveFocus);
  }

  refreshHerdrTitles(resolveTitle: (address: string) => string | undefined): void {
    this.host.refreshHerdrTitles(resolveTitle);
  }

  openHerdr(
    tracker: HerdrWebviewTracker,
    address: string,
    title: string,
    onFallbackToNative: () => void,
    activate = true,
    revealSurface = true,
    preserveFocus = false
  ): void {
    this.host.openHerdr(
      tracker,
      address,
      title,
      onFallbackToNative,
      activate,
      revealSurface,
      preserveFocus
    );
  }

  disposeAll(): void {
    this.isDisposing = true;
    this.host.disposeAll();
  }
}

/** Singleton Multi-Tab Editor WebviewPanel host (`terminalLocation === "editorBeside"`). */
export class EditorWebviewTerminalHost {
  private panel: vscode.WebviewPanel | undefined;
  private extensionUri: vscode.Uri | undefined;
  private tracker: HerdrWebviewTracker | undefined;
  private sessionCallbacks: HerdrWebviewSessionCallbacks = {};
  private readonly host: MultiTabWebviewTerminalHost;

  constructor() {
    this.host = new MultiTabWebviewTerminalHost({
      persistHerdrState: true,
      closeContainerOnLastTab: true,
      defaultRows: 36,
      ensureSurfaceVisible: (preserveFocus) => {
        if (this.panel) {
          this.panel.reveal(undefined, preserveFocus === true);
          return;
        }
        this.createPanel({
          viewColumn: vscode.ViewColumn.Beside,
          preserveFocus: preserveFocus === true
        });
      },
      isSurfaceVisible: () => Boolean(this.panel?.visible && this.panel?.active),
      onLastTabClosed: () => {
        const panel = this.panel;
        this.panel = undefined;
        panel?.dispose();
      },
      onHerdrInput: (address, data) => this.sessionCallbacks.onInput?.(address, data),
      onHerdrClosed: (address) => this.sessionCallbacks.onClosed?.(address),
      onHerdrActiveChanged: (address) => this.sessionCallbacks.onActiveChanged?.(address)
    });
  }

  setSessionCallbacks(callbacks: HerdrWebviewSessionCallbacks | undefined): void {
    this.sessionCallbacks = callbacks ?? {};
  }

  getActiveHerdrAddress(): string | undefined {
    return this.host.getActiveHerdrAddress();
  }

  getOpenHerdrAddresses(): string[] {
    return this.host.getOpenHerdrAddresses();
  }

  isHerdrFocused(address: string): boolean {
    return this.host.isHerdrFocused(address);
  }

  closeHerdr(address: string): boolean {
    return this.host.closeHerdr(address);
  }

  setHistoryLinesProvider(provider: (() => number) | undefined): void {
    this.host.setHistoryLinesProvider(provider);
  }

  setExtensionContext(context: vscode.ExtensionContext | undefined): void {
    this.extensionUri = context?.extensionUri;
    this.host.setExtensionContext(context);
  }

  setTracker(tracker: HerdrWebviewTracker | undefined): void {
    this.tracker = tracker;
    this.host.setTracker(tracker);
  }

  hasHerdr(address: string): boolean {
    return this.host.hasHerdr(address);
  }

  revealHerdr(address: string, preserveFocus = false): boolean {
    return this.host.revealHerdr(address, preserveFocus);
  }

  sendHerdrInput(address: string, text: string, preserveFocus = false): Promise<boolean> {
    return this.host.sendHerdrInput(address, text, preserveFocus);
  }

  refreshHerdrTitles(resolveTitle: (address: string) => string | undefined): void {
    this.host.refreshHerdrTitles(resolveTitle);
  }

  openHerdr(
    tracker: HerdrWebviewTracker,
    address: string,
    title: string,
    onFallbackToNative: () => void,
    activate = true,
    revealSurface = true,
    preserveFocus = false
  ): void {
    if (!this.extensionUri) {
      onFallbackToNative();
      return;
    }
    this.host.openHerdr(
      tracker,
      address,
      title,
      onFallbackToNative,
      activate,
      revealSurface,
      preserveFocus
    );
  }

  restorePanel(
    deserializedPanel: vscode.WebviewPanel,
    state: unknown,
    tracker: HerdrWebviewTracker | undefined,
    createNativeFallback: (
      tracker: HerdrWebviewTracker,
      address: string,
      title: string
    ) => () => void,
    liveAddresses?: Set<string>
  ): void {
    const resolvedTracker = tracker ?? this.tracker;
    const parsed = state as PersistedEditorState | undefined;
    const restoredTabs: Array<{ address: string; title: string }> = [];
    const pushTab = (rawAddress: string, rawTitle: string | undefined): void => {
      const address = rawAddress.trim();
      if (!address || (liveAddresses && !liveAddresses.has(address))) {
        return;
      }
      const title =
        typeof rawTitle === "string" && rawTitle.trim() ? rawTitle.trim() : address;
      restoredTabs.push({ address, title });
    };

    if (Array.isArray(parsed?.herdrTabs)) {
      for (const item of parsed.herdrTabs) {
        if (typeof item?.address === "string") {
          pushTab(item.address, item.title);
        }
      }
    } else if (typeof parsed?.address === "string" && parsed.address.trim()) {
      pushTab(parsed.address, parsed.title);
    } else if (typeof parsed?.terminalId === "string" && parsed.terminalId.trim()) {
      pushTab(parsed.terminalId, parsed.title);
    }

    if (restoredTabs.length === 0 || !resolvedTracker || !this.extensionUri) {
      deserializedPanel.dispose();
      return;
    }

    const viewColumn = deserializedPanel.viewColumn ?? vscode.ViewColumn.Beside;
    const preserveFocus = !deserializedPanel.active;
    deserializedPanel.dispose();

    const activeId = typeof parsed?.activeTabId === "string" ? parsed.activeTabId : undefined;
    for (const item of restoredTabs) {
      const tabId = `herdr:${item.address}`;
      const isActive = activeId ? tabId === activeId : item === restoredTabs[0];
      this.host.openHerdr(
        resolvedTracker,
        item.address,
        item.title,
        createNativeFallback(resolvedTracker, item.address, item.title),
        isActive,
        false,
        !isActive
      );
    }

    if (!this.panel) {
      this.createPanel({ viewColumn, preserveFocus });
    } else if (!preserveFocus) {
      this.panel.reveal(viewColumn, false);
    }
  }

  disposeAll(): void {
    const panel = this.panel;
    this.panel = undefined;
    this.host.disposeAll();
    panel?.dispose();
  }

  private createPanel(showOptions: { viewColumn: vscode.ViewColumn; preserveFocus: boolean }): void {
    if (!this.extensionUri || this.panel) {
      return;
    }

    const config = readWebviewTerminalConfig();
    const fonts = resolveLocalTerminalFonts(config.fontFamily);
    const panel = vscode.window.createWebviewPanel(
      HERDR_WEBVIEW_VIEW_TYPE,
      "Herdr Terminal",
      showOptions,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [
          vscode.Uri.joinPath(this.extensionUri, "media"),
          vscode.Uri.joinPath(this.extensionUri, "vendor"),
          ...fonts.resourceRoots
        ]
      }
    );
    panel.iconPath = vscode.Uri.joinPath(this.extensionUri, "resources", "icon.png");
    this.panel = panel;
    this.host.attachWebview(panel.webview, fonts.resourceRoots);

    panel.onDidChangeViewState(() => {
      this.host.syncHerdrFocus();
    });

    panel.onDidDispose(() => {
      if (this.panel === panel) {
        this.panel = undefined;
        this.host.detachWebview(true);
      }
    });
  }
}

export const terminalPanelViewProvider = new TerminalPanelViewProvider();
export const editorWebviewTerminalHost = new EditorWebviewTerminalHost();
