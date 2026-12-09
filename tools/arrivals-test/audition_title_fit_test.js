// Audition: long titles shrink to fit 2 whole lines, "..." only past the smallest size, tap shows the full title.
// Run: node tools/arrivals-test/audition_title_fit_test.js
const { chromium } = require('playwright'); const fs = require('fs');
const TITLES = {
  short: 'Synthetic 1',
  long: 'Take Me Out To The Place Where The Lights Never Go Down',
  huge: 'This Is A Very Very Long Test Title That Keeps Going Well Past Anything A Chart Would Normally Print For One Track Name',
};
(async () => {
  const root = require('path').resolve(__dirname, '../..');
  const srv = require('child_process').spawn('python3', ['-m', 'http.server', '8813', '-d', root], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(); const errs = [];
  const fake = fs.readFileSync(root + '/tools/arrivals-test/fake-supabase.js', 'utf8');
  const ok = (c, m) => console.log((c ? 'ok  ' : (process.exitCode = 1, 'FAILED: ')) + m);
  const shots = process.env.SHOTS;
  for (const [w, h] of [[360, 640], [390, 844], [430, 932]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: shots ? 2 : 1 });
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: fake }));
    await ctx.route(/beatport|fonts\.|google/, r => r.fulfill({ body: '' }));
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    // no audio in this test, so every card would say "Couldn't play this one."; hide that note so the space is as in real use
    await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.note{display:none!important}'; document.head.append(s); }));
    await p.goto('http://127.0.0.1:8813/arrivals/audition.html'); await p.waitForTimeout(1500);
    let shortPx = 0;
    for (const [k, t] of Object.entries(TITLES)) {
     for (const wave of [false, true]) {
      await p.evaluate(([t, wave]) => {
        const w = queue.find(r => r.waveform_url); queue[idx].waveform_url = wave && w ? w.waveform_url : null;
        queue[idx].title = t; queue[idx].artists = 'Very Long Artist Name, Another Featured Artist, A Third Collaborator, And A Remixer'; show(false);
      }, [t, wave]);
      await p.waitForTimeout(700);          // the card settles (waveform, notes), then the title refits
      const m = await p.evaluate(() => {
        const e = document.querySelector('#card .title'), cs = getComputedStyle(e), lh = parseFloat(cs.lineHeight), box = document.querySelector('#card .txt');
        const a = document.querySelector('#card .artists');
        return { px: parseFloat(cs.fontSize), lines: e.clientHeight / lh, full: e.scrollHeight <= e.clientHeight + 1,
          boxFits: box.scrollHeight <= box.clientHeight + 1 && document.querySelector('#card .mid').scrollHeight <= document.querySelector('#card .mid').clientHeight + 1, pageFits: document.scrollingElement.scrollHeight <= innerHeight + 1,
          artLines: a.clientHeight / parseFloat(getComputedStyle(a).lineHeight) };
      });
      const tag = `${w}x${h} ${k}${wave ? ' +wave' : ''}`;
      ok(Math.abs(m.lines - Math.round(m.lines)) < 0.05 && Math.round(m.lines) <= 2, `${tag}: title shows ${m.lines.toFixed(2)} whole lines (max 2) at ${m.px}px`);
      ok(m.boxFits && m.pageFits, `${tag}: text block and page fit with no cut or scroll`);
      ok(Math.round(m.artLines) <= 1, `${tag}: artists on 1 line`);
      if (k === 'short' && !wave) shortPx = m.px;
      if (k === 'short' && !(wave && h < 700)) ok(m.px >= 22, `${tag}: short title stays big (${m.px}px)`);
      if (k === 'long') ok(m.px < shortPx && (m.full || m.px === 18), `${tag}: long title shrinks to fit (dots only at the 18px minimum) (${m.px}px)`);
      if (k === 'huge') ok(m.px === 18, `${tag}: very long title stops at 18px min and gets dots (${m.px}px, complete: ${m.full})`);
      if (shots) await p.screenshot({ path: `${shots}/title-${w}-${k}${wave ? '-wave' : ''}.png` });
     }
    }
    await p.click('#card .title'); await p.waitForTimeout(100);
    const pill = await p.evaluate(() => ({ t: document.getElementById('heard').textContent, on: !document.getElementById('heard').classList.contains('hidden') }));
    ok(pill.on && pill.t.startsWith(TITLES.huge) && pill.t.includes('Another Featured Artist'), `${w}x${h}: tap shows the full title and artists`);
    if (shots && w === 390) await p.screenshot({ path: `${shots}/title-${w}-tap.png` });
    await ctx.close();
  }
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); srv.kill();
})();
