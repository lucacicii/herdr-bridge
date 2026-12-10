import * as path from 'node:path';
import * as vscode from 'vscode';
import type { HcTerminal } from '../hc/types';
import type { HerdrHub } from '../hub/herdrHub';
import { t } from '../i18n';
import type { TerminalManager } from '../terminal/manager';
import { formatTerminalDisplayName } from '../terminal/types';

const REMEMBERED_TARGET_PREFIX = 'herdrBridge.selectionTarget.';

export interface TerminalPickOptions {
  hub: HerdrHub;
  globalState?: vscode.Memento;
  /** Editor folder, terminal cwd, or terminal project folder used to rank terminals. */
  projectFolder?: string;
  excludeTerminalId?: string;
  /** Send straight to the single project-matching terminal instead of asking. */
  autoPickSingleProjectMatch?: boolean;
  labelFor?: (term: HcTerminal) => string;
  placeHolder?: string;
}

type TargetItem = vscode.QuickPickItem & { terminalId?: string };

/** Separator-aware prefix test; Windows compares case-insensitively. */
function isPathWithin(candidate: string, folder: string): boolean {
  const lower = process.platform === 'win32';
  let resolvedCandidate = path.resolve(candidate);
  let resolvedFolder = path.resolve(folder);
  if (lower) {
    resolvedCandidate = resolvedCandidate.toLowerCase();
    resolvedFolder = resolvedFolder.toLowerCase();
  }
  if (resolvedCandidate === resolvedFolder) {
    return true;
  }
  const prefix = resolvedFolder.endsWith(path.sep) ? resolvedFolder : `${resolvedFolder}${path.sep}`;
  return resolvedCandidate.startsWith(prefix);
}

/** Deepest workspace folder containing `target`, if that folder is on disk. */
function workspaceFolderForPath(target: string): vscode.WorkspaceFolder | undefined {
  return (vscode.workspace.workspaceFolders ?? [])
    .filter((folder) => folder.uri.scheme === 'file' && isPathWithin(target, folder.uri.fsPath))
    .sort((a, b) => b.uri.fsPath.length - a.uri.fsPath.length)[0];
}

/** Project folder a terminal belongs to: its workspace folder, else its own cwd. */
export function projectFolderForCwd(cwd: string | undefined): string | undefined {
  if (!cwd) {
    return undefined;
  }
  return workspaceFolderForPath(cwd)?.uri.fsPath ?? cwd;
}

function rememberKey(projectFolder: string | undefined): string {
  return `${REMEMBERED_TARGET_PREFIX}${projectFolder ?? ''}`;
}

async function rememberTarget(
  globalState: vscode.Memento | undefined,
  projectFolder: string | undefined,
  terminalId: string
): Promise<void> {
  await globalState?.update(rememberKey(projectFolder), terminalId);
}

/**
 * Picks the destination terminal: project matches first (remembered target checked),
 * a separator, then every other live terminal. Optionally sends straight to the single
 * project match when `autoPickSingleProjectMatch` is set.
 */
export async function pickTerminalTarget(
  options: TerminalPickOptions
): Promise<HcTerminal | undefined> {
  const labelFor = options.labelFor ?? ((term: HcTerminal) => formatTerminalDisplayName(term));
  const candidates = options.hub
    .getTerminals()
    .filter((term) => term.state === 'live' && term.address !== options.excludeTerminalId);

  if (candidates.length === 0) {
    void vscode.window.showInformationMessage(
      options.excludeTerminalId
        ? t('No other live herdr-core terminal is available.')
        : t('No live herdr-core terminals found.')
    );
    return undefined;
  }

  const projectFolder = options.projectFolder;
  const matches = projectFolder
    ? candidates.filter((term) => isPathWithin(term.cwd, projectFolder))
    : [];
  const others = projectFolder
    ? candidates.filter((term) => !isPathWithin(term.cwd, projectFolder))
    : candidates;
  const remembered = options.globalState?.get<string>(rememberKey(options.projectFolder));

  if (options.autoPickSingleProjectMatch && matches.length === 1) {
    await rememberTarget(options.globalState, options.projectFolder, matches[0].address);
    return matches[0];
  }

  const toItem = (term: HcTerminal): TargetItem => ({
    label: labelFor(term),
    description: term.cwd,
    terminalId: term.address,
    picked: term.address === remembered,
  });

  const items: TargetItem[] = matches.map(toItem);
  if (matches.length > 0 && others.length > 0) {
    items.push({ label: t('Other live terminals'), kind: vscode.QuickPickItemKind.Separator });
  }
  items.push(...others.map(toItem));

  const picked = await vscode.window.showQuickPick(items, {
    placeHolder: options.placeHolder ?? t('Select a herdr-core terminal'),
    matchOnDescription: true,
  });
  if (!picked?.terminalId) {
    return undefined;
  }

  await rememberTarget(options.globalState, options.projectFolder, picked.terminalId);
  const target = candidates.find((term) => term.address === picked.terminalId);
  return target;
}

/** Inserts text into the terminal without submitting it. */
export async function prefillTerminal(
  terminalManager: TerminalManager,
  terminalId: string,
  text: string
): Promise<boolean> {
  const inserted = await terminalManager.prefillTerminal(terminalId, text);
  if (!inserted) {
    void vscode.window.showWarningMessage(t('Terminal {0} is no longer live.', terminalId));
  }
  return inserted;
}

/** Structural test for the `vscode.Terminal` passed by `terminal/context` menus. */
export function asTerminal(arg: unknown): vscode.Terminal | undefined {
  if (!arg || typeof arg !== 'object') {
    return undefined;
  }
  const candidate = arg as vscode.Terminal;
  return typeof candidate.sendText === 'function' && typeof candidate.name === 'string'
    ? candidate
    : undefined;
}

/** cwd requested when the terminal was created, if VS Code recorded it. */
export function terminalCwd(terminal: vscode.Terminal | undefined): string | undefined {
  const options = terminal?.creationOptions;
  if (!options || !('cwd' in options) || options.cwd === undefined) {
    return undefined;
  }
  return typeof options.cwd === 'string' ? options.cwd : options.cwd?.fsPath;
}

/** Herdr terminal id from a command argument, a webview payload, or the active terminal. */
export function terminalIdFromArg(
  hub: HerdrHub,
  terminalManager: TerminalManager,
  arg: unknown
): string | undefined {
  if (typeof arg === 'string' && arg) {
    return hub.getTerminalById(arg)?.address ?? arg;
  }
  if (arg && typeof arg === 'object' && 'terminalId' in arg) {
    const id = (arg as { terminalId?: unknown }).terminalId;
    if (typeof id === 'string' && id) {
      return id;
    }
  }
  return terminalManager.getHerdrTerminalId(asTerminal(arg) ?? vscode.window.activeTerminal);
}
