// Audition's end-of-list message: skipped tracks, all done; an old Maybe is back in To review. Run: node tools/arrivals-test/audition_done_test.js
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const root = require('path').resolve(__dirname, '../..');
  const srv = require('child_process').spawn('python3', ['-m', 'http.server', '8812', '-d', root], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 2 });
  const fake = fs.readFileSync(root + '/tools/arrivals-test/fake-supabase.js', 'utf8');
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: fake }));
  await ctx.route(/beatport|fonts\.|google/, r => r.fulfill({ body: '' }));
  const errs = [];
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  const ok = (c, m) => console.log((c ? 'ok  ' : (process.exitCode = 1, 'FAILED: ')) + m);
  const txt = () => p.textContent('#card');
  await p.goto('http://127.0.0.1:8812/arrivals/audition.html'); await p.waitForTimeout(1500);
  const n = await p.evaluate(() => queue.length);
  // 1: skip everything with Next -> End of the list, accurate count
  for (let i = 0; i < n; i++) { await p.click('#next'); await p.waitForTimeout(80); }
  ok((await txt()).includes(`${n} tracks you skipped are still to review`), 'skipping to the end says how many are left: ' + (await txt()).slice(0, 90));
  await p.click('#again'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => idx === 0 && !!row()), 'Go through them again starts at the first track');
  // 2: Pass everything -> caught up
  for (let i = 0; i < n; i++) { await p.evaluate(() => decide('pass')); await p.waitForTimeout(800); }
  ok((await txt()).includes("You're all caught up") && (await txt()).includes('every track'), 'all decided: caught up');
  ok(await p.getAttribute('.done a.go', 'href') === './', 'Return to Arrivals goes back to Arrivals');
  await p.waitForTimeout(6500); await p.screenshot({ path: require('os').tmpdir() + '/done-all.png' });
  // 4: an old Maybe (removed 7 Dec 2026) counts as not marked: the track is back in To review, no Maybe shown
  const q = await ctx.newPage(); q.on('pageerror', e => errs.push(e.message));
  await q.addInitScript(() => { window.__REVIEWS = [{ track_id: 900001, verdict: 'maybe', chart: 'top-100' }, { track_id: 900002, verdict: 'pass', chart: 'top-100' }]; });
  await q.goto('http://127.0.0.1:8812/arrivals/audition.html'); await q.waitForTimeout(1500);
  const ids = await q.evaluate(() => queue.map(r => r.track_id));
  ok(ids.includes(900001) && !ids.includes(900002) && ids.length === n - 1, 'old Maybe back in To review, Pass still hidden: ' + ids.join(','));
  ok(!/maybe/i.test(await q.textContent('body')), 'no Maybe shown');
  await q.goto('http://127.0.0.1:8812/arrivals/'); await q.waitForTimeout(1500);
  ok(!/maybe/i.test(await q.textContent('body')) && !(await q.$('[data-act=maybe]')), 'no Maybe on the Arrivals lists');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); srv.kill();
})();
