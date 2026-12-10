#!/usr/bin/env node

// Pins the release-notes contract: CHANGELOG.md ships in the VSIX (VS Code Details
// tab / Marketplace & Open VSX notes), stays bilingual, and never advertises a version
// the package does not have.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.join(import.meta.dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const changelog = fs.readFileSync(path.join(rootDir, 'CHANGELOG.md'), 'utf8');
const readme = fs.readFileSync(path.join(rootDir, 'README.md'), 'utf8');
const vscodeignore = fs.readFileSync(path.join(rootDir, '.vscodeignore'), 'utf8');

const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;
const compareVersions = (a, b) => {
  for (let i = 0; i < 3; i += 1) {
    const diff = a[i] - b[i];
    if (diff !== 0) {
      return diff;
    }
  }
  return 0;
};

function sectionBody(text, heading) {
  const start = text.indexOf(`\n## ${heading}\n`);
  assert.notEqual(start, -1, `CHANGELOG.md is missing its "## ${heading}" section`);
  const rest = text.slice(start + heading.length + 5);
  const end = rest.search(/\n## /);
  return end === -1 ? rest : rest.slice(0, end);
}

function versionHeadings(body, heading) {
  return [...body.matchAll(/^### \[([^\]]+)\]/gm)].map((match) => match[1]).filter((version) => {
    const isVersion = SEMVER.test(version);
    assert.ok(
      isVersion || version === 'Unreleased',
      `"${heading}" has an unrecognized entry heading: [${version}]`
    );
    return isVersion;
  });
}

assert.match(changelog, /^# Changelog\n/, 'CHANGELOG.md must start with "# Changelog"');
assert.match(changelog, /keepachangelog\.com/, 'CHANGELOG.md must reference Keep a Changelog');

const english = versionHeadings(sectionBody(changelog, 'English'), 'English');
const chinese = versionHeadings(sectionBody(changelog, '简体中文'), '简体中文');
const japanese = versionHeadings(sectionBody(changelog, '日本語'), '日本語');

assert.ok(english.length > 0, 'English section is empty');
assert.deepEqual(chinese, english, 'English and 简体中文 must list the same versions in the same order');
assert.deepEqual(japanese, english, 'English and 日本語 must list the same versions in the same order');

for (const [label, versions] of [
  ['English', english],
  ['简体中文', chinese],
  ['日本語', japanese],
]) {
  assert.equal(
    new Set(versions).size,
    versions.length,
    `${label} section repeats a version heading`
  );
  for (let i = 1; i < versions.length; i += 1) {
    assert.ok(
      compareVersions(versions[i - 1].split('.').map(Number), versions[i].split('.').map(Number)) > 0,
      `${label} versions must descend: [${versions[i - 1]}] then [${versions[i]}]`
    );
  }
}

assert.ok(
  english.includes(pkg.version),
  `CHANGELOG.md has no English entry for the current version [${pkg.version}]`
);

const current = pkg.version.split('.').map(Number);
for (const version of english) {
  assert.ok(
    compareVersions(version.split('.').map(Number), current) <= 0,
    `CHANGELOG.md documents [${version}], which is ahead of package.json (${pkg.version})`
  );
}

// The publish scripts hand the VSIX to vsce, which packs the root CHANGELOG.md only when
// it is not filtered out. Both the ignore file and an explicit `files` list can drop it.
assert.doesNotMatch(
  vscodeignore,
  /^\s*!?\s*(\*\*\/)?CHANGELOG\.md\s*$/m,
  '.vscodeignore must not exclude CHANGELOG.md from the VSIX'
);
const files = pkg.files;
if (Array.isArray(files)) {
  assert.ok(
    files.some((pattern) => pattern === 'CHANGELOG.md' || pattern === '*' || pattern === '**'),
    'package.json "files" must include CHANGELOG.md'
  );
}

for (const heading of ['English', '中文', '日本語']) {
  assert.match(
    sectionBody(readme, heading),
    /\(CHANGELOG\.md\)/,
    `README "## ${heading}" must link to CHANGELOG.md`
  );
}

// The release job feeds `scripts/release-notes.mjs` output to the GitHub Release body, so
// the current version must be extractable in both languages.
const notesScript = path.join(rootDir, 'scripts', 'release-notes.mjs');
const englishNotes = execFileSync(process.execPath, [notesScript], { encoding: 'utf8' });
assert.ok(englishNotes.trim().length > 0, 'release-notes.mjs produced no English notes');
assert.doesNotMatch(englishNotes, /^### /m, 'English notes must not include the version heading');
const chineseNotes = execFileSync(process.execPath, [notesScript, '--lang', 'zh'], { encoding: 'utf8' });
assert.match(chineseNotes, /[\u4e00-\u9fff]/, 'release-notes.mjs produced no Chinese notes');
const japaneseNotes = execFileSync(process.execPath, [notesScript, '--lang', 'ja'], { encoding: 'utf8' });
assert.match(japaneseNotes, /[\u3040-\u30ff]/, 'release-notes.mjs produced no Japanese notes');

console.log(`CHANGELOG contract passed (v${pkg.version}, ${english.length} releases, EN + 简体中文 + 日本語).`);
