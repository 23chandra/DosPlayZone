#!/usr/bin/env node
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const rootDir = process.cwd();
const ejsSourceData = path.join(rootDir, 'node_modules', '@emulatorjs', 'emulatorjs', 'data');
const ejsTargetData = path.join(rootDir, 'public', 'emulators', 'emulatorjs', 'data');
const ndsGamesDir = path.join(rootDir, 'public', 'games', 'nds');
const ndsCatalogPath = path.join(rootDir, 'src', 'data', 'nds.json');

const RUNTIME_SCRIPT_ORDER = [
  'emulator.js',
  'nipplejs.js',
  'shaders.js',
  'storage.js',
  'gamepad.js',
  'GameManager.js',
  'socket.io.min.js',
  'compression.js',
];

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function buildEmulatorJsRuntime() {
  if (!fs.existsSync(ejsSourceData)) {
    throw new Error('Missing node_modules/@emulatorjs/emulatorjs/data. Run npm install first.');
  }

  fs.mkdirSync(ejsTargetData, { recursive: true });
  fs.mkdirSync(path.join(ejsTargetData, 'cores', 'reports'), { recursive: true });

  // Copy core data assets from installed npm package
  for (const file of ['loader.js', 'emulator.css', 'version.json']) {
    const src = path.join(ejsSourceData, file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(ejsTargetData, file));
    }
  }

  for (const dir of ['compression', 'localization', 'src']) {
    copyDirRecursive(path.join(ejsSourceData, dir), path.join(ejsTargetData, dir));
  }

  // Bundle the 8 runtime scripts listed in loader.js into emulator.min.js
  // Keeping emulator.min.js present ensures EJS_DEBUG_XX stays false so IndexedDB caching works.
  const bundleTmp = path.join(ejsTargetData, '.emulator.bundle.tmp.js');
  const minJsTarget = path.join(ejsTargetData, 'emulator.min.js');
  const combinedSource = RUNTIME_SCRIPT_ORDER.map((file) => {
    const p = path.join(ejsSourceData, 'src', file);
    if (!fs.existsSync(p)) {
      throw new Error(`Missing EmulatorJS source script: ${p}`);
    }
    return `/* === ${file} === */\n${fs.readFileSync(p, 'utf8')}`;
  }).join('\n;\n');

  fs.writeFileSync(bundleTmp, combinedSource, 'utf8');

  const terserBin = path.join(rootDir, 'node_modules', '.bin', 'terser');
  if (fs.existsSync(terserBin)) {
    try {
      execFileSync(terserBin, [bundleTmp, '-c', '-m', '-o', minJsTarget], { stdio: 'pipe' });
    } catch {
      fs.copyFileSync(bundleTmp, minJsTarget);
    }
  } else {
    fs.copyFileSync(bundleTmp, minJsTarget);
  }
  fs.rmSync(bundleTmp, { force: true });

  // Create minified CSS (strip comments & redundant whitespace cleanly)
  const rawCss = fs.readFileSync(path.join(ejsSourceData, 'emulator.css'), 'utf8');
  const compactCss = rawCss
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,])\s*/g, '$1')
    .trim();
  fs.writeFileSync(path.join(ejsTargetData, 'emulator.min.css'), compactCss, 'utf8');

  console.log('[setup:nds] Synced EmulatorJS v4.2.3 runtime to public/emulators/emulatorjs/data/');
}

async function isCdnReachable() {
  try {
    const res = await fetch('https://cdn.emulatorjs.org/stable/data/version.json', {
      method: 'HEAD',
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function tryFetchCoreAsset(relPath, allowCdn) {
  const target = path.join(ejsTargetData, relPath);
  if (fs.existsSync(target) && fs.statSync(target).size > 32) {
    return true;
  }

  // Check if an optional @emulatorjs/core-* package is installed in node_modules
  const coreName = path.basename(relPath).replace(/(-legacy|-thread)?-wasm\.data$|\.json$/, '');
  try {
    const pkgDir = path.dirname(require.resolve(`@emulatorjs/core-${coreName}/package.json`));
    const candidate = path.join(pkgDir, path.basename(relPath));
    const reportCandidate = path.join(pkgDir, 'reports', path.basename(relPath));
    if (fs.existsSync(candidate)) {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(candidate, target);
      return true;
    }
    if (fs.existsSync(reportCandidate)) {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(reportCandidate, target);
      return true;
    }
  } catch {
    // Package not installed locally; try CDN fetch below
  }

  if (!allowCdn) return false;

  const cdnUrl = `https://cdn.emulatorjs.org/stable/data/${relPath}`;
  try {
    const res = await fetch(cdnUrl, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 16) return false;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, buf);
    return true;
  } catch {
    return false;
  }
}

async function syncNdsCores() {
  const assets = [
    'cores/reports/desmume2015.json',
    'cores/desmume2015-wasm.data',
    'cores/desmume2015-legacy-wasm.data',
    'cores/reports/melonds.json',
    'cores/melonds-wasm.data',
    'cores/melonds-legacy-wasm.data',
  ];

  const allowCdn = await isCdnReachable();
  let fetchedCount = 0;
  for (const rel of assets) {
    const ok = await tryFetchCoreAsset(rel, allowCdn);
    if (ok) fetchedCount++;
  }

  if (fetchedCount === assets.length) {
    console.log('[setup:nds] All local NDS cores (desmume2015 & melonds) are ready for offline play.');
  } else if (fetchedCount > 0) {
    console.log(`[setup:nds] Synced ${fetchedCount}/${assets.length} core files locally (remaining cores will use CDN fallback in browser).`);
  } else {
    console.log('[setup:nds] Offline/no CDN access: local runtime built; NDS cores will auto-fetch from cdn.emulatorjs.org in user browsers (or place .data files in public/emulators/emulatorjs/data/cores/).');
  }
}

function syncLocalNdsRomsCatalog() {
  fs.mkdirSync(ndsGamesDir, { recursive: true });
  if (!fs.existsSync(ndsCatalogPath)) return;

  const files = fs
    .readdirSync(ndsGamesDir)
    .filter((f) => /\.(nds|zip|7z)$/i.test(f));

  if (files.length === 0) return;

  const catalog = JSON.parse(fs.readFileSync(ndsCatalogPath, 'utf8'));
  const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
  let linked = 0;

  for (const item of catalog) {
    const idNorm = normalize(item.id);
    const titleNorm = normalize(item.title);
    const matched = files.find((f) => {
      const base = normalize(f.replace(/\.(nds|zip|7z)$/i, ''));
      return base === idNorm || base === titleNorm || base.includes(idNorm) || idNorm.includes(base);
    });
    if (matched) {
      const stat = fs.statSync(path.join(ndsGamesDir, matched));
      const sizeMb = stat.size / (1024 * 1024);
      item.romUrl = `/games/nds/${matched}`;
      item.requiresRom = false;
      item.size = sizeMb >= 1 ? `${sizeMb.toFixed(1)} MB` : `${Math.round(stat.size / 1024)} KB`;
      linked++;
    }
  }

  if (linked > 0) {
    fs.writeFileSync(ndsCatalogPath, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
    console.log(`[setup:nds] Linked ${linked} local NDS ROM file(s) from public/games/nds/ into src/data/nds.json.`);
  }
}

await (async () => {
  buildEmulatorJsRuntime();
  await syncNdsCores();
  syncLocalNdsRomsCatalog();
})();
