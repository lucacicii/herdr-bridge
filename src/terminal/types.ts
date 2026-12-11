import * as path from 'node:path';
import type * as vscode from 'vscode';
import type { HcTerminal } from '../hc/types';

export type TerminalMode = 'native' | 'webview';

export type TerminalLocation = 'panel' | 'editorBeside';

export interface HerdrTerminalHandle extends vscode.Disposable {
  readonly terminalId: string;
  readonly mode: TerminalMode;
  readonly location?: TerminalLocation;
  reveal(preserveFocus?: boolean, location?: TerminalLocation): void;
  sendText(text: string, bracketed?: boolean): void;
  updateDisplayName?(displayName: string): void;
  isFocused?(): boolean;
  onDidDispose(listener: () => void): vscode.Disposable;
}

function cleanSnippet(raw: string, maxLen = 48): string {
  const cleaned = raw
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`~#]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) {
    return cleaned;
  }
  return `${cleaned.slice(0, maxLen - 1)}…`;
}

export function formatForegroundCommand(term: HcTerminal): string | undefined {
  const fg = term.foreground;
  if (!fg) {
    const argv0 = term.argv?.[0] ? path.basename(term.argv[0]) : '';
    return argv0 || undefined;
  }
  const name = fg.name?.trim() || (fg.argv?.[0] ? path.basename(fg.argv[0]) : '');
  const argv = fg.argv ?? [];
  if ((name === 'node' || name === 'bun' || name === 'python' || name === 'python3') && argv.length > 1) {
    const script = path.basename(argv[1]);
    const rest = argv.slice(2, 4).filter((a) => !a.startsWith('-'));
    return [script, ...rest].filter(Boolean).join(' ') || name;
  }
  return name || undefined;
}

const FORMAT_CHAR = /\p{Cf}/u;

/**
 * Drops the glyphs agents paint while they work — braille spinner frames, Nerd
 * Font private-use icons, the `π` prompt marker, format characters — so titles
 * read as plain text and compare equal between animation frames.
 */
export function cleanTerminalTitle(raw: string | undefined | null): string {
  if (!raw) {
    return '';
  }
  let cleaned = '';
  for (const ch of raw) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= 0x2800 && cp <= 0x28ff) {
      continue; // braille spinner frames
    }
    if (cp >= 0xe000 && cp <= 0xf8ff) {
      continue; // Nerd Font icons
    }
    if (cp >= 0xf0000) {
      continue; // supplementary private use area
    }
    if (ch === 'π') {
      continue;
    }
    if (FORMAT_CHAR.test(ch)) {
      continue;
    }
    cleaned += ch;
  }
  return cleaned
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatTerminalDisplayName(term: HcTerminal, syncedSessionTitle?: string): string {
  const title =
    syncedSessionTitle?.trim() ||
    cleanTerminalTitle(term.name) ||
    cleanTerminalTitle(term.status?.title) ||
    cleanTerminalTitle(term.title) ||
    (term.status?.msg ? cleanSnippet(term.status.msg) : '') ||
    formatForegroundCommand(term);

  if (!title || title === term.address) {
    return term.address;
  }
  return `${title} (${term.address})`;
}
