import * as path from 'node:path';
import * as vscode from 'vscode';
import type { HcTerminal } from '../hc/types';
import type { HerdrHub } from '../hub/herdrHub';
import { t } from '../i18n';
import type { TerminalManager } from '../terminal/manager';
import { pickTerminalTarget, prefillTerminal } from './selectionTarget';

export function buildEditorReference(editor: vscode.TextEditor): string {
  const uri = editor.document.uri;
  const folder = vscode.workspace.getWorkspaceFolder(uri);
  const relPath = folder ? path.relative(folder.uri.fsPath, uri.fsPath) : uri.fsPath;
  const sel = editor.selection;

  if (sel.isEmpty) {
    const line = sel.active.line + 1;
    return `@${relPath}#L${line} `;
  }

  const startLine = sel.start.line + 1;
  const endLine = sel.end.line + 1;
  const rangeTag = startLine === endLine ? `L${startLine}` : `L${startLine}-${endLine}`;
  const selectedText = editor.document.getText(sel).trim();

  if (!selectedText) {
    return `@${relPath}#${rangeTag} `;
  }
  return `@${relPath}#${rangeTag}\n\`\`\`\n${selectedText}\n\`\`\`\n`;
}

function resolveEditor(arg: unknown): vscode.TextEditor | undefined {
  if (arg && typeof arg === 'object' && 'document' in arg && 'selection' in arg) {
    return arg as vscode.TextEditor;
  }
  const active = vscode.window.activeTextEditor;
  if (!(arg instanceof vscode.Uri)) {
    return active;
  }
  if (active?.document.uri.toString() === arg.toString()) {
    return active;
  }
  return (
    vscode.window.visibleTextEditors.find(
      (editor) => editor.document.uri.toString() === arg.toString()
    ) ?? active
  );
}

/** Inserts the `@rel#L` reference into the project's terminal without submitting it. */
export async function sendEditorReferenceToTerminal(
  hub: HerdrHub,
  terminalManager: TerminalManager,
  globalState?: vscode.Memento,
  labelFor?: (term: HcTerminal) => string,
  arg?: unknown
): Promise<void> {
  const editor = resolveEditor(arg);
  if (!editor) {
    void vscode.window.showInformationMessage(t('Open a file in the editor first.'));
    return;
  }

  const folder = vscode.workspace.getWorkspaceFolder(editor.document.uri);
  const projectFolder = folder?.uri.scheme === 'file' ? folder.uri.fsPath : undefined;
  const target = await pickTerminalTarget({
    hub,
    globalState,
    projectFolder,
    autoPickSingleProjectMatch: true,
    labelFor,
    placeHolder: t('Send the code reference to which terminal?'),
  });
  if (!target) {
    return;
  }

  await prefillTerminal(terminalManager, target.address, buildEditorReference(editor));
}
