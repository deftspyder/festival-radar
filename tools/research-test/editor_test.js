// The Transition Editor (Bill, 29 Dec 2026): research-next.html as the phone app opens it for one spot of a set (tower/editor.js).
// Songs are made up (live_songs.py, see live_test.js). Run: node tools/research-test/editor_test.js <folder> [name of one test]     (SHOTS=<folder>: screenshots)
const H = require('./harness.js'), fs = require('fs'), path = require('path');
const dir = process.argv[2], only = process.argv[3], SHOTS = process.env.SHOTS;
if (!dir || !fs.existsSync(path.join(dir, 'live.json'))) { console.log('First: python tools/research-test/live_songs.py <Tower Control checkout> <folder>, then give that folder.'); process.exit(2); }
const L = JSON.parse(fs.readFileSync(path.join(dir, 'live.json'))), names = ['Groove', 'Groove', 'Peak', 'Breakdown', 'Peak', 'Fade'], bar = [240 / 124, 240 / 126], copy = x => JSON.parse(JSON.stringify(x));
const WAVE = (() => { const n = 9000, a = Buffer.alloc(n * 3); for (let i = 0; i < n; i++) { const b = i % 15 < 4; a[i * 3] = b ? 230 : 70 + i * 7 % 60; a[i * 3 + 1] = 90 + i * 13 % 90; a[i * 3 + 2] = 60 + i * 29 % 120; } return JSON.stringify({ n, rate: 30, bar1_s: 0, bar_len: 1.93, data: a.toString('base64') }); })();
// five transitions for one spot of a set; the first is approved in two types, and the set plays the second
function db0() {
  const db = H.baseDb(); db.edits = []; db.audio = {}; for (const n of fs.readdirSync(dir + '/parts')) db.audio[n] = fs.readFileSync(dir + '/parts/' + n);
  db.songs.slice(0, 2).forEach((s, k) => { Object.assign(s, { title: k ? 'Paper Lanterns' : 'Night Ferry', cam: k ? '9A' : '8A', bpm: k ? 126 : 124, duration: L.duration[k ? 'b' : 'a'], wave_path: 'w' + k });
    s.sections = names.map((label, i) => Object.assign({ i, label, bar: i * 8, bars: 8, t0: i * 8 * bar[k], t1: (i + 1) * 8 * bar[k] }, i > 4 ? {} : { loop: [i * 8, 4, i * 8 * bar[k]], bass: i !== 3 })); });
  const way = (a, b, score, more = {}) => { const o = H.option(`1-2-${a}-${b}`, 1, 2, db.codes, 1, score, more); Object.assign(o.data, { a_sec: a, b_sec: b, sa: { label: names[a], bar: a * 8 }, sb: { label: names[b], bar: b * 8 }, live: copy(L.options.blend) }, more.data || {}); return o; };
  db.options = db.options.filter(o => !(o.a === 1 && o.b === 2)).concat(way(4, 1, 94, { rating: 5 }), way(2, 1, 91), way(3, 0, 88), way(2, 0, 84), way(4, 3, 80));
  const v = way(4, 1, 94, { rating: 5 }); v.id = '1-2-4-1-v2'; v.data.fam = '1-2-4-1'; v.data.variant = { base: '1-2-4-1', mix: 'climb', n: 2, by: 'you', what: 'Filter build' }; db.options.push(v);
  db.sets = [{ id: '_shared', value: { v: 1, templates: [], mixes: [], panel: null, seen: 0 } }, { id: 'set_a', value: { items: [{ occ: 'o1', track: 1 }, { occ: 'o2', track: 2 }], joins: [{ key: 'o1>o2', from: 'o1', to: 'o2', status: 'ok', mix_id: v.id }] } }];
  return db;
}
const PAIR = '&from=tower&pair=AA2BB&set=set_a', wait = (p, f, a) => p.waitForFunction(f, a, { timeout: 8000 });
async function open(T, db, o = {}, q = PAIR) { const p = await T.phone(db, Object.assign({ w: 412, h: 846, dsf: 2 }, o)); await p.addInitScript(w => { window.__WAVES = { w0: w, w1: w }; }, WAVE); await p.open('research-next.html', q); return p; }
const at = p => p.evaluate(() => { const T = TC_TEST, d = document, c = d.querySelector('#oRow .on'), r = d.querySelector('#oRow').getBoundingClientRect(), b = c.getBoundingClientRect(); return { sel: T.ui.sel, style: T.ui.style, dots: d.querySelectorAll('.te-d button').length, dot: d.querySelector('.te-d .on').dataset.dot, em: d.querySelector('.te-d .on em').textContent, set: (d.querySelector('.te-d .in') || { dataset: {} }).dataset.dot, mid: Math.round(b.x + b.width / 2 - r.x - r.width / 2), wave: c.contains(d.querySelector('#oWave')), on: !T.PL.paused, time: T.PL.time }; });
const settled = p => p.waitForTimeout(900), shot = (p, n) => SHOTS && p.screenshot({ path: path.join(SHOTS, n + '.png') });
async function swipe(p, dx) { const c = await p.context().newCDPSession(p), b = await p.locator('#oWave').boundingBox(), x = b.x + b.width / 2, y = b.y + 30, t = (type, x1) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x1, y }] });
  await t('touchStart', x); for (let i = 1; i <= 8; i++) { await t('touchMove', x + dx * i / 8); await p.waitForTimeout(16); } await t('touchEnd'); await settled(p); }
const TESTS = {
  async look(T, ok) {
    for (const [w, h] of [[360, 640], [412, 846], [431, 764]]) { const p = await open(T, db0(), { w, h }); await p.waitForTimeout(500); await shot(p, `editor-${w}`);
      const m = await p.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), low = q('#teRp + span').bottom; return { wide: document.documentElement.scrollWidth, low, h: innerHeight, back: q('#oBk').left, card: q('#oRow .on').left, tile: q('#oTypes button').left, fx: q('.o-fx button').left, r1: q('#oRow .on').right, r2: q('#teNew').right, r3: q('.o-fx button:last-child').right, tap: Math.min(...[...document.querySelectorAll('.te-c button,#oPlay,.o-types button')].filter(e => e.offsetWidth).map(e => Math.min(e.offsetWidth, e.offsetHeight))) }; });
      ok(m.wide <= w && m.low <= m.h && Math.abs(m.back - m.card) <= 1 && Math.abs(m.card - m.tile) <= 1 && Math.abs(m.tile - m.fx) <= 1 && Math.abs(m.r1 - m.r2) <= 1 && Math.abs(m.r1 - m.r3) <= 1 && m.tap >= 40, `${w}x${h}: all of it on one screen, edges in line ${JSON.stringify(m)}`); await p.close(); }
  },
  async cards(T, ok) {
    const db = db0(), p = await open(T, db); let s = await at(p);
    ok(s.dots === 5 && s.sel === '1-2-4-1' && s.dot === s.sel && s.wave && Math.abs(s.mid) <= 1, 'one card per transition, the best first ' + JSON.stringify(s));
    ok(s.set === '1-2-4-1' && s.em === 'Use in set', 'the set plays this place in another type: that is what Use in set would change'); await p.click('[data-style="climb"]'); await p.waitForTimeout(200); if ((await at(p)).on) await p.click('#oPlay'); ok((await at(p)).em === 'In the set', 'in the type the set plays: In the set');
    await swipe(p, -260); s = await at(p); await shot(p, 'editor-swiped'); ok(s.sel === '1-2-2-1' && s.dot === s.sel && s.wave && Math.abs(s.mid) <= 1 && s.em === 'Use in set' && !s.on, 'a swipe: the next card, with the waveform ' + JSON.stringify(s));
    await swipe(p, 260); s = await at(p); ok(s.sel === '1-2-4-1' && s.style === 'climb', 'and back, in the type the set plays');
    await p.click('.te-d button:nth-child(4)'); await settled(p); s = await at(p); ok(s.sel === '1-2-2-0' && Math.abs(s.mid) <= 1 && !db.ratings.length, 'a tap in the top row goes there, nothing is rated');
    const b = await p.locator('.te-d').boundingBox(); await p.mouse.move(b.x + b.width * .75, b.y + 20); await p.mouse.down(); await p.mouse.move(b.x + 20, b.y + 20, { steps: 12 }); await p.mouse.up(); await settled(p); s = await at(p); ok(s.sel === '1-2-4-1' && Math.abs(s.mid) <= 1 && !db.ratings.length, 'a finger along the top row runs through the cards ' + JSON.stringify(s));
    await p.click('#teNx'); await settled(p); ok((await at(p)).sel === '1-2-2-1', 'next'); await p.click('#teBk'); await settled(p); await p.click('#teBk'); await settled(p); s = await at(p); ok(s.sel === '1-2-4-3' && Math.abs(s.mid) <= 1, 'back, round to the last');
    // drag where the first song goes out: one of yours beside it, still centered
    await p.click('.te-d button:nth-child(1)'); await settled(p); const k = await p.locator('#oRow .on [data-b="a"] i').boundingBox(), u = await p.locator('#oRow .on .trk').first().boundingBox(); await p.mouse.move(k.x + k.width / 2, k.y + k.height / 2); await p.mouse.down(); await p.mouse.move(u.x + u.width * 1.5 / 6, k.y + 5, { steps: 10 }); await p.waitForTimeout(100); await shot(p, 'editor-drag'); const mid = await at(p); ok(Math.abs(mid.mid) <= 1 && await p.locator('#oRow .on .blk.dr').count() === 1, 'the block stays under the finger, on the card in view'); await p.mouse.up(); await settled(p);
    s = await at(p); ok(s.sel === '1-2-1-1' && s.dots === 6 && s.wave && Math.abs(s.mid) <= 1 && /Yours/.test(await p.textContent('#oRow .on > p')), 'a block dragged to a new place: a card of yours ' + JSON.stringify(s)); await p.close();
  },
  async player(T, ok) {
    const db = db0(), p = await open(T, db); await p.click('#oPlay'); await wait(p, () => TC_TEST.PL.on && TC_TEST.PL.mode === 'tc'); let s = await at(p); ok(s.on && s.time < 2 && s.sel === '1-2-4-1', 'Play plays the open one, no comparing by itself'); await shot(p, 'editor-playing');
    await p.click('#teTi'); await p.waitForTimeout(500); const g = await p.evaluate(() => { const o = TC_TEST.OPTS()[TC_TEST.ui.sel], g = TC_TEST.geom(TC_TEST.heard(o)); return { bIn: g.bIn, aOut: g.aOut, two: g.bIn - 2 * 240 / 124, end: g.aOut + 2 * 240 / 126, secs: g.secs }; }); s = await at(p); await shot(p, 'editor-tight');
    ok(await p.textContent('#teTi + span') === 'Tight' && s.time >= g.two - .1 && s.time < g.two + 2 && s.on, 'Tight starts two bars before the second song ' + JSON.stringify([g, s.time]));
    ok(await p.textContent('#teRp + span') === 'Repeat one', 'Repeat one as set before'); ok(g.end < g.secs, 'the tail fits ' + JSON.stringify(g)); await p.evaluate(t => TC_TEST.PL.seek(t), g.aOut - .4); await p.waitForTimeout(1300); s = await at(p); ok(s.on && s.time > g.aOut + .3, 'it plays on after the transition');
    await p.evaluate(t => TC_TEST.PL.seek(t), g.end - .6); await p.waitForTimeout(1900); s = await at(p); ok(s.on && s.sel === '1-2-4-1' && s.time < g.two + 2.5, 'two bars after it, it starts again');
    await p.click('#teRp'); ok(await p.textContent('#teRp + span') === 'Repeat off', 'off'); await p.evaluate(t => TC_TEST.PL.seek(t), g.end - .6); await p.waitForTimeout(1600); s = await at(p); ok(!s.on && s.sel === '1-2-4-1', 'off: it stops there');
    await p.click('#teRp'); ok(await p.textContent('#teRp + span') === 'Repeat all', 'all'); await p.click('#oPlay'); await wait(p, () => TC_TEST.PL.on); await p.evaluate(t => TC_TEST.PL.seek(t), g.end - .6); await wait(p, () => TC_TEST.ui.sel === '1-2-2-1' && TC_TEST.PL.on); await settled(p); s = await at(p); ok(s.on && Math.abs(s.mid) <= 1, 'Repeat all goes on to the next transition');
    await p.click('#teNx'); await wait(p, () => TC_TEST.ui.sel === '1-2-3-0' && TC_TEST.PL.on); ok(true, 'next keeps playing');
    const n = () => p.textContent('#teBars b'), was = await n(); await p.click('#teBars button'); await p.waitForTimeout(300); ok(await n() !== was && (await at(p)).em === 'Use in set', `a tap on the measuring line: ${was} to ${await n()}`);
    await p.click('#oPlay'); await p.click('#teNew'); ok(await p.isVisible('#mxEd'), 'New opens the page where you drag the lines');
    const nw = await p.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), a = q('#oWaveBox'), b = q('#mxPic'); return { off: Math.max(Math.abs(a.left - b.left), Math.abs(a.right - b.right)), all: [...document.querySelectorAll('#mxTr button')].every(x => x.getBoundingClientRect().width > 25), play: q('#mxTr .o-play').width }; });
    ok(nw.off < 2 && nw.all && nw.play > 40, 'it is as wide as the editor, with every button of its player ' + JSON.stringify(nw));
    const box = await p.locator('#mxPic').boundingBox(); await p.mouse.click(box.x + box.width * .3, box.y + 16); ok(await p.isEnabled('#mxRem') && await p.isEnabled('#mxUn'), 'a click on a line adds a dot'); await p.click('#mxRem');
    await p.click('#mxX'); if (await p.$('#mxNo')) await p.click('#mxNo'); ok(!(await p.$('#mxEd')), 'and it closes'); await p.close();
  },
};
(async () => { const T = await H.start(); await Promise.all(Object.entries(TESTS).filter(([k]) => !only || only === k).map(async ([k, f]) => { const say = (c, m) => T.ok(c, `${k}: ${m}`); try { await f(T, say); } catch (e) { say(false, 'stopped: ' + e.message.split('\n').slice(0, 4).join(' ')); } })); await T.stop(); })();
