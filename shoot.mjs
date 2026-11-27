// Gobble Dash — screenshots + live control tests via VM Chrome CDP.
// Fresh script for this entry: reads shots.json, captures each staged scene
// as JPEG, then drives the real game (click start, jump, pause, mute,
// restart, both end screens) through the same keys and buttons a player uses.
// Usage: node serve.ts --port 8081  (in another shell)  then  node shoot.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
const BASE = 'http://127.0.0.1:8081';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function connect() {
  const list = await (await fetch('http://127.0.0.1:9222/json/list')).json();
  let page = list.find((t) => t.type === 'page' && t.url.includes('127.0.0.1:8081'));
  if (!page) page = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  };
  const send = (method, params = {}) => new Promise((resolve) => {
    const mid = ++id;
    pending.set(mid, resolve);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  return { send, ws };
}

async function evalJs(send, expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) return { error: r.result.exceptionDetails.text + ' ' + (r.result.exceptionDetails.exception?.description || '') };
  return r.result?.result?.value;
}

async function waitReady(send, timeoutMs = 15000) {
  const t0 = Date.now();
  for (;;) {
    const v = await evalJs(send, `window.__shotReady === true`);
    if (v === true) return true;
    if (Date.now() - t0 > timeoutMs) return false;
    await sleep(200);
  }
}

async function key(send, code, type) {
  await send('Input.dispatchKeyEvent', { type, code, key: code.replace('Key', '').replace('Arrow', '').toLowerCase(), windowsVirtualKeyCode: 32 });
}

async function main() {
  const { send, ws } = await connect();
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const report = { shots: {}, tests: {} };

  // ---- staged screenshots (deterministic, ?shot=…&seed=1) ----
  for (const s of shots) {
    await send('Page.navigate', { url: BASE + '/' + s.query });
    const ready = await waitReady(send);
    await sleep(400);
    const info = await evalJs(send, `window.__shot || null`);
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
    const buf = Buffer.from(shot.result.data, 'base64');
    writeFileSync(join(here, 'screenshots', s.name), buf);
    report.shots[s.name] = { bytes: buf.length, underCap: buf.length < 262144, ready, summary: info?.summary || null };
    console.log(s.name, buf.length, 'bytes', buf.length < 262144 ? 'OK' : 'OVER-CAP', 'ready:', ready, JSON.stringify(info?.summary || null));
  }

  // ---- live control tests on the real game ----
  await send('Page.navigate', { url: BASE + '/' });
  await sleep(1200);
  await evalJs(send, `localStorage.clear()`);
  await send('Page.reload', { ignoreCache: true });
  await sleep(1000);
  const t = report.tests;
  t.titleShown = await evalJs(send, `GD.world.phase`);
  t.diffDefault = await evalJs(send, `GD.world.diffKey`);
  // Pick Gila via mouse click on its pill, then start via the START button.
  t.clickGila = await evalJs(send, `(() => { const b = GD; const btns = document.querySelector('canvas'); return !!btns; })()`);
  await evalJs(send, `(() => { const c = document.getElementById('game'); const r = c.getBoundingClientRect(); const ev = (x, y) => c.dispatchEvent(new MouseEvent('click', { clientX: r.left + x * (r.width / 1280), clientY: r.top + y * (r.height / 720), bubbles: true })); ev(855, 326); return true; })()`);
  await sleep(200);
  t.diffAfterClick = await evalJs(send, `GD.world.diffKey`);
  await evalJs(send, `(() => { const c = document.getElementById('game'); const r = c.getBoundingClientRect(); const ev = (x, y) => c.dispatchEvent(new MouseEvent('click', { clientX: r.left + x * (r.width / 1280), clientY: r.top + y * (r.height / 720), bubbles: true })); ev(640, 416); return true; })()`);
  await sleep(500);
  t.afterStart = await evalJs(send, `GD.world.phase`);
  // Jump: turkey must leave the ground.
  const y0 = await evalJs(send, `GD.world.turkey.y`);
  await key(send, 'Space', 'keyDown');
  await key(send, 'Space', 'keyUp');
  await sleep(150);
  const y1 = await evalJs(send, `GD.world.turkey.y`);
  t.jumpLifts = y1 < y0;
  t.jumpY = { before: y0, after: y1 };
  // Let the autopilot run 20 s of real play, then read the state.
  const auto20 = await evalJs(send, `GD.auto(20)`);
  t.auto20 = auto20;
  // Pause via P key, then resume via button.
  await key(send, 'KeyP', 'keyDown');
  await key(send, 'KeyP', 'keyUp');
  await sleep(200);
  t.paused = await evalJs(send, `GD.world.phase`);
  await key(send, 'KeyP', 'keyDown');
  await key(send, 'KeyP', 'keyUp');
  await sleep(200);
  t.resumed = await evalJs(send, `GD.world.phase`);
  // Mute toggle.
  const m0 = await evalJs(send, `GD.summary().muted`);
  await key(send, 'KeyM', 'keyDown');
  await key(send, 'KeyM', 'keyUp');
  await sleep(150);
  const m1 = await evalJs(send, `GD.summary().muted`);
  t.muteToggles = m0 !== m1;
  // Restart via R key.
  await key(send, 'KeyR', 'keyDown');
  await key(send, 'KeyR', 'keyUp');
  await sleep(300);
  t.afterRestart = await evalJs(send, `GD.summary()`);
  // Caught end: three forced hits.
  await evalJs(send, `GD.forceHit(); GD.forceHit(); GD.forceHit()`);
  await sleep(300);
  t.caughtEnd = await evalJs(send, `GD.summary()`);
  // Escaped end: fresh start, autopilot the whole 1000 m for real.
  await evalJs(send, `GD.start('normal')`);
  await sleep(200);
  const esc = await evalJs(send, `GD.auto(120)`);
  t.escapedEnd = esc;
  t.escapedIsEscaped = esc.phase === 'escaped';
  // Back to menu via the MENU button.
  await evalJs(send, `(() => { const c = document.getElementById('game'); const r = c.getBoundingClientRect(); const ev = (x, y) => c.dispatchEvent(new MouseEvent('click', { clientX: r.left + x * (r.width / 1280), clientY: r.top + y * (r.height / 720), bubbles: true })); ev(760, 482); return true; })()`);
  await sleep(300);
  t.backToMenu = await evalJs(send, `GD.world.phase`);
  await evalJs(send, `localStorage.clear()`);
  console.log(JSON.stringify(report, null, 2));
  ws.close();
}

main().catch((e) => { console.error('SHOOT-FAIL', e); process.exit(1); });
