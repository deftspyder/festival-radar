// Export buttons say what they export; an empty To review offers the Wanted export instead of a greyed-out button.
// Run: node tools/arrivals-test/export_buttons_test.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const root = path.resolve(__dirname, '../..');
  const srv = require('child_process').spawn('python3', ['-m', 'http.server', '8813', '-d', root], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 900, height: 700 }, acceptDownloads: true });
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(__dirname + '/fake-supabase.js', 'utf8') }));
  await ctx.route(/beatport|fonts\.|google/, r => r.fulfill({ body: '' }));
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const ok = (c, m) => console.log((c ? 'ok  ' : (process.exitCode = 1, 'FAILED: ')) + m);
  await p.goto('http://127.0.0.1:8813/arrivals/'); await p.waitForSelector('.trk');
  ok(/^Export To review \(8\)$/.test(await p.textContent('[data-act=csv]')), 'To review button names what it exports');
  for (let i = 0; i < 8; i++) { await p.click('.trk >> nth=0 >> [data-act=' + (i < 3 ? 'want' : 'pass') + ']'); await p.waitForTimeout(150); }
  const btn = p.locator('[data-act=csv]');
  ok(await btn.count() === 1 && (await btn.textContent()) === 'Export Wanted (3)' && await btn.isEnabled(), 'all reviewed: the button offers Export Wanted (3)');
  const [dl] = await Promise.all([p.waitForEvent('download'), btn.click()]);
  ok(dl.suggestedFilename().startsWith('arrivals-wanted-') && fs.readFileSync(await dl.path(), 'utf8').trim().split('\n').length === 4, 'and it downloads the Wanted list (3 rows)');
  await p.screenshot({ path: require('os').tmpdir() + '/arrivals-export-empty.png' });
  await p.click('[data-tab=wanted]');
  ok((await p.textContent('[data-act=csv]')) === 'Export Wanted (3)', 'Wanted tab button says Export Wanted (3)');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); srv.kill();
})();
