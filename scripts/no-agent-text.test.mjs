#!/usr/bin/env node

// Keeps this repo free of agent-instruction prose. Every durable project rule already
// exists in executable form: contract scripts in scripts/*.test.mjs, `strict` compiler
// options in tsconfig*.json, and the settings/command schema in package.json
// `contributes`. Markdown that restates those adds context but no enforcement, so an
// agent-instruction file is treated as a regression.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.join(import.meta.dirname, '..');
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.vscode-test']);

// Workspace-relative paths that only exist to steer coding agents. Tool state such as
// `.claude/settings.local.json` or `.cursor/mcp.json` is local and ignored on purpose,
// so only instruction artifacts are matched — never the whole tool directory.
const AGENT_TEXT = [
  /^AGENTS\.md$/,
  /^CLAUDE\.md$/,
  /^GEMINI\.md$/,
  /^\.cursorrules$/,
  /^\.windsurfrules$/,
  /^llms\.txt$/,
  /^\.agents(\/|$)/,
  /^\.claude\/(CLAUDE\.md|skills\/|agents\/|commands\/|output-styles\/)/,
  /^\.cursor\/rules(\/|$)/,
  /^\.github\/copilot-instructions\.md$/,
  /^\.github\/instructions(\/|$)/,
];

const found = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const absolute = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) {
        walk(absolute);
      }
      continue;
    }
    if (!entry.isFile()) {
      continue;
    }
    const rel = path.relative(rootDir, absolute).split(path.sep).join('/');
    if (AGENT_TEXT.some((pattern) => pattern.test(rel))) {
      found.push(rel);
    }
  }
}

walk(rootDir);

assert.deepEqual(
  found,
  [],
  `Agent-instruction text is not allowed here; encode the rule as a test, type, or lint instead: ${found.join(', ')}`,
);

console.log('No agent-instruction files found.');
