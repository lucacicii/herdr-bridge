import type * as vscode from 'vscode';
import type { HcClient } from '../hc/client';
import type { HerdrHub } from '../hub/herdrHub';

export interface HerdrWebviewTracker {
  readonly client: Pick<HcClient, 'attach'>;
  readonly onDidChange: vscode.Event<void>;
  isDaemonAvailable(): boolean;
  ensureDaemonReady(): Promise<{ available: boolean }>;
}

export function createHerdrWebviewTracker(hub: HerdrHub): HerdrWebviewTracker {
  return {
    client: hub.client,
    onDidChange: hub.onDidChange,
    isDaemonAvailable: () => hub.getConnectionState() === 'connected',
    ensureDaemonReady: async () => {
      await hub.refresh().catch(() => undefined);
      return { available: hub.getConnectionState() === 'connected' };
    },
  };
}
