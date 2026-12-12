const { spawn } = require('node:child_process');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

async function findChromium() {
  const candidates = [
    process.env.CHROMIUM_PATH,
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

async function main() {
  const distDir = path.join(process.cwd(), 'dist');
  if (!fs.existsSync(distDir)) {
    throw new Error('dist/ not found. Run npm run build first.');
  }

  // 1. Verify critical NDS assets exist in dist/
  const requiredFiles = [
    'emulators/nds/player.html',
    'emulators/emulatorjs/data/loader.js',
    'emulators/emulatorjs/data/emulator.min.js',
    'emulators/emulatorjs/data/emulator.min.css',
    'emulators/emulatorjs/data/cores/desmume2015-wasm.data',
    'emulators/emulatorjs/data/cores/reports/desmume2015.json',
    'games/nds/ds-craft.nds',
    'games/nds/aperture-science-ds.nds',
    'games/nds/flappy-bird-ds.nds',
    'games/nds/parking-rampage.nds',
    'games/nds/powder-ds.nds',
    'games/nds/blimp-chicken-ds.nds',
    'games/nds/white-space-ds.nds',
    'games/nds/tic-tac-ds.nds',
    'images/covers/nds/ds-craft-nds.svg',
    'images/covers/nds/powder-ds.svg',
    'library/index.html',
    'game/ds-craft-nds/index.html',
    'game/mario-kart-ds/index.html',
  ];

  for (const rel of requiredFiles) {
    const p = path.join(distDir, rel);
    if (!fs.existsSync(p)) {
      throw new Error(`Missing built NDS asset: dist/${rel}`);
    }
  }
  console.log(`[test:nds] Verified ${requiredFiles.length} built NDS & EmulatorJS assets in dist/`);

  // 2. Verify HTML wiring in built pages
  const libHtml = fs.readFileSync(path.join(distDir, 'library/index.html'), 'utf8');
  if (!libHtml.includes('id="nds-console-screen"') || !libHtml.includes('data-system="nds"') || !libHtml.includes('data-system-tab="nds"') || !libHtml.includes('id="instant-only-btn"')) {
    throw new Error('Built library/index.html is missing NDS console DOM or system/instant filter tabs.');
  }

  const detailHtml = fs.readFileSync(path.join(distDir, 'game/ds-craft-nds/index.html'), 'utf8');
  if (!detailHtml.includes('data-game-id="ds-craft-nds"') || !detailHtml.includes('data-system="nds"')) {
    throw new Error('Built game/ds-craft-nds/index.html is missing NDS launch attributes.');
  }
  console.log('[test:nds] Verified NDS DOM, controls, and catalog bindings in static HTML.');

  // 3. Optional live Chromium CDP smoke test if Chromium + ws are installed
  const chromiumPath = await findChromium();
  let WebSocketImpl = null;
  try {
    WebSocketImpl = require('ws');
  } catch {}

  if (!chromiumPath || !WebSocketImpl) {
    console.log('[test:nds] Skipping headless Chromium CDP check (chromium or ws module unavailable in this environment).');
    return;
  }

  const server = http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0];
    let filePath = path.join(distDir, cleanUrl === '/' ? 'index.html' : cleanUrl);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }
    if (!fs.existsSync(filePath)) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const mime = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.svg': 'image/svg+xml',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.wasm': 'application/wasm',
      '.data': 'application/octet-stream',
      '.nds': 'application/octet-stream',
    }[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': mime });
    fs.createReadStream(filePath).pipe(res);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const chrome = spawn(chromiumPath, [
    '--headless',
    '--disable-gpu',
    '--no-sandbox',
    '--remote-debugging-port=9223',
    '--remote-allow-origins=*',
    '--user-data-dir=/tmp/cdp-nds-' + Date.now(),
    'about:blank',
  ]);

  try {
    let targets = null;
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 300));
      try {
        targets = await new Promise((resolve, reject) => {
          http.get('http://127.0.0.1:9223/json', (r) => {
            let body = '';
            r.on('data', (c) => (body += c));
            r.on('end', () => resolve(JSON.parse(body)));
          }).on('error', reject);
        });
        if (targets?.length) break;
      } catch {}
    }

    if (!targets?.length) throw new Error('Could not connect to Chromium CDP');
    const page = targets.find((t) => t.type === 'page');
    const ws = new WebSocketImpl(page.webSocketDebuggerUrl);
    await new Promise((r) => ws.on('open', r));

    let reqId = 1;
    const send = (method, params = {}) =>
      new Promise((resolve) => {
        const id = reqId++;
        const onMsg = (raw) => {
          const msg = JSON.parse(raw);
          if (msg.id === id) {
            ws.removeListener('message', onMsg);
            resolve(msg.result);
          }
        };
        ws.on('message', onMsg);
        ws.send(JSON.stringify({ id, method, params }));
      });

    await send('Runtime.enable');
    await send('Page.enable');
    await send('Page.navigate', { url: `http://127.0.0.1:${port}/library?system=nds` });
    await new Promise((r) => setTimeout(r, 2500));

    const clickRes = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.querySelector('.launch-game-btn[data-game-id="flappy-bird-ds"]');
        if (!btn) return { found: false };
        btn.click();
        return { found: true };
      })()`,
      returnByValue: true,
    });
    if (!clickRes?.result?.value?.found) {
      throw new Error('Could not find flappy-bird-ds launch button on /library?system=nds');
    }

    await new Promise((r) => setTimeout(r, 8000));
    const playerCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const ndsScreen = document.getElementById('nds-console-screen');
        const iframe = document.getElementById('nds-frame');
        const canvas = iframe?.contentDocument?.querySelector('canvas');
        return {
          ndsVisible: Boolean(ndsScreen && !ndsScreen.classList.contains('hidden')),
          hasIframe: Boolean(iframe),
          canvasW: canvas ? canvas.width : 0,
          canvasH: canvas ? canvas.height : 0,
        };
      })()`,
      returnByValue: true,
    });

    console.log('[test:nds] Headless browser check:', JSON.stringify(playerCheck?.result?.value));
    ws.close();
  } finally {
    chrome.kill();
    server.close();
  }
}

main().catch((err) => {
  console.error('[test:nds] Failed:', err.message);
  process.exit(1);
});
