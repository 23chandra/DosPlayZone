const { spawn } = require('child_process');
const http = require('http');
const WebSocket = require('ws');

async function main() {
  const chrome = spawn('chromium', [
    '--headless',
    '--disable-gpu',
    '--no-sandbox',
    '--remote-debugging-port=9222',
    '--remote-allow-origins=*',
    '--user-data-dir=/tmp/cdp-test-' + Date.now(),
    'about:blank'
  ]);

  // Wait for port to open
  let connected = false;
  let targets = null;
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 400));
    try {
      targets = await new Promise((resolve, reject) => {
        http.get('http://127.0.0.1:9222/json', (res) => {
          let body = '';
          res.on('data', c => body += c);
          res.on('end', () => resolve(JSON.parse(body)));
        }).on('error', reject);
      });
      if (targets && targets.length > 0) {
        connected = true;
        break;
      }
    } catch (e) {}
  }

  if (!connected) {
    console.error('Could not connect to Chromium CDP');
    chrome.kill();
    process.exit(1);
  }

  const page = targets.find(t => t.type === 'page');
  console.log('Connecting to page:', page.webSocketDebuggerUrl);

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.on('open', r));

  let reqId = 1;
  const send = (method, params = {}) => new Promise((resolve) => {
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

  const logs = [];
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw);
    if (msg.method === 'Runtime.consoleAPICalled') {
      const line = msg.params.args.map(a => (a.value !== undefined ? a.value : JSON.stringify(a))).join(' ');
      console.log(`[PAGE LOG ${msg.params.type.toUpperCase()}]`, line);
      logs.push(line);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      console.error('[PAGE EXCEPTION]', msg.params.exceptionDetails.text, msg.params.exceptionDetails.exception?.description);
      logs.push('EXCEPTION: ' + msg.params.exceptionDetails.text);
    }
  });

  await send('Runtime.enable');
  await send('Page.enable');

  const gameUrl = 'http://localhost:4321/emulators/j2me/main.html?jars=/games/java/bounce-v1.9.jar&gamepad=0&gamepadSize=gamepad-0&canvasSize=size-240x320';
  console.log('Navigating to game URL:', gameUrl);
  await send('Page.navigate', { url: gameUrl });

  // Wait 6 seconds for loading & execution
  await new Promise(r => setTimeout(r, 6000));

  const evalRes = await send('Runtime.evaluate', {
    expression: `(() => {
      const c = document.getElementById('canvas');
      const ctx = c ? c.getContext('2d') : null;
      let nonZeroPixels = 0;
      if (ctx && c.width > 0 && c.height > 0) {
        const d = ctx.getImageData(0, 0, Math.min(c.width, 240), Math.min(c.height, 320)).data;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i] !== 0 || d[i+1] !== 0 || d[i+2] !== 0) {
            nonZeroPixels++;
          }
        }
      }
      return {
        canvasWidth: c ? c.width : 0,
        canvasHeight: c ? c.height : 0,
        nonZeroPixels,
        jarsLoaded: typeof JARStore !== 'undefined' ? JARStore.getjars().map(j => j[0]) : [],
        midletClass: typeof config !== 'undefined' ? config.midletClassName : null,
        isLoadJarFinished: typeof isLoadJarFinished !== 'undefined' ? isLoadJarFinished : null
      };
    })()`,
    returnByValue: true
  });

  console.log('EVAL RESULT:', evalRes.result.value);

  ws.close();
  chrome.kill();
  process.exit(0);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
