// Wanted for web-only members: own list, previews, picked-on chart + exact mix, Buy links, CSV, Got it, Remove.
// Run: node tools/arrivals-test/wanted_web_test.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const root = path.resolve(__dirname, '../..');
  const srv = require('child_process').spawn('python3', ['-m', 'http.server', '8815', '-d', root], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, acceptDownloads: true });
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(__dirname + '/fake-supabase.js', 'utf8') }));
  await ctx.route(/beatport|google\.com/, r => r.fulfill({ body: '' }));
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const ok = (c, m) => console.log((c ? 'ok  ' : (process.exitCode = 1, 'FAILED: ')) + m);
  await p.goto('http://127.0.0.1:8815/arrivals/'); await p.waitForSelector('.trk');
  for (let i = 0; i < 3; i++) { await p.click('.trk >> nth=0 >> [data-act=want]'); await p.waitForTimeout(150); }
  await p.click('[data-tab=wanted]'); await p.waitForTimeout(150);
  ok(await p.locator('main .trk').count() === 3 && (await p.textContent('#nWanted')) === '3', 'Wanted lists the 3 picks');
  const first = p.locator('main .trk').first();
  ok((await first.locator('.ti span').textContent()).includes('Mix') && (await first.locator('.me').textContent()).includes('Top 100'), 'shows exact mix and the chart it was picked on');
  ok(await first.locator('[data-act=play]').count() === 1, 'preview can be played again');
  ok((await first.locator('a[title="Buy on Beatport"]').getAttribute('href')).startsWith('https://www.beatport.com/track/'), 'Buy opens the track on Beatport');
  await first.locator('[data-act=got]').click(); await p.waitForTimeout(150);
  ok((await p.textContent('#nWanted')) === '2' && await p.locator('main .trk.acq').count() === 1, 'Got it marks it acquired (count 2, dimmed)');
  ok(await p.evaluate(() => window.__DB.ar_reviews.filter(r => r.acquired_at).length === 1), 'acquired saved to the database (persists)');
  ok(await p.locator('main .trk').last().evaluate(e => e.classList.contains('acq')), 'acquired tracks move to the bottom');
  await p.screenshot({ path: require('os').tmpdir() + '/arrivals-wanted-web.png' });
  await p.click('#expBtn');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-exp=wanted]')]);
  const lines = fs.readFileSync(await dl.path(), 'utf8').replace(/^﻿/, '').trim().split(/\r\n/);
  ok(lines[0].split(',').length === 21 && lines.length === 4, 'CSV keeps the 21-column format, 3 rows');
  ok(lines.filter(l => l.includes(',acquired,')).length === 1 && lines.filter(l => l.includes(',want,')).length === 2, 'status column says acquired / want');
  await p.locator('main .trk.acq [data-act=got]').click(); await p.waitForTimeout(150);
  ok((await p.textContent('#nWanted')) === '3', 'Got it can be undone');
  await p.locator('main .trk >> nth=0 >> [data-act=clear]').click(); await p.waitForTimeout(150);
  ok(await p.locator('main .trk').count() === 2 && await p.evaluate(() => window.__DB.ar_reviews.length === 2), 'Remove takes it off Wanted');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); srv.kill();
})();
