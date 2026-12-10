#!/usr/bin/env node

// Pins the configuration contract across the three places that state it: the VS Code
// manifest (package.json), the Settings form schema, and the README (EN + ZH).

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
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
  });
  const code = result.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  return import(dataUrl);
}

const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const nlsFiles = ['package.nls.json', 'package.nls.zh-cn.json', 'package.nls.ja.json'];
const nlsBundles = nlsFiles.map((file) => ({
  file,
  messages: JSON.parse(fs.readFileSync(path.join(rootDir, file), 'utf8')),
}));
const englishNls = nlsBundles[0].messages;

// Manifest titles and descriptions may be `%key%` references into package.nls*.json.
const localize = (value, bundle = englishNls) => {
  if (typeof value !== 'string') {
    return value;
  }
  const match = /^%(.*)%$/.exec(value);
  if (!match) {
    return value;
  }
  const text = bundle[match[1]];
  assert.ok(text, `package.nls bundle is missing key ${match[1]}`);
  return text;
};

const manifestProps = pkg.contributes.configuration.properties;
// README mentions Command Palette entries in every language, so accept all bundles.
const commandTitles = new Set(
  nlsBundles.flatMap(({ messages }) =>
    pkg.contributes.commands.map((command) => localize(command.title, messages))
  )
);
const readme = fs.readFileSync(path.join(rootDir, 'README.md'), 'utf8');

const fields = (await loadModule(path.join('src', 'settings', 'settingsSchema.ts')))
  .getSettingSections()
  .flatMap((section) => section.fields);

// The Settings form reads and writes `herdrBridge.<key>` with the schema's
// default/enum/limits, so any difference from the manifest makes the form and VS Code
// disagree about the same setting.
for (const field of fields) {
  const name = `herdrBridge.${field.key}`;
  const prop = manifestProps[name];
  assert.ok(prop, `${name} is in the Settings form but not in the manifest`);
  assert.deepEqual(prop.default, field.default, `default of ${name}`);
  assert.equal(prop.minimum, field.minimum, `minimum of ${name}`);
  assert.equal(prop.maximum, field.maximum, `maximum of ${name}`);
  if (field.type === 'enum') {
    assert.deepEqual(prop.enum, field.enum, `enum of ${name}`);
    assert.ok(prop.enum.includes(prop.default), `default of ${name} is one of its options`);
  } else {
    assert.equal(prop.type, field.type, `type of ${name}`);
    assert.equal(typeof prop.default, field.type, `type of the default of ${name}`);
  }
}

// README setting bullets: "- `herdrBridge.<key>`: ...". Every `## ` section that has any
// must list every Settings-form key (one section per language).
const readmeSettings = new Map();
const sectionKeys = new Map();
let readmeSection = '';
readme.split('\n').forEach((text, index) => {
  const heading = /^## (.+)$/.exec(text);
  if (heading) {
    readmeSection = heading[1];
  }
  const match = /^- `herdrBridge\.(\w+)`[:：](.*)$/.exec(text);
  if (match) {
    const entries = readmeSettings.get(match[1]) ?? [];
    entries.push({ line: index + 1, text: match[2] });
    readmeSettings.set(match[1], entries);
    const keys = sectionKeys.get(readmeSection) ?? new Set();
    keys.add(match[1]);
    sectionKeys.set(readmeSection, keys);
  }
});

const inlineCode = (text) => [...text.matchAll(/`([^`]*)`/g)].map((match) => match[1]);
const unquote = (token) => token.replace(/^"(.*)"$/, '$1');

const settingKeys = fields.map((field) => field.key).sort();
const sectionsWithSettings = [...sectionKeys].filter(([, keys]) => keys.size > 0);
assert.ok(sectionsWithSettings.length > 0, 'README documents the settings');
for (const [section, keys] of sectionsWithSettings) {
  assert.deepEqual(
    [...keys].sort(),
    settingKeys,
    `README section "${section}" lists exactly the Settings-form keys`
  );
}

for (const field of fields) {
  const prop = manifestProps[`herdrBridge.${field.key}`];
  for (const { line, text } of readmeSettings.get(field.key)) {
    if (field.type === 'enum') {
      assert.deepEqual(
        [...new Set(inlineCode(text).map(unquote))].sort(),
        [...prop.enum].sort(),
        `README.md:${line} options of herdrBridge.${field.key}`
      );
    } else if (field.type !== 'string') {
      const stated = /(?:default|默认|既定) `([^`]*)`/.exec(text)?.[1];
      assert.equal(stated, String(prop.default), `README.md:${line} default of herdrBridge.${field.key}`);
    }
  }
}

// README: socketPath "defaults to `HC_SOCKET` or `~/.local/state/herdr-core/default/default.sock`".
const { defaultSocketPath } = await loadModule(path.join('src', 'hc', 'client.ts'));
const fallback = path.join(os.homedir(), '.local', 'state', 'herdr-core', 'default', 'default.sock');
for (const { line, text } of readmeSettings.get('socketPath')) {
  assert.ok(text.includes('`HC_SOCKET`'), `README.md:${line} names the HC_SOCKET fallback`);
  assert.ok(
    text.includes(`\`~/${path.relative(os.homedir(), fallback)}\``),
    `README.md:${line} names the fallback socket path`
  );
}

const savedSocket = process.env.HC_SOCKET;
try {
  process.env.HC_SOCKET = ' /tmp/herdr-contract.sock ';
  assert.equal(defaultSocketPath(), '/tmp/herdr-contract.sock');
  process.env.HC_SOCKET = '  ';
  assert.equal(defaultSocketPath(), fallback);
  delete process.env.HC_SOCKET;
  assert.equal(defaultSocketPath(), fallback);
} finally {
  if (savedSocket === undefined) {
    delete process.env.HC_SOCKET;
  } else {
    process.env.HC_SOCKET = savedSocket;
  }
}

const mentionedCommands = [...readme.matchAll(/`(Herdr Bridge: [^`]+)`/g)].map((match) => match[1]);
assert.ok(mentionedCommands.length > 0, 'README names Command Palette entries');
for (const title of new Set(mentionedCommands)) {
  assert.ok(commandTitles.has(title), `README names a command that does not exist: ${title}`);
}

for (const [, script] of readme.matchAll(/pnpm run ([\w:-]+)/g)) {
  assert.ok(script in pkg.scripts, `README names a script that does not exist: ${script}`);
}

console.log('All config contract tests passed.');
