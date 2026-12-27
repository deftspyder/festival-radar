// Reviewed music (arrivals/#reviewed; Bill, 26 Dec 2026): by chart or date, Send to Mornye / CSV / text, Automatic,
// what was sent, set tags and energy from the PC. All songs are made up.
// Run: node tools/arrivals-test/reviewed_test.js   (SHOTS=<folder> for screenshots)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const root = path.resolve(__dirname, '../..'), shots = process.env.SHOTS, U = 'http://127.0.0.1:8823/arrivals/?from=tower#reviewed';
  const srv = require('child_process').spawn('python3', ['-m', 'http.server', '8823', '-d', root], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), errs = [], ok = (c, m) => console.log((c ? 'ok  ' : (process.exitCode = 1, 'FAILED: ')) + m);
  async function open(w, pc, reviews) {
    const ctx = await b.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 2, acceptDownloads: true });
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(__dirname + '/fake-supabase.js', 'utf8') + `
      ;(() => { const D = window.__DB, ME = '22222222-2222-2222-2222-222222222222'; ${pc ? `D.ar_pc.push(Object.assign({ user_id: ME }, ${JSON.stringify(pc)}));` : ''}
        D.ar_tracks[1].title = 'A very long song title that keeps going and going'; D.ar_tracks[1].artists = 'Several Artists, With Long Names, On One Track'; D.ar_tracks[2].camelot = '10B'; D.ar_tracks[3].camelot = null; D.ar_tracks[3].bpm = null; })();` }));
    await ctx.route(/beatport|fonts\.|google/, r => r.fulfill({ body: '' }));
    await ctx.addInitScript(r => { window.__REVIEWS = r; }, reviews);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    p.txt = async s => (await p.locator(s).allTextContents()).map(x => x.replace(/\s+/g, ' ').trim());
    p.db = () => p.evaluate(() => window.__DB.ar_reviews.map(r => [r.track_id, r.verdict, Object.keys(r.sent || {}).join('+')]));
    await p.goto(U); await p.waitForSelector('.rm, .empty, .acard'); return p;
  }
  const at = (d, h) => new Date(2026, 11, d, h).toISOString(), now = new Date().toISOString();
  const R = [{ track_id: 900001, verdict: 'want', chart: 'top-100', decided_at: at(26, 9) }, { track_id: 900002, verdict: 'want', chart: 'top-100', decided_at: at(24, 23) },
    { track_id: 900005, verdict: 'want', chart: 'tech-house-hype', decided_at: at(26, 10), pc_status: 'completed', pc_status_at: at(26, 11) }, { track_id: 900006, verdict: 'want', chart: 'tech-house', decided_at: at(24, 1), pc_status: 'failed', pc_status_at: at(24, 2) },
    { track_id: 900003, verdict: 'pass', chart: 'top-100', decided_at: now }, { track_id: 900004, verdict: 'want', chart: 'tech-house', decided_at: at(24, 3) }];
  const PC = { auto: false, mode: 'manual', waiting: 4, pc_at: now, used: { _at: now, 900001: { in: ['2026-12-20 Rooftop'], e: 7 }, 900002: { in: ['A', 'B'] }, 900004: { was: ['Warm Up'], e: 5 } } };

  // ---- a linked PC, Automatic off
  for (const w of [360, 390, 412, 1280]) {
    const p = await open(w, PC, R);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ': no sideways scrolling');
    const box = await p.evaluate(() => { const o = document.querySelector('.rm').getBoundingClientRect(), I = [...document.querySelectorAll('.rm button, .rm em, .rm i.age, .rm h2')].map(e => e.getBoundingClientRect()), T = [...document.querySelectorAll('.rmtop button')].map(e => e.getBoundingClientRect());
      return { inside: I.every(r => r.right <= o.right - 10 && r.left >= o.left + 10), apart: T.every((r, i) => !i || r.left >= T[i - 1].right + 4), line: new Set(T.map(r => r.top)).size === 1, edge: new Set([...document.querySelectorAll('.go2, i.age')].map(e => Math.round(e.getBoundingClientRect().right))).size === 1, rows: [...document.querySelectorAll('.rm li')].map(e => Math.round(e.getBoundingClientRect().height)) }; });
    ok(box.inside && box.apart && box.line && box.edge, w + ': one line at the top, nothing over the edge, right sides line up ' + JSON.stringify(box));
    ok(Math.max(...box.rows) - Math.min(...box.rows) <= 1 && box.rows[0] < 60, w + ': every song is two lines');
    if (shots) await p.screenshot({ path: `${shots}/reviewed-${w}.png` });
    await p.context().close();
  }
  let p = await open(390, PC, R);
  ok((await p.txt('.day h2')).join() === 'Top 100 (all genres),Tech House', 'opens by chart; Hype counts with its genre: ' + await p.txt('.day h2'));
  ok((await p.txt('.go2')).join() === 'Send 4,Send 2,Send 2', 'the buttons carry how many Mornye lacks (a failed one counts): ' + await p.txt('.go2'));
  ok((await p.txt('.day p')).join('|') === '2 songs|3 songsMornye 1/3', 'counts and marks: ' + await p.txt('.day p'));
  ok((await p.txt('.rm em')).sort().join() === 'In 2 sets,In Rooftop,Not used,Not used,Was in Warm Up', 'set tags: ' + await p.txt('.rm em'));
  ok((await p.txt('.en')).filter(Boolean).sort().join() === 'Energy 5,Energy 7', 'energy where the PC has it');
  ok(await p.locator('li[data-id="900001"] .key').evaluate(e => getComputedStyle(e).backgroundColor) === 'rgb(242, 171, 228)' && await p.locator('li[data-id="900003"]').count() === 0, 'key in its Camelot color; a passed song is not on the list');
  await p.click('[data-by=date]'); ok((await p.txt('.day h2')).join() === '12/26/26,12/24/26' && await p.evaluate(() => document.activeElement.dataset.by) === 'date', 'by date, newest first: ' + await p.txt('.day h2')); await p.click('[data-by=chart]');
  await p.click('.day .go2 >> nth=1'); await p.waitForSelector('.go2.ok');
  ok((await p.txt('.go2')).join() === 'Send 2,Send 2,Sent' && /2 songs sent to Mornye/.test((await p.txt('.toast')).join()), 'one group: Sent on its button, a message, the total goes down');
  ok((await p.db()).filter(r => r[2] === 'mornye').map(r => r[0]).join() === '900006,900004' , 'only that group is asked for: ' + JSON.stringify(await p.db()));
  await p.waitForTimeout(1700); ok((await p.txt('.go2')).join() === 'Send 2,Send 2,Send 0', 'then its button says Send 0');
  await p.evaluate(() => { const r = window.__DB.ar_reviews.find(x => x.track_id === 900004); r.pc_status = 'failed'; r.pc_status_at = new Date(Date.now() + 1000).toISOString(); });
  await p.waitForFunction(() => document.querySelectorAll('.go2')[2].textContent === 'Send 1', null, { timeout: 8000 }); ok(true, 'one that failed afterwards can be sent again');
  await p.click('.day .go2 >> nth=1'); await p.waitForTimeout(1700); ok((await p.txt('.go2'))[2] === 'Send 0', 'sent again');
  for (const k of ['failed', 'held']) {
    await p.evaluate(k => { const r = window.__DB.ar_reviews.find(x => x.track_id === 900004); r.pc_status = k; r.pc_status_at = new Date(Date.now() + 60000).toISOString(); }, k);
    await p.waitForFunction(() => document.querySelectorAll('.go2')[2].textContent === 'Send 1', null, { timeout: 8000 }); ok(true, k + ' after the second press: the page notices by itself');
    await p.evaluate(() => { const r = window.__DB.ar_reviews.find(x => x.track_id === 900004); r.pc_status_at = new Date(Date.now() - 60000).toISOString(); });
    await p.waitForFunction(() => document.querySelectorAll('.go2')[2].textContent === 'Send 0', null, { timeout: 8000 });
  }
  await p.evaluate(() => { const r = window.__DB.ar_reviews.find(x => x.track_id === 900004); r.pc_status_at = new Date(Date.now() + 1).toISOString(); }); await p.waitForFunction(() => document.querySelectorAll('.go2')[2].textContent === 'Send 1', null, { timeout: 8000 });
  await p.evaluate(() => { window.__N = window.__DB.calls.length; const s = document.querySelector('.rmtop .go2'); s.click(); s.click(); }); await p.waitForTimeout(1800);
  const upd = await p.evaluate(() => window.__DB.calls.slice(window.__N).filter(c => c[0] === 'update' && c[1] === 'ar_reviews').map(c => c[2]));
  ok((await p.txt('.go2')).join() === 'Send 0,Send 0,Send 0' && upd.length === 1, 'Send all, pressed twice fast: sent once, every button at zero: ' + await p.txt('.go2') + ' ' + upd);
  await p.click('.rmtop .go2'); ok(/Nothing left to send/.test((await p.txt('.toast')).join()), 'nothing left: says so');
  await p.click('[data-rm=auto]'); await p.waitForTimeout(100); ok(await p.evaluate(() => window.__DB.ar_pc[0].want_auto) === true && await p.getAttribute('[data-rm=auto]', 'aria-checked') === 'true', 'Automatic on: asked of the PC, the same switch as Auto on Arrivals');
  // ---- files
  await p.click('[data-rm=to]'); ok((await p.txt('.rmsheet button')).join('|') === 'CSV file|Text file|Mornye|BeatportNot ready yet|Cancel' && await p.locator('[data-to=beatport]').isDisabled(), 'Send to: ' + await p.txt('.rmsheet button'));
  if (shots) await p.screenshot({ path: `${shots}/reviewed-sheet.png` });
  await p.keyboard.press('Escape'); ok(await p.locator('.rmsheet').count() === 0, 'Escape closes it');
  await p.click('[data-rm=to]'); await p.click('[data-to=text]'); ok(await p.locator('[data-rm=auto]').count() === 0 && (await p.txt('.go2')).join() === 'Send 0,Send,Send' && await p.evaluate(() => window.__DB.ar_pc[0].want_auto) === true, 'Text file: no Automatic here, and the PC keeps its own setting');
  let [d] = await Promise.all([p.waitForEvent('download'), p.click('.day .go2 >> nth=0')]);
  ok(/\.txt$/.test(d.suggestedFilename()) && fs.readFileSync(await d.path(), 'utf8') === 'Test Artist 1, MC "Quote" Tester - Synthetic 1 (Extended Mix)\r\nSeveral Artists, With Long Names, On One Track - A very long song title that keeps going and going (Original Mix)\r\n', 'a text file with one song per line');
  ok((await p.db())[0][2] === 'mornye+text', 'both places are remembered');
  await p.reload(); await p.waitForSelector('.rm'); ok(/Text file/.test((await p.txt('.to')).join()), 'the choice is still there after a reload');
  // ---- a lost connection
  await p.evaluate(() => { const f = AR.sb.from; AR.sb.from = t => t === 'ar_reviews' ? { update: () => ({ in: async () => ({ error: { message: 'offline' } }) }) } : f(t); });
  await p.click('.day .go2 >> nth=1'); await p.waitForTimeout(200); ok(/Couldn't send/.test((await p.txt('.toast')).join()) && await p.locator('.go2.ok').count() === 0, 'no connection: says so, never Sent'); await p.context().close();
  // ---- a new pick of a song that was sent before starts fresh
  p = await open(390, PC, [{ track_id: 900001, verdict: 'want', chart: 'top-100', decided_at: now, sent: { mornye: now } }]);
  await p.evaluate(async () => { await AR.setReview(900001, 'pass', 'top-100'); await AR.setReview(900001, 'want', 'top-100'); location.hash = ''; location.hash = 'reviewed'; }); await p.waitForTimeout(200);
  ok((await p.txt('.go2'))[0] === 'Send 1', 'Pass, then Want again: it can be sent again'); await p.context().close();
  // ---- nobody's PC
  p = await open(390, null, R.map(r => Object.assign({}, r, { pc_status: null, pc_status_at: null })));
  ok(/CSV file/.test((await p.txt('.to')).join()) && await p.locator('[data-rm=auto], .rm em, .en').count() === 0 && (await p.txt('.go2'))[0] === 'Send 5', 'no PC: CSV, no Automatic, no claims about sets');
  [d] = await Promise.all([p.waitForEvent('download'), p.click('.rmtop .go2')]); ok(fs.readFileSync(await d.path(), 'utf8').trim().split('\r\n').length === 6, 'Send all: a CSV of 5'); await p.waitForTimeout(1700); ok((await p.txt('.go2'))[0] === 'Send 0', 'then Send 0');
  await p.click('[data-rm=to]'); ok(await p.locator('[data-to=mornye]').isDisabled() && /Needs Tower Control on your PC/.test((await p.txt('[data-to=mornye]')).join()), 'Mornye says what it needs'); await p.click('.rmsheet .x');
  await p.click('#backBtn'); await p.waitForSelector('.acard.rvd'); ok(/Reviewed music\s*5/.test((await p.txt('.acard.rvd'))[0]), 'Back: Arrivals, with a Reviewed music row'); if (shots) await p.screenshot({ path: `${shots}/arrivals-row.png` });
  await p.click('.acard.rvd'); await p.waitForSelector('.rm'); ok(true, 'which opens the list'); await p.context().close();
  p = await open(390, null, []); ok(await p.locator('.rm').count() === 0 && /show up here/.test((await p.txt('.empty')).join()), 'nothing saved yet: says what goes here'); await p.context().close();
  ok(!errs.length, 'no page errors ' + errs.join(' | ')); await b.close(); srv.kill();
})();
