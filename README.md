# Herdr Core Bridge

**Persistent AI Coding Agent Terminal Manager & Live Session Monitor for VS Code** (`herdr-core` / `hc`)

[![Open VSX Version](https://img.shields.io/open-vsx/v/lucacicii/herdr-core-bridge?label=Open%20VSX&color=3b82f6)](https://open-vsx.org/extension/lucacicii/herdr-core-bridge)
[![Open VSX Downloads](https://img.shields.io/open-vsx/dt/lucacicii/herdr-core-bridge?label=Downloads&color=10b981)](https://open-vsx.org/extension/lucacicii/herdr-core-bridge)
[![VS Code Marketplace](https://img.shields.io/visual-studio-marketplace/v/lucacicii.herdr-core-bridge?label=VS%20Code%20Marketplace&color=007acc)](https://marketplace.visualstudio.com/items?itemName=lucacicii.herdr-core-bridge)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/lucacicii/herdr-bridge/blob/main/LICENSE)

[English](#english) | [中文](#中文) | [日本語](#日本語) | [Changelog](CHANGELOG.md)

---

## English

**Herdr Core Bridge** connects VS Code (and VS Code-based IDEs like Cursor and Antigravity IDE) directly to **[herdr-core (`hc`)](https://github.com/lucacicii/herdr-bridge)** — giving you a unified sidebar to monitor live AI coding agent sessions (**Claude Code**, **OpenAI Codex CLI**, **Antigravity CLI `agy`**, **OMP**, **Pi**, **OpenCode**, **Cursor CLI**, **Grok**, **Prime**), organize persistent PTYs into **Herdr Spaces**, manage **remote SSH machines**, attach terminals in **VS Code Native** or **GPU Webview** mode, and send `@path#L` code references straight from the editor. With **[Agent Resume Panel](https://github.com/lucacicii/agent-resume-panel)** installed, ACP conversations hosted by its `arp-acp` chat runtime also join that same live status board, reporting `working` / `blocked` / `done` / `idle` alongside CLI agents.

### Why Herdr Core Bridge?

- **Persistent PTYs Across Restarts**: Terminals live inside the `hc` daemon, so closing or reloading VS Code never kills your running coding agents. Native terminals automatically restore on startup.
- **Live Agent Session Monitoring**: Groups active sessions into **Needs You** (blocked/error), **Working**, **Done**, and **Idle** with Activity Bar badges, status bar summaries, and OS notifications when an agent needs approval or finishes.
- **Dynamic Session Title Sync (`/new` & `/clear` Aware)**: Automatically resolves the live session running inside each terminal — including newly created terminals and in-PTY `/new` or `/clear` resets — and updates sidebar labels, Native terminal tabs, and GPU Webview titles in real time.
- **Herdr Spaces & Workspaces**: Mirrors Spaces from `Herdr.app` (`herdr.space`), lets you create or rename Spaces, launch terminals directly in a Space, and adopt unassigned terminals.
- **Remote SSH Machine Management**: Add, connect, log in, and launch persistent terminals or remote Spaces on SSH hosts directly from the sidebar or Settings UI.
- **Dual Terminal Host Modes**:
  - **Mode A — VS Code Native (`native`)**: Powered by `vscode.Pseudoterminal` with native shortcuts (`Cmd+F`, `Cmd+K`), drag-and-drop panel layout, live tab title updates, and clickable `path:line` links.
  - **Mode B — Embedded GPU Webview (restty) (`webview`)**: Powered by restty (WebGPU/WebGL2, multi-tab editor/panel hosts, hibernation) with exact shared PTY dimension sync, real focus tracking, bracketed multi-line paste, file drag-and-drop (`@relative/path`), and `path:line` editor navigation.
- **One-Click Code References**: Select code in any editor and right-click `Herdr Bridge: Send Reference (@path#L) to Terminal...` to inject `@relative/path#Lstart-end` with the snippet. The terminal working in the same project is used automatically, ambiguous targets go through a Quick Pick, the chosen terminal is remembered per project, and the text is inserted without pressing Enter.
- **Terminal Selection Handoff**: Right-click a selection in a VS Code native terminal (`Herdr Bridge: Send Terminal Selection to Herdr Terminal...`) to prefill another Herdr terminal with that text without submitting it; the source terminal is excluded from the targets.
- **New Agent From Any Context**: Right-click in an editor or a native terminal and pick `Herdr Bridge: New Agent...` to launch Claude Code, Codex, Gemini CLI, OpenCode, OMP, Antigravity, Pi, Prime, or Cursor CLI in a fresh persistent terminal rooted at the current project (or the invoking terminal's cwd).

### Supported AI Coding Agents

| Agent | Live Status & Icon | Dynamic Session & `/new` Title Sync | Link / Preview / Notes (with ARP) |
| :--- | :---: | :---: | :---: |
| **OMP (`omp`)** | Yes | Exact TTY tracking (`~/.omp/agent/terminal-sessions`) | Yes |
| **Claude Code (`claude`)** | Yes | Exact PID tracking (`~/.claude/sessions`) | Yes |
| **Antigravity (`agy`)** | Yes | Open conversation DB/lock tracking + baseline | Yes |
| **OpenAI Codex (`codex`)** | Yes | Open rollout FD + `/new` baseline tracking | Yes |
| **Pi (`pi`)** | Yes | Open session FD + `/new` baseline tracking | Yes |
| **OpenCode / Cursor / Grok / Prime** | Yes | `/new` & directory baseline tracking | Yes |

### Works Together with Agent Resume Panel

**Herdr Core Bridge** and **[Agent Resume Panel](https://github.com/lucacicii/agent-resume-panel)** ([Marketplace](https://marketplace.visualstudio.com/items?itemName=lucacicii.agent-resume-panel-v2) · [Open VSX](https://open-vsx.org/extension/lucacicii/agent-resume-panel-v2)) form a complementary pair in VS Code:

- **Herdr Core Bridge** manages **live runtime terminals, SSH machines & Spaces** (`hc` daemon, live `working`/`blocked`/`done`/`idle` states, Native & GPU Webview PTY attach, `@path#L` editor references).
- **Agent Resume Panel** manages **session history, GTD & knowledge** (indexed transcripts across Codex, Claude Code, Antigravity, Grok, OpenCode, Pi, Prime Agent, OMP, Cursor; Markdown notes; LLM Summarize / Auto Rename / Handoff).

When both extensions are installed, they automatically connect via an in-editor extension API:

- **Readable Dynamic Session Titles**: Herdr Core Bridge displays matched session titles from Agent Resume Panel across sidebar views, Native terminal tabs, and Webview panels — updating dynamically on `/new`, `/clear`, or auto-rename.
- **One-Click Context Actions**: Right-click any terminal in Herdr Bridge to **Preview**, **Open Note**, or **Set GTD Status** directly in Agent Resume Panel.
- **Manual Link / Unlink**: Right-click any terminal to **Link Terminal to Agent Resume Session...** or unlink it with conflict protection.
- **Restore in New VS Code Window**: right-click a session row to reopen its project folder in a new VS Code window and restore or resume the session there.
- **Seamless Resume & Dispatch**: Agent Resume Panel displays live Herdr status badges in its tree views, auto-resumes Herdr-tracked sessions through Herdr Core Bridge, and syncs project aliases to Herdr Space names.
- **ACP Chat Sessions in the Live Status Board**: terminals hosting Agent Resume Panel's `arp-acp` chat runtime are recognised as agent terminals, so every ACP conversation reports its live `working` / `blocked` / `done` / `idle` state in the same Needs You / Working / Done / Idle groups, title sync, and notifications as CLI agents. The chat runtime, the `arp.acp.*` terminal labels and the ACP view all come from **Agent Resume Panel** (`agentResume.openChatSession`); without it those terminals behave as plain PTYs, and ACP terminals on remote SSH machines stay out of the board.

### Configuration

Release notes live in [CHANGELOG.md](CHANGELOG.md).

- `herdrBridge.terminalMode`: Default terminal mode (`"native"` or `"webview"`).
- `herdrBridge.terminalLocation`: Terminal location when the caller passes none (`"panel"` or `"editorBeside"`).
- `herdrBridge.socketPath`: Custom `hc` Unix socket path (defaults to `HC_SOCKET` or `~/.local/state/herdr-core/default/default.sock`).
- `herdrBridge.autoStartDaemon`: Automatically start `hc server start` when installed (default `true`).
- `herdrBridge.historyLines`: Scrollback history lines requested on attach (default `1000`).
- `herdrBridge.language`: Extension UI language (`"auto"` follows the VS Code display language; `"en"`, `"zh-cn"`, `"ja"` override it).
- `herdrBridge.notifications`: Agent session transition notifications (`"all"`, `"attentionOnly"`, or `"off"`).

### Localization

The extension UI follows the VS Code display language. English, 简体中文, and 日本語 strings live in `src/i18n/messages.ts` (Extension Host UI, sidebar, Settings form) and `package.nls*.json` (Command Palette titles and setting descriptions). The `herdrBridge.language` setting (`auto`, `en`, `zh-cn`, `ja`) overrides the display language; changing it re-renders the open sidebar and Settings panel without a reload. With `auto`, switch with **Configure Display Language** (`zh-cn` or `ja`) and reload the window.

### FAQ

- **How do I install `herdr-core` (`hc`)?**  
  Click **Install hc** in the sidebar connection bar or run `Herdr Bridge: Install herdr-core (hc)` from the Command Palette.
- **Can I keep terminals running when I close VS Code?**  
  Yes. `hc` hosts all PTYs out-of-process. Reopening VS Code automatically reconnects and restores your open Native Herdr terminals.
- **Can I monitor remote SSH agents in the same sidebar?**  
  Yes. Open **Herdr Bridge Settings → Machines** (or run `Herdr Bridge: Add Machine`) to add hosts from `~/.ssh/config` and launch remote terminals.

### Development

```bash
pnpm install
pnpm run typecheck
pnpm run test
pnpm run build
pnpm run smoke:hc
pnpm run package
pnpm run verify:publish
pnpm run release <version>
```

Releases go through `pnpm run release <version>` (or `patch` / `minor` / `major`): it bumps the version, moves the `[Unreleased]` CHANGELOG entries under the new heading in all three languages, runs the checks, commits, tags and pushes, then waits for the GitHub Actions release workflow and verifies the VS Code Marketplace, Open VSX and the GitHub Release. Use `--dry-run` to preview. Press `F5` in VS Code inside this folder to launch the Extension Development Host.

### Support

If **Herdr Core Bridge** saves you time, consider buying me a beer:

- [Ko-fi](https://ko-fi.com/lucacicii)

---

## 中文

**Herdr Core Bridge** 在 VS Code（以及 Cursor、Antigravity IDE 等编辑器）中直接连接本地 **`herdr-core`（`hc`）** 守护进程 —— 提供统一侧边栏实时监控 AI Coding Agent 会话状态（支持 **Claude Code**、**Codex**、**Antigravity `agy`**、**OMP**、**Pi**、**OpenCode**、**Cursor CLI**、**Grok**、**Prime**），按 **Herdr Spaces** 分组管理持久化 PTY 终端，支持 **远程 SSH 主机**、**Native 原生终端 / GPU Webview 双模式附着**，以及从编辑器一键发送 `@path#L` 代码引用。安装 **[Agent Resume Panel](https://github.com/lucacicii/agent-resume-panel)** 后，由其 `arp-acp` 对话运行时承载的 ACP 会话也会进入同一实时状态看板，与 CLI Agent 一样上报 `working` / `blocked` / `done` / `idle` 状态。

### 核心特性

- **编辑器重启不断连的持久化终端**：所有 PTY 均由 `hc` 守护进程托管，关闭或重载 VS Code 不会中断正在运行的 Agent；重启后自动恢复之前打开的 Native 终端。
- **Agent 会话实时监控与提醒**：自动将运行中的 Agent 会话按 **Needs You**（需审批/报错）、**Working**、**Done**、**Idle** 分组，提供 Activity Bar 角标、状态栏汇总及状态跃迁弹窗通知。
- **动态会话标题绑定（支持新建与 `/new` / `/clear` 自动切换）**：自动探测每个终端内正在运行的真实会话（支持 `omp` TTY 记录、`claude` PID 会话文件、`agy`/`codex`/`pi` 打开文件句柄及 `/new` 基线增量追踪），并实时同步更新侧边栏、Native 终端标签页与 GPU Webview 面板标题。
- **Herdr Spaces 与工作区同步**：与 `Herdr.app` 的 Spaces 实时双向同步（`herdr.space`），支持新建/重命名 Space、在指定 Space 内启动终端以及收编未归属终端。
- **远程 SSH 机器管理**：支持自动读取 `~/.ssh/config`、在设置面板与侧边栏直接添加/连接远程机器，并在远程主机上启动持久化终端或管理远程 Spaces。
- **双终端宿主模式无缝切换**：
  - **模式 A（`native`）**：基于 VS Code 原生 `Pseudoterminal` —— 原生快捷键（`Cmd+F`、`Cmd+K`）、自由拖拽分屏、标签页标题动态更新、点击 `path:line` 跳转代码。
  - **模式 B（`webview`）**：内嵌 restty GPU Webview（WebGPU/WebGL2、编辑器/底部面板多标签宿主、休眠）—— 精确同步共享 PTY 尺寸、真实焦点上报、多行 Bracketed Paste、拖入文件自动生成 `@relative/path` 与点击 `path:line` 跳转。
- **代码引用联动**：在代码编辑区选中内容后右键 `Herdr Bridge: Send Reference (@path#L) to Terminal...`，将 `@relative/path#Lstart-end` 与代码片段发送至终端。与编辑器同项目的终端会被自动命中，目标有歧义时弹出选择列表，并按项目记住上次选择；文本只插入、不回车提交。
- **终端选区转投**：在 VS Code 原生终端中选中文本后右键 `Herdr Bridge: Send Terminal Selection to Herdr Terminal...`，即可把文本预填到另一个 Herdr 终端而不自动提交；来源终端不会出现在候选里。
- **任意位置新建智能体**：在编辑器或原生终端中右键 `Herdr Bridge: New Agent...`，选择 Claude Code、Codex、Gemini CLI、OpenCode、OMP、Antigravity、Pi、Prime 或 Cursor CLI，即可以当前项目（或来源终端的工作目录）为根目录启动一个持久化终端。

### 与 Agent Resume Panel 配合使用

**Herdr Core Bridge** 与 **[Agent Resume Panel](https://github.com/lucacicii/agent-resume-panel)**（[Marketplace](https://marketplace.visualstudio.com/items?itemName=lucacicii.agent-resume-panel-v2) · [Open VSX](https://open-vsx.org/extension/lucacicii/agent-resume-panel-v2)）在 VS Code 中形成互补联动：

- **Herdr Core Bridge** 负责**运行态终端、SSH 远程机器与 Space 管理**（连接 `hc` 守护进程、实时 `working`/`blocked`/`done`/`idle` 状态、Native 与 GPU Webview 共享 PTY 附着、发送 `@path#L` 代码引用）。
- **Agent Resume Panel** 负责**历史会话索引、GTD 与知识沉淀**（索引 Codex、Claude Code、Antigravity、Grok、OpenCode、Pi、Prime Agent、OMP、Cursor 历史会话、Markdown 笔记与 LLM 摘要 / 自动重命名 / Handoff）。

同时安装两个扩展时会自动通过内部扩展 API 双向打通：

- **动态可读会话标题同步**：Herdr Core Bridge 会实时匹配 Agent Resume Panel 中的会话标题并展示在侧边栏、Native 终端 Tab 和 Webview 面板上；在终端内新建或执行 `/new` 时自动切换为新会话标题。
- **终端右键快捷操作**：在 Herdr Bridge 终端列表右键即可直接调用 Agent Resume Panel 打开**会话预览**、**Markdown 笔记**或设置 **GTD 状态**。
- **恢复到 VS Code 新窗口**：右键会话行，可在新的 VS Code 窗口中打开其项目文件夹并恢复或重新拉起该会话。
- **手动关联 / 解除关联**：支持右键将任意终端手动绑定或解绑到指定 Agent Resume 会话，并提供冲突校验保护。
- **无缝恢复与别名同步**：Agent Resume Panel 侧边栏会实时展示 Herdr 运行状态徽标、自动通过 Herdr Core Bridge 恢复会话，并将项目别名自动同步为 Herdr Space 名称。
- **ACP 对话纳入实时状态看板**：承载 Agent Resume Panel 的 `arp-acp` 对话运行时的终端会被识别为 Agent 终端，每个 ACP 对话都会以 `working` / `blocked` / `done` / `idle` 状态出现在与 CLI Agent 相同的 Needs You / Working / Done / Idle 分组中，并共享标题同步与状态跃迁通知。对话运行时、`arp.acp.*` 终端标签与 ACP 视图都由 **Agent Resume Panel** 提供（`agentResume.openChatSession`）；未安装时这类终端按普通 PTY 处理，远程 SSH 主机上的 ACP 终端不进入状态看板。

### 配置项

发布说明见 [CHANGELOG.md](CHANGELOG.md)。

- `herdrBridge.terminalMode`：默认终端模式（`"native"` 或 `"webview"`）。
- `herdrBridge.terminalLocation`：调用方未传入位置时的终端打开位置（`"panel"` 或 `"editorBeside"`）。
- `herdrBridge.socketPath`：自定义 `hc` Unix Socket 路径（默认读取 `HC_SOCKET` 或 `~/.local/state/herdr-core/default/default.sock`）。
- `herdrBridge.autoStartDaemon`：当本地已安装 `hc` 时自动执行 `hc server start`（默认 `true`）。
- `herdrBridge.historyLines`：附着终端时拉取的历史回滚行数（默认 `1000`）。
- `herdrBridge.language`：扩展界面语言（`"auto"` 跟随 VS Code 显示语言；`"en"`、`"zh-cn"`、`"ja"` 覆盖它）。
- `herdrBridge.notifications`：Agent 会话状态变化通知级别（`"all"`、`"attentionOnly"` 或 `"off"`）。

### 多语言

扩展界面跟随 VS Code 显示语言：English、简体中文、日本語 三种文案分别维护在 `src/i18n/messages.ts`（扩展宿主 UI、侧边栏、设置面板）与 `package.nls*.json`（命令面板标题、设置项描述）。设置项 `herdrBridge.language`（`auto`、`en`、`zh-cn`、`ja`）可覆盖显示语言，修改后已打开的侧边栏与设置面板会立即重建，无需重载窗口；保持 `auto` 时按「Configure Display Language」切换到 `zh-cn` 或 `ja` 并重载窗口生效。

### 本地开发

```bash
pnpm install
pnpm run typecheck
pnpm run test
pnpm run build
pnpm run smoke:hc
pnpm run package
pnpm run verify:publish
pnpm run release <version>
```

发版执行 `pnpm run release <版本号>`（或 `patch` / `minor` / `major`）：自动改版本号、把三语 `[Unreleased]` 内容落到新版本标题下、跑检查、提交、打 tag 推送，然后等待 GitHub Actions 发版流程并核对 VS Code Marketplace、Open VSX 与 GitHub Release；加 `--dry-run` 可只预览。在 VS Code 中打开本项目目录，直接按 `F5` 即可启动 Extension Development Host 进行调试。

### 支持作者

如果 **Herdr Core Bridge** 对你有帮助，欢迎请作者喝杯冰啤酒 🍺

<img src="https://raw.githubusercontent.com/lucacicii/herdr-bridge/main/resources/wechat-tip.jpg" alt="微信赞赏码" width="260">

---

## 日本語

**Herdr Core Bridge** は VS Code（Cursor、Antigravity IDE などの VS Code ベース IDE を含む）から **`herdr-core`（`hc`）** デーモンへ直接接続し、AI コーディングエージェントのセッション（**Claude Code**、**Codex**、**Antigravity `agy`**、**OMP**、**Pi**、**OpenCode**、**Cursor CLI**、**Grok**、**Prime**）をリアルタイムに監視する統合サイドバーを提供します。永続 PTY を **Herdr Spaces** ごとに整理し、**リモート SSH マシン**の管理、**Native / GPU Webview** の二重モード接続、エディタからの `@path#L` 参照送信に対応します。**[Agent Resume Panel](https://github.com/lucacicii/agent-resume-panel)** をインストールすると、その `arp-acp` チャットランタイムがホストする ACP 会話も同じライブ状態ボードに加わり、CLI エージェントと同様に `working` / `blocked` / `done` / `idle` を報告します。

### 主な機能

- **再起動しても切れない永続ターミナル**：すべての PTY は `hc` デーモンがホストするため、VS Code を閉じたり再読み込みしても実行中のエージェントは停止しません。Native ターミナルは起動時に自動復元されます。
- **エージェントセッションのリアルタイム監視**：実行中のセッションを **Needs You**（承認待ち／エラー）、**Working**、**Done**、**Idle** にグループ化し、Activity Bar バッジ、ステータスバー概要、承認要求や完了時の OS 通知を提供します。
- **動的セッションタイトル同期（`/new`・`/clear` 対応）**：各ターミナル内で実際に動いているセッション（`omp` の TTY レコード、`claude` の PID セッションファイル、`agy`/`codex`/`pi` の開いているファイルハンドルと `/new` ベースライン）を解決し、サイドバー、Native タブ、GPU Webview のタイトルをリアルタイムに更新します。
- **Herdr Spaces とワークスペース同期**：`Herdr.app` の Spaces（`herdr.space`）と双方向同期し、Space の作成・名前変更、Space 内でのターミナル起動、未所属ターミナルの割り当てに対応します。
- **リモート SSH マシン管理**：`~/.ssh/config` を読み取り、サイドバーと設定 UI からホストの追加・接続・ログイン、およびリモートホスト上の永続ターミナルや Space の起動を行えます。
- **二重ターミナルホストモード**：
  - **モード A（`native`）**：VS Code ネイティブの `Pseudoterminal` による、ネイティブショートカット（`Cmd+F`、`Cmd+K`）、パネルのドラッグ＆ドロップ分割、タブタイトルの動的更新、クリック可能な `path:line` リンク。
  - **モード B（`webview`）**：restty による GPU Webview（WebGPU/WebGL2、エディター/パネルのマルチタブ ホスト、休止）で、共有 PTY サイズの正確な同期、フォーカス追跡、複数行ブラケットペースト、ファイルのドラッグ＆ドロップ（`@relative/path`）、`path:line` へのエディタジャンプを提供します。
- **コード参照の送信**：エディタで範囲を選択し、右クリックから `Herdr Bridge: Send Reference (@path#L) to Terminal...` を実行すると、`@relative/path#Lstart-end` とスニペットがターミナルへ送信されます。同じプロジェクトのターミナルは自動で選ばれ、候補が複数ある場合のみクイックピックが開き、プロジェクトごとに選択先を記憶します。テキストは挿入されるだけで Enter は送信しません。
- **ターミナルの選択範囲を転送**：VS Code ネイティブターミナルで範囲選択して `Herdr Bridge: Send Terminal Selection to Herdr Terminal...` を実行すると、別の Herdr ターミナルへ選択テキストを入力済みの状態で渡します（送信はしません）。転送元ターミナルは候補から除外されます。
- **どこからでも新しいエージェント**：エディタまたはネイティブターミナルの右クリックから `Herdr Bridge: New Agent...` を選ぶと、Claude Code、Codex、Gemini CLI、OpenCode、OMP、Antigravity、Pi、Prime、Cursor CLI を現在のプロジェクト（または実行元ターミナルの cwd）で新しい永続ターミナルとして起動します。

### Agent Resume Panel との連携

**Herdr Core Bridge** と **[Agent Resume Panel](https://github.com/lucacicii/agent-resume-panel)**（[Marketplace](https://marketplace.visualstudio.com/items?itemName=lucacicii.agent-resume-panel-v2) · [Open VSX](https://open-vsx.org/extension/lucacicii/agent-resume-panel-v2)）は VS Code 上で補完的に連携します：

- **Herdr Core Bridge** は**実行中のターミナル、SSH マシン、Space の管理**を担当します（`hc` デーモン接続、`working`/`blocked`/`done`/`idle` のライブ状態、Native と GPU Webview の共有 PTY 接続、`@path#L` 参照送信）。
- **Agent Resume Panel** は**セッション履歴、GTD、知識の蓄積**を担当します（Codex、Claude Code、Antigravity、Grok、OpenCode、Pi、Prime Agent、OMP、Cursor の履歴インデックス、Markdown ノート、LLM 要約／自動リネーム／ハンドオフ）。

両方の拡張機能をインストールすると、エディタ内の拡張 API を通じて自動的に接続されます：

- **読みやすい動的セッションタイトル**：Agent Resume Panel が照合したセッションタイトルを、サイドバー、Native ターミナルタブ、Webview パネルに表示し、`/new`・`/clear`・自動リネーム時に即座に更新します。
- **ワンクリックのコンテキストアクション**：Herdr Bridge のターミナルを右クリックして、Agent Resume Panel の**プレビュー**、**Markdown ノート**、**GTD ステータス設定**を直接実行できます。
- **手動リンク／リンク解除**：任意のターミナルを Agent Resume セッションにリンク、または競合保護付きでリンク解除できます。
- **新しい VS Code ウィンドウで復元**：セッション行を右クリックすると、プロジェクトフォルダーを新しい VS Code ウィンドウで開き、そのセッションを復元または再開します。
- **シームレスな復元とエイリアス同期**：Agent Resume Panel のツリーには Herdr のライブ状態バッジが表示され、Herdr Core Bridge 経由でセッションを復元し、プロジェクトのエイリアスを Herdr Space 名に同期します。
- **ACP チャットをライブ状態ボードに統合**：Agent Resume Panel の `arp-acp` チャットランタイムをホストするターミナルはエージェントターミナルとして認識され、各 ACP 会話の `working` / `blocked` / `done` / `idle` 状態が CLI エージェントと同じ Needs You / Working / Done / Idle グループに表示されます。タイトル同期と状態遷移通知も共通です。チャットランタイム、`arp.acp.*` ターミナルラベル、ACP ビューはいずれも **Agent Resume Panel**（`agentResume.openChatSession`）が提供します。未インストールの場合、これらのターミナルは通常の PTY として扱われ、リモート SSH マシン上の ACP ターミナルはボードに表示されません。

### 設定

リリースノートは [CHANGELOG.md](CHANGELOG.md) を参照してください。

- `herdrBridge.terminalMode`：既定のターミナルモード（`"native"` または `"webview"`）。
- `herdrBridge.terminalLocation`：呼び出し側が位置を指定しない場合のターミナル位置（`"panel"` または `"editorBeside"`）。
- `herdrBridge.socketPath`：`hc` の Unix ソケットパス（既定では `HC_SOCKET` または `~/.local/state/herdr-core/default/default.sock`）。
- `herdrBridge.autoStartDaemon`：インストール時に `hc server start` を自動実行します（既定 `true`）。
- `herdrBridge.historyLines`：接続時に取得するスクロールバック行数（既定 `1000`）。
- `herdrBridge.language`：拡張機能の UI 言語（`"auto"` は VS Code の表示言語に従い、`"en"`・`"zh-cn"`・`"ja"` で上書き）。
- `herdrBridge.notifications`：エージェントセッション状態の遷移通知（`"all"`、`"attentionOnly"`、`"off"`）。

### 多言語

拡張機能の UI は VS Code の表示言語に追従します。English、简体中文、日本語 の文言は `src/i18n/messages.ts`（拡張機能ホスト UI、サイドバー、設定フォーム）と `package.nls*.json`（コマンドパレットのタイトル、設定項目の説明）で管理しています。設定 `herdrBridge.language`（`auto`、`en`、`zh-cn`、`ja`）で表示言語を上書きできます。変更すると開いているサイドバーと設定パネルは再読み込みなしで再描画されます。`auto` の場合は **Configure Display Language** で `zh-cn` または `ja` に切り替えてからウィンドウを再読み込みしてください。

### 開発

```bash
pnpm install
pnpm run typecheck
pnpm run test
pnpm run build
pnpm run smoke:hc
pnpm run package
pnpm run verify:publish
pnpm run release <version>
```

リリースは `pnpm run release <version>`（または `patch` / `minor` / `major`）で実行します。バージョン更新、3 言語の `[Unreleased]` を新しい見出しへ移動、各種チェック、コミット、タグ作成とプッシュを行い、GitHub Actions のリリースワークフロー完了を待って VS Code Marketplace / Open VSX / GitHub Release を検証します。`--dry-run` で事前確認できます。VS Code でこのフォルダを開き `F5` を押すと Extension Development Host が起動します。

### サポート

**Herdr Core Bridge** がお役に立てば、開発者にビールを一杯おごることをご検討ください:

- [Ko-fi](https://ko-fi.com/lucacicii)
