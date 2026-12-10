import * as vscode from 'vscode';
import type { HcTerminal } from '../hc/types';
import type { HerdrHub } from '../hub/herdrHub';
import { t } from '../i18n';
import type { TerminalManager } from '../terminal/manager';
import {
  asTerminal,
  pickTerminalTarget,
  prefillTerminal,
  projectFolderForCwd,
  terminalCwd,
} from './selectionTarget';

const CLIPBOARD_SETTLE_MS = 60;

/**
 * Reads the focused terminal selection through the clipboard. The previous clipboard
 * text is restored before returning, so the copy shortcut leaves no trace.
 */
export async function readTerminalSelection(
  terminal?: vscode.Terminal
): Promise<string> {
  const previous = await vscode.env.clipboard.readText();
  try {
    terminal?.show(false);
  } catch {
    return '';
  }
  // Clearing first makes "copy wrote nothing" distinguishable from a stale clipboard.
  await vscode.env.clipboard.writeText('');
  let text = '';
  try {
    await vscode.commands.executeCommand('workbench.action.terminal.copySelection');
    text = await vscode.env.clipboard.readText();
    if (text === '') {
      // The copy command can complete after the clipboard event; give it one more beat.
      await new Promise<void>((resolve) => setTimeout(resolve, CLIPBOARD_SETTLE_MS));
      text = await vscode.env.clipboard.readText();
    }
  } finally {
    await vscode.env.clipboard.writeText(previous);
  }
  return text.trim() === '' ? '' : text;
}

export interface TerminalSelectionDelivery {
  text: string;
  sourceTerminalId?: string;
  /** Project folder to rank targets by when the source terminal is not a Herdr terminal. */
  projectFolder?: string;
  labelFor?: (term: HcTerminal) => string;
}

/** Inserts selected terminal text into another terminal without submitting it. */
export async function sendTerminalTextSelection(
  hub: HerdrHub,
  terminalManager: TerminalManager,
  globalState: vscode.Memento | undefined,
  delivery: TerminalSelectionDelivery
): Promise<void> {
  if (!delivery.text.trim()) {
    void vscode.window.showInformationMessage(t('Select text in the terminal first.'));
    return;
  }

  const source = delivery.sourceTerminalId
    ? hub.getTerminalById(delivery.sourceTerminalId)
    : undefined;
  const target = await pickTerminalTarget({
    hub,
    globalState,
    projectFolder: delivery.projectFolder ?? projectFolderForCwd(source?.cwd),
    excludeTerminalId: delivery.sourceTerminalId,
    labelFor: delivery.labelFor,
    placeHolder: t('Send the terminal selection to which terminal?'),
  });
  if (!target) {
    return;
  }

  await prefillTerminal(terminalManager, target.address, delivery.text);
}

/** Command entry point for the native terminal context menu (`terminalTextSelected`). */
export async function sendNativeTerminalSelection(
  hub: HerdrHub,
  terminalManager: TerminalManager,
  globalState: vscode.Memento | undefined,
  arg: unknown,
  labelFor?: (term: HcTerminal) => string
): Promise<void> {
  const sourceTerminal = asTerminal(arg) ?? vscode.window.activeTerminal;
  const sourceTerminalId = terminalManager.getHerdrTerminalId(sourceTerminal);
  const text = await readTerminalSelection(sourceTerminal);
  if (!text) {
    void vscode.window.showInformationMessage(t('Select text in the terminal first.'));
    return;
  }

  await sendTerminalTextSelection(hub, terminalManager, globalState, {
    text,
    sourceTerminalId,
    projectFolder: projectFolderForCwd(terminalCwd(sourceTerminal)),
    labelFor,
  });
}
