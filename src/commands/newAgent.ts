import * as vscode from 'vscode';
import type { HerdrHub } from '../hub/herdrHub';
import { t } from '../i18n';
import type { TerminalManager } from '../terminal/manager';
import { buildEditorReference } from './editorRefs';
import { readTerminalSelection } from './terminalSelection';
import { asTerminal, terminalCwd, terminalIdFromArg } from './selectionTarget';

interface AgentCli {
  label: string;
  command: string;
}

/** Agent CLIs offered by the New Agent picker. */
const AGENT_CLIS: readonly AgentCli[] = [
  { label: 'Claude Code', command: 'claude' },
  { label: 'Codex', command: 'codex' },
  { label: 'Gemini CLI', command: 'gemini' },
  { label: 'OpenCode', command: 'opencode' },
  { label: 'OMP', command: 'omp' },
  { label: 'Antigravity', command: 'agy' },
  { label: 'Pi', command: 'pi' },
  { label: 'Prime', command: 'prime' },
  { label: 'Cursor CLI', command: 'cursor-agent' },
];

function resolveAgentCwd(
  hub: HerdrHub,
  terminalManager: TerminalManager,
  arg: unknown
): string {
  const editor = vscode.window.activeTextEditor;
  const editorFolder = editor ? vscode.workspace.getWorkspaceFolder(editor.document.uri) : undefined;
  if (editorFolder?.uri.scheme === 'file') {
    return editorFolder.uri.fsPath;
  }

  const terminalId = terminalIdFromArg(hub, terminalManager, arg);
  const terminalDir = (terminalId ? hub.getTerminalById(terminalId)?.cwd : undefined) ??
    terminalCwd(asTerminal(arg) ?? vscode.window.activeTerminal);
  if (terminalDir) {
    return terminalDir;
  }

  return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.env.HOME ?? '/';
}

async function newAgentSelection(arg: unknown): Promise<string | undefined> {
  if (
    arg &&
    typeof arg === 'object' &&
    'selection' in arg &&
    typeof arg.selection === 'string'
  ) {
    const selection = arg.selection.trim();
    if (selection) {
      return `Selection from terminal:\n\`\`\`\n${selection}\n\`\`\`\n`;
    }
  }
  const editor = vscode.window.activeTextEditor;
  if (editor && !editor.selection.isEmpty) {
    return buildEditorReference(editor);
  }
  const terminal = asTerminal(arg) ?? (editor ? undefined : vscode.window.activeTerminal);
  if (!terminal) {
    return undefined;
  }
  const selection = (await readTerminalSelection(terminal)).trim();
  return selection
    ? `Selection from terminal "${terminal.name}":\n\`\`\`\n${selection}\n\`\`\`\n`
    : undefined;
}

/** Starts an agent CLI in a new herdr-core terminal rooted at the current project. */
export async function startNewAgent(
  hub: HerdrHub,
  terminalManager: TerminalManager,
  arg?: unknown
): Promise<void> {
  const picked = await vscode.window.showQuickPick(
    AGENT_CLIS.map((agent) => ({
      label: agent.label,
      description: agent.command,
      command: agent.command,
    })),
    { placeHolder: t('Choose an agent to start') }
  );
  if (!picked) {
    return;
  }

  const cwd = resolveAgentCwd(hub, terminalManager, arg);
  const initialText = await newAgentSelection(arg);
  try {
    const created = await hub.client.runTerminal({ cwd, line: picked.command, keep: true });
    await hub.refresh();
    await terminalManager.openTerminal(created.address);
    if (initialText) {
      // The CLI needs a moment to replace the shell before the paste reaches its input.
      await new Promise<void>((resolve) => setTimeout(resolve, 1200));
      if (!(await terminalManager.prefillTerminal(created.address, initialText))) {
        await vscode.env.clipboard.writeText(initialText);
        void vscode.window.showInformationMessage(
          t('Selection copied to the clipboard. Paste it into the new agent.')
        );
      }
    }
  } catch (err) {
    void vscode.window.showErrorMessage(
      t('Failed to start the agent: {0}', err instanceof Error ? err.message : String(err))
    );
  }
}
