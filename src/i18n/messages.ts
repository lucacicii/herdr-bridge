// Single source of UI copy for the extension host and both webviews.
// English is the key (used verbatim when no translation matches), so a missing
// entry degrades to the English string instead of an empty label.

export type Locale = 'en' | 'zh-cn' | 'ja';

/** Value of `herdrBridge.language`: `auto` follows VS Code, the rest override it. */
export type LanguagePreference = 'auto' | Locale;

/** Maps a VS Code display language (e.g. `zh-cn`, `ja`, `en`) to a bundled locale. */
export function resolveDisplayLocale(raw: string | undefined): Locale {
  const value = (raw ?? '').toLowerCase();
  if (value.startsWith('zh')) {
    return 'zh-cn';
  }
  if (value.startsWith('ja')) {
    return 'ja';
  }
  return 'en';
}

/** Normalizes a stored `herdrBridge.language` value; unknown values fall back to `auto`. */
export function normalizeLanguagePreference(raw: string | undefined): LanguagePreference {
  const value = (raw ?? '').trim().toLowerCase();
  return value === 'en' || value === 'zh-cn' || value === 'ja' ? value : 'auto';
}

/** Explicit preference wins; `auto` defers to the editor display language. */
export function resolvePreferredLocale(
  preference: string | undefined,
  displayLanguage: string | undefined
): Locale {
  const normalized = normalizeLanguagePreference(preference);
  return normalized === 'auto' ? resolveDisplayLocale(displayLanguage) : normalized;
}

export const LOCALE_LABELS: Record<Locale, string> = {
  en: 'English',
  'zh-cn': '简体中文',
  ja: '日本語',
};

/** [Simplified Chinese, Japanese] translations keyed by their English source string. */
export const DICTIONARY: Record<string, [zh: string, ja: string]> = {
  // ── Shared / navigation ────────────────────────────────────────────────
  'Spaces & Terminals': ['空间与终端', 'スペースとターミナル'],
  'New Space': ['新建空间', '新しいスペース'],
  'New Terminal': ['新建终端', '新しいターミナル'],
  'New Terminal in Space': ['在空间中新建终端', 'スペースに新しいターミナル'],
  'Open Space Folder in New Window': ['在新窗口中打开空间文件夹', 'スペースフォルダーを新しいウィンドウで開く'],
  'Rename Space': ['重命名空间', 'スペース名を変更'],
  'Refresh': ['刷新', '更新'],
  'Reconnect': ['重新连接', '再接続'],
  'Reconnect {0}': ['重新连接 {0}', '{0} に再接続'],
  'Settings': ['设置', '設定'],
  'Extension Settings': ['扩展设置', '拡張機能の設定'],
  'Machines': ['远程机器', 'マシン'],
  'Sessions': ['会话', 'セッション'],
  'Unassigned Terminals': ['未分配的终端', '未割り当てのターミナル'],
  'Collapse All': ['全部折叠', 'すべて折りたたむ'],
  'Show More': ['显示更多', 'さらに表示'],
  'More actions': ['更多操作', 'その他の操作'],
  'More machine actions': ['更多机器操作', 'その他のマシン操作'],
  'Customize Terminal Menu': ['自定义终端菜单', 'ターミナルメニューをカスタマイズ'],
  'Customize Space Menu': ['自定义空间菜单', 'スペースメニューをカスタマイズ'],
  'Manage Machines…': ['管理远程机器…', 'マシンを管理…'],
  'Add machine…': ['添加机器…', 'マシンを追加…'],
  '+ Machine': ['＋ 机器', '＋ マシン'],
  'Add or manage remote SSH machines': ['添加或管理远程 SSH 机器', 'リモート SSH マシンを追加または管理'],
  'Loading…': ['加载中…', '読み込み中…'],
  'Drag to reorder': ['拖动以重新排序', 'ドラッグして並べ替え'],

  // ── Terminal / space context menus ─────────────────────────────────────
  'Open in Native Terminal (Mode A)': ['在原生终端中打开（模式 A）', 'ネイティブターミナルで開く（モード A）'],
  'Open in XTerm Webview (Mode B)': ['在 XTerm Webview 中打开（模式 B）', 'XTerm Webview で開く（モード B）'],
  'Adopt into Space…': ['纳入空间…', 'スペースに割り当て…'],
  'Interrupt (Ctrl+C)': ['中断（Ctrl+C）', '中断（Ctrl+C）'],
  'Kill Terminal': ['结束终端', 'ターミナルを終了'],
  'Clear Idle Sessions': ['清除空闲会话', '待機セッションをクリア'],
  'No idle sessions to clear.': ['没有可清除的空闲会话。', 'クリアできる待機セッションはありません。'],
  'Clear {0} idle session(s) in "{1}"? This ends their terminal processes.': [
    '清除「{1}」中的 {0} 个空闲会话？这会结束对应的终端进程。',
    '「{1}」の待機セッション {0} 件をクリアしますか？対応するターミナルプロセスが終了します。',
  ],
  'Clear {0} idle session(s) across all Spaces? This ends their terminal processes.': [
    '清除所有空间中的 {0} 个空闲会话？这会结束对应的终端进程。',
    'すべてのスペースの待機セッション {0} 件をクリアしますか？対応するターミナルプロセスが終了します。',
  ],
  'Clear': ['清除', 'クリア'],
  'Clearing idle sessions…': ['正在清除空闲会话…', '待機セッションをクリアしています…'],
  'Cleared {0} idle session(s).': ['已清除 {0} 个空闲会话。', '待機セッション {0} 件をクリアしました。'],
  'Cleared {0} idle session(s); {1} skipped (state changed).': [
    '已清除 {0} 个空闲会话；{1} 个已跳过（状态已变化）。',
    '待機セッション {0} 件をクリアしました。{1} 件はスキップされました（状態が変化）。',
  ],
  'Cleared {0} session(s); {1} skipped, {2} failed: {3}': [
    '已清除 {0} 个会话；{1} 个跳过，{2} 个失败：{3}',
    'セッション {0} 件をクリアしました。{1} 件スキップ、{2} 件失敗：{3}',
  ],
  'Preview Transcript in Agent Resume': ['在 Agent Resume 中预览对话记录', 'Agent Resume でトランスクリプトをプレビュー'],
  'Open Session Note in Agent Resume': ['在 Agent Resume 中打开会话笔记', 'Agent Resume でセッションノートを開く'],
  'Set GTD Status in Agent Resume': ['在 Agent Resume 中设置 GTD 状态', 'Agent Resume で GTD ステータスを設定'],
  'Link Terminal to Agent Resume Session…': ['将终端关联到 Agent Resume 会话…', 'ターミナルを Agent Resume セッションにリンク…'],
  'Unlink Terminal from Agent Resume Session': ['取消终端与 Agent Resume 会话的关联', 'Agent Resume セッションからリンク解除'],
  'Folder': ['文件夹', 'フォルダー'],
  'Unassigned': ['未分配', '未割り当て'],
  'Switch Default Terminal Mode': ['切换默认终端模式', '既定のターミナルモードを切り替え'],
  'Default Mode: {0} (click to switch)': ['默认模式：{0}（点击切换）', '既定モード：{0}（クリックで切り替え）'],
  'Open Terminal': ['打开终端', 'ターミナルを開く'],
  'Start': ['启动', '開始'],
  'Install': ['安装', 'インストール'],
  'Install hc': ['安装 hc', 'hc をインストール'],
  'Installed': ['已安装', 'インストール済み'],
  'Start Daemon': ['启动守护进程', 'デーモンを起動'],
  'Available': ['可用', '利用可能'],
  'Connected': ['已连接', '接続済み'],
  'Disconnected': ['未连接', '未接続'],
  'Connecting…': ['连接中…', '接続中…'],
  'Not found': ['未找到', '見つかりません'],
  'Not found (click to install)': ['未找到（点击安装）', '見つかりません（クリックでインストール）'],
  'Not found (Spaces read-only)': ['未找到（空间为只读）', '見つかりません（スペースは読み取り専用）'],
  'Daemon': ['守护进程', 'デーモン'],
  'Socket': ['套接字', 'ソケット'],
  'Mode': ['模式', 'モード'],
  'Native': ['原生', 'ネイティブ'],
  'Running': ['运行中', '実行中'],
  'Stopped': ['已停止', '停止'],
  'Status': ['状态', 'ステータス'],
  'Enter': ['回车', 'Enter'],
  'Escape': ['Esc', 'Esc'],
  'PID {0}': ['PID {0}', 'PID {0}'],
  'Stopped (click to start)': ['已停止（点击启动）', '停止（クリックで開始）'],
  'Click to install herdr-core (hc)': ['点击安装 herdr-core（hc）', 'クリックして herdr-core（hc）をインストール'],
  'Click to run hc server start': ['点击运行 hc server start', 'クリックして hc server start を実行'],
  'Click to toggle between Mode A (Native) and Mode B (XTerm Webview)': [
    '点击在模式 A（原生）与模式 B（XTerm Webview）之间切换',
    'クリックでモード A（ネイティブ）とモード B（XTerm Webview）を切り替え',
  ],
  'Connected to {0}': ['已连接到 {0}', '{0} に接続済み'],
  'Install Herdr.app to create, rename, or adopt Spaces': [
    '安装 Herdr.app 以创建、重命名或纳入空间',
    'スペースの作成・名前変更・割り当てには Herdr.app が必要です',
  ],
  'Connection · {0}': ['连接 · {0}', '接続 · {0}'],
  'Connection · Connecting…': ['连接 · 连接中…', '接続 · 接続中…'],
  'Connection · Daemon stopped': ['连接 · 守护进程已停止', '接続 · デーモン停止'],
  'Connection · hc not found': ['连接 · 未找到 hc', '接続 · hc が見つかりません'],
  '{0}/{1} connected · Manage…': ['已连接 {0}/{1} · 管理…', '{0}/{1} 接続済み · 管理…'],

  // ── Empty states ───────────────────────────────────────────────────────
  'No Spaces or terminals yet': ['还没有空间或终端', 'スペースもターミナルもありません'],
  'Create a new Space or launch a terminal from the toolbar above.': [
    '新建一个空间，或从上方工具栏启动终端。',
    '新しいスペースを作成するか、上のツールバーからターミナルを起動してください。',
  ],
  'Waiting for herdr-core': ['正在等待 herdr-core', 'herdr-core を待機中'],
  'Start the daemon or check the Connection bar below.': [
    '启动守护进程，或检查下方的连接栏。',
    'デーモンを起動するか、下の接続バーを確認してください。',
  ],
  'Live hc terminals not yet adopted into any Herdr space': [
    '尚未纳入任何 Herdr 空间的活跃 hc 终端',
    'まだ Herdr スペースに割り当てられていない hc ターミナル',
  ],
  'No active agent sessions': ['没有活跃的智能体会话', 'アクティブなエージェントセッションはありません'],
  'Start an agent session (omp, pi, claude, codex, agy) in any Herdr terminal to monitor it here.': [
    '在任意 Herdr 终端中启动智能体会话（omp、pi、claude、codex、agy），即可在此监控。',
    '任意の Herdr ターミナルでエージェントセッション（omp、pi、claude、codex、agy）を開始すると、ここで監視できます。',
  ],
  'New Terminal on {0}': ['在 {0} 上新建终端', '{0} で新しいターミナル'],
  'Login in Terminal ({0})': ['在终端中登录（{0}）', 'ターミナルでログイン（{0}）'],
  'Login in Terminal': ['在终端中登录', 'ターミナルでログイン'],
  'Login: {0}': ['登录：{0}', 'ログイン：{0}'],

  // ── Manifest (package.nls), buckets, host tooltips ─────────────────────
  'Herdr Bridge': ['Herdr Bridge', 'Herdr Bridge'],
  'Herdr Bridge: Refresh': ['Herdr Bridge：刷新', 'Herdr Bridge：更新'],
  'Herdr Bridge: Start herdr-core Daemon': ['Herdr Bridge：启动 herdr-core 守护进程', 'Herdr Bridge：herdr-core デーモンを起動'],
  'Herdr Bridge: Install herdr-core (hc)': ['Herdr Bridge：安装 herdr-core（hc）', 'Herdr Bridge：herdr-core（hc）をインストール'],
  'Herdr Bridge: Switch Terminal Mode (Native / XTerm Webview)': [
    'Herdr Bridge：切换终端模式（原生 / XTerm Webview）',
    'Herdr Bridge：ターミナルモードを切り替え（ネイティブ / XTerm Webview）',
  ],
  'Herdr Bridge: New Terminal': ['Herdr Bridge：新建终端', 'Herdr Bridge：新規ターミナル'],
  'Herdr Bridge: Open Terminal': ['Herdr Bridge：打开终端', 'Herdr Bridge：ターミナルを開く'],
  'Herdr Bridge: New Space': ['Herdr Bridge：新建空间', 'Herdr Bridge：新規スペース'],
  'Herdr Bridge: Send Reference (@path#L) to Terminal...': [
    'Herdr Bridge：发送引用（@path#L）到终端…',
    'Herdr Bridge：参照（@path#L）をターミナルへ送信…',
  ],
  'Herdr Bridge: Send Terminal Selection to Herdr Terminal...': [
    'Herdr Bridge：发送终端选区到 Herdr 终端…',
    'Herdr Bridge：ターミナルの選択範囲を Herdr ターミナルへ送信…',
  ],
  'Herdr Bridge: New Agent...': ['Herdr Bridge：新建智能体…', 'Herdr Bridge：新しいエージェント…'],
  'Send the code reference to which terminal?': [
    '将代码引用发送到哪个终端？',
    'コード参照をどのターミナルへ送信しますか？',
  ],
  'Send the terminal selection to which terminal?': [
    '将终端选区发送到哪个终端？',
    'ターミナルの選択範囲をどのターミナルへ送信しますか？',
  ],
  'Other live terminals': ['其他活跃终端', 'その他の稼働中ターミナル'],
  'No other live herdr-core terminal is available.': [
    '没有其他活跃的 herdr-core 终端。',
    '他の稼働中の herdr-core ターミナルがありません。',
  ],
  'Select text in the terminal first.': [
    '请先在终端中选择文本。',
    'まずターミナルでテキストを選択してください。',
  ],
  'Terminal {0} is no longer live.': ['终端 {0} 已不再活跃。', 'ターミナル {0} は既に稼働していません。'],
  'Selection copied to the clipboard. Paste it into the new agent.': [
    '选区已复制到剪贴板，请粘贴到新会话中。',
    '選択範囲をクリップボードにコピーしました。新しいセッションに貼り付けてください。',
  ],
  'Choose an agent to start': ['选择要启动的智能体', '起動するエージェントを選択'],
  'Failed to start the agent: {0}': ['启动智能体失败：{0}', 'エージェントの起動に失敗しました：{0}'],
  'Send Selection to Terminal...': ['发送选区到终端…', '選択範囲をターミナルへ送信…'],
  'New Agent...': ['新建智能体…', '新しいエージェント…'],
  'Herdr Bridge: Open Settings': ['Herdr Bridge：打开设置', 'Herdr Bridge：設定を開く'],
  'Herdr Bridge: Add Machine': ['Herdr Bridge：添加机器', 'Herdr Bridge：マシンを追加'],
  'Herdr Bridge: Manage Machines': ['Herdr Bridge：管理机器', 'Herdr Bridge：マシンを管理'],
  'Herdr Bridge: New Terminal on Machine': ['Herdr Bridge：在机器上新建终端', 'Herdr Bridge：マシン上に新規ターミナル'],
  'Adopt into Space...': ['接纳到空间…', 'スペースに取り込む…'],
  'Link Terminal to Agent Resume Session...': [
    '将终端关联到 Agent Resume 会话…',
    'ターミナルを Agent Resume セッションにリンク…',
  ],
  'Custom path to herdr-core (hc) Unix socket. Leave empty to use HC_SOCKET or the default socket path.': [
    'herdr-core（hc）Unix 套接字的自定义路径。留空则使用 HC_SOCKET 或默认 socket 路径。',
    'herdr-core（hc）Unix ソケットのカスタムパス。空の場合は HC_SOCKET またはデフォルトの socket パスを使用します。',
  ],
  'Custom path to herdr-core (hc) Unix socket. Leave empty to use HC_SOCKET or ~/.local/state/herdr-core/default/default.sock.': [
    'herdr-core（hc）Unix 套接字的自定义路径。留空则使用 HC_SOCKET 或 ~/.local/state/herdr-core/default/default.sock。',
    'herdr-core（hc）Unix ソケットのカスタムパス。空の場合は HC_SOCKET または ~/.local/state/herdr-core/default/default.sock を使用します。',
  ],
  'Mode A: VS Code Native Pseudoterminal (best shortcut & layout integration)': [
    '模式 A：VS Code 原生伪终端（快捷键与布局集成最佳）',
    'モード A：VS Code ネイティブ疑似ターミナル（ショートカットとレイアウトの統合に最適）',
  ],
  'Mode B: Embedded xterm.js Webview (exact shared PTY dimensions, focus tracking & drag-drop @path)': [
    '模式 B：内嵌 xterm.js Webview（精确共享 PTY 尺寸、焦点跟踪与拖放 @path）',
    'モード B：埋め込み xterm.js Webview（PTY サイズを正確に共有、フォーカス追跡と @path ドラッグ＆ドロップ）',
  ],
  'Number of scrollback history lines requested when attaching to a Herdr terminal.': [
    '附加到 Herdr 终端时请求的回滚历史行数。',
    'Herdr ターミナルに接続するときに要求するスクロールバック履歴行数。',
  ],
  'Notify on blocked/error and when a working session finishes': [
    '在阻塞/出错以及工作会话结束时通知',
    'ブロック/エラー時と作業セッションの完了時に通知',
  ],
  'Notify only when a session needs your attention (blocked or error)': [
    '仅在会话需要你关注时通知（阻塞或出错）',
    'セッションがあなたの注意を必要とするときのみ通知（ブロックまたはエラー）',
  ],
  'Disable session status notifications': ['禁用会话状态通知', 'セッション状態の通知を無効化'],
  'Terminal context menu and hover row actions shown outside Show More. Array order is the preferred sequence.': [
    '显示在“显示更多”之外的终端上下文菜单与悬停行操作。数组顺序即首选顺序。',
    '「さらに表示」の外に表示するターミナルのコンテキストメニューとホバー行アクション。配列の順序が優先順位です。',
  ],
  'Preferred display order for all configurable terminal context menu actions.': [
    '所有可配置终端上下文菜单操作的首选显示顺序。',
    '構成可能なすべてのターミナルコンテキストメニュー操作の表示順。',
  ],
  'Space context menu and hover row actions shown outside Show More. Array order is the preferred sequence.': [
    '显示在“显示更多”之外的空间上下文菜单与悬停行操作。数组顺序即首选顺序。',
    '「さらに表示」の外に表示するスペースのコンテキストメニューとホバー行アクション。配列の順序が優先順位です。',
  ],
  'Preferred display order for all configurable space context menu actions.': [
    '所有可配置空间上下文菜单操作的首选显示顺序。',
    '構成可能なすべてのスペースコンテキストメニュー操作の表示順。',
  ],
  'Working': ['进行中', '実行中'],
  'Done': ['已完成', '完了'],
  'Idle': ['空闲', '待機'],
  'just now': ['刚刚', 'たった今'],
  '{0}m ago': ['{0} 分钟前', '{0} 分前'],
  '{0}h ago': ['{0} 小时前', '{0} 時間前'],
  '{0}d ago': ['{0} 天前', '{0} 日前'],
  'State: {0}': ['状态：{0}', '状態：{0}'],
  'Status: {0} ({1})': ['状态：{0}（{1}）', 'ステータス：{0}（{1}）'],
  'idle': ['空闲', '待機'],
  'working': ['运行中', '実行中'],
  'done': ['已完成', '完了'],
  'blocked': ['需要处理', '要対応'],
  'error': ['错误', 'エラー'],
  'connected': ['已连接', '接続済み'],
  'connecting': ['连接中', '接続中'],
  'needs_login': ['需要登录', 'ログインが必要'],
  'unreachable': ['无法访问', '到達不能'],
  'disconnected': ['已断开', '切断済み'],
  'hc: {0}': ['hc：{0}', 'hc：{0}'],
  'herdr-core daemon is not running.': ['herdr-core 守护进程未运行。', 'herdr-core デーモンが実行されていません。'],
  'herdr-core (hc) CLI was not found.': ['未找到 herdr-core（hc）命令行工具。', 'herdr-core（hc）CLI が見つかりません。'],
  'hc CLI': ['hc CLI', 'hc CLI'],
  '{0}\nClick to copy path': ['{0}\n点击复制路径', '{0}\nクリックでパスをコピー'],
  'unknown': ['未知', '不明'],
  'also {0}': ['另见 {0}', '別名 {0}'],
  'Herdr Bridge Views': ['Herdr Bridge 视图', 'Herdr Bridge ビュー'],
  'Settings Sections': ['设置分区', '設定セクション'],
  'Herdr Bridge Settings': ['Herdr Bridge 设置', 'Herdr Bridge 設定'],
  'Save': ['保存', '保存'],
  'Reset to Defaults': ['恢复默认值', '既定値に戻す'],
  'Settings saved.': ['设置已保存。', '設定を保存しました。'],
  'Failed to save settings.': ['保存设置失败。', '設定の保存に失敗しました。'],
  'Operation failed.': ['操作失败。', '操作に失敗しました。'],
  'Documentation': ['文档', 'ドキュメント'],
  'Report Issue': ['报告问题', '問題を報告'],
  'Open in VS Code Settings': ['在 VS Code 设置中打开', 'VS Code の設定で開く'],
  'Settings are saved to VS Code User Settings (herdrBridge.*).': [
    '设置保存在 VS Code 用户设置（herdrBridge.*）中。',
    '設定は VS Code のユーザー設定（herdrBridge.*）に保存されます。',
  ],
  'Checked items appear as quick row hover buttons and in the main terminal context menu; unchecked items go under Show More. Drag items to reorder, then click Save.': [
    '勾选项显示为行内悬浮按钮和主终端右键菜单；未勾选项归入「显示更多」。拖动排序，然后点击保存。',
    'チェックした項目は行ホバーボタンとターミナルのコンテキストメニューに表示され、未チェックの項目は「さらに表示」に入ります。ドラッグで並べ替えてから保存してください。',
  ],
  'Checked items appear as quick row hover buttons and in the main space context menu; unchecked items go under Show More. Drag items to reorder, then click Save.': [
    '勾选项显示为行内悬浮按钮和主空间右键菜单；未勾选项归入「显示更多」。拖动排序，然后点击保存。',
    'チェックした項目は行ホバーボタンとスペースのコンテキストメニューに表示され、未チェックの項目は「さらに表示」に入ります。ドラッグで並べ替えてから保存してください。',
  ],
  'Terminal Menu': ['终端菜单', 'ターミナルメニュー'],
  'Space Menu': ['空间菜单', 'スペースメニュー'],
  'Configure and drag to reorder terminal quick hover buttons and context menu actions.': [
    '配置终端行内悬浮按钮与右键菜单操作，拖动可排序。',
    'ターミナルのホバーボタンとコンテキストメニューの操作を設定し、ドラッグで並べ替えます。',
  ],
  'Configure and drag to reorder Space quick hover buttons and context menu actions.': [
    '配置空间行内悬浮按钮与右键菜单操作，拖动可排序。',
    'スペースのホバーボタンとコンテキストメニューの操作を設定し、ドラッグで並べ替えます。',
  ],

  // ── Machines ───────────────────────────────────────────────────────────
  'Live Environment Status': ['实时环境状态', 'ライブ環境ステータス'],
  'Local herdr-core daemon is not running': ['本地 herdr-core 守护进程未运行', 'ローカルの herdr-core デーモンが実行されていません'],
  'Start the local hc daemon to list or add remote machines.': [
    '启动本地 hc 守护进程以列出或添加远程机器。',
    'リモートマシンを一覧表示または追加するには、ローカルの hc デーモンを起動してください。',
  ],
  'Add Herdr Machine': ['添加 Herdr 机器', 'Herdr マシンを追加'],
  'Added Machines ({0})': ['已添加的机器（{0}）', '追加済みのマシン（{0}）'],
  'Added machine "{0}".': ['已添加机器 “{0}”。', 'マシン「{0}」を追加しました。'],
  'No remote machines added yet. Pick a host from ~/.ssh/config or enter one below.': [
    '还没有添加远程机器。从 ~/.ssh/config 选择主机，或在下方输入。',
    'リモートマシンはまだ追加されていません。~/.ssh/config からホストを選ぶか、下に入力してください。',
  ],
  'No remote machines added yet.': ['还没有添加远程机器。', 'リモートマシンはまだ追加されていません。'],
  'From ~/.ssh/config': ['来自 ~/.ssh/config', '~/.ssh/config から'],
  'Reading ~/.ssh/config…': ['正在读取 ~/.ssh/config…', '~/.ssh/config を読み込み中…'],
  'All named hosts from ~/.ssh/config have already been added.': [
    '~/.ssh/config 中所有命名主机都已添加。',
    '~/.ssh/config の名前付きホストはすべて追加済みです。',
  ],
  'No named hosts found in ~/.ssh/config.': ['在 ~/.ssh/config 中未找到命名主机。', '~/.ssh/config に名前付きホストが見つかりません。'],
  'Or type how SSH reaches it': ['或输入 SSH 连接方式', 'または SSH の接続方法を入力'],
  'Advanced options (--name, --via, --session)': ['高级选项（--name、--via、--session）', '詳細オプション（--name、--via、--session）'],
  'Hide advanced options (--name, --via, --session)': ['隐藏高级选项（--name、--via、--session）', '詳細オプションを隠す（--name、--via、--session）'],
  'Custom name (--name, required when using --via)': ['自定义名称（--name，使用 --via 时必填）', 'カスタム名（--name、--via 使用時は必須）'],
  'Custom transport command (--via, e.g. fly ssh console -a app --pty=false -C)': [
    '自定义传输命令（--via，例如 fly ssh console -a app --pty=false -C）',
    'カスタム転送コマンド（--via、例: fly ssh console -a app --pty=false -C）',
  ],
  'Remote hc session (--session, optional)': ['远程 hc 会话（--session，可选）', 'リモート hc セッション（--session、任意）'],
  'Copy Command': ['复制命令', 'コマンドをコピー'],
  'Copy Socket Path': ['复制套接字路径', 'ソケットパスをコピー'],
  'Run in Terminal': ['在终端中运行', 'ターミナルで実行'],
  'Add': ['添加', '追加'],
  'Remove': ['移除', '削除'],
  'Rename': ['重命名', '名前を変更'],
  'Agents on {0} stop when you disconnect': ['断开连接后，{0} 上的智能体将停止', '切断すると {0} 上のエージェントは停止します'],
  'The server ends your programs when your last login closes. Run this on the remote machine once:': [
    '服务器会在你最后一个登录断开时结束你的程序。请在远程机器上执行一次：',
    '最後のログインが切れるとサーバーはプログラムを終了します。リモートマシンで一度実行してください：',
  ],
  '{0} is a Mac: allow its folders once': ['{0} 是 Mac：需授权一次文件夹访问', '{0} は Mac です：フォルダーへのアクセスを一度許可してください'],
  'Give herdr-core Full Disk Access on that Mac so agents can read Desktop, Documents, or Downloads without blocking on a remote prompt:': [
    '在该 Mac 上为 herdr-core 授予完全磁盘访问权限，智能体才能读取桌面、文稿或下载目录而不被远程授权提示阻塞：',
    'その Mac で herdr-core にフルディスクアクセスを許可すると、エージェントはリモートの確認待ちで止まらずにデスクトップ・書類・ダウンロードを読み取れます：',
  ],
  'Open Setting on {0}': ['在 {0} 上打开设置', '{0} で設定を開く'],
  "It's open on the Mac's screen.": ['已在 Mac 屏幕上打开。', 'Mac の画面で開いています。'],
  'Connect remote machines over SSH so herdr-core agents keep running there while your laptop sleeps.': [
    '通过 SSH 连接远程机器，笔记本休眠时 herdr-core 智能体仍在那里运行。',
    'SSH でリモートマシンに接続すると、ノート PC がスリープしても herdr-core エージェントはそこで動き続けます。',
  ],

  // ── Extension host: commands and prompts ───────────────────────────────
  'Open a file in the editor first.': ['请先在编辑器中打开文件。', '先にエディターでファイルを開いてください。'],
  'No live herdr-core terminals found.': ['未找到活跃的 herdr-core 终端。', '稼働中の herdr-core ターミナルが見つかりません。'],
  'Select a Herdr terminal to send the code reference to': ['选择要将代码引用发送到的 Herdr 终端', 'コード参照を送信する Herdr ターミナルを選択'],
  'Select a herdr-core terminal': ['选择一个 herdr-core 终端', 'herdr-core ターミナルを選択'],
  'No active herdr-core terminals found.': ['未找到活跃的 herdr-core 终端。', 'アクティブな herdr-core ターミナルが見つかりません。'],
  'Failed to open terminal {0}: {1}': ['打开终端 {0} 失败：{1}', 'ターミナル {0} を開けませんでした：{1}'],
  'Install herdr-core': ['安装 herdr-core', 'herdr-core をインストール'],
  'Ran {0} server start, but socket is still unreachable.': ['已运行 {0} server start，但仍无法连接套接字。', '{0} server start を実行しましたが、ソケットに接続できません。'],
  'Failed to start herdr-core daemon: {0}': ['启动 herdr-core 守护进程失败：{0}', 'herdr-core デーモンの起動に失敗しました：{0}'],
  'Installing herdr-core in terminal. Click Refresh once complete.': [
    '正在终端中安装 herdr-core。完成后请点击刷新。',
    'ターミナルで herdr-core をインストール中です。完了したら更新してください。',
  ],
  'Native Terminal (Mode A)': ['原生终端（模式 A）', 'ネイティブターミナル（モード A）'],
  'XTerm Webview (Mode B)': ['XTerm Webview（模式 B）', 'XTerm Webview（モード B）'],
  'Embedded @xterm/xterm panel': ['内嵌 @xterm/xterm 面板', '埋め込み @xterm/xterm パネル'],
  'Choose default Herdr terminal mode': ['选择默认的 Herdr 终端模式', '既定の Herdr ターミナルモードを選択'],
  '$(device-desktop) This Computer': ['$(device-desktop) 本机', '$(device-desktop) このマシン'],
  'Local machine': ['本地机器', 'ローカルマシン'],
  '$(server) {0}': ['$(server) {0}', '$(server) {0}'],
  'Choose where to start the new terminal': ['选择新终端的启动位置', '新しいターミナルを起動する場所を選択'],
  'Command to run in new herdr-core terminal (leave empty for default shell)': [
    '在新 herdr-core 终端中运行的命令（留空则使用默认 shell）',
    '新しい herdr-core ターミナルで実行するコマンド（空欄なら既定のシェル）',
  ],
  'Herdr Machine': ['Herdr 机器', 'Herdr マシン'],
  'Failed to create terminal: {0}': ['创建终端失败：{0}', 'ターミナルの作成に失敗しました：{0}'],
  'Failed to interrupt {0}: {1}': ['中断 {0} 失败：{1}', '{0} の中断に失敗しました：{1}'],
  'Failed to kill {0}: {1}': ['结束 {0} 失败：{1}', '{0} の終了に失敗しました：{1}'],
  'Herdr app CLI (herdr-app) was not found. Install Herdr.app or set HERDR_APP_BIN to create Spaces.': [
    '未找到 Herdr app CLI（herdr-app）。请安装 Herdr.app 或设置 HERDR_APP_BIN 以创建空间。',
    'Herdr app CLI（herdr-app）が見つかりません。スペースを作成するには Herdr.app をインストールするか HERDR_APP_BIN を設定してください。',
  ],
  'Herdr app CLI not found (install Herdr or set HERDR_APP_BIN)': [
    '未找到 Herdr app CLI（请安装 Herdr 或设置 HERDR_APP_BIN）',
    'Herdr app CLI が見つかりません（Herdr をインストールするか HERDR_APP_BIN を設定）',
  ],
  'Herdr app CLI (herdr-app) is required to rename Spaces.': ['重命名空间需要 Herdr app CLI（herdr-app）。', 'スペース名の変更には Herdr app CLI（herdr-app）が必要です。'],
  'Select Folder for Space': ['选择空间文件夹', 'スペースのフォルダーを選択'],
  'Space name': ['空间名称', 'スペース名'],
  'New Space name (leave empty to derive from folder)': ['新空间名称（留空则根据文件夹生成）', '新しいスペース名（空欄ならフォルダーから生成）'],
  'Command to run in Space "{0}"{1} (leave empty for default shell)': [
    '在空间 “{0}”{1} 中运行的命令（留空则使用默认 shell）',
    'スペース「{0}」{1} で実行するコマンド（空欄なら既定のシェル）',
  ],
  'Command to run in new terminal': ['在新终端中运行的命令', '新しいターミナルで実行するコマンド'],
  'Created terminal {0}, but could not add to Space "{1}" in Herdr.app: {2}': [
    '已创建终端 {0}，但无法将其添加到 Herdr.app 的空间 “{1}”：{2}',
    'ターミナル {0} を作成しましたが、Herdr.app のスペース「{1}」に追加できませんでした：{2}',
  ],
  'Failed to create terminal in space: {0}': ['在空间中创建终端失败：{0}', 'スペースにターミナルを作成できませんでした：{0}'],
  'Failed to create space: {0}': ['创建空间失败：{0}', 'スペースの作成に失敗しました：{0}'],
  'Failed to rename space: {0}': ['重命名空间失败：{0}', 'スペース名の変更に失敗しました：{0}'],
  'No Herdr Spaces found. Create a Space first.': ['未找到 Herdr 空间。请先创建空间。', 'Herdr スペースが見つかりません。先にスペースを作成してください。'],
  '{0} terminals': ['{0} 个终端', '{0} 個のターミナル'],
  'Adopt terminal {0} into which Space?': ['将终端 {0} 纳入哪个空间？', 'ターミナル {0} をどのスペースに割り当てますか？'],
  'Failed to adopt terminal: {0}': ['纳入终端失败：{0}', 'ターミナルの割り当てに失敗しました：{0}'],
  'Add Machine': ['添加机器', 'マシンを追加'],
  'Select a remote machine': ['选择远程机器', 'リモートマシンを選択'],
  'Command to run on "{0}" (leave empty for default shell)': ['在 “{0}” 上运行的命令（留空则使用默认 shell）', '「{0}」で実行するコマンド（空欄なら既定のシェル）'],
  'Failed to create terminal on {0}: {1}': ['在 {0} 上创建终端失败：{1}', '{0} でターミナルを作成できませんでした：{1}'],
  'Copied command: {0}': ['已复制命令：{0}', 'コマンドをコピーしました：{0}'],
  'Copied socket path: {0}': ['已复制套接字路径：{0}', 'ソケットパスをコピーしました：{0}'],
  "Couldn't add {0} directly: it needs an interactive answer (password, new host key, or installing herdr-core there). Run `{1}` in a terminal.": [
    '无法直接添加 {0}：它需要交互式应答（密码、新主机密钥或在该机器上安装 herdr-core）。请在终端中运行 `{1}`。',
    '{0} を直接追加できません：対話的な応答（パスワード、新しいホストキー、herdr-core のインストール）が必要です。ターミナルで `{1}` を実行してください。',
  ],
  'Failed to add {0}.': ['添加 {0} 失败。', '{0} の追加に失敗しました。'],
  'Failed to connect to {0}: {1}': ['连接到 {0} 失败：{1}', '{0} への接続に失敗しました：{1}'],
  'New name for machine "{0}" (existing addresses with the old name stop working)': [
    '机器 “{0}” 的新名称（使用旧名称的现有地址将失效）',
    'マシン「{0}」の新しい名前（旧名を使う既存アドレスは動作しなくなります）',
  ],
  'Machine name cannot be empty': ['机器名称不能为空', 'マシン名を空にすることはできません'],
  'Failed to rename {0}: {1}': ['重命名 {0} 失败：{1}', '{0} の名前変更に失敗しました：{1}'],
  'Forget machine "{0}"? Its terminals keep running there.': [
    '移除机器 “{0}”？其上的终端仍会继续运行。',
    'マシン「{0}」を削除しますか？そのターミナルは引き続き動作します。',
  ],
  'Failed to remove {0}: {1}': ['移除 {0} 失败：{1}', '{0} の削除に失敗しました：{1}'],
  'Could not open System Settings on {0}: {1}': ['无法在 {0} 上打开系统设置：{1}', '{0} でシステム設定を開けませんでした：{1}'],
  'Invalid terminal menu configuration.': ['终端菜单配置无效。', 'ターミナルメニューの設定が無効です。'],
  'Invalid space menu configuration.': ['空间菜单配置无效。', 'スペースメニューの設定が無効です。'],

  // ── Notifications / status bar ──────────────────────────────────────────
  '{0} session(s) need attention': ['{0} 个会话需要处理', '{0} 件のセッションが対応を待っています'],
  '{0} session(s) working': ['{0} 个会话运行中', '{0} 件のセッションが実行中'],
  '{0} needs your input: {1}': ['{0} 需要你的输入：{1}', '{0} が入力を待っています：{1}'],
  '{0} needs your attention': ['{0} 需要你处理', '{0} が対応を待っています'],
  '{0} error: {1}': ['{0} 出错：{1}', '{0} でエラー：{1}'],
  '{0} encountered an error': ['{0} 遇到错误', '{0} でエラーが発生しました'],
  '{0} finished: {1}': ['{0} 已完成：{1}', '{0} が完了しました：{1}'],
  '{0} finished': ['{0} 已完成', '{0} が完了しました'],
  'Needs You': ['需要处理', '要対応'],
  '$(sync~spin) Herdr: Connecting ({0})': ['$(sync~spin) Herdr：连接中（{0}）', '$(sync~spin) Herdr：接続中（{0}）'],
  'Connecting to herdr-core (hc)... Click to switch terminal mode.': [
    '正在连接 herdr-core（hc）… 点击切换终端模式。',
    'herdr-core（hc）に接続中… クリックでターミナルモードを切り替え。',
  ],
  '$(terminal) Herdr: {0}{1} [{2}]': ['$(terminal) Herdr：{0}{1} [{2}]', '$(terminal) Herdr：{0}{1} [{2}]'],
  'Terminals: {0} · Sessions: {1} (needs you: {2}, working: {3}, done: {4}, idle: {5})': [
    '终端：{0} · 会话：{1}（需要处理：{2}，运行中：{3}，已完成：{4}，空闲：{5}）',
    'ターミナル：{0} · セッション：{1}（要対応：{2}、実行中：{3}、完了：{4}、待機：{5}）',
  ],
  'Click to switch default terminal mode (Native / XTerm Webview).': [
    '点击切换默认终端模式（原生 / XTerm Webview）。',
    'クリックで既定のターミナルモードを切り替え（ネイティブ / XTerm Webview）。',
  ],
  '$(cloud-download) Herdr: hc not installed': ['$(cloud-download) Herdr：hc 未安装', '$(cloud-download) Herdr：hc 未インストール'],
  '$(debug-disconnect) Herdr: Offline [{0}]': ['$(debug-disconnect) Herdr：离线 [{0}]', '$(debug-disconnect) Herdr：オフライン [{0}]'],

  // ── Tooltips / quick picks ──────────────────────────────────────────────
  'Address: {0}': ['地址：{0}', 'アドレス：{0}'],
  'Session: [{0}] {1} ({2})': ['会话：[{0}] {1}（{2}）', 'セッション：[{0}] {1}（{2}）'],
  'ACP Chat: {0}': ['ACP 对话：{0}', 'ACP チャット：{0}'],
  'State: {0} ({1})': ['状态：{0}（{1}）', '状態：{0}（{1}）'],
  'Process: {0}': ['进程：{0}', 'プロセス：{0}'],
  'CWD: {0}': ['工作目录：{0}', '作業ディレクトリ：{0}'],
  'Message: {0}': ['消息：{0}', 'メッセージ：{0}'],
  'Size: {0}×{1}': ['尺寸：{0}×{1}', 'サイズ：{0}×{1}'],
  'Session Title: {0}': ['会话标题：{0}', 'セッションタイトル：{0}'],
  'Status: {0}{1}': ['状态：{0}{1}', 'ステータス：{0}{1}'],
  'Space: {0}': ['空间：{0}', 'スペース：{0}'],
  'Session: {0}': ['会话：{0}', 'セッション：{0}'],
  'Updated: {0}': ['更新：{0}', '更新：{0}'],
  'ID: {0}': ['ID：{0}', 'ID：{0}'],
  'Machine: {0}': ['机器：{0}', 'マシン：{0}'],
  'Folder: {0}': ['文件夹：{0}', 'フォルダー：{0}'],
  'Terminals: {0}': ['终端：{0}', 'ターミナル：{0}'],
  'Target: {0}': ['目标：{0}', 'ターゲット：{0}'],
  'Detail: {0}': ['详情：{0}', '詳細：{0}'],

  // ── Terminal integration ───────────────────────────────────────────────
  'Open {0}:{1} in editor': ['在编辑器中打开 {0}:{1}', 'エディターで {0}:{1} を開く'],
  'File not found: {0}': ['文件未找到：{0}', 'ファイルが見つかりません：{0}'],
  'Fit: On': ['适配：开', 'フィット：オン'],
  'Fit: Off': ['适配：关', 'フィット：オフ'],
  '[herdr-core detached: {0}]': ['[herdr-core 已断开：{0}]', '[herdr-core 切断: {0}]'],
  '[herdr-core attach failed: {0}]': ['[herdr-core 附加失败：{0}]', '[herdr-core 接続失敗: {0}]'],
  '[herdr-core error: {0}]': ['[herdr-core 错误：{0}]', '[herdr-core エラー: {0}]'],

  // ── Agent Resume bridging ───────────────────────────────────────────────
  'Agent Resume Panel extension is not installed in VS Code.': [
    'VS Code 中未安装 Agent Resume Panel 扩展。',
    'VS Code に Agent Resume Panel 拡張機能がインストールされていません。',
  ],
  'The installed Agent Resume Panel does not support linking terminals. Update Agent Resume Panel.': [
    '已安装的 Agent Resume Panel 不支持关联终端。请更新 Agent Resume Panel。',
    'インストール済みの Agent Resume Panel はターミナルのリンクに対応していません。Agent Resume Panel を更新してください。',
  ],
  'The installed Agent Resume Panel does not support unlinking terminals. Update Agent Resume Panel.': [
    '已安装的 Agent Resume Panel 不支持取消终端关联。请更新 Agent Resume Panel。',
    'インストール済みの Agent Resume Panel はリンク解除に対応していません。Agent Resume Panel を更新してください。',
  ],
  'Agent Resume Panel is not connected or has no sessions to link.': [
    'Agent Resume Panel 未连接或没有可关联的会话。',
    'Agent Resume Panel が接続されていないか、リンクできるセッションがありません。',
  ],
  'Choose the session this terminal is running': ['选择该终端正在运行的会话', 'このターミナルで実行中のセッションを選択'],
  'Link {0} to an Agent Resume session': ['将 {0} 关联到 Agent Resume 会话', '{0} を Agent Resume セッションにリンク'],
  'Failed to invoke Agent Resume Panel: {0}': ['调用 Agent Resume Panel 失败：{0}', 'Agent Resume Panel の呼び出しに失敗しました：{0}'],
  'Failed to link terminal in Agent Resume Panel: {0}': ['在 Agent Resume Panel 中关联终端失败：{0}', 'Agent Resume Panel でターミナルのリンクに失敗しました：{0}'],
  'Failed to unlink terminal in Agent Resume Panel: {0}': ['在 Agent Resume Panel 中取消终端关联失败：{0}', 'Agent Resume Panel でリンク解除に失敗しました：{0}'],
  'Linked {0} to {1}:{2}.': ['已将 {0} 关联到 {1}:{2}。', '{0} を {1}:{2} にリンクしました。'],
  'Removed the Agent Resume link from {0}.': ['已移除 {0} 的 Agent Resume 关联。', '{0} から Agent Resume のリンクを削除しました。'],
  'Terminal {0} has no linked Agent Resume session. Use "Link Terminal to Agent Resume Session..." to pick one.': [
    '终端 {0} 未关联 Agent Resume 会话。使用“将终端关联到 Agent Resume 会话…”进行选择。',
    'ターミナル {0} は Agent Resume セッションにリンクされていません。「ターミナルを Agent Resume セッションにリンク…」で選択してください。',
  ],
  'Terminal {0} has no Agent Resume session link.': ['终端 {0} 没有 Agent Resume 会话关联。', 'ターミナル {0} に Agent Resume セッションのリンクがありません。'],
  'Terminal {0} is already running session {1}; the link was refused.': [
    '终端 {0} 已在运行会话 {1}；关联被拒绝。',
    'ターミナル {0} は既にセッション {1} を実行中です。リンクは拒否されました。',
  ],
  'Failed to link {0} to {1}:{2}{3}.': ['将 {0} 关联到 {1}:{2} 失败{3}。', '{0} を {1}:{2} にリンクできませんでした{3}。'],
  'Failed to unlink {0}{1}.': ['取消 {0} 的关联失败{1}。', '{0} のリンク解除に失敗しました{1}。'],
  'The Agent Resume link on {0} was overwritten by another app (now {1}). The terminal may be running a different session.': [
    '{0} 上的 Agent Resume 关联被其他应用覆盖（现为 {1}）。该终端可能正在运行不同的会话。',
    '{0} の Agent Resume リンクは別のアプリに上書きされました（現在 {1}）。このターミナルは別のセッションを実行している可能性があります。',
  ],
  'Another app re-asserted the Agent Resume session ({0}) on {1}; the terminal demonstrably runs that session, so the link came back.': [
    '另一个应用在 {1} 上重新声明了 Agent Resume 会话（{0}）；该终端确实在运行该会话，因此关联已恢复。',
    '別のアプリが {1} で Agent Resume セッション（{0}）を再設定しました。このターミナルはそのセッションを実行していることが確認できたため、リンクは復元されました。',
  ],
  'ARP · Linked': ['ARP · 已关联', 'ARP · リンク済み'],

  // ── Settings schema ────────────────────────────────────────────────────
  'Agent session notifications.': ['智能体会话通知。', 'エージェントセッションの通知。'],
  'Session Notifications': ['会话通知', 'セッション通知'],
  'Notification level for Herdr agent session state transitions.': [
    'Herdr 智能体会话状态变化的通知级别。',
    'Herdr エージェントセッションの状態変化に関する通知レベル。',
  ],
  'All (Attention & Finished)': ['全部（需要处理与已完成）', 'すべて（要対応と完了）'],
  'Attention Only (Blocked / Error)': ['仅需要处理（阻塞 / 错误）', '要対応のみ（ブロック / エラー）'],
  'Off': ['关闭', 'オフ'],
  'Default terminal host mode and scrollback history.': ['默认终端宿主模式与回滚历史。', '既定のターミナルホストモードとスクロールバック履歴。'],
  'Default Terminal Mode': ['默认终端模式', '既定のターミナルモード'],
  'Default terminal host mode when opening a Herdr terminal.': ['打开 Herdr 终端时使用的默认宿主模式。', 'Herdr ターミナルを開くときの既定のホストモード。'],
  'Mode A: VS Code Native Pseudoterminal': ['模式 A：VS Code 原生伪终端', 'モード A：VS Code ネイティブ疑似ターミナル'],
  'Mode B: Embedded XTerm Webview': ['模式 B：内嵌 XTerm Webview', 'モード B：埋め込み XTerm Webview'],
  'Terminal Location': ['终端位置', 'ターミナルの位置'],
  'Where Herdr terminals open when the caller does not specify a location.': ['调用方未指定位置时 Herdr 终端的打开位置。', '呼び出し側が位置を指定しないときに Herdr ターミナルを開く場所。'],
  'Panel: Bottom Terminal Panel': ['Panel：底部终端面板（Webview 面板无法放入该区域，请求 panel 时改用原生模式）', 'Panel：下部ターミナルパネル（Webview パネルはその領域に入らないため、panel リクエストはネイティブモードで開きます）'],
  'Editor Beside: Beside the Active Editor': ['Editor Beside：当前编辑器旁边', 'Editor Beside：アクティブなエディターの隣'],
  'Panel: bottom terminal panel (webview panels cannot be placed there, so panel requests open in native mode)': ['Panel：底部终端面板（Webview 面板无法放入该区域，请求 panel 时改用原生模式）', 'Panel：下部ターミナルパネル（Webview パネルはその領域に入らないため、panel リクエストはネイティブモードで開きます）'],
  'Editor Beside: beside the active editor': ['Editor Beside：当前编辑器旁边', 'Editor Beside：アクティブなエディターの隣'],
  'Scrollback History Lines': ['回滚历史行数', 'スクロールバック履歴行数'],
  'Number of scrollback history lines requested when attaching to a Herdr terminal (0–50000).': [
    '附加到 Herdr 终端时请求的回滚历史行数（0–50000）。',
    'Herdr ターミナルに接続するときに要求するスクロールバック履歴行数（0〜50000）。',
  ],
  'Local herdr-core (hc) daemon and Unix socket settings.': ['本地 herdr-core（hc）守护进程与 Unix 套接字设置。', 'ローカル herdr-core（hc）デーモンと Unix ソケットの設定。'],
  'Custom Socket Path': ['自定义套接字路径', 'カスタムソケットパス'],
  'Auto-Start Daemon': ['自动启动守护进程', 'デーモンを自動起動'],
  'Automatically start the local hc daemon if hc is installed and the default socket is not running.': [
    '如果已安装 hc 且默认套接字未运行，则自动启动本地 hc 守护进程。',
    'hc がインストールされていて既定のソケットが稼働していない場合、ローカルの hc デーモンを自動起動します。',
  ],
  'Language': ['语言', '言語'],
  'Extension UI language. `auto` follows the VS Code display language; `en`, `zh-cn` and `ja` override it.': [
    '扩展界面语言。`auto` 跟随 VS Code 的显示语言；`en`、`zh-cn`、`ja` 可覆盖它。',
    '拡張機能の UI 言語。`auto` は VS Code の表示言語に従い、`en`・`zh-cn`・`ja` で上書きできます。',
  ],
  'Auto (Follow VS Code)': ['自动（跟随 VS Code）', '自動（VS Code に従う）'],
  'General': ['常规', '一般'],
  'Terminal': ['终端', 'ターミナル'],
  'Connection': ['连接', '接続'],
};
