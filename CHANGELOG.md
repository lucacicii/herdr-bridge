# Changelog

Languages: [English](#english) | [简体中文](#简体中文) | [日本語](#日本語)

This file is used for VS Code Marketplace / Open VSX release notes and follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

本文件用于 VS Code Marketplace / Open VSX 发布说明，格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## English

### [Unreleased]

### [0.10.0]

#### Added

- **Working session spinner**: working terminal rows in the sidebar Sessions and Spaces & Terminals tabs show a spinning loading ring instead of a static blue dot; group and space headers keep their status dots.
- **Restore session in new VS Code window**: right-click a session row to reopen its project folder in a new VS Code window and restore or resume the session there via Agent Resume Panel when linked, or restore the same live terminal otherwise.

### [0.9.0]

#### Added

- **Support the author**: a heart button in the Spaces toolbar (after a separator beside Settings), a Support the Author link in the Settings footer, and the `Herdr Bridge: Support the Author` command open a support panel with Ko-fi and the WeChat tip QR code; the README and GitHub FUNDING configuration now include Ko-fi.

### [0.8.0]

#### Added

- **GPU Webview terminal (restty)**: replaced the XTerm webview with a restty-based GPU terminal (WebGPU/WebGL2) supporting multi-tab editor and bottom-panel hosts, Kitty Graphics images, search, configurable fonts/ligatures/hinting, VS Code theme sync, hibernation, bracketed multiline paste, file drag-and-drop, and `path:line` navigation.
- **Agent Resume Panel host delegation**: when Agent Resume Panel is installed, opening, restoring, prefilling, focusing and tracking active Herdr terminals routes through its built-in `windowHost` API (panel, editor and native hosts), with automatic fallback to Herdr Bridge's own host and migration of saved tabs.

#### Changed

- **`install:local` installs into VSCodium**: the local install script now always runs with `--editors=codium --require-all`, fails loudly when the `codium` CLI is missing, and falls back to `/Applications/VSCodium.app`; Antigravity IDE remains available through `install:local-antigravity`.

### [0.7.6]

#### Added

- **Bulk idle cleanup**: a trash button beside New Terminal in the Spaces toolbar, plus a configurable Clear Idle Sessions action on every Space row, ends the idle agent sessions in scope after one confirmation. Only live agent terminals that are not waiting on you are targeted — plain shells, working/blocked/error sessions, and finished or unseen results are left alone, and the target set is re-checked right before each kill.
- **Terminal location**: new `herdrBridge.terminalLocation` setting (`"panel"` / `"editorBeside"`, default `"editorBeside"`) and a `location` option on the bridge API (`openTerminal` options, `runAndOpen` params) and the `herdrBridge.openTerminal` command argument, so callers like Agent Resume Panel can pass their own terminal-location preference through. Webview panels cannot live in the bottom panel area, so a `"panel"` request opens the terminal in native mode in the bottom panel (even when the preferred mode is webview); `"editorBeside"` keeps the current mode beside the active editor.

#### Fixed

- **Sidebar flicker while agents stream**: spinner frames only animate the terminal title, and the sidebar no longer re-renders on every frame — updates are applied from the event payload, coalesced, and the panel repaints only when visible state changes.
- **Submenu placement**: a sidebar context-menu submenu now opens beside its parent menu instead of on top of it — it flips to the left when the right side lacks room and narrows to the roomier side when neither fits, so the parent menu stays visible and put.
- **Context menu readability**: menus are narrower, long item labels wrap onto extra lines instead of being ellipsized so the full action name is always visible, and the parent menu is measured from the viewport origin so its width no longer depends on where it opened last.

### [0.7.5]

#### Added

- **Terminal selection handoff**: `Herdr Bridge: Send Terminal Selection to Herdr Terminal...` (native terminal context menu, shown while text is selected) and the XTerm webview right-click menu insert the selected text into another Herdr terminal without submitting it. The source terminal is excluded and the clipboard is restored afterwards.
- **New Agent action**: `Herdr Bridge: New Agent...` in the editor, native terminal, and XTerm webview menus starts Claude Code, Codex, Gemini CLI, OpenCode, OMP, Antigravity, Pi, Prime, or Cursor CLI in a new persistent terminal rooted at the current project (or the invoking terminal's cwd).

#### Changed

- **Project-aware reference delivery**: `Herdr Bridge: Send Reference (@path#L) to Terminal...` now targets the terminal working in the editor's project, asks through a Quick Pick only when several match (remembering the choice per project), opens the terminal when needed, and inserts the text without pressing Enter.

#### Fixed

- **Webview terminal prefill**: text sent to an XTerm terminal opened a moment earlier is queued until its PTY stream attaches instead of being dropped.

### [0.7.4]

#### Changed

- **One-command releases**: `pnpm run release <version>` bumps the manifest, moves the three `[Unreleased]` CHANGELOG entries under the new version, runs the checks, tags and pushes, then waits for the GitHub Actions release workflow and verifies both registries and the GitHub Release.

#### Fixed

- **The release workflow no longer fails after a manual publish**: when the version is already uploaded to Open VSX but not yet activated, the publish step warns and continues, so the GitHub Release with the VSIX is still created.

### [0.7.3]

#### Added

- **Language override setting**: `herdrBridge.language` (`auto`, `en`, `zh-cn`, `ja`) overrides the editor display language; an open sidebar and the Settings panel re-render immediately, without reloading the window.

### [0.7.2]

#### Added

- **ACP chat sessions in the live status board**: terminals running Agent Resume Panel's `arp-acp` chat runtime are recognised as agent terminals, so each ACP conversation reports its live `working` / `blocked` / `done` / `idle` state in the same Needs You / Working / Done / Idle groups, title sync, and notifications as CLI agents. The runtime, `arp.acp.*` labels and the ACP view come from Agent Resume Panel (`agentResume.openChatSession`); without it these terminals stay plain PTYs.

### [0.7.1]

#### Added

- **English / 简体中文 / 日本語 UI**: the Extension Host, sidebar, Settings form, and Command Palette now follow the VS Code display language through `src/i18n/` and `package.nls*.json`; English remains the fallback for untranslated keys.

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

### [0.10.0]

#### 新增

- **运行中会话加载图标**：侧边栏「会话」页与「空间与终端」页中运行中的会话行以旋转加载环替代静态蓝点；分组标题与空间行保持原状态点。
- **恢复到 VS Code 新窗口**：右键会话行，可在新的 VS Code 窗口中打开其项目文件夹；已关联 Agent Resume Panel 的会话由其恢复或重新拉起，否则恢复同一个运行中的终端。

### [0.9.0]

#### 新增

- **支持作者**：Spaces 工具栏在「设置」旁的分隔线后新增心形按钮，设置页页脚新增「支持作者」入口，`Herdr Bridge：支持作者` 命令会打开支持面板，提供 Ko-fi 与微信赞赏码；README 与 GitHub FUNDING 配置同步加入 Ko-fi 链接。

### [0.8.0]

#### 新增

- **restty GPU Webview 终端**：使用基于 restty（WebGPU/WebGL2）的多标签 GPU 终端替换原有 XTerm Webview，支持编辑器旁与底部面板宿主、Kitty Graphics 图片、搜索、字体/连字/微调配置、VS Code 主题同步、休眠保活、多行 Bracketed Paste、文件拖入以及 `path:line` 跳转。
- **接入 Agent Resume Panel 内置终端宿主**：安装 Agent Resume Panel 后，Herdr 终端的打开、恢复、预填、聚焦与 active 状态通过其内置 `windowHost` API（面板、编辑器与原生宿主）托管；不可用时自动回退到 Herdr Bridge 自身宿主，并迁移已保存标签。

#### 变更

- **`install:local` 只安装到 VSCodium**：本地安装脚本固定使用 `--editors=codium --require-all`，找不到 `codium` CLI 时直接报错，并支持从 `/Applications/VSCodium.app` 兜底查找；Antigravity IDE 仍可用 `install:local-antigravity`。

### [0.7.6]

#### 新增

- **批量清除空闲会话**：Spaces 工具栏「新建终端」旁新增垃圾桶按钮，每个 Space 行也可配置「清除空闲会话」操作，确认一次即可结束作用域内的空闲智能体会话。目标仅限仍在运行、且不在等待你处理的智能体终端——普通 shell、运行中/阻塞/出错以及已完成或有未查看结果的会话都不会被清除；每次结束前还会重新校验目标状态。
- **终端位置**：新增 `herdrBridge.terminalLocation` 设置（`"panel"` / `"editorBeside"`，默认 `"editorBeside"`），桥接 API（`openTerminal` 选项、`runAndOpen` 参数）与 `herdrBridge.openTerminal` 命令入参也接受 `location`，Agent Resume Panel 等调用方可以透传自己的终端位置偏好。Webview 面板无法放进底部面板区，因此请求 `"panel"` 时改用原生模式在底部面板打开（即使首选模式是 Webview）；`"editorBeside"` 则保持当前模式开在当前编辑器旁。

#### 修复

- **智能体流式输出时侧边栏频闪**：旋转指示器只影响终端标题，侧边栏不再逐帧重绘——事件载荷直接更新状态并合并通知，面板仅在实际可见内容变化时重绘。
- **二级菜单摆放**：侧边栏右键菜单的子菜单现在始终在父菜单旁展开，不再遮挡父菜单——右侧放不下时翻到左侧，两侧都放不下时收窄到空间较大的一侧，父菜单保持可见、位置不变。
- **右键菜单可读性**：右键菜单整体变窄，过长的菜单项文字改为换行显示而不是省略号截断，完整操作名称始终可见；父菜单测量前会重置到视口原点，宽度不再受上一次展开位置影响。

### [0.7.5]

#### 新增

- **终端选区转投**：`Herdr Bridge: Send Terminal Selection to Herdr Terminal...`（原生终端右键菜单，选中文本时出现）与 XTerm Webview 右键菜单，把选中文本预填到另一个 Herdr 终端而不自动提交；来源终端不会出现在候选中，剪贴板在处理后恢复。
- **新建智能体**：编辑器、原生终端与 XTerm Webview 菜单里的 `Herdr Bridge: New Agent...` 会以当前项目（或来源终端的工作目录）为根目录，在新持久化终端中启动 Claude Code、Codex、Gemini CLI、OpenCode、OMP、Antigravity、Pi、Prime 或 Cursor CLI。

#### 变更

- **按项目投递引用**：`Herdr Bridge: Send Reference (@path#L) to Terminal...` 现在优先选择与编辑器同项目的终端，多个候选时才弹出选择列表（并按项目记住上次选择），终端未打开时先打开，文本只插入、不回车。

#### 修复

- **Webview 终端预填**：刚打开、PTY 流尚未就绪的 XTerm 终端不再丢弃收到的文本，而是等流建立后补写。

### [0.7.4]

#### 变更

- **一键发版**：`pnpm run release <版本号>` 自动修改版本号、把三语 `[Unreleased]` 内容落到新版本标题下、运行检查、打 tag 并推送，随后等待 GitHub Actions 发版流程，并核对两个市场与 GitHub Release。

#### 修复

- **手动发布后发版流程不再失败**：当版本已上传 Open VSX 但尚未激活时，发布步骤改为警告并继续，GitHub Release 与 VSIX 附件仍会正常创建。

### [0.7.3]

#### 新增

- **界面语言覆盖设置**：`herdrBridge.language`（`auto`、`en`、`zh-cn`、`ja`）可覆盖编辑器显示语言；修改后已打开的侧边栏与设置面板立即重建，无需重载窗口。

### [0.7.2]

#### 新增

- **ACP 对话纳入实时状态看板**：运行 Agent Resume Panel `arp-acp` 对话运行时的终端会被识别为 Agent 终端，每个 ACP 对话以 `working` / `blocked` / `done` / `idle` 状态出现在与 CLI Agent 相同的 Needs You / Working / Done / Idle 分组中，并共享标题同步与状态跃迁通知。运行时、`arp.acp.*` 标签与 ACP 视图均来自 Agent Resume Panel（`agentResume.openChatSession`）；未安装时这些终端保持为普通 PTY。

### [0.7.1]

#### 新增

- **English / 简体中文 / 日本語 界面**：扩展宿主、侧边栏、设置面板与命令面板跟随 VS Code 显示语言，文案集中在 `src/i18n/` 与 `package.nls*.json`；未翻译的键回退英文。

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

## 日本語

### [Unreleased]

### [0.10.0]

#### 追加

- **実行中セッションのローディングアイコン**：サイドバーの「セッション」タブと「スペースとターミナル」タブで実行中のターミナル行を静的な青いドットから回転するローディングリングに変更しました。グループ見出しとスペース行は従来のステータスドットを維持します。
- **新しい VS Code ウィンドウでセッションを復元**：セッション行を右クリックすると、プロジェクトフォルダーを新しい VS Code ウィンドウで開き、Agent Resume Panel に関連付けられているセッションはそこで復元・再開し、それ以外は実行中の同じターミナルを復元します。

### [0.9.0]

#### 追加

- **作者支援**：Spaces ツールバーの設定ボタンの隣（区切り線の後）にハートボタンを追加し、設定フッターに「作者を支援」リンク、`Herdr Bridge：作者を支援` コマンドで Ko-fi と WeChat 投げ銭 QR コードを表示する支援パネルを開けるようにしました。README と GitHub FUNDING 設定に Ko-fi リンクを追加しました。

### [0.8.0]

#### 追加

- **restty GPU Webview ターミナル**：XTerm Webview を restty（WebGPU/WebGL2）ベースのマルチタブ GPU ターミナルに置き換え、エディター横・下部パネルのホスト、Kitty Graphics 画像、検索、フォント／リガチャ／ヒンティング設定、VS Code テーマ同期、休止状態、複数行ブラケットペースト、ファイルのドラッグ＆ドロップ、`path:line` ジャンプに対応しました。
- **Agent Resume Panel 内蔵ターミナルホストへの委譲**：Agent Resume Panel がインストールされている場合、Herdr ターミナルのオープン、復元、プリフィル、フォーカス、アクティブ状態を内蔵 `windowHost` API（パネル、エディター、ネイティブホスト）へ委譲し、利用できない場合は Herdr Bridge 自身のホストへフォールバックします。保存済みタブの移行にも対応します。

#### 変更

- **`install:local` は VSCodium のみに導入**：ローカル導入スクリプトは常に `--editors=codium --require-all` で実行し、`codium` CLI が無い場合は明確に失敗します。`/Applications/VSCodium.app` へのフォールバックにも対応し、Antigravity IDE へは `install:local-antigravity` で引き続き導入できます。

### [0.7.6]

#### 追加

- **待機セッションの一括クリア**：Spaces ツールバーの「新しいターミナル」の隣にゴミ箱ボタンを追加し、各 Space 行にも設定可能な「待機セッションをクリア」アクションを追加しました。確認 1 回で対象範囲の待機中のエージェントセッションを終了します。対象は実行中で、ユーザーの対応待ちでもないエージェントターミナルのみです。通常のシェル、実行中／ブロック中／エラーのセッション、完了済みまたは未確認の結果を持つセッションは対象外で、各終了の直前に状態を再確認します。
- **ターミナルの位置**：新しい設定 `herdrBridge.terminalLocation`（`"panel"` / `"editorBeside"`、既定 `"editorBeside"`）を追加し、ブリッジ API（`openTerminal` オプション、`runAndOpen` パラメータ）と `herdrBridge.openTerminal` コマンド引数でも `location` を受け付けるようにしました。Agent Resume Panel などの呼び出し側がターミナル位置の設定を透過できます。Webview パネルは下部パネル領域に入らないため、`"panel"` を要求された場合は（既定モードが Webview でも）ネイティブモードで下部パネルに開きます。`"editorBeside"` は現在のモードのままアクティブなエディターの隣に開きます。

#### 修正

- **エージェントのストリーミング中にサイドバーがちらつく問題**：スピナーのフレームはターミナルタイトルだけを変えるようになり、サイドバーがフレームごとに再描画されなくなりました。イベントのペイロードで状態を直接更新して通知をまとめ、表示内容が実際に変わったときだけ再描画します。
- **サブメニューの配置**：サイドバーのコンテキストメニューのサブメニューは親メニューの横に開き、親メニューを覆わなくなりました。右側に収まらない場合は左側へ反転し、どちらにも収まらない場合は余裕のある側へ幅を縮めて、親メニューの表示位置を保ちます。
- **コンテキストメニューの可読性**：メニュー全体の幅を狭め、長い項目名は省略記号で切らずに複数行へ折り返すため、操作名が常にすべて表示されます。また親メニューはビューポート原点から計測するようになり、前回の表示位置に幅が左右されなくなりました。

### [0.7.5]

#### 追加

- **ターミナル選択範囲の転送**：`Herdr Bridge: Send Terminal Selection to Herdr Terminal...`（ネイティブターミナルの右クリックメニュー、テキスト選択時に表示）と XTerm Webview の右クリックメニューから、選択テキストを別の Herdr ターミナルへ送信せずに入力できます。転送元ターミナルは候補から除外され、クリップボードは元に戻ります。
- **新しいエージェントの起動**：エディタ、ネイティブターミナル、XTerm Webview のメニューにある `Herdr Bridge: New Agent...` で、現在のプロジェクト（または実行元ターミナルの cwd）をルートにした新しい永続ターミナルで Claude Code、Codex、Gemini CLI、OpenCode、OMP、Antigravity、Pi、Prime、Cursor CLI を起動できます。

#### 変更

- **プロジェクト単位の参照送信**：`Herdr Bridge: Send Reference (@path#L) to Terminal...` はエディタと同じプロジェクトのターミナルを優先し、複数該当する場合のみクイックピックを表示してプロジェクトごとに選択先を記憶します。ターミナルが閉じていれば開き、テキストは挿入するだけで Enter は送信しません。

#### 修正

- **Webview ターミナルへの入力**：開いた直後で PTY ストリームが未接続の XTerm ターミナルでも、受け取ったテキストを破棄せず、ストリーム接続後に書き込むようにしました。

### [0.7.4]

#### 変更

- **ワンコマンドリリース**：`pnpm run release <version>` がバージョン更新、3 言語の `[Unreleased]` を新しい見出しへの移動、チェック、タグ作成とプッシュを行い、GitHub Actions のリリースワークフロー完了を待って両マーケットプレイスと GitHub Release を検証します。

#### 修正

- **手動公開後のリリースワークフローが失敗しないように**：バージョンが Open VSX にアップロード済みでまだ有効化されていない場合、公開ステップは警告のみで継続し、VSIX を添えた GitHub Release は作成されます。

### [0.7.3]

#### 追加

- **UI 言語の上書き設定**：`herdrBridge.language`（`auto`、`en`、`zh-cn`、`ja`）でエディタの表示言語を上書きできます。変更すると開いているサイドバーと設定パネルはウィンドウを再読み込みせずに再描画されます。

### [0.7.2]

#### 追加

- **ACP チャットをライブ状態ボードに統合**：Agent Resume Panel の `arp-acp` チャットランタイムを実行するターミナルはエージェントターミナルとして認識され、各 ACP 会話の `working` / `blocked` / `done` / `idle` 状態が CLI エージェントと同じ Needs You / Working / Done / Idle グループに表示され、タイトル同期と状態遷移通知も共有します。ランタイム、`arp.acp.*` ラベル、ACP ビューはいずれも Agent Resume Panel（`agentResume.openChatSession`）由来です。未インストールの場合、これらのターミナルは通常の PTY のままです。

### [0.7.1]

#### 追加

- **English / 简体中文 / 日本語 UI**：拡張機能ホスト、サイドバー、設定フォーム、コマンドパレットが VS Code の表示言語に追従します（`src/i18n/` と `package.nls*.json`）。未翻訳のキーは英語にフォールバックします。

#### 変更

- **`install:local` は VS Code のみに導入**：ローカル導入スクリプトは常に `--editors=code --require-all` で実行し、`code` CLI が無い場合は明確に失敗します。Antigravity IDE へは `install:local-antigravity` で引き続き導入できます。

### [0.7.0]

#### 削除

- **旧サイドバー TreeView の削除**：`Sessions`、`Status`、`Terminals` の 3 つの TreeProvider（約 550 行）と manifest 宣言を削除しました。サイドバーは統合された **Herdr Bridge** Webview パネルのみになりました。

### [0.6.5]

#### 修正

- **ACP ターミナルの権威メタデータ**：`src/hub/acpTerminal.ts` を追加し、ACP ターミナルが実際のセッションメタデータを解決するようにしました（単なるターミナル扱いを廃）。
- **ACP セッションを ACP ビューで開く**：プレビューや再開時に、生のターミナルではなく ACP ビューに遷移します。

### [0.6.4]

#### 修正

- **`herdr.seen` 既読状態の双方向同期**：VS Code と `Herdr.app` の間で既読／未読を双方向同期します（`src/hub/sessionState.ts`）。一方でクリアすると他方のバッジも消えます。

### [0.6.3]

#### 変更

- **Marketplace / Open VSX メタデータ**：キーワード、説明、二言語 README 構成（英語先頭）を刷新し、発見性を改善しました。

### [0.6.2]

#### 追加

- **動的セッションバインドとターミナルタイトル同期**：`src/hub/dynamicSessionTracker.ts` を追加しました。各ターミナルで実際に動いているセッション（OMP TTY レコード、Claude Code の PID セッションファイル、`agy`/`codex`/`pi` の開いているファイルハンドルと `/new` ベースライン）を解決し、サイドバー行・Native タブ・XTerm Webview タイトルを同期します。新規ターミナルや `/new`・`/clear` リセットにも追従します。

### [0.6.1]

#### 修正

- サイドバーヘッダーの設定アイコンを鮮明な cog SVG に差し替えました。

### [0.6.0]

#### 追加

- **リモート SSH マシン管理**：`~/.ssh/config`（`src/hc/sshConfig.ts`）を読み、サイドバーでサーバーごとにグループ化します。追加／接続／ログインと、リモートホスト上の永続ターミナルやリモート Space の起動に対応しました。
- **Machines 設定セクション**：エディタ内の設定ページでホストを管理できます。

### [0.5.0]

#### 追加

- **カスタマイズ可能なコンテキストメニュー**：`herdrBridge.terminalMenu.mainActions` / `itemOrder` と `herdrBridge.spaceMenu.mainActions` / `itemOrder` で、Show More の外に出すターミナル／Space アクションとその順序を制御できます。
- **Webview 設定ページ**：パネル内から全 `herdrBridge.*` 設定を読み書きできます（`settingsSchema.ts` / `settingsIO.ts` / `settingsPanel.ts`）。

### [0.4.0]

#### 追加

- **統合サイドバー WebviewView パネル**（`sidebarWebviewProvider.ts`）：OMP、Claude Code、Antigravity、Codex、Pi、Grok、OpenCode、Prime のアイコンを表示し、Needs You / Working / Done / Idle でグループ化します。
- **ローカル導入スクリプト**：`scripts/install-local.mjs` で対応エディタへ 1 コマンドで導入できます。

### [0.3.0]

#### 修正

- **ARP セッション解決**：`resolveForTerminal` と `invokeArpActionForTerminal` は provider + id の完全一致を要求し、cwd・タイトル・`updatedAt` からの推測を廃止しました。
- **Space 割り当て**：`herdr.space` + workspace ラベルの 1 回書き込みに統一しました。`runAndOpen` は割り当てが実際に成功した場合のみ `spaceId` を返します。
- **Link/Unlink の委譲**：Agent Resume Panel の `linkSessionToTerminal` / `unlinkSessionFromTerminal` を呼び出すようにし、「ターミナルが別セッションを実行中」の競合ガードを維持しました。

### [0.2.3]

#### 修正

- `Herdr.app` ウィンドウが閉じている場合、Space 解決は `herdr.space` ラベルにフォールバックします。

### [0.2.2]

#### 修正

- ウィンドウ再読み込み後にゴーストターミナルが現れなくなりました。
- ターミナル接続完了前の初期 TUI 出力を破棄せずバッファリングするようにしました。

### [0.2.1]

#### 修正

- `terminal.run` RPC の前にターミナル名をサニタイズします。

### [0.2.0]

#### 追加

- **Agent Resume Panel 連携**：動的セッションタイトル同期、ターミナルの Preview / Note / GTD アクション、手動 Link / Unlink に対応しました。
- 再読み込み後の永続ターミナル復元と、`killTerminal` 時のウィンドウ処理を修正しました。

#### 変更

- 拡張機能名を `herdr-core-bridge` / **Herdr Core Bridge** に変更し、カテゴリを `AI` / `Other`（Marketplace の有効値）に設定しました。

### [0.1.1]

#### 修正

- `resources/activity-icon.svg` で Activity Bar アイコンのキャッシュを更新し、アイコンを Herdr Bridge ロゴに合わせました。

### [0.1.0]

#### 追加

- 初回リリース：`hc` デーモンへの接続、エージェントセッション状態の監視、Native / XTerm Webview での PTY 接続、Herdr Spaces の同期、エディタからの `@path#L` 参照送信に対応しました。
