// Your own mixes on research-next.html (tower/mixes.js): another out and in by dragging, the mix editor, saving, the nine-mix
// window and the mix panel, on phone sizes and by touch. Songs and parts are made up (live_songs.py, see live_test.js).
// Run: node tools/research-test/mixes_test.js <folder> [name of one test]     (SHOTS=<folder> also saves phone screenshots)
const H = require('./harness.js'), fs = require('fs'), path = require('path');
const dir = process.argv[2], only = process.argv[3], SHOTS = process.env.SHOTS;
if (!dir || !fs.existsSync(path.join(dir, 'live.json'))) { console.log('First: python tools/research-test/live_songs.py <Tower Control checkout> <folder>, then give that folder.'); process.exit(2); }
const L = JSON.parse(fs.readFileSync(path.join(dir, 'live.json'))), O = L.options, LINES = {
  Av: [[0, 1], [.75, 1], [1, 0]], Ab: [[0, 1], [.75, 1], [.78125, 0], [1, 0]], Af: null, Bv: [[0, 0], [.25, 1], [1, 1]], Bb: [[0, 0], [.75, 0], [.78125, 1], [1, 1]], Bf: null };
const own = (n, name, more = {}) => Object.assign({ id: 'own_0000000' + n, name, lines: LINES, hp: { A: true, B: false }, bands: false, cut: false, fx: [] }, more);
function db0(mixes = [], more = {}) {
  const db = H.baseDb(), bar = [60 / 124 * 4, 60 / 126 * 4];
  db.songs.slice(0, 2).forEach((s, k) => { Object.assign(s, { bpm: k ? 126 : 124, duration: k ? L.duration.b : L.duration.a });
    s.sections = ['Groove', 'Groove', 'Peak', 'Breakdown', 'Peak', 'Fade'].map((label, i) => Object.assign({ i, label, bar: i * 8 + 1, bars: 8, t0: i * 8 * bar[k], t1: (i + 1) * 8 * bar[k] }, label === 'Fade' ? {} : { loop: [i * 8, 4, i * 8 * bar[k]], bass: i !== 3 })); });
  db.options[0].data.live = JSON.parse(JSON.stringify(O.blend)); Object.assign(db.options[0].data, { a_sec: 4, b_sec: 1, sa: { label: 'Peak', bar: 33 }, sb: { label: 'Groove', bar: 9 } });
  db.options[1].data.live = JSON.parse(JSON.stringify(O.echo)); Object.assign(db.options[1].data, { a_sec: 3, b_sec: 1, sa: { label: 'Breakdown', bar: 25 }, sb: { label: 'Groove', bar: 9 } });
  db.audio = {}; for (const n of fs.readdirSync(path.join(dir, 'parts'))) db.audio[n] = fs.readFileSync(path.join(dir, 'parts', n));
  db.edits = []; db.sets = [{ id: '_shared', value: Object.assign({ v: 1, templates: [], mixes, panel: null, seen: 0 }, more) }];
  return db;
}
const ops = db => db.edits.flatMap(e => e.payload.ops);
const wait = (p, f, a) => p.waitForFunction(f, a, { timeout: 8000 });
const T0 = '1-2-4-1';
async function open(T, db, size = {}) { const p = await T.phone(db, Object.assign({ w: 412, h: 915, dsf: 2 }, size)); await p.open('research-next.html'); await p.evaluate(id => { TC_TEST.ui.heard = new Set(['AA2BB']); if (TC_TEST.ui.sel !== id) document.querySelector(`[data-way="${id}"]`).click(); TC_TEST.PL.pause(); }, T0); return p; }
// a finger: real touch events, so what the browser does with a touch (scroll, pan) counts too
async function finger(p, from, to, { hold = 0, steps = 10 } = {}) {
  const c = p.cdp || (p.cdp = await p.context().newCDPSession(p)), pt = (x, y) => [{ x, y, id: 1 }];
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(...from) }); if (hold) await p.waitForTimeout(hold);
  for (let i = 1; i <= steps; i++) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps) }); await p.waitForTimeout(16); }
  p.up = () => c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const mid = async (p, sel) => { const b = await p.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const shot = (p, n) => SHOTS && p.screenshot({ path: path.join(SHOTS, n + '.png') });
const wide = p => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const name = p => p.evaluate(() => document.querySelector('#oLine b').textContent);
// where a dot of the chosen line sits on the screen
const dot = (p, k, i) => p.evaluate(([k, i]) => { const E = TC_TEST.MX.editing(), c = document.querySelector('#mxPic canvas'), r = c.getBoundingClientRect(), w = c.clientWidth, h = c.clientHeight, m = w < 700 ? .1 : .12, off = { v: 0, b: 9, f: 18 }[k[1]], [t, v] = E.S.lines[k][i];
  return [r.x + w * m + t * w * (1 - 2 * m), r.y + (k[0] === 'A' ? h / 2 : h) - 16 - v * (h / 2 - 32 - off)]; }, [k, i]);
const lines = p => p.evaluate(() => JSON.parse(JSON.stringify(TC_TEST.MX.editing().S.lines)));
const saveAs = async (p, n) => { await p.click('#mxSave'); if (n) await p.fill('#mxNam', n); await p.click('[data-s="ok"]'); await wait(p, () => !document.querySelector('#mxEd')); };

const TESTS = {
  async ways(T, ok) {
    const db = db0(), p = await open(T, db); await shot(p, 'research');
    ok(await p.locator('.o-row.big .o-way').count() === 2 && await p.locator('.blk').count() === 2, 'the open way has a block on each song');
    const [x, y] = await mid(p, '[data-b="b"]'), strip = await p.locator('[aria-pressed="true"] [data-t="b"]').boundingBox(), at = i => strip.x + strip.width * (i + .5) / 6;
    await finger(p, [x, y], [at(2), y + 3]);
    ok(await p.locator('.blk.dr').count() === 1 && await p.evaluate(() => TC_TEST.ui.sel) === '1-2-4-1' === false, 'it moves while the finger is down'); await shot(p, 'dragging');
    await p.up(); await p.waitForTimeout(80);
    const s = await p.evaluate(() => { const T = TC_TEST, o = T.OPTS()[T.ui.sel]; return { id: o.id, mine: o.data.mine, entry: o.data.live.def.b.entry_s, ok: T.tcOK(o), n: document.querySelectorAll('.o-way').length, score: document.querySelector('#oScore').textContent, y: scrollY }; });
    ok(s.id === '1-2-4-2' && s.mine && s.n === 3 && s.score === 'No score yet' && s.y === 0, 'yours is a card of its own next to TCM\'s ' + JSON.stringify(s));
    ok(Math.abs(s.entry - db.songs[1].sections[2].t0) < .01 && db.edits.length === 0, 'B comes in at that part, and nothing went to your PC yet');
    ok(await p.evaluate(() => { const r = document.querySelector('.o-way[aria-pressed="true"]').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }), 'your card is on screen');
    // back onto TCM's own: that one is chosen and yours is gone
    const q = await mid(p, '[data-b="b"]'); await finger(p, q, [q[0] - strip.width / 6, q[1]]); await p.up(); await p.waitForTimeout(80);
    ok(await p.evaluate(() => TC_TEST.ui.sel + document.querySelectorAll('.o-way').length) === '1-2-4-12', 'dropped on a way that exists: that one, not a second copy');
    // the last part can't be chosen, nor A's first
    const r = await mid(p, '[data-b="b"]'); await finger(p, r, [strip.x + strip.width - 2, r[1]]); await p.up();
    ok((await p.evaluate(() => TC_TEST.OPTS()[TC_TEST.ui.sel].data.b_sec)) === 4, 'never onto the fade');
    // it plays when the music is there, and a rating tells your PC about the spot first
    const again = await mid(p, '[data-b="b"]'); await finger(p, again, [at(2), again[1]]); await p.up(); await p.waitForTimeout(50);
    const can = await p.evaluate(() => TC_TEST.tcOK(TC_TEST.OPTS()[TC_TEST.ui.sel]));
    if (!can) { ok(await p.locator('#oAskWay').isVisible(), 'no music for it yet: it offers to ask your PC'); await shot(p, 'not-here'); await p.click('#oAskWay'); }
    else { await p.click('#oPlay'); await wait(p, () => TC_TEST.PL.on); ok(true, 'it plays'); await p.click('[data-or="4"]'); }
    await wait(p, () => !JSON.parse(localStorage.getItem('tc-set-outbox') || '[]').some(e => !e.id));
    ok(JSON.stringify(ops(db)) === JSON.stringify([{ op: 'add_way', a: 1, b: 2, a_sec: 4, b_sec: 2, keylock: true, shift: 0 }]), 'your PC gets the spot ' + JSON.stringify(ops(db)));
    if (can) { await p.waitForTimeout(3600); const R = db.ratings[0]; ok(R && R.option_id === '1-2-4-2' && R.rating === 4 && !R.mix_fp && db.edits[0].id < R.id, 'then the rating, about that spot');
      ok(await p.locator('.o-way[aria-pressed="true"] .pr').innerText() === 'Smooth', 'the card says your word for it'); }
    await p.reload(); await wait(p, () => document.querySelector('.o-way'));
    ok(await p.evaluate(() => !!TC_TEST.OPTS()['1-2-4-2']), 'still there after opening the page again');
    // your PC's own version takes over
    db.options.push(Object.assign(H.option('1-2-4-2', 1, 2, db.codes, 9, 71, { data: { custom: true, a_sec: 4, b_sec: 2 } }), { updated_at: '2027-01-01T00:00:00Z' })); db.edits[0].synced_at = 'x'; db.edits[0].result = { outcome: 'applied' }; db.sets[0].value.seen = db.edits[0].id;
    await p.reload(); await wait(p, () => document.querySelector('.o-way'));
    ok(await p.evaluate(() => !TC_TEST.OPTS()['1-2-4-2'].data.mine && localStorage.getItem('tcr-ways') === '[]' && localStorage.getItem('tc-set-outbox') === '[]'), 'once your PC sends it back, this phone\'s copy goes');
  },
  async editor(T, ok) {
    const db = db0(), p = await open(T, db);
    await p.tap('#oPlay'); await wait(p, () => TC_TEST.PL.on); await p.tap('#oEdit'); await p.waitForSelector('#mxEd'); await p.waitForTimeout(300); await shot(p, 'editor');
    const w = await p.locator('#mxPic').boundingBox(); ok(w.width > 412 * .95 && w.height < 915 * .72, `the picture is nearly the full width, not the full height (${Math.round(w.width)} by ${Math.round(w.height)})`);
    ok(await p.locator('#mxSave').isDisabled() && await p.locator('#mxState').innerText() === 'Built-in mix' && await p.evaluate(() => !TC_TEST.PL.paused), 'opens on the built-in mix, unchanged, and goes on playing');
    const before = await p.evaluate(() => JSON.stringify(TC_TEST.heard(TC_TEST.OPTS()[TC_TEST.ui.sel]).def.lanes.find(l => l.deck === 'a' && l.control === 'volume')));
    const d = await dot(p, 'Av', 1); await finger(p, d, [d[0] + 60, d[1] + 40]); await shot(p, 'dragging-line'); await p.up(); await p.waitForTimeout(80);
    let l = await lines(p); ok(l.Av.length === 3 && l.Av[1][0] > .5 && l.Av[1][1] < .9 && l.Av[1][0] * 32 % 1 === 0, 'a dot follows the finger and lands on a beat ' + JSON.stringify(l.Av));
    ok(before !== await p.evaluate(() => JSON.stringify(TC_TEST.heard(TC_TEST.OPTS()[TC_TEST.ui.sel]).def.lanes.find(l => l.deck === 'a' && l.control === 'volume'))) && await p.evaluate(() => !TC_TEST.PL.paused), 'and that is what plays, without stopping');
    await p.tap('#mxUn'); l = await lines(p); ok(l.Av[1][0] === .5 && l.Av[1][1] === 1, 'undo'); await p.tap('#mxRe'); ok((await lines(p)).Av[1][1] < .9, 'redo');
    // a line pulled where it has no dot; the start of A stays put
    const a0 = await dot(p, 'Av', 0); await finger(p, a0, [a0[0], a0[1] + 60]); await p.up(); l = await lines(p); ok(l.Av.length === 3 && l.Av[0][1] === 1, 'A starts as it is');
    await p.tap('[data-l="f"]'); const pic = await p.locator('#mxPic').boundingBox(), fy = pic.y + pic.height / 2 - 16; await finger(p, [pic.x + pic.width * .7, fy], [pic.x + pic.width * .7, fy - 70]); await p.up(); l = await lines(p); ok(l.Af && l.Af.length === 3 && l.Af[1][1] > .3 && l.Af[0][1] === 0, 'a filter where there was none');
    // the bass swap: two dots a beat apart, moved as one
    await p.tap('[data-l="b"]'); const b = await dot(p, 'Ab', 1); const was = (await lines(p)).Ab; await finger(p, b, [b[0] + 50, b[1]]); await p.up(); l = await lines(p); ok(l.Ab[1][0] > was[1][0] && Math.abs(l.Ab[2][0] - l.Ab[1][0] - (was[2][0] - was[1][0])) < 1e-9, 'the bass swap moves in one piece');
    await p.tap('#mxFx [data-fx="echo"]'); ok(await p.evaluate(() => TC_TEST.heard(TC_TEST.OPTS()[TC_TEST.ui.sel]).def.recipe.fx.join()) === 'echo', 'an effect goes on it'); await shot(p, 'editor-changed');
    await p.waitForFunction(() => TC_TEST.TC.def === TC_TEST.TC.want, null, { timeout: 5000 }); ok(true, 'the player took the drawn mix');
    // saving: built in, so only as a new one
    await p.tap('#mxSave'); ok(await p.locator('[data-s="over"]').count() === 0 && /built in/.test(await p.locator('.mx-lock').innerText()), 'a built-in mix has no Save over'); await shot(p, 'save');
    await p.fill('#mxNam', 'Bass swap'); await p.tap('[data-s="ok"]'); ok(/built-in name/.test(await p.locator('#mxErr').innerText()), 'nor can its name be taken');
    await p.fill('#mxNam', 'Slow burn'); await p.tap('[data-s="ok"]'); await wait(p, () => !document.querySelector('#mxEd'));
    const t = p.locator('.o-types button').last(); ok(await t.innerText() === 'Slow burn' && await t.getAttribute('aria-pressed') === 'true' && await t.locator('.mx-fx i').count() === 1, 'it is a button on the panel, chosen, with the echo in its corner'); await p.waitForTimeout(400); await shot(p, 'saved');
    ok(await name(p) === 'Slow burn' && await p.locator('[data-style]').count() === 10 && await p.evaluate(() => !TC_TEST.PL.paused), 'and it goes on playing');
    await wait(p, () => !JSON.parse(localStorage.getItem('tc-set-outbox') || '[]').some(e => !e.id)); const o = ops(db); ok(o.length === 1 && o[0].op === 'save_mix' && o[0].mix.name === 'Slow burn' && o[0].mix.fx.join() === 'echo' && !o[0].replaces, 'your PC gets it');
    await p.tap('[data-or="5"]'); await p.waitForTimeout(3600); const R = db.ratings.find(r => r.kind === 'rate'); ok(R && R.style === o[0].mix.id + ':8+echo' && R.mix_fp, 'a rating says which mix it was, effects and all: ' + (R || {}).style);
    fs.writeFileSync(path.join(dir, 'saved_mix.json'), JSON.stringify({ mix: o[0].mix, style: R.style }));       // for Tower Control's side of the check
  },
  async over(T, ok) {
    const db = db0([own(1, 'Late swap', { fx: ['echo', 'flanger', 'reverb'], reverb_level: 60 })]), p = await open(T, db);
    await p.evaluate(() => TC_TEST.MX.panelIds()); await p.locator('[data-style="own_00000001"]').tap(); await wait(p, () => TC_TEST.PL.on);
    ok(await p.locator('[data-style="own_00000001"] .mx-fx i').allInnerTexts().then(x => x.length === 2 && x[1] === '+2'), 'more than two effects: one icon and the rest as a number');
    ok(await p.evaluate(() => { const r = TC_TEST.heard(TC_TEST.OPTS()[TC_TEST.ui.sel]).def.recipe; return r.fx.join() + r.reverb_level; }) === 'echo,flanger,reverb60', 'it plays with its effects and its reverb level');
    await p.tap('[data-fx="flanger"]'); await p.tap('#oEdit'); await p.waitForSelector('#mxEd'); ok(await p.locator('#mxState').innerText() === 'Changed, not saved', 'an effect changed before counts as a change');
    await p.tap('#mxX'); ok(await p.locator('#mxYes').isVisible(), 'closing asks first'); await p.tap('[data-close]'); await p.goBack().catch(() => {}); await p.waitForTimeout(100); ok(await p.locator('#mxEd').count() === 1 && await p.locator('#mxYes').isVisible(), 'and so does the phone\'s Back');
    await p.tap('#mxYes'); ok(await p.locator('[data-s="over"]').getAttribute('aria-checked') === 'true', 'one of your own: save over it, or as a new one'); await shot(p, 'save-over');
    await p.tap('[data-s="ok"]'); await wait(p, () => !document.querySelector('#mxEd')); await p.waitForTimeout(150);
    const o = ops(db)[0]; ok(o.replaces === 'own_00000001' && o.mix.id !== 'own_00000001' && o.mix.name === 'Late swap' && o.mix.reverb_level === 60, 'the new one takes its place under a new id');
    ok(await p.locator('[data-style^="own_"]').count() === 1 && await p.locator(`[data-style="${o.mix.id}"]`).getAttribute('aria-pressed') === 'true' && await p.evaluate(() => !history.state), 'one button, chosen');
    // your PC refuses: said so, and the old one is back
    db.edits[0].synced_at = 'x'; db.edits[0].result = { outcome: 'refused', error: 'You already have a mix with that name.' }; await p.evaluate(async () => { await TC_TEST.MX.load(); }); await p.waitForTimeout(100);
    ok(await p.locator('[data-style="own_00000001"]').count() === 1 && /already have/.test(await p.locator('#toast').innerText()), 'refused by your PC: said in its words, nothing changed');
  },
  async panel(T, ok) {
    const db = db0([own(1, 'Late swap', { fx: ['echo'] }), own(2, 'Slow blend', { fx: ['flanger', 'reverb'] })]), p = await open(T, db);
    const box = await p.locator('#oTypes').boundingBox(), last = await p.locator('#oTypes button').nth(8).boundingBox(); ok(await p.locator('#oTypes button').count() === 11 && last.y + last.height <= box.y + box.height + 1, 'nine show'); ok(await p.locator('#oTypesMore').innerText() === '2 more mixes', 'and it says two more'); await shot(p, 'eleven');
    const m = await mid(p, '#oTypes'); await finger(p, m, [m[0], m[1] - 120]); await p.up(); await p.waitForTimeout(500); ok(await p.locator('#oTypesMore').innerText() === 'Back to the top' && await p.evaluate(() => scrollY) === 0, 'a finger scrolls the tiles, not the page'); await shot(p, 'eleven-scrolled');
    const top = await p.evaluate(() => document.querySelector('#oTypes').scrollTop); await p.locator('[data-style="own_00000002"]').tap(); await wait(p, () => TC_TEST.PL.on); ok(await p.evaluate(() => document.querySelector('#oTypes').scrollTop) === top && await name(p) === 'Slow blend', 'choosing one leaves them where they are');
    await p.evaluate(() => TC_TEST.PL.pause()); await p.tap('#oGear'); ok(/11 of 11 showing/.test(await p.locator('#sPanel').innerText()), 'Mix panel is under Settings'); await p.tap('#sPanel'); await p.waitForSelector('#mxPan'); await shot(p, 'panel');
    // hold, drag to the top left
    const a = await mid(p, '#mxOn [data-id="own_00000001"] .mx-tile'), z = await mid(p, '#mxOn .cell:first-child .mx-tile'); await finger(p, a, [z[0] - 6, z[1]], { hold: 260, steps: 24 }); await p.waitForTimeout(250); await shot(p, 'panel-drag'); await p.up(); await p.waitForTimeout(50);
    ok(await p.locator('#mxOn .cell').first().getAttribute('data-id') === 'own_00000001', 'dragged to the top left'); await p.tap('[data-off="merge"]'); ok(await p.locator('#mxOff [data-id="merge"]').count() === 1, 'taken off, still saved');
    await p.tap('#mxDone'); await p.waitForTimeout(100); ok(/10 of 11 showing/.test(await p.locator('#sPanel').innerText()), 'back in Settings'); await p.tap('[data-close]');
    ok(await p.locator('#oTypes button').first().getAttribute('data-style') === 'own_00000001' && await p.locator('[data-style="merge"]').count() === 0, 'Research shows it that way'); const o = ops(db); ok(o.length === 1 && o[0].op === 'set_panel' && o[0].panel[0] === 'own_00000001' && o[0].panel.length === 10, 'and your PC keeps it');
  },
  async sizes(T, ok) {
    for (const [w, h] of [[360, 640], [360, 740], [384, 700], [412, 740], [412, 915], [1280, 800]]) {
      const db = db0([own(1, 'Late swap', { fx: ['echo'] })]), p = await open(T, db, { w, h });
      const r = await p.evaluate(() => { const b = s => document.querySelector(s).getBoundingClientRect(), t = [...document.querySelectorAll('.o > *')].filter(x => x.offsetHeight).map(x => x.getBoundingClientRect()), over = t.some((x, i) => i && x.top < t[i - 1].bottom - 9);
        return { rates: Math.round(b('#oRates').bottom), wave: Math.round(b('#oWaveBox').height), over, cut: [...document.querySelectorAll('.o-types button > span:not(.mx-fx), .o-line b, .o-edit, .o-more, .wc')].filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.textContent.slice(0, 40)) }; });
      ok(r.rates <= h && r.wave >= 84 && !r.over && await wide(p) <= 0, `${w} by ${h}: one screen, waveform ${r.wave} high ${JSON.stringify(r)}`); await shot(p, `fit-${w}x${h}`);
      await p.click('#oEdit'); await p.waitForTimeout(300); const e = await p.evaluate(() => ({ h: document.querySelector('#mxEd').scrollHeight - innerHeight, pic: Math.round(document.querySelector('#mxPic').getBoundingClientRect().height), play: document.querySelector('#mxTr .o-play').getBoundingClientRect().bottom <= innerHeight })); ok(e.h <= 0 && e.play && e.pic >= 150, `${w} by ${h}: the editor fits, picture ${e.pic} high`); await shot(p, `editor-${w}x${h}`); await p.close();
    }
  },
  async own_page(T, ok) {   // the mix panel opened from Tower Control's Settings: closing it, either way, goes back there with the change sent (Bill, 28 Dec 2026)
    const db = db0([own(1, 'Late swap')]), p = await T.phone(db); await p.route(/\/tower\/([?#]|$)/, r => r.fulfill({ contentType: 'text/html', body: 'TOWER' })); await p.open('research-next.html', '&from=tower'); const url = p.url(), tower = url.replace(/research-next.*/, 'tower/');
    for (const way of ['Done', "the phone's Back"]) { await p.goto(tower); await p.goto(url + '#panel'); await p.waitForSelector('#mxPan .cell'); const n = ops(db).length; await p.locator('#mxOn [data-off]').first().click();
      await (way === 'Done' ? p.click('#mxDone') : p.goBack()); await p.waitForURL(/\/tower\//, { timeout: 8000 }).catch(() => {}); ok(p.url() === tower, way + ' goes back to Settings'); ok(ops(db).length === n + 1 && ops(db).at(-1).op === 'set_panel', 'and the panel is saved'); }
    await p.close();
  },
  async before(T, ok) {   // a PC that doesn't know own mixes yet, a guest, and no connection
    const db = db0(); delete db.sets[0].value.mixes; let p = await open(T, db); ok(await p.locator('#oEdit').isHidden() && await p.locator('.blk').count() === 0 && await p.locator('[data-style]').count() === 9, 'until your PC is updated, Research is as it was');
    await p.click('#oGear'); ok(await p.locator('#sPanel').count() === 0, 'also in Settings'); await p.close();
    const d2 = db0(); d2.admin = false; p = await T.phone(d2, { uid: H.GUEST }); await p.open('research-next.html'); ok(await p.locator('#oEdit').isHidden() && !d2.calls.some(c => /tc_set/.test(c)), 'a guest never sees or asks for any of it'); await p.close();
    const d3 = db0(); p = await open(T, d3); await p.click('#oEdit'); await p.click('#mxFx [data-fx="echo"]'); d3.down = true; await saveAs(p, 'Offline one'); await p.waitForTimeout(200); ok(await p.locator('.o-types button').last().innerText() === 'Offline one' && !d3.edits.length, 'no connection: it is on your panel all the same');
    d3.down = false; await p.reload(); await wait(p, () => document.querySelector('.o-way')); await wait(p, () => !JSON.parse(localStorage.getItem('tc-set-outbox') || '[]').some(e => !e.id)); ok(d3.edits.length === 1 && d3.edits[0].payload.ops[0].mix.name === 'Offline one', 'and it is sent later, once');
  },
};
(async () => { const T = await H.start(); for (const [k, f] of Object.entries(TESTS)) if (!only || only === k) { console.log('--- ' + k); try { await f(T, T.ok); } catch (e) { T.ok(false, k + ' stopped: ' + e.message.split('\n').slice(0, 3).join(' ')); } } await T.stop(); })();
