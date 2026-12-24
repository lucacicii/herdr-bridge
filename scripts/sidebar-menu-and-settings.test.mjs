#!/usr/bin/env node

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const rootDir = path.join(import.meta.dirname, '..');
const sidebarSource = fs.readFileSync(path.join(rootDir, 'media', 'sidebarPanel.js'), 'utf8');
const settingsSource = fs.readFileSync(path.join(rootDir, 'media', 'settings.js'), 'utf8');

function createClassList(el) {
  const set = new Set();
  return {
    add(...tokens) {
      for (const token of tokens) {
        if (token) set.add(token);
      }
      el._className = [...set].join(' ');
    },
    remove(...tokens) {
      for (const token of tokens) set.delete(token);
      el._className = [...set].join(' ');
    },
    toggle(token, force) {
      const next = force === undefined ? !set.has(token) : Boolean(force);
      if (next) set.add(token);
      else set.delete(token);
      el._className = [...set].join(' ');
      return next;
    },
    contains(token) {
      return set.has(token);
    },
    _syncFrom(value) {
      set.clear();
      for (const part of String(value || '').split(/\s+/).filter(Boolean)) {
        set.add(part);
      }
    },
  };
}

function createFakeElement(tagName, id = '') {
  const listeners = new Map();
  const el = {
    tagName: tagName.toUpperCase(),
    id,
    _className: '',
    children: [],
    childNodes: [],
    dataset: {},
    style: {},
    attributes: {},
    textContent: '',
    _innerHTML: '',
    title: '',
    type: '',
    value: '',
    checked: false,
    disabled: false,
    draggable: false,
    isConnected: true,
    set className(val) {
      this._className = String(val || '');
      this.classList._syncFrom(this._className);
    },
    get className() {
      return this._className;
    },
    set innerHTML(val) {
      this._innerHTML = String(val || '');
      if (this._innerHTML === '') {
        this.children = [];
        this.childNodes = [];
      }
    },
    get innerHTML() {
      return this._innerHTML;
    },
    appendChild(child) {
      this.children.push(child);
      this.childNodes.push(child);
      child.parentNode = this;
      return child;
    },
    setAttribute(name, val) {
      this.attributes[name] = String(val);
    },
    getAttribute(name) {
      return this.attributes[name];
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent(type, event = {}) {
      const ev = {
        type,
        target: this,
        preventDefault() {},
        stopPropagation() {},
        ...event,
      };
      for (const fn of listeners.get(type) || []) {
        fn(ev);
      }
    },
    getBoundingClientRect() {
      const rect = typeof this._rect === 'function' ? this._rect(this) : this._rect;
      return rect || { left: 20, top: 20, right: 200, bottom: 44, width: 180, height: 24 };
    },
    contains(node) {
      if (node === this) return true;
      return this.children.some((c) => c.contains && c.contains(node));
    },
    querySelectorAll(selector) {
      const classes = selector
        .split('.')
        .map((s) => s.trim())
        .filter(Boolean);
      const matches = [];
      const visit = (node) => {
        for (const child of node.children || []) {
          if (classes.every((c) => child.classList && child.classList.contains(c))) {
            matches.push(child);
          }
          visit(child);
        }
      };
      visit(this);
      return matches;
    },
  };
  el.classList = createClassList(el);
  return el;
}

function createHarness(scriptSource, filename, elementDefs, options = {}) {
  const elements = new Map();
  for (const [id, tag, hidden] of elementDefs) {
    const el = createFakeElement(tag, id);
    if (hidden) {
      el.classList.add('hidden');
    }
    elements.set(id, el);
  }

  const postedMessages = [];
  const docListeners = new Map();
  const winListeners = new Map();
  let webState = {};

  const document = {
    getElementById(id) {
      return elements.get(id) || null;
    },
    createElement(tag) {
      return createFakeElement(tag);
    },
    createElementNS(_ns, tag) {
      return createFakeElement(tag);
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    dispatchEvent(type, event = {}) {
      const ev = {
        type,
        preventDefault() {},
        stopPropagation() {},
        ...event,
      };
      for (const fn of docListeners.get(type) || []) {
        fn(ev);
      }
    },
  };

  const windowObj = {
    __HERDR_I18N__: options.i18n,
    innerWidth: 320,
    innerHeight: 800,
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    dispatchMessage(data) {
      for (const fn of winListeners.get('message') || []) {
        fn({ data });
      }
    },
  };

  const context = {
    window: windowObj,
    document,
    acquireVsCodeApi() {
      return {
        getState: () => webState,
        setState: (next) => {
          webState = next;
        },
        postMessage: (msg) => {
          postedMessages.push(JSON.parse(JSON.stringify(msg)));
        },
      };
    },
    setTimeout,
    clearTimeout,
    Date,
    Set,
    Array,
    Object,
    String,
    Boolean,
    Number,
  };

  vm.runInNewContext(scriptSource, context, { filename });

  return {
    elements,
    document,
    postedMessages,
    window: windowObj,
    sendMessage(msg) {
      windowObj.dispatchMessage(msg);
    },
  };
}

function createSidebarHarness(options) {
  return createHarness(sidebarSource, 'sidebarPanel.js', [
    ['tab-bar', 'nav', false],
    ['toolbar-row', 'div', false],
    ['tree-root', 'main', false],
    ['connection-strip', 'footer', false],
    ['context-menu', 'div', true],
    ['context-submenu', 'div', true],
    ['hover-tooltip', 'div', true],
  ], options);
}

function createSettingsHarness(options) {
  return createHarness(settingsSource, 'settings.js', [
    ['settings-nav-list', 'nav', false],
    ['section-title', 'h1', false],
    ['section-description', 'p', false],
    ['settings-fields', 'section', false],
    ['connection-status-section', 'section', true],
    ['terminal-menu-actions', 'section', true],
    ['terminal-menu-list', 'div', false],
    ['reset-terminal-menu', 'button', false],
    ['space-menu-actions', 'section', true],
    ['space-menu-list', 'div', false],
    ['reset-space-menu', 'button', false],
    ['status-banner', 'div', true],
    ['save-settings', 'button', false],
    ['settings-link-vscode', 'button', false],
    ['settings-link-documentation', 'button', false],
    ['settings-link-report-issue', 'button', false],
  ], options);
}

const TERMINAL_ORDER = [
  'openTerminalNative',
  'openTerminalWebview',
  'adoptTerminalToSpace',
  'interruptTerminal',
  'killTerminal',
  'previewInArp',
  'openNoteInArp',
  'setGtdInArp',
  'linkToArpSession',
  'unlinkFromArpSession',
  'restoreInNewWindow',
];

const TERMINAL_DEFAULT_MAIN = [
  'openTerminalNative',
  'openTerminalWebview',
  'adoptTerminalToSpace',
  'interruptTerminal',
  'killTerminal',
  'restoreInNewWindow',
];

const TERMINAL_LABELS = {
  openTerminalNative: 'Open in Native Terminal (Mode A)',
  openTerminalWebview: 'Open in GPU Webview (Mode B)',
  adoptTerminalToSpace: 'Adopt into Space…',
  interruptTerminal: 'Interrupt (Ctrl+C)',
  killTerminal: 'Kill Terminal',
  previewInArp: 'Preview Transcript in Agent Resume',
  openNoteInArp: 'Open Session Note in Agent Resume',
  setGtdInArp: 'Set GTD Status in Agent Resume',
  linkToArpSession: 'Link Terminal to Agent Resume Session…',
  unlinkFromArpSession: 'Unlink Terminal from Agent Resume Session',
  restoreInNewWindow: 'Restore Session in New VS Code Window',
};

const TERMINAL_BADGES = {
  adoptTerminalToSpace: 'Unassigned',
  previewInArp: 'ARP',
  openNoteInArp: 'ARP',
  setGtdInArp: 'ARP',
  linkToArpSession: 'ARP',
  unlinkFromArpSession: 'ARP · Linked',
};

const SPACE_ORDER = [
  'newTerminalInSpace',
  'clearIdleSessions',
  'openSpaceFolder',
  'renameSpace',
];
const SPACE_DEFAULT_MAIN = ['newTerminalInSpace', 'clearIdleSessions', 'openSpaceFolder'];
const SPACE_LABELS = {
  newTerminalInSpace: 'New Terminal in Space',
  clearIdleSessions: 'Clear Idle Sessions',
  openSpaceFolder: 'Open Space Folder in New Window',
  renameSpace: 'Rename Space',
};
const SPACE_BADGES = {
  openSpaceFolder: 'Folder',
};

function makeSidebarState({
  arpAvailable = true,
  terminalMainActions = TERMINAL_DEFAULT_MAIN,
  terminalItemOrder = TERMINAL_ORDER,
  spaceMainActions = SPACE_DEFAULT_MAIN,
  spaceItemOrder = SPACE_ORDER,
  spaces = [],
  unassignedTerminals = [],
  clearableTotal = 0,
} = {}) {
  return {
    type: 'state',
    activeTab: 'spaces',
    arpAvailable,
    providerIcons: {},
    menuConfig: {
      terminal: {
        mainActions: terminalMainActions,
        itemOrder: terminalItemOrder,
        labels: TERMINAL_LABELS,
      },
      space: {
        mainActions: spaceMainActions,
        itemOrder: spaceItemOrder,
        labels: SPACE_LABELS,
      },
    },
    connection: {
      state: 'connected',
      expanded: false,
      preferredMode: 'native',
      modeLabel: 'Native Terminal (Mode A)',
      hcCli: { installed: true, version: '0.5.0' },
      daemon: { running: true, socketPath: '/tmp/hc.sock', version: '0.5.0', pid: 1234 },
      herdrApp: { installed: true },
    },
    spacesTab: {
      clearableTotal,
      spaces,
      unassigned: {
        count: unassignedTerminals.length,
        expanded: true,
        terminals: unassignedTerminals,
      },
    },
    sessionsTab: {
      summary: { needsYou: 0, working: 0, total: 0 },
      buckets: [],
    },
  };
}

function makeTerminal(overrides = {}) {
  return {
    address: 't1',
    label: 'Session T1',
    description: 'done',
    tooltip: 't1',
    statusKind: 'done',
    isAgent: true,
    isLive: true,
    unassigned: false,
    hasArpLink: true,
    arpSynced: true,
    ...overrides,
  };
}

function makeSpace(overrides = {}) {
  return {
    id: 'sp1',
    name: 'GitHub',
    folder: '/tmp/github',
    folderLabel: '',
    terminalCount: 1,
    clearableCount: 0,
    expanded: true,
    tooltip: 'GitHub',
    terminals: [makeTerminal()],
    ...overrides,
  };
}

function findRowByLabel(treeRoot, labelText) {
  return treeRoot.querySelectorAll('.tree-row').find((row) => {
    const labelEl = row.querySelectorAll('.row-label')[0];
    return labelEl && labelEl.textContent === labelText;
  });
}

function menuButtonLabels(menuEl) {
  return menuEl.children
    .filter((child) => child.classList.contains('menu-item'))
    .map((child) => {
      const labelEl = child.children.find((c) => c.classList.contains('menu-item-label'));
      const hasArrow = child.children.some((c) => c.classList.contains('menu-item-arrow'));
      return { el: child, label: labelEl ? labelEl.textContent : '', hasArrow };
    });
}

function rowHoverButtonLabels(row) {
  return row.querySelectorAll('.row-action-btn').map((btn) => btn.getAttribute('aria-label'));
}

// 1. Default terminal menu folds ARP items into Show More and appends Customize Terminal Menu
{
  const h = createSidebarHarness();
  h.sendMessage(
    makeSidebarState({
      arpAvailable: true,
      spaces: [makeSpace({ terminals: [makeTerminal({ unassigned: false, hasArpLink: true })] })],
    })
  );

  const tree = h.elements.get('tree-root');
  const termRow = findRowByLabel(tree, 'Session T1');
  assert.ok(termRow, 'terminal row should render');

  assert.deepEqual(rowHoverButtonLabels(termRow), [
    'Open in Native Terminal (Mode A)',
    'Open in GPU Webview (Mode B)',
    'Interrupt (Ctrl+C)',
    'Kill Terminal',
    'Restore Session in New VS Code Window',
    'More actions',
  ]);

  termRow.dispatchEvent('contextmenu', { clientX: 40, clientY: 40 });
  const menu = h.elements.get('context-menu');
  const submenu = h.elements.get('context-submenu');
  const items = menuButtonLabels(menu);

  assert.deepEqual(
    items.map((i) => i.label),
    [
      'Open in Native Terminal (Mode A)',
      'Open in GPU Webview (Mode B)',
      'Interrupt (Ctrl+C)',
      'Kill Terminal',
      'Restore Session in New VS Code Window',
      'Show More',
      'Customize Terminal Menu',
    ]
  );
  assert.ok(!menu.children[0].classList.contains('menu-sep'), 'no leading separator');

  const showMoreEntry = items.find((i) => i.label === 'Show More');
  assert.ok(showMoreEntry.hasArrow, 'Show More should have submenu arrow');
  showMoreEntry.el.dispatchEvent('mouseenter');
  assert.equal(submenu.classList.contains('hidden'), false, 'submenu should open');
  assert.deepEqual(
    menuButtonLabels(submenu).map((i) => i.label),
    [
      'Preview Transcript in Agent Resume',
      'Open Session Note in Agent Resume',
      'Set GTD Status in Agent Resume',
      'Link Terminal to Agent Resume Session…',
      'Unlink Terminal from Agent Resume Session',
    ]
  );

  items.find((i) => i.label === 'Customize Terminal Menu').el.dispatchEvent('click');
  const customMsg = h.postedMessages.find(
    (m) => m.type === 'terminalAction' && m.action === 'configureTerminalMenu'
  );
  assert.deepEqual(customMsg, { type: 'terminalAction', action: 'configureTerminalMenu' });
}

// 2. Custom reordered terminal menu promotes previewInArp and folds killTerminal
{
  const h = createSidebarHarness();
  const customOrder = [
    'previewInArp',
    'openTerminalNative',
    'openTerminalWebview',
    'adoptTerminalToSpace',
    'interruptTerminal',
    'killTerminal',
    'openNoteInArp',
    'setGtdInArp',
    'linkToArpSession',
    'unlinkFromArpSession',
    'restoreInNewWindow',
  ];
  h.sendMessage(
    makeSidebarState({
      arpAvailable: true,
      terminalItemOrder: customOrder,
      terminalMainActions: ['previewInArp', 'openTerminalNative'],
      spaces: [makeSpace({ terminals: [makeTerminal({ hasArpLink: false })] })],
    })
  );

  const termRow = findRowByLabel(h.elements.get('tree-root'), 'Session T1');
  assert.deepEqual(rowHoverButtonLabels(termRow), [
    'Preview Transcript in Agent Resume',
    'Open in Native Terminal (Mode A)',
    'More actions',
  ]);

  termRow.dispatchEvent('contextmenu', { clientX: 40, clientY: 40 });
  const menu = h.elements.get('context-menu');
  const submenu = h.elements.get('context-submenu');
  const items = menuButtonLabels(menu);
  assert.deepEqual(
    items.map((i) => i.label),
    [
      'Preview Transcript in Agent Resume',
      'Open in Native Terminal (Mode A)',
      'Show More',
      'Customize Terminal Menu',
    ]
  );

  items.find((i) => i.label === 'Show More').el.dispatchEvent('mouseenter');
  assert.deepEqual(
    menuButtonLabels(submenu).map((i) => i.label),
    [
      'Open in GPU Webview (Mode B)',
      'Interrupt (Ctrl+C)',
      'Kill Terminal',
      'Open Session Note in Agent Resume',
      'Set GTD Status in Agent Resume',
      'Link Terminal to Agent Resume Session…',
      'Restore Session in New VS Code Window',
    ],
    'hasArpLink=false should hide unlinkFromArpSession and keep killTerminal in Show More'
  );
}

// 3. Unchecking all terminal main actions avoids leading separator and keeps Show More + Customize
{
  const h = createSidebarHarness();
  h.sendMessage(
    makeSidebarState({
      arpAvailable: false,
      terminalMainActions: [],
      unassignedTerminals: [makeTerminal({ address: 't-un', label: 'Unassigned T', unassigned: true })],
    })
  );

  const termRow = findRowByLabel(h.elements.get('tree-root'), 'Unassigned T');
  assert.deepEqual(rowHoverButtonLabels(termRow), ['More actions']);

  termRow.dispatchEvent('contextmenu', { clientX: 40, clientY: 40 });
  const menu = h.elements.get('context-menu');
  const submenu = h.elements.get('context-submenu');
  assert.ok(!menu.children[0].classList.contains('menu-sep'), 'must not start with separator');
  const items = menuButtonLabels(menu);
  assert.deepEqual(
    items.map((i) => i.label),
    ['Show More', 'Customize Terminal Menu']
  );

  items[0].el.dispatchEvent('mouseenter');
  assert.deepEqual(
    menuButtonLabels(submenu).map((i) => i.label),
    [
      'Open in Native Terminal (Mode A)',
      'Open in GPU Webview (Mode B)',
      'Adopt into Space…',
      'Interrupt (Ctrl+C)',
      'Kill Terminal',
      'Restore Session in New VS Code Window',
    ]
  );
}

// 4. Default terminal menu with arpAvailable=false omits empty Show More
{
  const h = createSidebarHarness();
  h.sendMessage(
    makeSidebarState({
      arpAvailable: false,
      spaces: [makeSpace({ terminals: [makeTerminal()] })],
    })
  );

  const termRow = findRowByLabel(h.elements.get('tree-root'), 'Session T1');
  termRow.dispatchEvent('contextmenu', { clientX: 40, clientY: 40 });
  const items = menuButtonLabels(h.elements.get('context-menu'));
  assert.deepEqual(
    items.map((i) => i.label),
    [
      'Open in Native Terminal (Mode A)',
      'Open in GPU Webview (Mode B)',
      'Interrupt (Ctrl+C)',
      'Kill Terminal',
      'Restore Session in New VS Code Window',
      'Customize Terminal Menu',
    ]
  );
}

// 5. Space menu & hover actions + Customize Space Menu + folderless space
{
  const h = createSidebarHarness();
  h.sendMessage(
    makeSidebarState({
      spaces: [
        makeSpace({ id: 'sp1', name: 'WithFolder', folder: '/tmp/repo' }),
        makeSpace({ id: 'sp2', name: 'NoFolder', folder: '', terminals: [] }),
      ],
    })
  );

  const tree = h.elements.get('tree-root');
  const withFolderRow = findRowByLabel(tree, 'WithFolder');
  assert.deepEqual(rowHoverButtonLabels(withFolderRow), [
    'New Terminal in Space',
    'Open Space Folder in New Window',
    'More actions',
  ]);

  withFolderRow.dispatchEvent('contextmenu', { clientX: 40, clientY: 40 });
  const menu = h.elements.get('context-menu');
  const submenu = h.elements.get('context-submenu');
  const items = menuButtonLabels(menu);
  assert.deepEqual(
    items.map((i) => i.label),
    [
      'New Terminal in Space',
      'Open Space Folder in New Window',
      'Show More',
      'Customize Space Menu',
    ]
  );

  items.find((i) => i.label === 'Show More').el.dispatchEvent('mouseenter');
  assert.deepEqual(
    menuButtonLabels(submenu).map((i) => i.label),
    ['Rename Space']
  );

  items.find((i) => i.label === 'Customize Space Menu').el.dispatchEvent('click');
  const spaceCustomMsg = h.postedMessages.find(
    (m) => m.type === 'spaceAction' && m.action === 'configureSpaceMenu'
  );
  assert.deepEqual(spaceCustomMsg, { type: 'spaceAction', action: 'configureSpaceMenu' });

  const noFolderRow = findRowByLabel(tree, 'NoFolder');
  assert.deepEqual(rowHoverButtonLabels(noFolderRow), ['New Terminal in Space', 'More actions']);
}

// 6. Toolbar Extension Settings button posts openSettings
{
  const h = createSidebarHarness();
  h.sendMessage(makeSidebarState());
  const toolbar = h.elements.get('toolbar-row');
  const settingsBtn = toolbar
    .querySelectorAll('.icon-btn')
    .find((btn) => btn.getAttribute('aria-label') === 'Extension Settings');
  assert.ok(settingsBtn, 'settings button should exist on toolbar');
  settingsBtn.dispatchEvent('click');
  assert.ok(
    h.postedMessages.some((m) => m.type === 'toolbarAction' && m.action === 'openSettings'),
    'clicking settings button should post openSettings'
  );
}

// 6b. Clear Idle Sessions: toolbar count/disabled state and Space row action
{
  const h = createSidebarHarness();
  h.sendMessage(
    makeSidebarState({
      clearableTotal: 2,
      spaces: [makeSpace({ clearableCount: 2 })],
    })
  );

  const clearBtn = h.elements
    .get('toolbar-row')
    .querySelectorAll('.icon-btn')
    .find((btn) => btn.getAttribute('aria-label') === 'Clear Idle Sessions (2)');
  assert.ok(clearBtn, 'toolbar clear button should show the idle count');
  assert.equal(clearBtn.disabled, false, 'toolbar clear button enables when idle sessions exist');
  clearBtn.dispatchEvent('click');
  assert.ok(
    h.postedMessages.some(
      (m) => m.type === 'toolbarAction' && m.action === 'clearIdleSessions'
    ),
    'toolbar clear button should post clearIdleSessions'
  );

  const row = findRowByLabel(h.elements.get('tree-root'), 'GitHub');
  assert.deepEqual(rowHoverButtonLabels(row), [
    'New Terminal in Space',
    'Clear Idle Sessions',
    'Open Space Folder in New Window',
    'More actions',
  ]);
  const rowClear = row
    .querySelectorAll('.row-action-btn')
    .find((btn) => btn.getAttribute('aria-label') === 'Clear Idle Sessions');
  assert.ok(rowClear, 'space row should expose the clear action');
  rowClear.dispatchEvent('click');
  assert.deepEqual(
    h.postedMessages.find((m) => m.type === 'spaceAction' && m.action === 'clearIdleSessions'),
    { type: 'spaceAction', action: 'clearIdleSessions', spaceId: 'sp1' }
  );
}
{
  const h = createSidebarHarness();
  h.sendMessage(
    makeSidebarState({ clearableTotal: 0, spaces: [makeSpace({ clearableCount: 0 })] })
  );

  const clearBtn = h.elements
    .get('toolbar-row')
    .querySelectorAll('.icon-btn')
    .find((btn) => btn.getAttribute('aria-label') === 'Clear Idle Sessions');
  assert.ok(clearBtn, 'toolbar clear button stays visible without a count');
  assert.equal(clearBtn.disabled, true, 'toolbar clear button is disabled with no idle sessions');

  const row = findRowByLabel(h.elements.get('tree-root'), 'GitHub');
  assert.deepEqual(
    rowHoverButtonLabels(row),
    ['New Terminal in Space', 'Open Space Folder in New Window', 'More actions'],
    'space row hides the clear action when the space has no idle sessions'
  );
}

// 7. Settings Webview: Terminal Menu customization, drag reorder, Reset, connectionStatus, fields & Save
{
  const h = createSettingsHarness();
  assert.deepEqual(h.postedMessages[0], { type: 'ready' });

  const sectionsPayload = [
    {
      id: 'general',
      title: 'General',
      description: 'Agent session notifications.',
      fields: [
        {
          key: 'notifications',
          label: 'Session Notifications',
          description: 'Notifications',
          type: 'enum',
          default: 'all',
          enum: ['all', 'attentionOnly', 'off'],
        },
      ],
    },
    {
      id: 'terminal',
      title: 'Terminal',
      description: 'Terminal mode',
      fields: [
        {
          key: 'terminalMode',
          label: 'Default Terminal Mode',
          description: 'Mode',
          type: 'enum',
          default: 'native',
          enum: ['native', 'webview'],
        },
        {
          key: 'historyLines',
          label: 'Scrollback History Lines',
          description: 'Lines',
          type: 'number',
          default: 1000,
          minimum: 0,
          maximum: 50000,
        },
      ],
    },
    {
      id: 'connection',
      title: 'Connection',
      description: 'Daemon settings',
      fields: [
        {
          key: 'socketPath',
          label: 'Custom Socket Path',
          description: 'Socket',
          type: 'string',
          default: '',
        },
        {
          key: 'autoStartDaemon',
          label: 'Auto-Start Daemon',
          description: 'Auto start',
          type: 'boolean',
          default: true,
        },
      ],
    },
  ];

  h.sendMessage({
    type: 'init',
    activeSection: 'terminalMenu',
    sections: sectionsPayload,
    values: {
      notifications: 'all',
      terminalMode: 'native',
      historyLines: 1000,
      socketPath: '',
      autoStartDaemon: true,
    },
    terminalMenu: {
      order: TERMINAL_ORDER,
      mainActions: TERMINAL_DEFAULT_MAIN,
      allActions: TERMINAL_ORDER,
      labels: TERMINAL_LABELS,
      badges: TERMINAL_BADGES,
      defaultMainActions: TERMINAL_DEFAULT_MAIN,
      defaultOrder: TERMINAL_ORDER,
    },
    spaceMenu: {
      order: SPACE_ORDER,
      mainActions: SPACE_DEFAULT_MAIN,
      allActions: SPACE_ORDER,
      labels: SPACE_LABELS,
      badges: SPACE_BADGES,
      defaultMainActions: SPACE_DEFAULT_MAIN,
      defaultOrder: SPACE_ORDER,
    },
    connection: {
      state: 'connected',
      hcCli: { installed: true, version: '0.5.0' },
      daemon: { running: true, socketPath: '/tmp/hc.sock', version: '0.5.0', pid: 42 },
      herdrApp: { installed: true },
    },
    docLinks: {
      documentation: 'https://github.com/lucacicii/herdr-bridge#readme',
      reportIssue: 'https://github.com/lucacicii/herdr-bridge/issues',
    },
  });

  const navButtons = h.elements.get('settings-nav-list').children;
  const activeNav = navButtons.find((btn) => btn.classList.contains('active'));
  assert.equal(activeNav?.dataset.section, 'terminalMenu');
  assert.equal(
    h.elements.get('terminal-menu-actions').classList.contains('hidden'),
    false,
    'terminal menu editor should be visible'
  );

  const terminalRows = h.elements.get('terminal-menu-list').querySelectorAll('.menu-editor-row');
  assert.equal(terminalRows.length, 11, 'all 11 terminal actions should render');

  const previewRowBefore = terminalRows[5];
  assert.equal(previewRowBefore.dataset.action, 'previewInArp');
  assert.equal(
    previewRowBefore.querySelectorAll('.menu-editor-badge')[0]?.textContent,
    'ARP',
    'ARP badge should render on previewInArp row'
  );

  // Uncheck killTerminal (index 4)
  const killRow = terminalRows[4];
  const killCheckbox = killRow.children[1].children[0];
  killCheckbox.checked = false;
  killCheckbox.dispatchEvent('change');

  // Drag previewInArp (index 5) onto index 0 (openTerminalNative)
  const dragData = new Map();
  const previewHandle = previewRowBefore.children[0];
  previewHandle.dispatchEvent('dragstart', {
    dataTransfer: {
      effectAllowed: '',
      setData(k, v) {
        dragData.set(k, v);
      },
    },
  });
  terminalRows[0].dispatchEvent('dragover', { dataTransfer: { dropEffect: '' } });
  terminalRows[0].dispatchEvent('drop', {
    dataTransfer: {
      getData(k) {
        return dragData.get(k) || '';
      },
    },
  });
  previewHandle.dispatchEvent('dragend');

  // Check previewInArp (now at index 0)
  const updatedRows = h.elements.get('terminal-menu-list').querySelectorAll('.menu-editor-row');
  assert.equal(updatedRows[0].dataset.action, 'previewInArp');
  const previewCheckbox = updatedRows[0].children[1].children[0];
  previewCheckbox.checked = true;
  previewCheckbox.dispatchEvent('change');

  // Connection status push must NOT wipe dirty terminalMenu edits
  h.sendMessage({
    type: 'connectionStatus',
    connection: {
      state: 'disconnected',
      hcCli: { installed: true, version: '0.5.0' },
      daemon: { running: false, socketPath: '/tmp/hc.sock' },
      herdrApp: { installed: true },
    },
  });

  // Switch sections and modify general/terminal/connection settings
  navButtons.find((b) => b.dataset.section === 'general').dispatchEvent('click');
  const notificationsSelect = h.elements
    .get('settings-fields')
    .querySelectorAll('.settings-select')
    .find((s) => s.dataset.key === 'notifications');
  notificationsSelect.value = 'attentionOnly';
  notificationsSelect.dispatchEvent('change');

  navButtons.find((b) => b.dataset.section === 'terminal').dispatchEvent('click');
  const historyInput = h.elements
    .get('settings-fields')
    .querySelectorAll('.settings-input')
    .find((i) => i.dataset.key === 'historyLines');
  historyInput.value = '2500';
  historyInput.dispatchEvent('input');

  navButtons.find((b) => b.dataset.section === 'connection').dispatchEvent('click');
  const socketInput = h.elements
    .get('settings-fields')
    .querySelectorAll('.settings-input')
    .find((i) => i.dataset.key === 'socketPath');
  socketInput.value = '/tmp/custom.sock';
  socketInput.dispatchEvent('input');
  const autoStartCheckbox = h.elements
    .get('settings-fields')
    .querySelectorAll('.settings-checkbox-row')[0].children[0];
  autoStartCheckbox.checked = false;
  autoStartCheckbox.dispatchEvent('change');

  // Click Save and verify patch
  h.elements.get('save-settings').dispatchEvent('click');
  const saveMsg = [...h.postedMessages].reverse().find((m) => m.type === 'save');
  assert.ok(saveMsg, 'save message should be posted');
  assert.equal(saveMsg.patch.notifications, 'attentionOnly');
  assert.equal(saveMsg.patch.historyLines, 2500);
  assert.equal(saveMsg.patch.socketPath, '/tmp/custom.sock');
  assert.equal(saveMsg.patch.autoStartDaemon, false);
  assert.deepEqual(saveMsg.patch['terminalMenu.mainActions'], {
    order: [
      'previewInArp',
      'openTerminalNative',
      'openTerminalWebview',
      'adoptTerminalToSpace',
      'interruptTerminal',
      'killTerminal',
      'openNoteInArp',
      'setGtdInArp',
      'linkToArpSession',
      'unlinkFromArpSession',
      'restoreInNewWindow',
    ],
    checked: [
      'openTerminalNative',
      'openTerminalWebview',
      'adoptTerminalToSpace',
      'interruptTerminal',
      'restoreInNewWindow',
      'previewInArp',
    ],
  });

  // Notify saved, then test Reset to Defaults + Cmd+S save
  h.sendMessage({ type: 'saved' });
  assert.equal(h.elements.get('status-banner').classList.contains('hidden'), false);

  navButtons.find((b) => b.dataset.section === 'terminalMenu').dispatchEvent('click');
  h.elements.get('reset-terminal-menu').dispatchEvent('click');
  h.document.dispatchEvent('keydown', { metaKey: true, key: 's' });

  const resetSaveMsg = [...h.postedMessages].reverse().find((m) => m.type === 'save');
  assert.deepEqual(resetSaveMsg.patch['terminalMenu.mainActions'], {
    order: TERMINAL_ORDER,
    checked: TERMINAL_DEFAULT_MAIN,
  });
}

// 5. The webview consumes the dictionary injected by the Extension Host.
{
  const h = createSidebarHarness({
    i18n: {
      locale: 'zh-cn',
      messages: {
        'Open in Native Terminal (Mode A)': '在原生终端中打开（模式 A）',
        'Kill Terminal': '结束终端',
        'Show More': '显示更多',
        'Customize Terminal Menu': '自定义终端菜单',
      },
    },
  });
  h.sendMessage(
    makeSidebarState({
      arpAvailable: false,
      spaces: [makeSpace({ terminals: [makeTerminal()] })],
    })
  );

  const termRow = findRowByLabel(h.elements.get('tree-root'), 'Session T1');
  termRow.dispatchEvent('contextmenu', { clientX: 40, clientY: 40 });
  const labels = menuButtonLabels(h.elements.get('context-menu')).map((i) => i.label);
  assert.ok(labels.includes('在原生终端中打开（模式 A）'), `localized native label: ${labels.join(', ')}`);
  assert.ok(labels.includes('结束终端'), `localized kill label: ${labels.join(', ')}`);
  assert.ok(labels.includes('自定义终端菜单'), `localized menu editor label: ${labels.join(', ')}`);
}

// 6. The Settings form renders section titles from the dictionary.
{
  const h = createSettingsHarness({
    i18n: { locale: 'zh-cn', messages: { General: '常规', Terminal: '终端' } },
  });
  h.sendMessage({
    type: 'init',
    activeSection: 'general',
    sections: [
      { id: 'general', title: 'General', description: 'Agent session notifications.', fields: [] },
      { id: 'terminal', title: 'Terminal', description: 'Terminal mode', fields: [] },
    ],
    values: {},
  });
  const navTexts = h.elements
    .get('settings-nav-list')
    .children.map((child) => String(child.textContent));
  assert.ok(navTexts.includes('常规'), `localized nav: ${navTexts.join(', ')}`);
  assert.ok(navTexts.includes('终端'), `localized nav: ${navTexts.join(', ')}`);
}

// Submenu placement 1. Wide panel: the submenu flips left of the parent menu, never over it.
{
  const h = createSidebarHarness();
  h.sendMessage(
    makeSidebarState({
      arpAvailable: true,
      spaces: [makeSpace({ terminals: [makeTerminal({ unassigned: false, hasArpLink: true })] })],
    })
  );
  h.window.innerWidth = 700;

  const termRow = findRowByLabel(h.elements.get('tree-root'), 'Session T1');
  termRow.dispatchEvent('contextmenu', { clientX: 408, clientY: 60 });
  const menu = h.elements.get('context-menu');
  const submenu = h.elements.get('context-submenu');
  menu._rect = { left: 408, top: 60, right: 596, bottom: 340, width: 188, height: 280 };
  submenu._rect = { left: 0, top: 0, right: 170, bottom: 250, width: 170, height: 250 };

  const showMore = menuButtonLabels(menu).find((i) => i.label === 'Show More');
  showMore.el._rect = { left: 408, top: 120, right: 596, bottom: 142, width: 188, height: 22 };
  showMore.el.dispatchEvent('mouseenter');

  assert.equal(parseFloat(submenu.style.left), 408 - 170 - 2, 'submenu sits just left of the parent menu');
  assert.ok(parseFloat(submenu.style.left) + 170 <= 408, 'submenu must not cover the parent menu');
  assert.equal(submenu.style.minWidth, '', 'flipped submenu keeps its natural width');
  assert.equal(submenu.style.maxWidth, '', 'flipped submenu is not capped');
  assert.equal(parseFloat(menu.style.left), 408, 'parent menu stays put when the submenu flips left');
}

// Submenu placement 2. Narrow panel: neither side fits, so the submenu narrows to the
// roomier side instead of being clamped over the parent menu.
{
  const h = createSidebarHarness();
  h.sendMessage(
    makeSidebarState({
      arpAvailable: true,
      spaces: [makeSpace({ terminals: [makeTerminal({ unassigned: false, hasArpLink: true })] })],
    })
  );

  const termRow = findRowByLabel(h.elements.get('tree-root'), 'Session T1');
  termRow.dispatchEvent('contextmenu', { clientX: 125, clientY: 60 });
  const menu = h.elements.get('context-menu');
  const submenu = h.elements.get('context-submenu');
  h.window.innerHeight = 620;
  menu._rect = { left: 125, top: 60, right: 313, bottom: 340, width: 188, height: 280 };
  // Narrowing re-wraps every label: 170px wide → 250px tall, 119px wide → 400px tall.
  submenu._rect = (el) => {
    const width = parseFloat(el.style.maxWidth) || 170;
    const height = width < 170 ? 400 : 250;
    return { left: 0, top: 0, right: width, bottom: height, width, height };
  };

  const showMore = menuButtonLabels(menu).find((i) => i.label === 'Show More');
  showMore.el._rect = { left: 125, top: 300, right: 313, bottom: 322, width: 188, height: 22 };
  showMore.el.dispatchEvent('mouseenter');

  const subLeft = parseFloat(submenu.style.left);
  const subWidth = parseFloat(submenu.style.maxWidth);
  assert.equal(subWidth, 119, 'submenu narrows to the roomier side');
  assert.equal(submenu.style.minWidth, '119px', 'narrowed submenu keeps its measured width');
  assert.equal(subLeft, 4, 'narrowed submenu opens to the left of the parent menu');
  assert.ok(
    subLeft + subWidth <= 125,
    `submenu (${subLeft}..${subLeft + subWidth}) must not cover the parent menu (125..313)`
  );
  assert.ok(subLeft + subWidth <= h.window.innerWidth - 4, 'submenu stays inside the viewport');
  assert.equal(parseFloat(submenu.style.top), 216, 'top clamp uses the height after re-wrapping');
  assert.equal(parseFloat(menu.style.left), 125, 'parent menu stays put across submenu opens');
}

// Working sessions use a spinner in both tabs, while group headers keep their static dots.
{
  const h = createSidebarHarness();
  h.sendMessage({
    ...makeSidebarState(),
    activeTab: 'sessions',
    sessionsTab: {
      summary: { needsYou: 0, working: 1, done: 1, total: 2 },
      buckets: [
        {
          bucket: 'working',
          label: 'Working',
          count: 1,
          expanded: true,
          items: [makeTerminal({ address: 'w1', label: 'Working Session', statusKind: 'working' })],
        },
        {
          bucket: 'done',
          label: 'Done',
          count: 1,
          expanded: true,
          items: [makeTerminal({ address: 'd1', label: 'Done Session', statusKind: 'done' })],
        },
      ],
    },
  });

  const tree = h.elements.get('tree-root');
  const workingRow = findRowByLabel(tree, 'Working Session');
  assert.ok(workingRow, 'working session row should render');
  assert.equal(workingRow.querySelectorAll('.herdr-spinner').length, 1, 'working session row uses spinner');
  assert.equal(workingRow.querySelectorAll('.herdr-dot').length, 0, 'working session row has no dot');

  const workingHeader = findRowByLabel(tree, 'Working');
  assert.ok(workingHeader, 'working bucket header should render');
  assert.equal(workingHeader.querySelectorAll('.herdr-dot.working').length, 1, 'bucket header keeps dot');
  assert.equal(workingHeader.querySelectorAll('.herdr-spinner').length, 0, 'bucket header has no spinner');

  const doneRow = findRowByLabel(tree, 'Done Session');
  assert.equal(doneRow.querySelectorAll('.herdr-dot.done').length, 1, 'done row keeps dot');
  assert.equal(doneRow.querySelectorAll('.herdr-spinner').length, 0, 'done row has no spinner');

  h.sendMessage(
    makeSidebarState({
      activeTab: 'spaces',
      spaces: [
        makeSpace({
          statusKind: 'working',
          terminals: [
            makeTerminal({ address: 'w2', label: 'Space Working', statusKind: 'working' }),
          ],
        }),
      ],
    })
  );
  const spaceRow = findRowByLabel(h.elements.get('tree-root'), 'Space Working');
  assert.ok(spaceRow, 'spaces working row should render');
  assert.equal(spaceRow.querySelectorAll('.herdr-spinner').length, 1, 'spaces tab uses spinner');
  assert.equal(spaceRow.querySelectorAll('.herdr-dot').length, 0, 'spaces working row has no dot');

  const spaceHeader = findRowByLabel(h.elements.get('tree-root'), 'GitHub');
  assert.equal(spaceHeader.querySelectorAll('.herdr-dot.working').length, 1, 'space header keeps dot');
  assert.equal(spaceHeader.querySelectorAll('.herdr-spinner').length, 0, 'space header has no spinner');
}

console.log('All sidebar-menu-and-settings tests passed.');
