#!/usr/bin/env node

import assert from 'node:assert/strict';
import path from 'node:path';
import * as esbuild from 'esbuild';

const rootDir = path.join(import.meta.dirname, '..');

async function loadModule(relPath) {
  const result = await esbuild.build({
    entryPoints: [path.join(rootDir, relPath)],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    plugins: [
      {
        name: 'vscode-stub',
        setup(build) {
          build.onResolve({ filter: /^vscode$/ }, () => ({
            path: 'vscode',
            namespace: 'vscode-stub',
          }));
          build.onLoad({ filter: /.*/, namespace: 'vscode-stub' }, () => ({
            contents: [
              'export const workspace = { getConfiguration: () => ({ get: () => undefined }) };',
              'export const env = { language: "en" };',
              'export const window = {};',
            ].join('\n'),
            loader: 'js',
          }));
        },
      },
    ],
  });
  const code = result.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  return import(dataUrl);
}

function makeTerm(overrides = {}) {
  return {
    address: 't1',
    name: null,
    title: '',
    argv: ['zsh'],
    cwd: '/work',
    state: 'live',
    created_ms: 1_000_000,
    cols: 120,
    rows: 36,
    keep: false,
    labels: {},
    status: null,
    foreground: null,
    turn: 0,
    screen: '',
    ...overrides,
  };
}

const { collectClearableIdle, isClearableIdleTerminal } = await loadModule(
  path.join('src', 'hub', 'idleCleanup.ts')
);

// Plain shells report an effective state of 'idle' but are not agent sessions.
assert.equal(isClearableIdleTerminal(makeTerm()), false, 'plain shell must not be cleared');

// A live agent sitting at its prompt is the only thing the bulk action targets.
assert.equal(
  isClearableIdleTerminal(makeTerm({ status: { state: 'idle' } })),
  true,
  'idle agent session must be cleared'
);

// An unseen result is 'done', not idle, even when the agent reported idle.
assert.equal(
  isClearableIdleTerminal(makeTerm({ status: { state: 'idle' }, turn: 3 })),
  false,
  'unseen result must count as done, not idle'
);
assert.equal(
  isClearableIdleTerminal(makeTerm({ status: { state: 'done' }, turn: 3 })),
  false,
  'done session must not be cleared'
);
assert.equal(
  isClearableIdleTerminal(
    makeTerm({ status: { state: 'done' }, turn: 3, labels: { 'herdr.seen': '3' } })
  ),
  true,
  'seen done session is effectively idle and clearable'
);

for (const state of ['working', 'blocked', 'error']) {
  assert.equal(
    isClearableIdleTerminal(makeTerm({ status: { state } })),
    false,
    `${state} session must not be cleared`
  );
}

assert.equal(
  isClearableIdleTerminal(makeTerm({ state: 'finished', status: { state: 'idle' } })),
  false,
  'finished terminal must not be cleared'
);
assert.equal(
  isClearableIdleTerminal(makeTerm({ keep: true, status: { state: 'idle' } })),
  true,
  'kept terminal is still clearable (keep only survives daemon restarts)'
);

const terms = [
  makeTerm({ address: 'shell' }),
  makeTerm({ address: 'working', status: { state: 'working' } }),
  makeTerm({ address: 'idle', status: { state: 'idle' } }),
  makeTerm({ address: 'done', status: { state: 'done' }, turn: 2 }),
];
assert.deepEqual(
  collectClearableIdle(terms).map((term) => term.address),
  ['idle'],
  'collectClearableIdle keeps only idle agent sessions'
);

console.log('All idle-cleanup tests passed.');
