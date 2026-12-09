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
  await p.evaluate(() => { location.hash = '#wanted'; }); await p.waitForSelector('#unsubSec .tr');
  ok(await p.locator('#unsubSec .tr').count() === 3, 'Wanted lists the 3 picks, not submitted yet');
  const first = p.locator('#unsubSec .tr').first();
  ok((await first.locator('.tt .mix').textContent()).includes('Mix') && (await first.locator('.art').textContent()).length > 0, 'shows the exact mix, artists underneath');
  ok(await first.locator('a', { hasText: /Buy/ }).count() === 0 && await first.locator('[data-act=play]').count() === 0, 'no Buy link and no play button (Bill, 7 Dec)');
  ok((await first.locator('a.ph').getAttribute('href')).startsWith('audition.html?track='), 'headphones reopen it in Audition to reconsider');
  ok((await p.textContent('#unsubSec .shrow')).includes('3 tracks') && (await p.textContent('#audSec .wctl2 [data-act=send]')).trim() === 'SAVE CSV'
     && (await p.textContent('#mword')) === 'CSV', 'by the Audition heading: CSV and Save CSV; the count on Not submitted (Bill, 9 Dec)');
  await first.locator('[data-act=got]').click(); await p.waitForTimeout(150);
  ok(await p.locator('#unsubSec .tr').count() === 2, 'Got it takes it off the list');
  ok(await p.evaluate(() => window.__DB.ar_reviews.filter(r => r.acquired_at).length === 1), 'acquired saved to the database (persists)');
  await p.screenshot({ path: require('os').tmpdir() + '/arrivals-wanted-web.png' });
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=send]')]);
  const lines = fs.readFileSync(await dl.path(), 'utf8').replace(/^\ufeff/, '').trim().split(/\r\n/);
  ok(lines[0].split(',').length === 21 && lines.length === 3, 'Send: CSV keeps the 21-column format, 2 rows still wanted');
  ok(lines.filter(l => l.includes(',want,')).length === 2, 'status column says want');
  // a linked Tower Control PC: its status per Want as an icon, Submitted above Not submitted (dashboard, 8 Dec 2026)
  await p.evaluate(() => { const rs = [...AR.st.reviews.values()].filter(r => r.verdict === 'want' && !r.acquired_at);
    rs[0].pc_status = 'downloading'; rs[0].pc_status_at = new Date().toISOString(); location.hash = '#edit'; });
  await p.evaluate(() => { location.hash = ''; }); await p.waitForSelector('#subSec');
  ok(await p.locator('#subSec .tr[data-k=downloading] .sti.c-ok').count() === 1, 'PC linked: a downloading track shows the green download icon in Submitted');
  await p.evaluate(() => { const r = [...AR.st.reviews.values()].find(r => r.pc_status === 'downloading'); r.pc_status = 'failed'; r.pc_label = 'Failed'; location.hash = '#edit'; });
  await p.evaluate(() => { location.hash = ''; }); await p.waitForSelector('#subSec');
  ok(await p.locator('#subSec .tr[data-k=failed] .sti.c-mut').getAttribute('title') === 'Waiting' && await p.locator('#subSec .c-bad').count() === 0,
     'a failed send on the PC shows the grey Waiting clock, not a red Failed (Bill, 9 Dec)');
  await p.evaluate(() => { const r = [...AR.st.reviews.values()].find(r => r.pc_status === 'failed'); r.pc_status = 'downloading'; r.pc_label = ''; location.hash = '#edit'; });
  await p.evaluate(() => { location.hash = ''; }); await p.waitForSelector('#subSec');
  ok(await p.locator('#unsubSec .tr').count() === 1 && await p.locator('[data-act=got]').count() === 0, 'the rest wait in Not submitted; no Got it when the PC gets them');
  const order = await p.evaluate(() => [...document.querySelectorAll('main section')].map(x => x.id).join(','));
  ok(order === 'audSec,subSec,unsubSec', 'order: Audition, Submitted, Not submitted (the Wanted box is gone)');
  ok((await p.textContent('#mword')) === 'Automatic' && await p.locator('#audSec [data-act=send]').count() === 0, 'PC linked: Automatic by the Audition heading, no Save CSV');
  await p.click('[data-act=dmenu]');
  ok(await p.isVisible('#dmenu') && (await p.textContent('#dmenu')).includes('Your Tower Control PC'), 'the pencil shows how tracks are submitted');
  ok(await p.locator('.acard .aph').count() >= 1 && await p.locator('.acard .ai, .acard .aa').count() === 0, 'chart cards: headphones button on the right, no arrow');
  await p.setViewportSize({ width: 390, height: 844 });
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'phone width: no sideways scrolling');
  await p.screenshot({ path: require('os').tmpdir() + '/arrivals-dashboard-phone.png', fullPage: true });
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); srv.kill();
})();
