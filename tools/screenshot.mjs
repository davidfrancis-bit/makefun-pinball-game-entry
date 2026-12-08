// Lantern Alley Pinball — screenshot capture.
// Drives real headless Chrome over CDP, loads game/index.html from file://
// (with --allow-file-access-from-files so its ES modules load), waits for
// each shot's window.__shotReady flag and saves one JPEG per entry in
// shots.json. Also reports console errors, so a shot that paints over a
// broken page is caught here instead of silently shipping.
// Usage: node tools/screenshot.mjs
// Output: screenshots/<name> at 640x1147 (long side <= 1280, short >= 480).

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, '..');
const gameDir = join(root, 'game');
const shotsDir = join(root, 'screenshots');
const chromeBin = '/opt/meta-chromium/chrome';
// This Chromium build refuses to start without a WebGL domain policy: a file
// whose first line is the version header and the rest sorted registrable
// domains, plus its lowercase hex SHA-256. The game uses no WebGL, so any
// valid policy lets it start.
const policyFile = join(root, 'tools', 'webgl-policy.txt');
const policySha = createHash('sha256').update(readFileSync(policyFile)).digest('hex');

const SHOTS = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const pageUrl = (shot) => `${pathToFileURL(join(gameDir, 'index.html')).href}${shot.query}`;

async function main() {
  mkdirSync(shotsDir, { recursive: true });
  const chrome = spawn(chromeBin, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--no-proxy-server',
    '--allow-file-access-from-files',
    '--remote-debugging-port=9223',
    '--window-size=640,1147',
    '--user-data-dir=/tmp/chrome-profile-lantern-pinball',
    `--hatch-webgl-allowed-domains-file=${policyFile}`,
    `--hatch-webgl-allowed-domains-sha256=${policySha}`,
    pageUrl(SHOTS[0]),
  ], { stdio: 'ignore' });
  try {
    await sleep(3000);
    const targets = await (await fetch('http://127.0.0.1:9223/json/list')).json();
    const page = targets.find((t) => t.type === 'page');
    if (!page) throw new Error('no page target');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
    let id = 0;
    const pending = new Map();
    const consoleMessages = [];
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
      if (msg.method === 'Runtime.exceptionThrown') {
        consoleMessages.push(`EXCEPTION: ${msg.params.exceptionDetails.text} ${msg.params.exceptionDetails.exception?.description ?? ''}`);
      }
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        consoleMessages.push(`CONSOLE ERROR: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
      }
    };
    const send = (method, params = {}) => new Promise((resolve) => {
      const callId = ++id;
      pending.set(callId, resolve);
      ws.send(JSON.stringify({ id: callId, method, params }));
    });
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 640, height: 1147, deviceScaleFactor: 1, mobile: false });
    for (let index = 0; index < SHOTS.length; index += 1) {
      const shot = SHOTS[index];
      if (index > 0) {
        consoleMessages.length = 0;
        await send('Page.navigate', { url: pageUrl(shot) });
      }
      // Wait for the game's own ready flag (it paints its staged state first).
      let ready = false;
      for (let i = 0; i < 60 && !ready; i += 1) {
        const res = await send('Runtime.evaluate', { expression: 'window.__shotReady === true', returnByValue: true });
        ready = res.result?.result?.value === true;
        if (!ready) await sleep(250);
      }
      if (!ready) throw new Error(`${shot.name}: __shotReady never became true`);
      const shotRes = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
      const data = Buffer.from(shotRes.result.data, 'base64');
      writeFileSync(join(shotsDir, shot.name), data);
      console.log(`${shot.name}: ${data.length} bytes${consoleMessages.length ? ` — ${consoleMessages.join(' | ')}` : ' — no console errors'}`);
    }
    ws.close();
  } finally {
    chrome.kill();
  }
}

main().catch((err) => { console.error(err.message); process.exit(1); });
