// Browser check: a chart you just followed shows a spinner until Tower Control has read it, then its songs appear
// without a reload (Bill, 17 Dec 2026). Run: node tools/arrivals-test/new_chart_test.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const root = path.resolve(__dirname, '../..');
  const srv = require('child_process').spawn('python3', ['-m', 'http.server', '8817', '-d', root], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 1 });
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(__dirname + '/fake-supabase.js', 'utf8') }));
  await ctx.route(/beatport|google\.com/, r => r.fulfill({ body: '' }));
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const ok = (c, m) => console.log((c ? 'ok  ' : (process.exitCode = 1, 'FAILED: ')) + m);
  await p.goto('http://127.0.0.1:8817/arrivals/#edit'); await p.waitForSelector('[data-act=fol][data-slug=techno]');
  await p.click('[data-act=fol][data-slug=techno]'); await p.waitForTimeout(200);
  await p.evaluate(() => { location.hash = ''; }); await p.waitForSelector('.acard');
  const card = p.locator('.acard', { hasText: 'Techno' });
  ok(await card.locator('.spin').count() === 1 && (await card.textContent()).includes("Getting this chart's songs"), 'new chart: spinner and "Getting this chart\'s songs"');
  await p.screenshot({ path: require('os').tmpdir() + '/arrivals-new-chart-waiting.png' });
  await p.evaluate(() => { location.hash = '#chart=techno'; }); await p.waitForSelector('.empty');
  ok((await p.textContent('.empty')).includes('usually within a minute'), 'chart page says it is getting the songs');
  await p.evaluate(() => { location.hash = ''; }); await p.waitForSelector('.acard');
  // Tower Control reads it: its positions arrive in Supabase
  await p.evaluate(() => { for (let i = 1; i <= 4; i++) __DB.ar_entries.push({ chart: 'techno', track_id: 900008 + i, position: i, movement: 'NEW', peak: i, first_seen: null }); });
  await p.waitForFunction(() => { const c = [...document.querySelectorAll('.acard')].find(x => x.textContent.includes('Techno')); return c && !c.querySelector('.spin'); }, null, { timeout: 8000 }).catch(() => {});
  const txt = await card.locator('.an').textContent();
  ok(await card.locator('.spin').count() === 0 && Number(txt) > 0, 'songs arrive without a reload: ' + txt.trim() + ' to review');
  await p.screenshot({ path: require('os').tmpdir() + '/arrivals-new-chart-ready.png' });
  // followed long ago and still unread: no spinner, a plain note
  await p.evaluate(() => { AR.st.subAt.set('tech-house-hype', 0); AR.st.subs.push('tech-house-hype'); location.hash = '#all'; location.hash = ''; });
  await p.waitForTimeout(200);
  const th = p.locator('.acard', { hasText: 'Tech House' });
  ok(await th.locator('.spin').count() === 0 && (await th.textContent()).includes('Hype: Not read yet') && (await th.locator('.an').textContent()).trim() !== '', 'an old unread Hype add-on: the genre count stays, "Hype: Not read yet", no spinner');
  await p.evaluate(() => { AR.st.subAt.set('tech-house-hype', Date.now()); location.hash = '#all'; location.hash = ''; });
  await p.waitForTimeout(200);
  ok(await th.locator('.an .spin').count() === 0 && (await th.textContent()).includes("Getting the Hype chart's songs"), 'a just-added Hype: count stays, small spinner note');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); srv.kill();
})();
