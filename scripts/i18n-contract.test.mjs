#!/usr/bin/env node

// Pins the localization contract: the manifest's `%key%` references resolve in every
// package.nls*.json bundle, those bundles agree on keys, and the in-source dictionary
// carries a non-empty Chinese and Japanese string for each English message.

import assert from 'node:assert/strict';
import fs from 'node:fs';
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

const readJson = (file) => JSON.parse(fs.readFileSync(path.join(rootDir, file), 'utf8'));
const bundles = {
  en: readJson('package.nls.json'),
  'zh-cn': readJson('package.nls.zh-cn.json'),
  ja: readJson('package.nls.ja.json'),
};

// Every bundle exposes the same keys, with no empty translation.
const englishKeys = Object.keys(bundles.en).sort();
for (const [locale, bundle] of Object.entries(bundles)) {
  assert.deepEqual(Object.keys(bundle).sort(), englishKeys, `${locale} bundle keys match English`);
  for (const [key, value] of Object.entries(bundle)) {
    assert.equal(typeof value, 'string', `${locale} value of ${key}`);
    assert.ok(value.trim().length > 0, `${locale} value of ${key} is not empty`);
  }
}

// Every `%key%` in the manifest resolves.
const manifestText = fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8');
const referenced = [...manifestText.matchAll(/"%([^"%]+)%"/g)].map((match) => match[1]);
assert.ok(referenced.length > 0, 'the manifest references package.nls');
for (const key of new Set(referenced)) {
  assert.ok(key in bundles.en, `package.json references missing nls key ${key}`);
}

// The runtime dictionary covers every English manifest string with both translations,
// and its placeholders line up with the English source.
const { DICTIONARY } = await loadModule(path.join('src', 'i18n', 'messages.ts'));
const placeholders = (text) => (text.match(/\{\d+\}/g) ?? []).sort().join(',');
for (const [key, value] of Object.entries(bundles.en)) {
  const entry = DICTIONARY[value];
  assert.ok(entry, `messages.ts is missing a translation for nls key ${key}: ${value}`);
  assert.equal(entry.length, 2, `messages.ts entry for ${key} carries [zh, ja]`);
  assert.ok(entry[0].trim().length > 0, `messages.ts has no Chinese text for ${key}`);
  assert.ok(entry[1].trim().length > 0, `messages.ts has no Japanese text for ${key}`);
  assert.equal(entry[0], bundles['zh-cn'][key], `zh-cn nls matches messages.ts for ${key}`);
  assert.equal(entry[1], bundles.ja[key], `ja nls matches messages.ts for ${key}`);
  assert.equal(placeholders(entry[0]), placeholders(value), `Chinese placeholders of ${key}`);
  assert.equal(placeholders(entry[1]), placeholders(value), `Japanese placeholders of ${key}`);
}

// `herdrBridge.language` resolves explicit overrides first and `auto` from the editor.
const { normalizeLanguagePreference, resolvePreferredLocale } = await loadModule(
  path.join('src', 'i18n', 'messages.ts')
);
assert.equal(resolvePreferredLocale('auto', 'zh-cn'), 'zh-cn', 'auto follows the display language');
assert.equal(resolvePreferredLocale('auto', 'zh-TW'), 'zh-cn', 'auto maps any zh variant');
assert.equal(resolvePreferredLocale('auto', 'ja'), 'ja', 'auto maps ja');
assert.equal(resolvePreferredLocale('en', 'ja'), 'en', 'explicit en overrides the display language');
assert.equal(resolvePreferredLocale('zh-cn', 'en'), 'zh-cn', 'explicit zh-cn overrides English editors');
assert.equal(resolvePreferredLocale('JA', 'en'), 'ja', 'preference matching is case-insensitive');
assert.equal(resolvePreferredLocale('fr', 'ja'), 'ja', 'unknown preference falls back to auto');
assert.equal(resolvePreferredLocale(undefined, undefined), 'en', 'no preference and no language is English');
assert.equal(normalizeLanguagePreference(' ko '), 'auto', 'unsupported languages normalize to auto');

// Every dictionary entry is a two-element [zh, ja] pair.
for (const [source, entry] of Object.entries(DICTIONARY)) {
  assert.ok(Array.isArray(entry) && entry.length === 2, `messages.ts entry for "${source}" is [zh, ja]`);
}

console.log('All i18n contract tests passed.');
