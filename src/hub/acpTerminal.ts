import * as path from 'node:path';
import type { HcTerminal } from '../hc/types';

export interface HerdrAcpTerminalMeta {
  chatId: string;
  provider?: string;
  socketPath?: string;
  acpSessionId?: string;
  panelHome?: string;
  cwd?: string;
}

const ARP_ACP_BIN_RE = /^arp-acp(?:\.(?:cjs|mjs|js))?$/i;

function parseArpAcpArgv(argv?: string[]): Partial<HerdrAcpTerminalMeta> | undefined {
  if (!Array.isArray(argv) || argv.length === 0) {
    return undefined;
  }
  const entryIdx = argv.findIndex(
    (arg) => typeof arg === 'string' && ARP_ACP_BIN_RE.test(path.basename(arg))
  );
  if (entryIdx < 0) {
    return undefined;
  }

  const parsed: Partial<HerdrAcpTerminalMeta> = {};
  for (let i = entryIdx + 1; i < argv.length; i++) {
    const arg = argv[i];
    if (typeof arg !== 'string') {
      continue;
    }
    const readVal = (flag: string, shortFlag?: string): string | undefined => {
      if (arg === flag || (shortFlag && arg === shortFlag)) {
        const next = argv[i + 1];
        if (typeof next === 'string') {
          i++;
          return next.trim() || undefined;
        }
        return undefined;
      }
      if (arg.startsWith(`${flag}=`)) {
        return arg.slice(flag.length + 1).trim() || undefined;
      }
      return undefined;
    };

    const chatId = readVal('--chat-id');
    if (chatId !== undefined) {
      parsed.chatId = chatId;
      continue;
    }
    const provider = readVal('--provider', '-p');
    if (provider !== undefined) {
      parsed.provider = provider;
      continue;
    }
    const socketPath = readVal('--socket');
    if (socketPath !== undefined) {
      parsed.socketPath = socketPath;
      continue;
    }
    const panelHome = readVal('--panel-home');
    if (panelHome !== undefined) {
      parsed.panelHome = panelHome;
      continue;
    }
    const cwd = readVal('--cwd');
    if (cwd !== undefined) {
      parsed.cwd = cwd;
    }
  }
  return parsed;
}

/**
 * Extract authoritative metadata for a Herdr-hosted `arp-acp` terminal.
 * Launch `argv` flags take precedence over mutable `hc` labels so child processes
 * cannot hijack `arp.acp.chat_id` / `arp.acp.provider` / `arp.acp.sock`.
 */
export function extractHerdrAcpTerminalMeta(
  term: Pick<Partial<HcTerminal>, 'argv' | 'foreground' | 'labels'>
): HerdrAcpTerminalMeta | undefined {
  const labelChatId = term.labels?.['arp.acp.chat_id']?.trim() || undefined;
  const labelProvider = term.labels?.['arp.acp.provider']?.trim() || undefined;
  const labelSock = term.labels?.['arp.acp.sock']?.trim() || undefined;
  const labelSessionId = term.labels?.['arp.acp.session_id']?.trim() || undefined;

  const argvMeta = parseArpAcpArgv(term.argv) ?? parseArpAcpArgv(term.foreground?.argv);
  if (argvMeta) {
    const chatId = argvMeta.chatId || labelChatId;
    if (!chatId) {
      return undefined;
    }
    const labelsMatchChat = !labelChatId || labelChatId === chatId;
    return {
      chatId,
      provider: argvMeta.provider || (labelsMatchChat ? labelProvider : undefined),
      socketPath: argvMeta.socketPath || (labelsMatchChat ? labelSock : undefined),
      acpSessionId: labelsMatchChat ? labelSessionId : undefined,
      panelHome: argvMeta.panelHome,
      cwd: argvMeta.cwd,
    };
  }

  if (!labelChatId) {
    return undefined;
  }
  return {
    chatId: labelChatId,
    provider: labelProvider,
    socketPath: labelSock,
    acpSessionId: labelSessionId,
  };
}

/**
 * Returns ACP terminal metadata only for local Herdr terminals (remote SSH machine
 * terminals carry `<machine>/<addr>` and cannot open local Agent Resume ACP views).
 */
export function isLocalHerdrAcpTerminal(
  term: Pick<Partial<HcTerminal>, 'address' | 'argv' | 'foreground' | 'labels'>
): HerdrAcpTerminalMeta | undefined {
  if (term.address?.includes('/')) {
    return undefined;
  }
  return extractHerdrAcpTerminalMeta(term);
}
