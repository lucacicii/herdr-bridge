import * as esbuild from 'esbuild';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { patchResttyBundle } from './scripts/patch-restty.mjs';

const watch = process.argv.includes('--watch');
fs.rmSync(path.join('dist', 'webview'), { recursive: true, force: true });

const extConfig = {
  entryPoints: ['src/extension.ts'],
  bundle: true,
  outfile: 'dist/extension.js',
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  external: ['vscode'],
  sourcemap: true,
  logLevel: 'info',
};

function vendorResttyBundle() {
  const src = path.join('node_modules', 'restty', 'dist', 'restty.esm.js');
  if (!fs.existsSync(src)) {
    throw new Error(`Missing restty webview vendor bundle: ${src}. Run pnpm install first.`);
  }
  const destDir = 'vendor';
  fs.mkdirSync(destDir, { recursive: true });
  fs.writeFileSync(
    path.join(destDir, 'restty.esm.js'),
    patchResttyBundle(fs.readFileSync(src, 'utf8')),
    'utf8'
  );
}

vendorResttyBundle();

if (watch) {
  const extCtx = await esbuild.context(extConfig);
  await extCtx.watch();
  console.log('[esbuild] watching extension...');
} else {
  await esbuild.build(extConfig);
}
