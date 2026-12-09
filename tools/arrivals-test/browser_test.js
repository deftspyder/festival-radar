// Browser checks for the Arrivals beta pages with synthetic data and a fake Supabase (fake-supabase.js): no network,
// no live project. The database rules themselves are tested in supabase/tests. Run: node tools/arrivals-test/browser_test.js
const { chromium } = require('playwright');
function wav(secs = 20, rate = 8000) {          // a quiet test tone standing in for a Beatport preview
  const n = secs * rate, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(3000 * Math.sin(i / 8)), 44 + i * 2);
  return b;
}
const fs = require('fs');
(async () => {
  const srv = require('child_process').spawn('python3', ['-m', 'http.server', '8811', '-d', require('path').resolve(__dirname, '../..')], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, acceptDownloads: true });
  const fake = fs.readFileSync(__dirname + '/fake-supabase.js', 'utf8'), tone = wav();
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: fake }));
  await ctx.route('https://geo-samples.beatport.com/**', r => r.fulfill({ contentType: 'audio/wav', body: tone }));
  await ctx.route(/fonts\.(googleapis|gstatic)/, r => r.fulfill({ body: '' }));
  await ctx.route(/accounts\.google\.com/, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
  const errs = [];
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const ok = (c, msg) => { if (!c) { console.log('FAILED: ' + msg); process.exitCode = 1; } else console.log('ok  ' + msg); };

  // Home (dashboard, 8 Dec 2026): a card per chart with its count on the same line, then Wanted
  await p.goto('http://127.0.0.1:8811/arrivals/');
  await p.waitForSelector('.acard');
  ok((await p.textContent('.acard.all .an')).trim() === '8', 'home: 8 tracks to review from the followed Top 100');
  ok((await p.locator('.acard .anm').allInnerTexts()).join('|') === 'All Charts|Top 100 (all genres)', 'home lists All Charts, then each followed chart');
  ok((await p.getAttribute('.acard >> nth=1', 'href')) === 'audition.html?chart=top-100', 'tapping a chart reviews just that chart');
  ok(await p.locator('#audSec .linkish', { hasText: 'Open' }).count() === 0 && await p.locator('text=START REVIEWING').count() === 0, 'no Open links or Start reviewing button');
  ok(await p.locator('#audSec .wctl2').count() === 1 && await p.locator('#unsubSec').count() === 1, 'Wanted is on the same page');
  await p.screenshot({ path: require('os').tmpdir() + '/arrivals-1-home.png' });
  await p.goto('http://127.0.0.1:8811/arrivals/#all');
  await p.waitForSelector('.trk');
  ok(await p.locator('.trk').count() === 8, 'All charts lists the 8 tracks not yet rated');
  await p.click('.trk >> nth=0 >> [data-act=want]');
  ok(await p.locator('.trk').count() === 7, 'Want takes a track off the list');
  await p.click('.trk >> nth=0 >> [data-act=pass]');
  ok(await p.locator('.trk').count() === 6, 'Pass takes a track off the list');
  ok(!(await p.locator('.trk >> nth=0 >> a', { hasText: 'Buy' }).count()), 'no Buy link on the lists');
  await p.click('.trk >> nth=0 >> [data-act=play]');
  await p.waitForTimeout(500);
  ok(await p.evaluate(() => !document.getElementById('player').paused), 'the preview plays from Beatport\'s URL');
  await p.click('.trk >> nth=0 >> [data-act=play]');
  // one chart: Not yet rated / All, and its CSV
  await p.goto('http://127.0.0.1:8811/arrivals/#chart=top-100');
  await p.waitForSelector('[data-mode=all]');
  await p.click('[data-mode=all]');
  ok(await p.locator('.trk').count() === 8, 'a chart\'s All shows every position');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=csv]')]);
  const csv = fs.readFileSync(await dl.path(), 'utf8');
  ok(csv.startsWith('\ufeffchart_name,position') && csv.trim().split('\n').length === 9, 'chart CSV made in the browser (header + 8 positions)');
  ok(!/owned|C:\\|Dropbox/i.test(csv), 'CSV has no Owned or file columns');
  // Wanted: a checkout, Send = CSV
  await p.goto('http://127.0.0.1:8811/arrivals/#wanted');
  await p.waitForSelector('#unsubSec .tr');
  ok(await p.locator('#unsubSec .tr').count() === 1, 'Wanted shows the one Want');
  const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=send]')]);
  ok(fs.readFileSync(await dl2.path(), 'utf8').includes(',want,https://www.beatport.com/'), 'Send: Wanted CSV carries status and the Beatport link');
  {                                // the Wanted CSV, parsed back: exact fields for each wanted track
    const text = fs.readFileSync(await dl2.path(), 'utf8').replace(/^\ufeff/, '');
    const rows = [], re = /("(?:[^"]|"")*"|[^,\r\n]*)(,|\r?\n|$)/g; let row = [], m;
    while ((m = re.exec(text)) && m[0] !== '') { row.push(m[1].startsWith('"') ? m[1].slice(1, -1).replace(/""/g, '"') : m[1]); if (m[2] !== ',') { rows.push(row); row = []; } }
    const [head, ...body] = rows, rec = Object.fromEntries(head.map((h, i) => [h, body[0][i]]));
    const want = await p.evaluate(() => AR.wanted()[0]);
    ok(body.length === 1, 'Wanted CSV has one row per Want');
    for (const [col, key] of [['artists', 'artists'], ['title', 'title'], ['mix', 'mix'], ['isrc', 'isrc'], ['track_id', 'id'], ['url', 'url']])
      ok(rec[col] === String(want[key]), `Wanted CSV ${col} is exact: ${rec[col]}`);
    ok(rec.url.startsWith('https://www.beatport.com/track/') && rec.url.endsWith('/' + rec.track_id), 'purchase URL is the Beatport page of that track ID');
    await p.evaluate(() => AR.setReview(900001, 'want', 'top-100'));
    const [dl3] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => AR.csv(AR.wanted(), 'wanted'))]);
    const t3 = fs.readFileSync(await dl3.path(), 'utf8');
    await p.evaluate(() => AR.setReview(900001, null, 'top-100'));
    ok(t3.includes(',"Test Artist 1, MC ""Quote"" Tester",Synthetic 1,Extended Mix,') && t3.includes(',ZZTST2600001'), 'names with commas and quotes are quoted correctly');
  }
  ok((await p.getAttribute('.tr a.ph', 'href')).startsWith('audition.html?track='), 'the headphones reopen the track in Audition');
  ok(!(await p.locator('.tr a', { hasText: /Buy|Beatport/ }).count()), 'no Beatport link on Wanted');
  await p.screenshot({ path: require('os').tmpdir() + '/arrivals-2-wanted.png' });
  // Edit charts: follow Tech House, rows stay in place
  await p.goto('http://127.0.0.1:8811/arrivals/#edit');
  await p.waitForSelector('[data-act=fol][data-slug=tech-house]');
  await p.click('[data-act=fol][data-slug=tech-house]');
  await p.waitForTimeout(200);
  ok(await p.evaluate(() => AR.st.subs.includes('tech-house')), 'following Tech House');
  ok((await p.getAttribute('[data-act=fol][data-slug=tech-house]', 'aria-pressed')) === 'true', 'its button now says Following');
  await p.evaluate(() => { location.hash = ''; });
  await p.waitForSelector('.acard');
  ok((await p.textContent('.acard.all .an')).trim() === '10', 'its tracks join review, each track once (10)');
  await p.evaluate(() => { location.hash = '#chart=tech-house'; });
  await p.waitForSelector('[data-mode=all]'); await p.click('[data-mode=all]');
  ok(await p.locator('.trk').count() === 8, 'a followed chart shows its positions');
  await p.screenshot({ path: require('os').tmpdir() + '/arrivals-3-chart.png' });
  const reviews = await p.evaluate(() => window.__DB.ar_reviews.map(r => r.verdict + ':' + r.user_id).join(','));
  ok(/^want:2222.*,pass:2222/.test(reviews), 'picks are saved against the member\'s own user id');

  // Audition
  await p.goto('http://127.0.0.1:8811/arrivals/audition.html');
  await p.waitForSelector('.title');
  ok((await p.textContent('#remain')) === '8', 'Audition opens the To review queue (fresh test data: 8), 8 left beside the headphones');
  await p.screenshot({ path: require('os').tmpdir() + '/arrivals-4-audition.png' });
  await p.click('#play'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => [...document.querySelectorAll('audio')].some(a => !a.paused)), 'Audition plays the Beatport preview');
  const t1 = await p.textContent('.title');
  await p.click('#decide [data-v=want]'); await p.waitForTimeout(900);
  ok((await p.textContent('#remain')) === '7' && (await p.textContent('.title')) !== t1, 'Want in Audition moves to the next track');
  await p.click('#undo'); await p.waitForTimeout(300);
  ok((await p.textContent('#remain')) === '8', 'Undo puts it back');
  await p.click('#mode'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => (window.__DB.ar_prefs[0] || {}).prefs?.aud_loop === true), 'the AUTO / LOOP / OFF button saves to the member\'s preferences');
  await p.click('#gear');
  ok(await p.locator('[data-k=aud_loop], [data-k=aud_clip], [data-k=aud_start]').count() === 0, 'the settings sheet keeps only the per-device rows');
  ok(!/maybe/i.test(await p.textContent('body')) && !(await p.$('[data-v=maybe]')), 'no Maybe anywhere in Audition');
  ok(!(await p.content()).includes('Your file') && !(await p.content()).includes('aud_source'), 'no own-file playback option');

  // gates
  const w = await ctx.newPage();
  await w.addInitScript(() => { window.__DB = undefined; window.__presetMe = { allowed: false, invited: true, sharing_on: false, admin: false, max_charts: 10 }; });
  await ctx.route('**/arrivals/data.js', async r => { const resp = await r.fetch(); let body = await resp.text(); body = body.replace('(function () {', '(function () { if (window.__presetMe && window.__DB) window.__DB.me = window.__presetMe;'); r.fulfill({ response: resp, body }); });
  await w.goto('http://127.0.0.1:8811/arrivals/');
  await w.waitForSelector('.gate');
  ok((await w.textContent('.gate h2')) === 'Not open yet', 'invited member while sharing is off: "Not open yet", no data');
  ok(await w.evaluate(() => !window.__DB.calls.some(c => c[0] === 'select')), 'and no data is even requested');
  await w.screenshot({ path: require('os').tmpdir() + '/arrivals-5-waiting.png' });

  // People list on Research: both switches, Arrivals switch calls ar_set_access
  await ctx.unroute('**/arrivals/data.js');
  const r = await ctx.newPage();
  await r.addInitScript(() => { window.__DB = undefined; setTimeout(() => {}, 0); });
  await r.addInitScript(() => { Object.defineProperty(window, '__adminPreset', { value: true }); });
  await ctx.route('https://cdn.jsdelivr.net/**', rt => rt.fulfill({ contentType: 'text/javascript', body: fake.replace('me: { allowed: true, admin: false', 'me: { allowed: true, admin: true') }));
  r.on('pageerror', e => errs.push('research: ' + e.message));
  await r.goto('http://127.0.0.1:8811/research.html');
  await r.waitForTimeout(1200);
  await r.evaluate(() => document.getElementById('peopleBtn').click());
  await r.waitForSelector('[data-app=ar]');
  ok(await r.locator('[data-app=ar]').count() === 2 && await r.locator('[data-app=tc]').count() === 2, 'People list: a Research and an Arrivals switch per member (admins: Always)');
  await r.click('[data-app=ar][data-uid="3"]'); await r.waitForTimeout(200);
  ok(await r.evaluate(() => window.__DB.calls.some(c => c[1] === 'ar_set_access' && c[2].includes('"p_on":true'))), 'Arrivals switch calls ar_set_access');
  ok(await r.evaluate(() => window.__DB.members.find(m => m.id === '3').access === true), 'Research access left as it was');
  await r.screenshot({ path: require('os').tmpdir() + '/arrivals-6-people.png' });
  console.log(errs.length ? 'page errors: ' + errs.join(' | ') : 'no page errors');
  await b.close(); srv.kill();
})();
