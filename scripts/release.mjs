#!/usr/bin/env node

// One-command release.
//
//   pnpm run release 0.7.4
//   pnpm run release patch --dry-run
//
// Bumps the version, turns the three `### [Unreleased]` CHANGELOG blocks into
// `### [x.y.z]`, runs the local checks, commits, tags, pushes, then waits for
// `.github/workflows/release.yml` and verifies both registries and the GitHub
// Release. The workflow itself does the packaging and publishing; this script
// never calls `vsce`/`ovsx` directly (a manual publish makes the workflow's
// duplicate check fail while the registry is still propagating).

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const rootDir = path.resolve(import.meta.dirname, '..');
const REGISTRY_TIMEOUT_MINUTES = 20;
const POLL_INTERVAL_MS = 15_000;

export class ReleaseError extends Error {}

function fail(message) {
  throw new ReleaseError(message);
}

function step(title) {
  console.log(`\n=== ${title}`);
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(path.join(rootDir, file), 'utf8'));
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: rootDir,
    stdio: options.capture ? 'pipe' : 'inherit',
    encoding: 'utf8',
  });
  if (result.error) {
    fail(`Failed to run ${command}: ${result.error.message}`);
  }
  if (result.status !== 0 && !options.allowFail) {
    fail(`${command} ${args.join(' ')} exited with ${result.status}.`);
  }
  return result;
}

function capture(command, args) {
  const result = run(command, args, { capture: true, allowFail: true });
  if (result.status !== 0) {
    fail(`${command} ${args.join(' ')} failed:\n${result.stderr || result.stdout}`);
  }
  return result.stdout.trim();
}

function ensureCommand(command) {
  const probe = spawnSync(command, ['--version'], { stdio: 'ignore' });
  if (probe.error) {
    fail(`Missing required command: ${command}`);
  }
}

function parseVersion(value) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(value);
  if (!match) {
    fail(`"${value}" is not an x.y.z version.`);
  }
  return match.slice(1).map(Number);
}

function compareVersions(a, b) {
  const left = parseVersion(a);
  const right = parseVersion(b);
  for (let i = 0; i < 3; i++) {
    if (left[i] !== right[i]) {
      return left[i] - right[i];
    }
  }
  return 0;
}

export function resolveVersion(request, current) {
  const [major, minor, patch] = parseVersion(current);
  if (request === 'patch') {
    return `${major}.${minor}.${patch + 1}`;
  }
  if (request === 'minor') {
    return `${major}.${minor + 1}.0`;
  }
  if (request === 'major') {
    return `${major + 1}.0.0`;
  }
  parseVersion(request);
  return request;
}

function trimBlankLines(lines) {
  let start = 0;
  let end = lines.length;
  while (start < end && lines[start].trim() === '') {
    start++;
  }
  while (end > start && lines[end - 1].trim() === '') {
    end--;
  }
  return lines.slice(start, end);
}

/**
 * Moves the body of every `### [Unreleased]` block under a new `### [version]`
 * heading, leaving `[Unreleased]` empty. All three language sections must carry
 * an entry, otherwise the changelog contract would fail downstream.
 */
export function closeChangelog(text, version) {
  const lines = text.split('\n');
  const output = [];
  let closed = 0;
  let index = 0;

  while (index < lines.length) {
    if (lines[index] !== '### [Unreleased]') {
      output.push(lines[index]);
      index++;
      continue;
    }

    let next = index + 1;
    while (next < lines.length && !lines[next].startsWith('### [')) {
      next++;
    }
    const body = trimBlankLines(lines.slice(index + 1, next));
    if (body.length === 0) {
      fail(
        'A `### [Unreleased]` section in CHANGELOG.md is empty. Write the release notes for all three languages first.'
      );
    }
    output.push('### [Unreleased]', '', `### [${version}]`, '', ...body);
    if (next < lines.length) {
      output.push('');
    }
    closed++;
    index = next;
  }

  if (closed !== 3) {
    fail(`Expected three \`### [Unreleased]\` sections in CHANGELOG.md, found ${closed}.`);
  }
  return output.join('\n');
}

export function bumpManifest(text, version) {
  const next = text.replace(/"version":\s*"[^"]+"/, `"version": "${version}"`);
  if (!next.includes(`"version": "${version}"`)) {
    fail('Could not rewrite the version in package.json.');
  }
  return next;
}

function assertCleanWorktree() {
  const status = capture('git', ['status', '--porcelain']);
  if (status.length > 0) {
    fail(`Working tree is not clean:\n${status}\nCommit or stash your changes before releasing.`);
  }
}

function assertOnSyncedMain() {
  const branch = capture('git', ['rev-parse', '--abbrev-ref', 'HEAD']);
  if (branch !== 'main') {
    fail(`Releases run from main; you are on ${branch}.`);
  }
  run('git', ['fetch', 'origin', 'main', '--quiet']);
  const head = capture('git', ['rev-parse', 'HEAD']);
  const remote = capture('git', ['rev-parse', 'origin/main']);
  if (head !== remote) {
    fail('Local main is not in sync with origin/main. Pull or push first.');
  }
}

function assertTagFree(tag) {
  const result = run('git', ['rev-parse', '--verify', '--quiet', `refs/tags/${tag}`], {
    capture: true,
    allowFail: true,
  });
  if (result.status === 0) {
    fail(`Tag ${tag} already exists.`);
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function pollUntil(label, check, timeoutMinutes) {
  const deadline = Date.now() + timeoutMinutes * 60_000;
  let lastError = '';
  for (;;) {
    try {
      const value = await check();
      if (value) {
        console.log(`  ✓ ${label}`);
        return value;
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    if (Date.now() > deadline) {
      fail(`${label} did not appear within ${timeoutMinutes} minutes.${lastError ? `\n${lastError}` : ''}`);
    }
    await sleep(POLL_INTERVAL_MS);
  }
}

async function waitForWorkflow(tag, waitMinutes) {
  const runId = await pollUntil(
    `workflow run for ${tag}`,
    async () => {
      const runs = JSON.parse(
        capture('gh', [
          'run',
          'list',
          '--workflow',
          'release.yml',
          '--limit',
          '5',
          '--json',
          'databaseId,headBranch,status',
        ])
      );
      const match = runs.find((entry) => entry.headBranch === tag);
      return match ? match.databaseId : undefined;
    },
    2
  );

  console.log(`  waiting for run ${runId} (timeout ${waitMinutes}m)`);
  const watched = spawnSync('gh', ['run', 'watch', String(runId), '--exit-status', '--interval', '15'], {
    stdio: 'inherit',
    timeout: waitMinutes * 60_000,
  });
  if (watched.error || watched.status !== 0) {
    console.error('\n✖ The release workflow failed. Failed step log:\n');
    spawnSync('gh', ['run', 'view', String(runId), '--log-failed'], { stdio: 'inherit' });
    fail(`Workflow run ${runId} did not succeed.`);
  }
  return runId;
}

async function verifyRegistries(publisher, name, version, tag) {
  await pollUntil(
    `Open VSX ${version}`,
    async () => {
      const response = await fetch(`https://open-vsx.org/api/${publisher}/${name}/${version}`);
      return response.status === 200;
    },
    REGISTRY_TIMEOUT_MINUTES
  );

  await pollUntil(
    `VS Code Marketplace ${version}`,
    async () => {
      const response = await fetch('https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json;api-version=7.2-preview.1',
        },
        body: JSON.stringify({
          filters: [{ criteria: [{ filterType: 7, value: `${publisher}.${name}` }] }],
          flags: 402,
        }),
      });
      if (!response.ok) {
        return false;
      }
      const data = await response.json();
      const versions = data.results?.[0]?.extensions?.[0]?.versions ?? [];
      return versions.some((entry) => entry.version === version);
    },
    REGISTRY_TIMEOUT_MINUTES
  );

  await pollUntil(
    `GitHub Release ${tag} with VSIX`,
    async () => {
      const result = spawnSync('gh', ['release', 'view', tag, '--json', 'isDraft,assets'], {
        cwd: rootDir,
        encoding: 'utf8',
      });
      if (result.status !== 0) {
        return false;
      }
      const release = JSON.parse(result.stdout);
      return (
        !release.isDraft &&
        release.assets.some((asset) => asset.name.endsWith('.vsix') && asset.size > 0)
      );
    },
    REGISTRY_TIMEOUT_MINUTES
  );
}

function numberOption(argv, flag, fallback) {
  const index = argv.indexOf(flag);
  if (index < 0) {
    return fallback;
  }
  const value = Number(argv[index + 1]);
  if (!Number.isFinite(value) || value <= 0) {
    fail(`${flag} expects a positive number of minutes.`);
  }
  return value;
}

async function main() {
  const argv = process.argv.slice(2);
  const dryRun = argv.includes('--dry-run');
  const skipChecks = argv.includes('--skip-checks');
  const waitMinutes = numberOption(argv, '--wait-timeout', 20);
  const target = argv.find((arg) => !arg.startsWith('--'));

  if (!target) {
    fail(
      'Usage: pnpm run release <x.y.z|patch|minor|major> [--dry-run] [--skip-checks] [--wait-timeout MINUTES]'
    );
  }

  const pkg = readJson('package.json');
  const current = pkg.version;
  const version = resolveVersion(target, current);
  if (compareVersions(version, current) <= 0) {
    fail(`Target ${version} must be greater than the current version ${current}.`);
  }
  const tag = `v${version}`;

  step(`Release plan: ${current} → ${version}`);
  console.log(`  tag ${tag}, publisher ${pkg.publisher}, extension ${pkg.name}`);

  const changelogPath = path.join(rootDir, 'CHANGELOG.md');
  const changelog = fs.readFileSync(changelogPath, 'utf8');
  const nextChangelog = closeChangelog(changelog, version);
  const manifestPath = path.join(rootDir, 'package.json');
  const nextManifest = bumpManifest(fs.readFileSync(manifestPath, 'utf8'), version);

  if (dryRun) {
    step('Dry run: no files written, nothing committed');
    console.log('  package.json version bumped');
    console.log('  CHANGELOG.md: three [Unreleased] blocks closed');
    console.log('  would run: pnpm run test, pnpm run typecheck, pnpm run package, pnpm run verify:publish');
    console.log(
      `  would run: git commit -m "release: ${tag}" && git tag -a ${tag} && git push origin main --follow-tags`
    );
    console.log('  would wait for the release workflow and verify Open VSX, Marketplace and the GitHub Release');
    return;
  }

  for (const command of ['git', 'gh', 'pnpm', 'node']) {
    ensureCommand(command);
  }
  assertCleanWorktree();
  assertOnSyncedMain();
  assertTagFree(tag);

  step('Writing version and changelog');
  fs.writeFileSync(manifestPath, nextManifest);
  fs.writeFileSync(changelogPath, nextChangelog);

  if (!skipChecks) {
    step('Local checks');
    run('pnpm', ['run', 'test']);
    run('pnpm', ['run', 'typecheck']);
    run('pnpm', ['run', 'package']);
    run('pnpm', ['run', 'verify:publish']);
  }

  step('Commit, tag and push');
  run('git', ['add', '--', 'package.json', 'CHANGELOG.md']);
  run('git', ['commit', '-m', `release: ${tag}`]);
  run('git', ['tag', '-a', tag, '-m', tag]);
  run('git', ['push', 'origin', 'main', '--follow-tags']);

  step('Waiting for the release workflow');
  await waitForWorkflow(tag, waitMinutes);

  step('Verifying published artifacts');
  await verifyRegistries(pkg.publisher, pkg.name, version, tag);

  step(`Released ${tag}`);
  console.log(
    `  VS Code Marketplace: https://marketplace.visualstudio.com/items?itemName=${pkg.publisher}.${pkg.name}`
  );
  console.log(`  Open VSX:            https://open-vsx.org/extension/${pkg.publisher}/${pkg.name}`);
  console.log(`  GitHub Release:      ${capture('gh', ['release', 'view', tag, '--json', 'url', '-q', '.url'])}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await main();
  } catch (error) {
    if (error instanceof ReleaseError) {
      console.error(`\n✖ ${error.message}`);
      process.exit(1);
    }
    throw error;
  }
}
