// After npm run build, run with Playwright available: node tests/offline.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');

const scope = '/Meow-House-Game/';
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webmanifest: 'application/manifest+json' };
fs.mkdirSync('.meow-local', { recursive: true });
const next = fs.mkdtempSync('.meow-local/pwa-next-');
fs.cpSync('dist', next, { recursive: true });
const home = fs.readFileSync('dist/index.html', 'utf8');
fs.writeFileSync(next + '/index.html', home.replace('<body>', '<body data-release="next">'));
execFileSync(process.execPath, ['scripts/build-offline.mjs', next]);

let phase = 'first', interrupted = false;
const server = http.createServer((req, res) => {
  if (phase === 'offline') return req.socket.destroy();
  const url = new URL(req.url, 'http://127.0.0.1');
  const file = url.pathname.slice(scope.length) || 'index.html';
  const root = phase === 'first' ? 'dist' : next;
  if (!url.pathname.startsWith(scope) || !fs.existsSync(root + '/' + file)) return res.writeHead(404).end();
  if (phase === 'fail' && file === 'index.html') {
    interrupted = true;
    return res.writeHead(503).end();
  }
  res.writeHead(200, { 'Content-Type': types[file.split('.').pop()], 'Cache-Control': 'no-cache' });
  res.end(fs.readFileSync(root + '/' + file));
});

async function until(test) {
  for (let i = 0; i < 240; i++) {
    if (await test()) return;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw Error('Timed out: ' + test);
}

async function test() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ executablePath: process.env.MEOW_CHROME });
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const url = 'http://127.0.0.1:' + server.address().port + scope;
    async function open() {
      const p = await ctx.newPage();
      const response = await p.goto(url + '?home=1');
      if (phase === 'offline') assert(response.fromServiceWorker());
      await p.waitForFunction(() => window.__scene?.actors.size);
      await p.waitForFunction(() => !!navigator.serviceWorker.controller);
      return p;
    }
    const first = await open();
    const id = await first.evaluate(() => {
      const s = __game.state;
      s.pets[0].name = 'Offline';
      s.tutorial = 99;
      __game.save();
      return s.pets[0].id;
    });
    await first.close();
    phase = 'offline';
    await ctx.setOffline(true);
    const old = await open();
    await old.getByRole('button', { name: '菜单', exact: true }).click();
    await old.locator('#offline-status').filter({ hasText: '可离线玩' }).waitFor();
    assert.equal(await old.locator('#offline-status button').isVisible(), false);
    phase = 'fail';
    await ctx.setOffline(false);
    await until(() => interrupted);
    await until(() => old.evaluate(async () => {
      const r = await navigator.serviceWorker.ready;
      return !r.installing && !r.waiting;
    }));
    assert.equal(await old.evaluate(async () => (await (await fetch('./')).text()).includes('data-release')), false);
    phase = 'update';
    await old.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
    await until(() => old.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting));
    await old.close();
    phase = 'offline';
    await ctx.setOffline(true);
    const updated = await open();
    assert.deepEqual(await updated.evaluate(() => [document.body.dataset.release, __game.state.pets[0].id,
      __game.state.pets[0].name]), ['next', id, 'Offline']);
    console.log('PASS: subpath, offline reload, failed update, activation, save continuity');
  } finally {
    await browser.close();
  }
}
test().finally(() => server.close());
