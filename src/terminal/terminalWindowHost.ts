import * as vscode from 'vscode';

export interface ArpWindowState {
  open: string[];
  active?: string;
}

export interface ArpTerminalInput {
  address: string;
  data: string;
}

export interface ArpWindowOpenOptions {
  mode?: 'native' | 'webview';
  location?: 'panel' | 'editorBeside';
  title?: string;
  preserveFocus?: boolean;
}

export type ArpWindowOpenResult =
  | { status: 'opened'; hostKind: 'native' | 'webview' }
  | { status: 'focused'; hostKind: 'native' | 'webview' }
  | { status: 'unhandled'; reason: string };

export interface ArpWindowHostApi {
  readonly version: 1;
  readonly onDidChangeWindows: vscode.Event<ArpWindowState>;
  readonly onDidInputTerminal: vscode.Event<ArpTerminalInput>;
  canHostHerdrTerminal(address: string): boolean;
  openHerdrTerminalBuiltIn(
    address: string,
    options?: ArpWindowOpenOptions
  ): Promise<ArpWindowOpenResult>;
  focusHerdrTerminal(address: string): boolean;
  hasHerdrTerminal(address: string): boolean;
  getActiveHerdrTerminal(): string | undefined;
  getOpenHerdrTerminals?(): string[];
  prefillHerdrTerminal(address: string, text: string): Promise<boolean>;
  restoreHerdrTerminals(
    addresses: string[],
    options?: { mode?: 'native' | 'webview'; location?: 'panel' | 'editorBeside' }
  ): Promise<void>;
  closeHerdrTerminal(address: string): boolean;
}

export interface ArpWindowHostProvider {
  getWindowHostSync(): ArpWindowHostApi | undefined;
  getWindowHost(): Promise<ArpWindowHostApi | undefined>;
  readonly onDidChangeWindows: vscode.Event<ArpWindowState>;
  readonly onDidInputTerminal: vscode.Event<ArpTerminalInput>;
}

export interface TerminalWindowHostCallbacks {
  onWindowsChanged(state: ArpWindowState): void;
  onInput(input: ArpTerminalInput): void;
}

export class TerminalWindowHost {
  private openAddresses = new Set<string>();
  private active: string | undefined;
  private lastStateKey = '';
  private readonly disposables: vscode.Disposable[] = [];

  constructor(
    private readonly provider: ArpWindowHostProvider,
    private readonly callbacks: TerminalWindowHostCallbacks
  ) {
    this.disposables.push(
      provider.onDidChangeWindows((state) => this.applyState(state)),
      provider.onDidInputTerminal((input) => this.callbacks.onInput(input))
    );
  }

  dispose(): void {
    for (const disposable of this.disposables) {
      disposable.dispose();
    }
    this.disposables.length = 0;
  }

  getApi(): ArpWindowHostApi | undefined {
    return this.provider.getWindowHostSync();
  }

  async connect(): Promise<ArpWindowHostApi | undefined> {
    const api = await this.provider.getWindowHost();
    if (api) {
      this.syncFromApi(api);
    }
    return api;
  }

  syncFromApi(api = this.getApi()): void {
    if (!api) {
      return;
    }
    try {
      const open = api.getOpenHerdrTerminals?.();
      const active = api.getActiveHerdrTerminal?.();
      if (open) {
        this.applyState(active ? { open, active } : { open });
      }
    } catch {
      // Older or partially activated host API.
    }
  }

  private applyState(state: ArpWindowState): void {
    const open = Array.from(new Set(state.open.filter(Boolean))).sort();
    const active = state.active && open.includes(state.active) ? state.active : undefined;
    const key = `${active ?? ''}|${open.join(',')}`;
    if (key === this.lastStateKey) {
      return;
    }
    this.lastStateKey = key;
    this.openAddresses = new Set(open);
    this.active = active;
    this.callbacks.onWindowsChanged(active ? { open, active } : { open });
  }

  canHost(address: string, api = this.getApi()): boolean {
    if (!api) {
      return false;
    }
    try {
      return api.canHostHerdrTerminal(address) === true;
    } catch {
      return false;
    }
  }

  getActive(api = this.getApi()): string | undefined {
    if (api) {
      try {
        const active = api.getActiveHerdrTerminal();
        if (active) {
          this.active = active;
        }
        return active;
      } catch {
        // Ignore host lookup failures.
      }
    }
    return this.active;
  }

  has(address: string, api = this.getApi()): boolean {
    if (this.openAddresses.has(address)) {
      return true;
    }
    if (!api) {
      return false;
    }
    try {
      return api.hasHerdrTerminal(address) === true;
    } catch {
      return false;
    }
  }

  async open(
    address: string,
    options: ArpWindowOpenOptions = {}
  ): Promise<ArpWindowOpenResult | undefined> {
    const api = this.getApi() ?? (await this.connect());
    if (!api || !this.canHost(address, api)) {
      return undefined;
    }
    let result: ArpWindowOpenResult;
    try {
      result = await api.openHerdrTerminalBuiltIn(address, options);
    } catch {
      return undefined;
    }
    if (!result || result.status === 'unhandled') {
      return undefined;
    }
    if (result.status === 'opened') {
      this.openAddresses.add(address);
    }
    if (!options.preserveFocus) {
      this.active = address;
    }
    return result;
  }

  focus(address: string): boolean {
    const api = this.getApi();
    if (!api) {
      return false;
    }
    try {
      return api.focusHerdrTerminal(address) === true;
    } catch {
      return false;
    }
  }

  async prefill(address: string, text: string): Promise<boolean> {
    const api = this.getApi();
    if (!api) {
      return false;
    }
    try {
      return (await api.prefillHerdrTerminal(address, text)) === true;
    } catch {
      return false;
    }
  }

  async restore(
    addresses: string[],
    options?: { mode?: 'native' | 'webview'; location?: 'panel' | 'editorBeside' }
  ): Promise<boolean> {
    const api = this.getApi() ?? (await this.connect());
    if (!api || !this.canHost('', api)) {
      return false;
    }
    const unique = Array.from(new Set(addresses.filter(Boolean)));
    try {
      const pending = unique.filter((address) => !this.has(address, api));
      if (pending.length > 0) {
        await api.restoreHerdrTerminals(pending, options);
      }
      this.syncFromApi(api);
      return unique.every((address) => this.has(address, api));
    } catch {
      return false;
    }
  }

  close(address: string): boolean {
    const api = this.getApi();
    if (!api) {
      return false;
    }
    try {
      const closed = api.closeHerdrTerminal(address) === true;
      if (closed) {
        this.openAddresses.delete(address);
        if (this.active === address) {
          this.active = undefined;
        }
      }
      return closed;
    } catch {
      return false;
    }
  }
}
