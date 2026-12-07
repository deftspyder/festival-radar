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
  await p.goto('http://127.0.0.1:8815/arrivals/#all'); await p.waitForSelector('.trk');
  for (let i = 0; i < 3; i++) { await p.click('.trk >> nth=0 >> [data-act=want]'); await p.waitForTimeout(150); }
  await p.evaluate(() => { location.hash = '#wanted'; }); await p.waitForSelector('.wrow');
  ok(await p.locator('main .wrow').count() === 3 && (await p.textContent('#nWanted')) === '3', 'Wanted lists the 3 picks (a checkout)');
  const first = p.locator('main .wrow').first();
  ok((await first.locator('.ti span').textContent()).includes('Mix') && (await first.locator('.me').textContent()).includes('Top 100'), 'shows exact mix and the chart it was picked on');
  ok(await first.locator('a', { hasText: /Buy/ }).count() === 0 && await first.locator('[data-act=play]').count() === 0, 'no Buy link and no play button (Bill, 7 Dec)');
  ok((await first.locator('a.ico').getAttribute('href')).startsWith('audition.html?track='), 'headphones reopen it in Audition to reconsider');
  ok((await p.textContent('main')).includes('3 tracks') && (await p.textContent('[data-act=send]')).trim() === 'SEND 3', 'total above the list, Send 3');
  await first.locator('[data-act=got]').click(); await p.waitForTimeout(150);
  ok((await p.textContent('#nWanted')) === '2' && await p.locator('main .wrow').count() === 2, 'Got it takes it off the list');
  ok(await p.evaluate(() => window.__DB.ar_reviews.filter(r => r.acquired_at).length === 1), 'acquired saved to the database (persists)');
  await p.screenshot({ path: require('os').tmpdir() + '/arrivals-wanted-web.png' });
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=send]')]);
  const lines = fs.readFileSync(await dl.path(), 'utf8').replace(/^\ufeff/, '').trim().split(/\r\n/);
  ok(lines[0].split(',').length === 21 && lines.length === 3, 'Send: CSV keeps the 21-column format, 2 rows still wanted');
  ok(lines.filter(l => l.includes(',want,')).length === 2, 'status column says want');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); srv.kill();
})();
