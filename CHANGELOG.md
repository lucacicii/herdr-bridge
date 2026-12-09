# Changelog

Languages: [English](#english) | [简体中文](#简体中文)

This file is used for VS Code Marketplace / Open VSX release notes and follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

本文件用于 VS Code Marketplace / Open VSX 发布说明，格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## English

### [Unreleased]

#### Changed

- **`install:local` installs into VS Code only**: the local install script now always runs with `--editors=code --require-all` and fails loudly when the `code` CLI is missing; Antigravity IDE remains available through `install:local-antigravity`.

### [0.7.0]

#### Removed

- **Legacy sidebar TreeViews**: removed the `Sessions`, `Status`, and `Terminals` tree providers (~550 lines) together with their manifest contributions; the unified **Herdr Bridge** Webview panel is now the only sidebar view.

### [0.6.5]

#### Fixed

- **Authoritative ACP terminal metadata**: added `src/hub/acpTerminal.ts` so ACP-backed terminals resolve their real session metadata instead of being treated as plain terminals.
- **Open ACP sessions in the ACP view**: previewing or resuming an ACP session now lands in the ACP view rather than opening a raw terminal.

### [0.6.4]

#### Fixed

- **`herdr.seen` read status sync**: read/unread state now travels both ways between VS Code and `Herdr.app` (`src/hub/sessionState.ts`), so clearing a badge in one surface clears it in the other.

### [0.6.3]

#### Changed

- **Marketplace/Open VSX metadata**: refreshed keywords, description, and the bilingual README layout (English first) for better discoverability.

### [0.6.2]

#### Added

- **Dynamic session binding and terminal title sync**: new `src/hub/dynamicSessionTracker.ts` resolves the real session running inside each terminal — OMP TTY records, Claude Code PID session files, open file handles plus `/new` baselines for `agy`/`codex`/`pi` — and keeps sidebar rows, Native terminal tabs, and XTerm Webview titles in sync, including newly created terminals and `/new` or `/clear` resets.

### [0.6.1]

#### Fixed

- Settings icon in the sidebar header replaced with a crisp cog SVG.

### [0.6.0]

#### Added

- **Remote SSH machine management**: reads `~/.ssh/config` (`src/hc/sshConfig.ts`), groups servers in the sidebar, and adds/connects/logs in plus launches persistent terminals or remote Spaces on a host.
- **Machines settings section**: manage hosts from the in-editor Settings page.

### [0.5.0]

#### Added

- **Customizable context menus**: `herdrBridge.terminalMenu.mainActions` / `itemOrder` and `herdrBridge.spaceMenu.mainActions` / `itemOrder` control which terminal and Space actions sit outside Show More and in what order.
- **Webview settings page**: read and write every `herdrBridge.*` setting from inside the panel (`settingsSchema.ts` / `settingsIO.ts` / `settingsPanel.ts`).

### [0.4.0]

#### Added

- **Unified sidebar WebviewView panel** (`sidebarWebviewProvider.ts`): live agent icons (OMP, Claude Code, Antigravity, Codex, Pi, Grok, OpenCode, Prime) with Needs You / Working / Done / Idle grouping.
- **Local install scripts**: `scripts/install-local.mjs` for one-command installs into supported editors.

### [0.3.0]

#### Fixed

- **ARP session resolution**: `resolveForTerminal` and `invokeArpActionForTerminal` now require an exact provider + id match instead of guessing from cwd, title, or `updatedAt`.
- **Space assignment**: a single `herdr.space` + workspace label write; `runAndOpen` reports `spaceId` only when the assignment actually succeeded.
- **Link/Unlink delegation**: both actions now call Agent Resume Panel's `linkSessionToTerminal` / `unlinkSessionFromTerminal`, keeping the "terminal already runs another session" conflict guard.

### [0.2.3]

#### Fixed

- Space resolution falls back to the `herdr.space` label when the `Herdr.app` window is closed.

### [0.2.2]

#### Fixed

- Ghost terminals no longer appear after a window reload.
- Early TUI output is buffered instead of being dropped before the terminal finishes attaching.

### [0.2.1]

#### Fixed

- Terminal names are sanitized before the `terminal.run` RPC.

### [0.2.0]

#### Added

- **Agent Resume Panel integration**: dynamic session title sync, terminal context actions for Preview / Note / GTD, and manual Link / Unlink.
- Persistent terminal restore after reload and correct window handling on `killTerminal`.

#### Changed

- Extension renamed to `herdr-core-bridge` / **Herdr Core Bridge**; categories set to `AI` / `Other` (valid Marketplace values).

### [0.1.1]

#### Fixed

- Activity Bar icon cache busted with `resources/activity-icon.svg`, and the icon aligned with the Herdr Bridge logo.

### [0.1.0]

#### Added

- First release: connect to the `hc` daemon, monitor live agent session state, attach PTYs in Native or XTerm Webview mode, sync Herdr Spaces, and send `@path#L` references from the editor.

## 简体中文

### [Unreleased]

#### 变更

- **`install:local` 只安装到 VS Code**：本地安装脚本固定使用 `--editors=code --require-all`，找不到 `code` CLI 时直接报错；Antigravity IDE 仍可用 `install:local-antigravity`。

### [0.7.0]

#### 移除

- **移除旧版侧边栏 TreeView**：删除 `Sessions`、`Status`、`Terminals` 三个 TreeProvider（约 550 行）及其 manifest 声明；侧边栏只保留统一的 **Herdr Bridge** Webview 面板。

### [0.6.5]

#### 修复

- **ACP 终端权威元数据**：新增 `src/hub/acpTerminal.ts`，让 ACP 终端解析出真实会话元数据，不再被当成普通终端处理。
- **在 ACP 视图中打开 ACP 会话**：预览或恢复 ACP 会话会落到 ACP 视图，而不是打开一个裸终端。

### [0.6.4]

#### 修复

- **`herdr.seen` 已读状态双向同步**：VS Code 与 `Herdr.app` 之间双向同步已读/未读状态（`src/hub/sessionState.ts`），一侧清掉角标另一侧同步消失。

### [0.6.3]

#### 变更

- **Marketplace / Open VSX 元数据**：优化关键词、描述与双语 README 结构（英文在前），提升检索命中。

### [0.6.2]

#### 新增

- **动态会话绑定与终端标题同步**：新增 `src/hub/dynamicSessionTracker.ts`，解析每个终端内真正运行的会话 —— OMP TTY 记录、Claude Code PID 会话文件、`agy`/`codex`/`pi` 的打开文件句柄与 `/new` 基线 —— 并实时同步侧边栏行、Native 标签页与 XTerm Webview 标题，覆盖新建终端与 `/new`、`/clear` 重置。

### [0.6.1]

#### 修复

- 侧边栏标题栏设置图标改为清晰的 cog SVG。

### [0.6.0]

#### 新增

- **远程 SSH 机器管理**：读取 `~/.ssh/config`（`src/hc/sshConfig.ts`），侧边栏按服务器分组，支持添加 / 连接 / 登录，并在远程主机上启动持久化终端或远程 Space。
- **Machines 设置区**：在编辑器内设置页管理远程主机。

### [0.5.0]

#### 新增

- **可自定义右键菜单**：`herdrBridge.terminalMenu.mainActions` / `itemOrder` 与 `herdrBridge.spaceMenu.mainActions` / `itemOrder` 控制终端与 Space 操作哪些露在 Show More 之外、以什么顺序展示。
- **Webview 设置页**：在面板内读写全部 `herdrBridge.*` 设置（`settingsSchema.ts` / `settingsIO.ts` / `settingsPanel.ts`）。

### [0.4.0]

#### 新增

- **统一侧边栏 WebviewView 面板**（`sidebarWebviewProvider.ts`）：展示 OMP、Claude Code、Antigravity、Codex、Pi、Grok、OpenCode、Prime 图标，并按 Needs You / Working / Done / Idle 分组。
- **本地安装脚本**：`scripts/install-local.mjs`，一条命令安装到支持的编辑器。

### [0.3.0]

#### 修复

- **ARP 会话解析**：`resolveForTerminal` 与 `invokeArpActionForTerminal` 改为要求 provider + id 精确匹配，不再用 cwd、标题或 `updatedAt` 猜测。
- **Space 归属**：单次写入 `herdr.space` + workspace 标签；`runAndOpen` 仅在赋值确实成功时返回 `spaceId`。
- **Link/Unlink 委托**：改为调用 Agent Resume Panel 的 `linkSessionToTerminal` / `unlinkSessionFromTerminal`，保留"终端已在运行其他会话"的冲突保护。

### [0.2.3]

#### 修复

- `Herdr.app` 窗口关闭时，Space 解析回退读取 `herdr.space` 标签。

### [0.2.2]

#### 修复

- 重载窗口后不再出现幽灵终端。
- 终端附着完成前的早期 TUI 输出改为缓冲，不再丢字。

### [0.2.1]

#### 修复

- 调用 `terminal.run` RPC 前清洗终端名称。

### [0.2.0]

#### 新增

- **Agent Resume Panel 集成**：动态会话标题同步、终端右键 Preview / Note / GTD 操作，以及手动 Link / Unlink。
- 重载后恢复持久化终端，`killTerminal` 正确处理窗口关闭。

#### 变更

- 扩展更名为 `herdr-core-bridge` / **Herdr Core Bridge**；类目改为 `AI` / `Other`（Marketplace 合法值）。

### [0.1.1]

#### 修复

- 用 `resources/activity-icon.svg` 击穿 Activity Bar 图标缓存，图标与 Herdr Bridge logo 对齐。

### [0.1.0]

#### 新增

- 首个版本：连接 `hc` 守护进程、监控 Agent 会话状态、Native / XTerm Webview 双模式附着 PTY、同步 Herdr Spaces，并支持从编辑器发送 `@path#L` 代码引用。
