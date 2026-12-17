// Browser check for the beta's Edit charts (redesign, Bill 7 Dec 2026): first-visit call to action, groups, + HYPE add-on.
// Run: node tools/arrivals-test/edit_charts_test.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const root = path.resolve(__dirname, '../..');
  const srv = require('child_process').spawn('python3', ['-m', 'http.server', '8813', '-d', root], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, acceptDownloads: true });
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(__dirname + '/fake-supabase.js', 'utf8') }));
  await ctx.route(/beatport|google\.com/, r => r.fulfill({ body: '' }));
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const ok = (c, m) => console.log((c ? 'ok  ' : (process.exitCode = 1, 'FAILED: ')) + m);
  const lines = async dl => fs.readFileSync(await dl.path(), 'utf8').trim().split('\n').length - 1;
  // Edit charts (redesign, Bill 7 Dec 2026): first visit shows the call to action; + HYPE is an add-on to its genre
  await p.goto('http://127.0.0.1:8813/arrivals/'); await p.waitForSelector('.acard');
  await p.evaluate(async () => { await AR.follow('top-100', false); location.hash = '#x'; location.hash = ''; });
  await p.waitForSelector('.lead');
  ok((await p.textContent('.lead h1')).includes('Pick the charts'), 'nothing followed: call to action and the full list');
  ok(await p.locator('.er .nm', { hasText: 'Tech House (Hype)' }).count() === 0, 'Hype is never its own row');
  ok((await p.locator('.ec h2').allInnerTexts()).map(s => s.toUpperCase()).join('|') === 'ALL GENRES|HOUSE|TECHNO', 'charts grouped: ' + (await p.locator('.ec h2').allInnerTexts()).join('|'));
  await p.click('[data-act=hype][data-slug=tech-house]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => AR.st.subs.includes('tech-house') && AR.st.subs.includes('tech-house-hype')), '+ HYPE follows the genre and its Hype chart');
  await p.evaluate(() => { location.hash = ''; }); await p.waitForSelector('.acard');
  ok((await p.$$eval('.acard .anm', els => els.map(e => e.firstChild.textContent))).join('|') === 'All Charts|Tech House + Hype', 'home: one Tech House card, + Hype in its name');
  await p.screenshot({ path: require('os').tmpdir() + '/arrivals-home-hype.png' });
  await p.evaluate(() => { location.hash = '#edit'; }); await p.waitForSelector('[data-act=fol]');
  await p.click('[data-act=fol][data-slug=top-100]'); await p.waitForTimeout(200);
  ok((await p.locator('.ec h2').first().textContent()).toUpperCase() === 'FOLLOWING' && (await p.locator('.er .nm').first().textContent()) === 'Tech House', 'a new follow stays where it is while you tap');
  await p.click('[data-act=fol][data-slug=tech-house]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !AR.st.subs.includes('tech-house') && !AR.st.subs.includes('tech-house-hype')), 'Following off drops its Hype too');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); srv.kill();
})();
