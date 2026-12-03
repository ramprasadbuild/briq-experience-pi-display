// Builds the Inventory 360° aerial (tv/src/orbit) into one classic script, and
// writes it into the tablet app as assets/web/orbit.webjs (see its src/web/runtime.ts).
//   node scripts/build-orbit-bundle.mjs [outFile]
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { build } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(process.argv[2] || resolve(root, '..', 'briq-experience-controller', 'assets', 'web', 'orbit.webjs'));
const tmp = mkdtempSync(resolve(tmpdir(), 'briq-orbit-'));
await build({
  configFile: false, root, logLevel: 'warn',
  build: {
    outDir: tmp, emptyOutDir: true, target: 'chrome100', minify: true,
    lib: { entry: resolve(root, 'tv/src/orbit/bundle-entry.js'), formats: ['iife'], name: 'BriqOrbitBundle', fileName: () => 'orbit.js' },
  },
});
copyFileSync(resolve(tmp, 'orbit.js'), out);
rmSync(tmp, { recursive: true, force: true });
console.log('wrote', out);
