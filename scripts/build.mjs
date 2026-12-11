import { build as viteBuild } from 'vite';
import { build as esbuild } from 'esbuild';
import { cpSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const dist = resolve(root, 'dist');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

// 1. Build HTML pages (options.html and popup.html) with Vite
await viteBuild({
  root,
  base: './',
  publicDir: false,
  build: {
    outDir: dist,
    emptyOutDir: false,
    rollupOptions: {
      input: {
        options: resolve(root, 'options.html'),
        popup: resolve(root, 'popup.html'),
      },
    },
  },
});

// 2. Build content script as a self-contained IIFE (MV3 classic content script)
await esbuild({
  entryPoints: [resolve(root, 'src/content/index.ts')],
  bundle: true,
  format: 'iife',
  target: ['chrome114'],
  outfile: resolve(dist, 'content.js'),
  minify: true,
});

// 3. Build background service worker as a single ESM bundle
await esbuild({
  entryPoints: [resolve(root, 'src/background/index.ts')],
  bundle: true,
  format: 'esm',
  target: ['chrome114'],
  outfile: resolve(dist, 'background.js'),
  minify: true,
});

// 4. Copy manifest.json and icons
cpSync(resolve(root, 'public/manifest.json'), resolve(dist, 'manifest.json'));
if (existsSync(resolve(root, 'public/icons'))) {
  cpSync(resolve(root, 'public/icons'), resolve(dist, 'icons'), { recursive: true });
}

console.log('SelPop MV3 build complete -> dist/');
