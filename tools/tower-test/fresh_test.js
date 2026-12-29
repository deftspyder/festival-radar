// A phone app that was left open loads the newer pages by itself once the site has changed, but never while music plays.
// Made-up data (demo.js) and the real service worker.   Run: node tools/tower-test/fresh_test.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), crypto = require('crypto'), assert = require('assert');
const root = path.resolve(__dirname, '../..'), demo = fs.readFileSync(path.join(__dirname, 'demo.js'), 'utf8');
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', wasm: 'application/wasm', webmanifest: 'application/json' };
const CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
(async () => {
  let deploy = '';                              // what a new deploy adds to app.css
  const srv = require('http').createServer((q, r) => {
    const u = decodeURIComponent(q.url.split(/[?#]/)[0]);
    const send = (b, t) => { r.writeHead(200, { 'content-type': t, 'content-length': b.length, etag: '"' + crypto.createHash('md5').update(b).digest('hex') + '"', 'cache-control': 'max-age=600' }); r.end(b); };
    if (u === '/__demo.js') return send(Buffer.from(demo), 'text/javascript');
    let f = path.join(root, u); if (f.endsWith('/')) f += 'index.html';
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); }
      if (/\/tower\/(index\.html|sw\.js)$/.test(f)) b = Buffer.from(b.toString().replace(CDN, '/__demo.js').replace(/<link rel="(preconnect|stylesheet)" href="https[^>]*>/g, ''));
      if (f.endsWith('app.css')) b = Buffer.concat([b, Buffer.from(deploy)]);
      send(b, TYPES[f.split('.').pop()] || 'text/plain'); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { window.__FLAGS = { delay: 50 }; try { localStorage.setItem('tc-music-asked', '1'); } catch (e) {} window.__loaded = Date.now(); });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const open = async () => { await p.goto(base + '/tower/'); await p.waitForSelector('.f-home'); };
  const front = () => p.evaluate(() => { Date.now = (t => () => t() + 120000)(Date.now.bind(Date)); document.dispatchEvent(new Event('visibilitychange')); });   // back to the front, two minutes later
  const marker = () => p.evaluate(() => [...document.styleSheets].some(x => [...x.cssRules].some(r => r.cssText.includes('--deploy'))) ? 'two' : '');
  await open(); await p.waitForFunction(() => navigator.serviceWorker.controller); await open(); await p.waitForTimeout(1500);      // the copy is made
  const first = await p.evaluate(() => window.__loaded);

  await front(); await p.waitForTimeout(1500);
  assert.strictEqual(await p.evaluate(() => window.__loaded), first, 'nothing new on the site: the page stays as it is');

  deploy = ':root{--deploy:two}';
  await p.evaluate(() => { navigator.mediaSession.playbackState = 'playing'; }); await front(); await p.waitForTimeout(1500);
  assert.strictEqual(await p.evaluate(() => window.__loaded), first, 'never while music plays');
  // nor in a set or on any other screen than Home: it would throw away the place you were at
  await p.evaluate(() => { navigator.mediaSession.playbackState = 'paused'; });
  await p.click('[data-a^="open:"]'); await p.waitForFunction(() => /#set=/.test(location.hash)); await front(); await p.waitForTimeout(1500);
  assert.strictEqual(await p.evaluate(() => window.__loaded), first, 'never inside a set');
  assert.ok(/#set=/.test(p.url()), 'the set is still on screen');
  await p.evaluate(() => history.back()); await p.waitForSelector('.f-home'); await p.waitForTimeout(300);
  assert.strictEqual(await p.evaluate(() => window.__loaded), first, 'and not at the moment you get back to Home either');
  await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });      // the next time the app comes to the front on Home

  await p.waitForFunction(t => window.__loaded && window.__loaded !== t, first, { timeout: 10000 }); await p.waitForSelector('.f-home');
  assert.strictEqual(await marker(), 'two', 'the newer page is the one on screen');
  const second = await p.evaluate(() => window.__loaded); await p.waitForTimeout(2500);
  assert.strictEqual(await p.evaluate(() => window.__loaded), second, 'and it loads again once, not in a loop');
  assert.deepStrictEqual(errs, []);
  await browser.close(); srv.close(); console.log('ok: a left-open app gets the newer pages');
})().catch(e => { console.error(e); process.exit(1); });
