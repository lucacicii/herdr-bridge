import * as path from 'path';
import * as vscode from 'vscode';
import type { HcTerminal } from '../hc/types';
import { extractHerdrAcpTerminalMeta } from '../hub/acpTerminal';
import type { HerdrHub } from '../hub/herdrHub';
import { t } from '../i18n';

const PENDING_RESTORE_KEY = 'herdrBridge.pendingSessionRestore';
const PENDING_RESTORE_TTL_MS = 5 * 60 * 1000;
const ACTIVATION_RESTORE_DELAY_MS = 750;

interface PendingSessionRestore {
  address: string;
  folder: string;
  title?: string;
  expiresAt: number;
}

function normalizeFolder(folder: string): string {
  const resolved = path.resolve(folder);
  return process.platform === 'win32' || process.platform === 'darwin'
    ? resolved.toLowerCase()
    : resolved;
}

export function resolveRestoreFolder(term: HcTerminal, arpProjectPath?: string): string | undefined {
  return (
    arpProjectPath?.trim() ||
    extractHerdrAcpTerminalMeta(term)?.cwd?.trim() ||
    term.cwd?.trim() ||
    undefined
  );
}

export async function restoreSessionInNewWindow(options: {
  state: vscode.Memento;
  term: HcTerminal;
  arpProjectPath?: string;
}): Promise<void> {
  const { state, term } = options;
  if (term.state !== 'live') {
    void vscode.window.showWarningMessage(t('Session is no longer available.'));
    return;
  }
  const folder = resolveRestoreFolder(term, options.arpProjectPath);
  if (!folder) {
    void vscode.window.showWarningMessage(t('Session has no working directory.'));
    return;
  }
  const pending: PendingSessionRestore = {
    address: term.address,
    folder,
    title: term.title || term.name || undefined,
    expiresAt: Date.now() + PENDING_RESTORE_TTL_MS,
  };
  await state.update(PENDING_RESTORE_KEY, pending);
  try {
    await vscode.commands.executeCommand('vscode.openFolder', vscode.Uri.file(folder), {
      forceNewWindow: true,
    });
  } catch (err) {
    await state.update(PENDING_RESTORE_KEY, undefined);
    throw err;
  }
}

export async function consumePendingSessionRestore(options: {
  state: vscode.Memento;
  hub: HerdrHub;
  openTerminal: (address: string) => Promise<unknown>;
}): Promise<void> {
  const pending = options.state.get<PendingSessionRestore>(PENDING_RESTORE_KEY);
  if (!pending || typeof pending.address !== 'string' || typeof pending.folder !== 'string') {
    if (pending) {
      await options.state.update(PENDING_RESTORE_KEY, undefined);
    }
    return;
  }
  if (Date.now() > pending.expiresAt) {
    await options.state.update(PENDING_RESTORE_KEY, undefined);
    return;
  }
  const target = normalizeFolder(pending.folder);
  const matches = (vscode.workspace.workspaceFolders ?? []).some(
    (folder) => folder.uri.scheme === 'file' && normalizeFolder(folder.uri.fsPath) === target
  );
  if (!matches) {
    return;
  }
  await options.state.update(PENDING_RESTORE_KEY, undefined);
  await new Promise<void>((resolve) => setTimeout(resolve, ACTIVATION_RESTORE_DELAY_MS));
  const fresh = await options.hub.client
    .getTerminal(pending.address)
    .catch(() => options.hub.getTerminalById(pending.address));
  if (!fresh || fresh.state !== 'live') {
    void vscode.window.showWarningMessage(t('Session is no longer available.'));
    return;
  }
  const handle = await options.openTerminal(pending.address).catch(() => undefined);
  if (!handle) {
    void vscode.window.showWarningMessage(t('Failed to restore session.'));
  }
}
