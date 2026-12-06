// One Export CSV button at the top opens a popup with two choices: Wanted, Followed charts.
// Run: node tools/arrivals-test/export_buttons_test.js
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
  await p.goto('http://127.0.0.1:8813/arrivals/'); await p.waitForSelector('.trk');
  ok(await p.locator('main [data-act=csv]').count() === 0, 'no export buttons inside the tabs any more');
  ok(await p.isVisible('#expBtn'), 'Export CSV button at the top');
  await p.click('#expBtn');
  ok(await p.isVisible('#exp'), 'it opens a popup');
  ok(await p.locator('#exp [data-exp] svg').count() === 2 && await p.locator('[data-exp=review]').count() === 0, 'two options (no To review), each with the export icon');
  ok((await p.textContent('#expWanted')) === '(0 tracks)' && (await p.textContent('#expCharts')) === '(1 chart, 8 tracks)' && await p.isDisabled('[data-exp=wanted]'), 'counts shown; Wanted greyed while empty');
  await p.screenshot({ path: require('os').tmpdir() + '/arrivals-export-popup.png' });
  await p.click('#expClose');
  for (let i = 0; i < 8; i++) { await p.click('.trk >> nth=0 >> [data-act=' + (i < 3 ? 'want' : 'pass') + ']'); await p.waitForTimeout(150); }
  await p.click('#expBtn');
  ok((await p.textContent('#expWanted')) === '(3 tracks)', 'after picks: Wanted (3 tracks)');
  let [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-exp=wanted]')]);
  ok(dl.suggestedFilename().startsWith('arrivals-wanted-') && await lines(dl) === 3, 'Wanted downloads 3 rows and closes the popup' + (await p.isVisible('#exp') ? ' (still open!)' : ''));
  await p.click('#expBtn');
  [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-exp=charts]')]);
  ok(dl.suggestedFilename().startsWith('arrivals-followed-charts-') && await lines(dl) === 8, 'Followed charts downloads every followed chart position (8)');
  await p.click('#expBtn'); await p.click('#expClose');
  ok(!(await p.isVisible('#exp')), 'Cancel closes the popup');
  await p.screenshot({ path: require('os').tmpdir() + '/arrivals-export-top.png' });
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); srv.kill();
})();
