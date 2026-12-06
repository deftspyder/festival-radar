// People list on Research: a third switch per person, "Arrivals Live Testing" (off by default, set through
// ar_set_live_testing). Run: node tools/arrivals-test/live_testing_test.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const root = path.resolve(__dirname, '../..');
  const srv = require('child_process').spawn('python3', ['-m', 'http.server', '8814', '-d', root], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 760, height: 800 }, deviceScaleFactor: 2 });
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(__dirname + '/fake-supabase.js', 'utf8') }));
  await ctx.route(/beatport|google\.com/, r => r.fulfill({ body: '' }));
  await ctx.addInitScript(() => { window.__ME = { admin: true, sharing_on: false }; });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const ok = (c, m) => console.log((c ? 'ok  ' : (process.exitCode = 1, 'FAILED: ')) + m);
  await p.goto('http://127.0.0.1:8814/research.html');
  await p.waitForSelector('#peopleBtn:not([hidden])');
  await p.click('#peopleBtn');
  await p.waitForSelector('[data-app=live]');
  ok(await p.locator('[data-app=live]').count() === 2, 'one Arrivals Live Testing switch per non-admin');
  ok((await p.locator('[data-app=live][aria-pressed=true]').count()) === 0, 'all off by default');
  ok((await p.textContent('.sheet, #sheetRoot')).includes('Arrivals Live Testing'), 'column is named Arrivals Live Testing');
  const olly = p.locator('[data-app=live][aria-label*=Olly]');
  await olly.click(); await p.waitForTimeout(150);
  ok(await olly.getAttribute('aria-pressed') === 'true' && await p.evaluate(() => window.__DB.members.find(m => m.name === 'Olly').live === true), 'switching Olly on calls ar_set_live_testing');
  ok(await p.evaluate(() => window.__DB.calls.some(c => c[1] === 'ar_set_live_testing' && c[2].includes('"p_on":true'))), 'server call made with p_on true');
  ok(await p.locator('[data-app=ar][aria-label*=Olly]').getAttribute('aria-pressed') === 'false', 'Arrivals beta switch unchanged');
  await p.screenshot({ path: require('os').tmpdir() + '/people-live-testing.png' });
  await olly.click(); await p.waitForTimeout(150);
  ok(await p.evaluate(() => window.__DB.members.find(m => m.name === 'Olly').live === false), 'switching off revokes it');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); srv.kill();
})();
