// Phone Retry / Auto control the owner's PC; the PC's mode and next retry show here (Bill, 9 Dec 2026).
// Run: node tools/arrivals-test/pc_controls_test.js
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const root = require('path').resolve(__dirname, '../..');
  const srv = require('child_process').spawn('python3', ['-m', 'http.server', '8816', '-d', root], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1 });
  const fake = fs.readFileSync(root + '/tools/arrivals-test/fake-supabase.js', 'utf8');
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: fake }));
  await ctx.route(/beatport|fonts\.|google/, r => r.fulfill({ body: '' }));
  const errs = [];
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  const ok = (c, m) => console.log((c ? 'ok  ' : (process.exitCode = 1, 'FAILED: ')) + m);
  await p.addInitScript(() => { window.__REVIEWS = [900001, 900002, 900003].map(t => ({ track_id: t, verdict: 'want', chart: 'top-100',
    pc_status: t === 900001 ? 'downloading' : 'waiting', pc_status_at: new Date().toISOString() })); });
  await p.goto('http://127.0.0.1:8816/arrivals/'); await p.waitForSelector('#audSec .wctl2');
  ok((await p.textContent('#mword')) === 'Automatic' && await p.locator('[data-act=pcretry]').count() === 0, 'PC linked, nothing reported yet: Automatic, no controls');
  const reload = async () => { await p.evaluate(async () => { await AR.load(); location.hash = '#edit'; }); await p.evaluate(() => { location.hash = ''; }); await p.waitForSelector('#audSec .wctl2'); };
  const ME = await p.evaluate(() => AR.st.me.user.id);
  await p.evaluate(ME => { window.__DB.ar_pc.push({ user_id: ME, auto: true, mode: 'automatic', waiting: 3,
    next_retry_at: new Date(Date.now() + 40000).toISOString(), pc_at: new Date().toISOString() }); }, ME);
  await reload();
  ok(/^Next retry (3\d|40)s$/.test((await p.textContent('#nextRetry')).trim()), 'the PC\'s next retry counts down: ' + (await p.textContent('#nextRetry')).trim());
  ok(await p.isEnabled('[data-act=pcretry]') && await p.isChecked('#pcAuto'), 'Retry on (3 waiting), Auto on');
  await p.click('[data-act=pcretry]'); await p.waitForTimeout(150);
  const row = () => p.evaluate(() => window.__DB.ar_pc[0]);
  ok(!!(await row()).retry_req_at, 'Retry writes the request for the PC');
  ok(await p.evaluate(() => window.__DB.calls.filter(c => c[1] === 'ar_pc' && c[0] === 'upsert').every(c => !/"(auto|mode|next_retry_at|waiting|pc_at)"/.test(c[2]))),
     'the phone never writes the PC\'s half');
  await p.click('#audSec .tog'); await p.waitForTimeout(150);
  const r2 = await row();
  ok(r2.want_auto === false && !!r2.want_auto_at, 'Auto off writes the request');
  ok((await p.textContent('#mword')) === 'Manual' && await p.locator('#nextRetry').count() === 0, 'Manual at once, no countdown, before the PC catches up');
  // the PC catches up: Manual, nothing waiting
  await p.evaluate(() => Object.assign(window.__DB.ar_pc[0], { auto: false, mode: 'manual', next_retry_at: null, waiting: 0, pc_at: new Date(Date.now() + 1000).toISOString() }));
  await reload();
  ok((await p.textContent('#mword')) === 'Manual' && !(await p.isChecked('#pcAuto')) && !(await p.isEnabled('[data-act=pcretry]')), 'PC says Manual, nothing waiting: Retry greyed');
  await p.evaluate(() => Object.assign(window.__DB.ar_pc[0], { mode: 'csv', pc_at: new Date(Date.now() + 2000).toISOString() }));
  await reload();
  ok((await p.textContent('#mword')) === 'CSV' && await p.locator('#pcAuto').count() === 0, 'PC saves CSV: no Retry / Auto here');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'phone width: no sideways scrolling');
  await p.evaluate(() => Object.assign(window.__DB.ar_pc[0], { mode: 'automatic', auto: true, waiting: 2, next_retry_at: new Date(Date.now() + 95000).toISOString(), pc_at: new Date(Date.now() + 3000).toISOString() }));
  await reload();
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/phone-pc-controls.png', clip: { x: 0, y: 0, width: 390, height: 420 } });
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); srv.kill();
})();
