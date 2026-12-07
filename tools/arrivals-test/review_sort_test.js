// The To review list's sort (replaces the "To review order" setting, Bill 7 Dec 2026): saved per member, Audition
// follows it. Run: node tools/arrivals-test/review_sort_test.js
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const root = require('path').resolve(__dirname, '../..');
  const srv = require('child_process').spawn('python3', ['-m', 'http.server', '8813', '-d', root], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 } });
  const fake = fs.readFileSync(root + '/tools/arrivals-test/fake-supabase.js', 'utf8');
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: fake }));
  await ctx.route(/beatport|fonts\.|google/, r => r.fulfill({ body: '' }));
  const errs = [];
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  const ok = (c, m) => console.log((c ? 'ok  ' : (process.exitCode = 1, 'FAILED: ')) + m);
  await p.goto('http://127.0.0.1:8813/arrivals/#all'); await p.waitForTimeout(1500);
  ok(await p.$('#sortSel') !== null && await p.inputValue('#sortSel') === 'newest', 'the review list (All charts) has a sort, newest first by default');
  await p.selectOption('#sortSel', 'position'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => window.__DB.ar_prefs[0]?.prefs?.arrivals_review_order === 'position'), 'the sort is saved for the member');
  const pos = await p.evaluate(() => AR.queue().map(r => r.position));
  ok(pos.every((v, i) => !i || pos[i - 1] <= v), 'list in chart position order: ' + pos.join(','));
  ok(await p.inputValue('#sortSel') === 'position', 'the choice stays selected');
  await p.evaluate(() => { window.__save = JSON.stringify(window.__DB); });
  const ids = await p.evaluate(() => AR.queue().map(r => r.track_id));
  await p.goto('http://127.0.0.1:8813/arrivals/audition.html'); await p.waitForTimeout(1500);
  // a new page load has a fresh in-memory DB: set the same pref, then check Audition's order
  await p.evaluate(async () => { await AR.setPrefs({ arrivals_review_order: 'position' }); });
  await p.reload(); await p.waitForTimeout(300);
  await p.evaluate(async () => { await AR.setPrefs({ arrivals_review_order: 'position' }); queue = (await api('/api/tower/arrivals/review')).tracks; });
  ok(JSON.stringify(await p.evaluate(() => queue.map(r => r.track_id))) === JSON.stringify(ids), 'Audition follows the same order');
  ok(!(await p.content()).includes('data-k="arrivals_review_order"'), 'not in the Audition settings sheet');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); srv.kill();
})();
