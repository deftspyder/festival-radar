// The live player on research-next.html (stage 2): the owner's mixes play from the two songs with Tower Control's own
// player (player/), from the music folder picked this visit or from the private parts, else as before. Changing type,
// effects or length goes on in place, a rating names what was heard, and the page plays the same samples as the player
// does from the whole songs. Songs, mixes and parts are made up (live_songs.py).
// Run: python tools/research-test/live_songs.py <Tower Control checkout> <folder>
//      node tools/research-test/live_test.js <folder> [play|change|sound|kept]    (SHOTS=<folder> also saves phone screenshots)
const H = require('./harness.js'), fs = require('fs'), path = require('path'), os = require('os');
if (!/UTF-?8/i.test(process.env.LC_ALL || process.env.LANG || '')) process.env.LC_ALL = 'C.UTF-8';   // else the test browser cannot open a file with an accent in its name
const dir = process.argv[2], only = process.argv[3];
if (!dir || !fs.existsSync(path.join(dir, 'live.json'))) { console.log('First: python tools/research-test/live_songs.py <Tower Control checkout> <folder>, then give that folder.'); process.exit(2); }
const L = JSON.parse(fs.readFileSync(path.join(dir, 'live.json'))), O = L.options, SHOTS = process.env.SHOTS;
const TMP = [];
const partOf = k => O.blend.parts[k].path;
// one phone database: the pair Alpha into Bravo with a live mix, the rest without
function db0(live = { '1-2-4-1': O.blend, '1-2-2-1': O.echo }) {
  const db = H.baseDb();
  db.songs[0].duration = L.duration.a; db.songs[1].duration = L.duration.b;
  for (const k of [0, 1]) Object.assign(db.songs[k], { bpm: k ? 126 : 124 });
  for (const o of db.options) if (live[o.id]) o.data.live = JSON.parse(JSON.stringify(live[o.id]));
  db.audio = {};
  for (const n of fs.readdirSync(path.join(dir, 'parts'))) db.audio[n] = fs.readFileSync(path.join(dir, 'parts', n));
  return db;
}
// a music folder: other letter case and the other way to write an accent, and files that aren't songs of the list
function folder(swap = false) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'music-')), f = O.blend.files, songs = path.join(dir, 'songs');
  fs.mkdirSync(path.join(d, 'House'));
  fs.copyFileSync(path.join(songs, swap ? f.b : f.a), path.join(d, 'House', f.a.normalize('NFD').toUpperCase()));
  fs.copyFileSync(path.join(songs, f.b), path.join(d, f.b));
  fs.writeFileSync(path.join(d, 'cover.jpg'), 'x');
  TMP.push(d);
  return d;
}
const sel = (p, id) => p.evaluate(id => { TC_TEST.ui.heard = new Set(['AA2BB']); document.querySelector(`[data-way="${id}"]`).click(); }, id);
const plays = (p, mode = 'tc') => p.waitForFunction(m => { const P = TC_TEST.PL; return P.mode === m && !P.paused && (m !== 'tc' || P.on); }, mode, { timeout: 15000 });
// where the music is: the beat of the mix that plays, by the page's own clock
const at = p => p.evaluate(() => { const T = TC_TEST, o = T.OPTS()[T.ui.sel], h = T.heard(o), g = T.geom(h); return { t: T.PL.time, beat: g.beat ? g.beat(T.PL.time) : null, core: T.TC.node && T.TC.node.beat, fx: h.data.pv.fx, mix: h.data.pv.mix, bars: h.data.pv.bars, secs: g.secs, end: T.TC.node && T.TC.node.info.end - T.TC.node.info.start, paused: T.PL.paused, on: T.PL.on }; });
const jump = (p, t) => p.evaluate(t => TC_TEST.PL.seek(t), t);
const toastText = p => p.evaluate(() => document.getElementById('toast').textContent);
const wide = p => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const pick = async (p, d) => { await p.click('#oGear'); await p.setInputFiles('#sMusicF', d); await p.waitForTimeout(100); const t = await p.textContent('#sMusicN'); await p.click('[data-close]'); return t; };

async function playing(T) {
  const { ok } = T;
  { // ---- from the private parts
    const db = db0(), p = await T.phone(db, { w: 360, h: 780, dsf: 2 });
    await p.addInitScript(() => { window.__ctxs = 0; const A = window.AudioContext; window.AudioContext = class extends A { constructor(...x) { super(...x); window.__ctxs++; } }; }); await p.open('research-next.html');
    ok(await p.evaluate(() => TC_TEST.PL.paused), 'nothing plays before a tap');
    await sel(p, '1-2-4-1'); await plays(p);
    ok(db.fetched.includes(partOf('a')) && db.fetched.includes(partOf('b')), 'plays from the private parts');
    ok(!db.fetched.some(f => /^[ps]\//.test(f)), 'and loads no preview or stems');
    const a = await at(p); await p.waitForTimeout(700); const b = await at(p);
    ok(b.t - a.t > 0.5 && b.t - a.t < 1.2, `the time on the page moves with the sound (${(b.t - a.t).toFixed(2)} s in 0.7 s)`);
    ok(Math.abs(b.core - b.beat) < 0.6 && Math.abs(b.secs - b.end) < 0.01, 'the page and the player agree on beat and length');
    ok(await p.$$eval('#oKey b', b => b.map(x => x.textContent).join() === 'VOL,BASS,FILTER' && b.every((x, i) => { const r = x.getBoundingClientRect(), q = b[Math.max(0, i - 1)].getBoundingClientRect(); return Math.abs(r.right - q.right) < 1 && (!i || r.top >= q.bottom); })), 'VOL, BASS and FILTER stand under each other, at the right');
    const bass = await p.evaluate(() => { const T = TC_TEST, h = T.heard(T.OPTS()[T.ui.sel]), out = {};
      for (const both of [true, false]) { const base = JSON.parse(JSON.stringify(h.def)); base.recipe.both_bass = both; const def = TcMixdef.remix(base, { mix: 'descent' }), o = Object.assign({}, h, { def }), g = T.geom(o), e = T.mixOf(o, g).eqLine; out[both] = e && e.map(f => [f(g.bIn), f(g.aOut)]); } return out; });
    ok(JSON.stringify(bass) === '{"true":[[1,0],[0,1]],"false":[[1,1],[1,1]]}', 'the bass line always shows: swapped when both parts have bass, else kept');
    ok(await wide(p) <= 0, 'nothing sticks out at 360 px'); ok(await p.locator('[data-fx]').count() === 6, 'the six effects show');
    ok(await p.$$eval('[data-fx]', b => b.map(x => x.innerText.trim()).join() === 'Echo,Reverb,Sweep,Flanger,Brake,Loop roll' && b.every(x => { const s = x.querySelector('span'), r = s.getBoundingClientRect(), o = x.getBoundingClientRect(); return r.left >= o.left && r.right <= o.right && r.height < 20; })), 'with their full names, each inside its button');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'live-360.png') });

    // no connection from here on: a change never waits for it
    const n = db.fetched.length; db.down = true;
    const change = async (what, act, check) => {
      await jump(p, 14); await plays(p); await p.waitForTimeout(150);
      const was = await at(p); await act(); await plays(p); const now = await at(p);
      ok(check(now) && !now.paused, `${what}: heard at once`);
      ok(now.beat - was.beat > -0.7 && now.beat - was.beat < 1.6, `${what}: goes on from the same beat (${was.beat.toFixed(1)} to ${now.beat.toFixed(1)})`);
      await p.waitForFunction(() => TC_TEST.TC.def === TC_TEST.TC.want, null, { timeout: 5000 });      // the new mix has taken over
      const then = await at(p); ok(Math.abs(then.secs - then.end) < 0.01, `${what}: the page's length is the player's`);
    };
    await change('another type', () => p.click('[data-style="climb"]'), x => x.mix === 'climb');
    await change('an effect', () => p.click('[data-fx="echo"]'), x => x.fx.join() === 'echo');
    await change('a second effect', () => p.click('[data-fx="flanger"]'), x => x.fx.join() === 'echo,flanger');
    await change('16 bars', () => p.click('#oBars'), x => x.bars === 16);
    ok(await p.getAttribute('[data-fx="echo"]', 'aria-pressed') === 'true', 'an effect that is on shows it');
    await change('4 bars', () => p.click('#oBars'), x => x.bars === 4);
    await change('an effect off', () => p.click('[data-fx="echo"]'), x => x.fx.join() === 'flanger');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'live-effects-360.png') });
    for (const f of ['reverb', 'filter_sweep', 'brake', 'loop_roll']) await change(f, () => p.click(`[data-fx="${f}"]`), x => x.fx.includes(f));
    await change('Drop swap', () => p.click('[data-style="direct"]'), x => x.mix === 'direct' && !x.fx.length);
    ok(await p.locator('.o-fx [data-fx]:disabled').count() === 6 && await p.locator('[data-fx].on').count() === 0, 'Drop swap has no room for effects: all six stay in their place, gray');
    await p.evaluate(() => { const b = document.querySelector('[data-fx="reverb"]'), r = b.getBoundingClientRect(); b.firstElementChild.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + 5, clientY: r.top + 5, pointerId: 1, isPrimary: true })); b.click(); });
    await p.waitForTimeout(700); ok(await p.locator('.o-fx [data-fx]:disabled').count() === 6 && (await at(p)).mix === 'direct' && !(await at(p)).fx.length, 'a tap or a hold on a gray one does nothing');
    ok(db.fetched.length === n, 'and nothing was loaded for any of it'); db.down = false;

    // a quick run of taps ends on the last one
    await p.evaluate(() => { for (const s of ['glide', 'cruise', 'climb', 'descent', 'merge']) document.querySelector(`[data-style="${s}"]`).click(); });
    await p.waitForFunction(() => TC_TEST.TC.mix, null, { timeout: 5000 });
    ok((await at(p)).mix === 'merge' && await p.evaluate(() => TC_TEST.TC.mix.includes('|merge|')), 'fast taps: the last one plays');

    // pause, go on, change while paused
    await p.click('#oPlay'); const s1 = await at(p); await p.waitForTimeout(300); const s2 = await at(p);
    ok(s1.paused && s1.t === s2.t, 'pause holds the place');
    await p.click('[data-style="glide"]').catch(() => {}); await plays(p);
    ok(Math.abs((await at(p)).beat + 4) < 2, 'a type picked while paused plays from one bar before B, as before');
    await jump(p, 20); await plays(p); await p.click('#oPlay'); const s3 = await at(p); await p.click('[data-fx="reverb"]'); const s4 = await at(p);
    ok(s4.paused && Math.abs(s4.beat - s3.beat) < 0.01, 'an effect changed while paused stays paused at the same beat');
    await p.click('#oPlay'); await plays(p); const s5 = await at(p);
    ok(s5.beat - s4.beat > -0.1 && s5.beat - s4.beat < 1.2, 'and play goes on from there');

    // the end, with and without Loop
    await jump(p, s5.secs - 0.4); await plays(p); await p.waitForTimeout(1000);
    const l = await at(p); ok(!l.paused && l.t < 2, `at the end Loop starts over (${l.t.toFixed(1)} s)`);
    await p.click('#oLoop'); await jump(p, s5.secs - 0.4); await plays(p); await p.waitForTimeout(900);
    ok((await at(p)).paused && await p.getAttribute('#oPlay', 'aria-label') === 'Play', 'without Loop it stops there');

    // a call takes the sound away
    await p.click('#oPlay'); await plays(p); await p.waitForTimeout(300);
    ok(await p.evaluate(() => { TC_TEST.actx().suspend(); return new Promise(r => setTimeout(() => r(TC_TEST.PL.paused), 300)); }), 'when the phone takes the sound away it shows as paused');
    await p.click('#oPlay'); await plays(p); const c1 = await at(p); await p.waitForTimeout(400);
    ok((await at(p)).t > c1.t + 0.2, 'and a tap goes on');
    ok(await p.evaluate(() => TC_TEST.TC.SND.size) <= 4, 'never more than two pairs of songs in memory');
    ok(await p.evaluate(() => window.__ctxs) === 1, 'the page opened the phone\'s sound once');
    // a sync that takes the parts away does not stop what plays
    db.options[0].data.live.parts = null; db.options[0].updated_at = '2026-12-23T00:00:00Z';
    await p.evaluate(() => { TC_TEST.OPTS()['1-2-4-1'].data.live.parts = null; });
    ok(await p.evaluate(() => TC_TEST.PL.playing(TC_TEST.OPTS()['1-2-4-1'])), 'a sync during a mix leaves it playing');
  }
  { // ---- a part is downloaded once: opened again, it comes from the phone
    const db = db0(), p = await T.phone(db, { w: 360, h: 780, dsf: 2 }); await p.open('research-next.html'); await sel(p, '1-2-4-1'); await plays(p);
    const n = db.fetched.length; await p.waitForFunction(async () => (await (await caches.open('tc-parts-1')).keys()).length === 2);
    await p.open('research-next.html'); await sel(p, '1-2-4-1'); await plays(p);
    ok(n >= 2 && !db.fetched.slice(n).some(f => f === partOf('a') || f === partOf('b')), 'opened again: the parts are not downloaded again, and it plays');
  }
  { // ---- a mix starts from the stretch it plays; the rest of the song comes while it plays
    const db = db0(), p = await T.phone(db, { w: 360, h: 780 }), B = partOf('b'), size = db.audio[B].length; await p.open('research-next.html');
    await p.evaluate(() => { const T = window.TcPlayer.prototype, t = T.track, m = T.more; window.__t = []; window.__in = [];
      const put = (d, b, from, to, at) => { if (d === 1) window.__in.push([at, [0, 1].map(c => b.getChannelData(Math.min(c, b.numberOfChannels - 1)).slice(from, to))]); };
      T.track = function (d, b, o) { put(d, b, o.from, o.to, o.at); window.__t.push([d, b.length / b.sampleRate, o && o.length ? o.length / b.sampleRate : 0]); return t.apply(this, arguments); };
      T.more = async function (d, song, b, from, to, at) { const r = await m.apply(this, arguments); if (r) put(d, b, from, to, at); return r; }; });
    await sel(p, '1-2-4-1'); await plays(p); const t = (await p.evaluate(() => window.__t)).find(x => x[0] === 1);
    ok(t[2] > 50 && t[1] < 0.8 * t[2], `the second song starts from ${t[1].toFixed(0)} of its ${t[2].toFixed(0)} s`);
    // everything in the player's hands is what the whole part gives, to one rounding step
    const worst = await p.evaluate(async () => { const T = TC_TEST, o = T.OPTS()['1-2-4-1'], part = o.data.live.parts.b, f = await T.TC.partFile(part), def = T.heard(o).def, out = [];
      for (const sr of [48000, 44100]) { const c = new OfflineAudioContext(2, 1, sr), dec = b => c.decodeAudioData(b), w = TCMixFile.part(await dec(await f.all()), part.from_s), n = T.TC.needs(def, 'b');
        for (const want of [n, [part.from_s + 1, part.from_s + 9], [n[0] + 3.3, n[1] - 5]]) { const s = await TCMixFile.stretch(f.get, part.from_s, want, sr, dec); let m = Math.abs(s.from - w.from) > 1e-9 || s.has[0] > want[0] + 0.1 || s.has[1] < want[1] - 0.1 ? 9 : 0;
          for (const ch of [0, 1]) { const x = s.buf.getChannelData(ch), y = w.buf.getChannelData(ch); for (let i = s.good; i < s.upto; i++) m = Math.max(m, Math.abs(x[i] - y[s.at + i - s.good])); } out.push(m); } }
      return Math.max(...out); });
    ok(worst < 1e-6, `the stretch is the same sound as in the whole part (worst sample ${worst.toExponential(1)})`);
    await p.click('[data-style="handoff"]').catch(() => {}); await plays(p); await p.waitForFunction(() => !TC_TEST.TC.rest.some(Boolean), null, { timeout: 40000 }); ok(!(await at(p)).paused && await p.evaluate(() => window.__in.length > 2), 'the rest goes in while it plays, in pieces');
    const all = await p.evaluate(async () => { const T = TC_TEST, o = T.OPTS()['1-2-4-1'], part = o.data.live.parts.b, w = TCMixFile.part(await T.TC.decode(await (await T.TC.partFile(part)).all()), part.from_s), n = Math.round(window.__t.find(x => x[0] === 1)[2] * w.buf.sampleRate); let worst = 0, gaps = 0;
      for (const ch of [0, 1]) { const x = new Float32Array(n).fill(9), y = w.buf.getChannelData(ch); for (const [at, s] of window.__in) x.set(s[ch].subarray(0, Math.max(0, n - at)), at); for (let i = 0; i < Math.min(n, y.length) - 64; i++) { if (x[i] === 9) gaps++; else worst = Math.max(worst, Math.abs(x[i] - y[i])); } } return [worst, gaps]; });
    ok(all[0] < 1e-6 && !all[1], `together they are the whole part (worst sample ${all[0].toExponential(1)}, ${all[1]} missing)`);
    ok(db.bytes.filter(x => x[0] === B).reduce((n, x) => n + x[1], 0) < size + 40000, 'and nothing is downloaded twice');
    const d2 = db0(); d2.noRange = true; const q = await T.phone(d2, { w: 360, h: 780 }); await q.open('research-next.html'); await sel(q, '1-2-4-1'); await plays(q); ok(d2.fetched.filter(f => f === B).length === 1, 'a site that only gives whole files: asked once, and it plays');
  }
  { // ---- Compare: while one way plays, the songs of the next are made ready
    const e = JSON.parse(JSON.stringify(O.echo)), db = db0({ '1-2-4-1': O.blend, '1-2-2-1': e }), other = [];
    for (const k of 'ab') { const x = e.parts[k].path; e.parts[k].path = 'other-' + x; other.push('other-' + x); db.audio['other-' + x] = db.audio[x]; }
    for (const o of db.options) if (o.id === '1-2-2-1') o.data.live = e;
    const p = await T.phone(db, { w: 360, h: 780 }); await p.open('research-next.html'); await p.click('#oCmp'); await plays(p);
    const first = await p.evaluate(() => TC_TEST.ui.sel), L = first === '1-2-4-1' ? other : ['a', 'b'].map(partOf), ready = () => p.evaluate(L => L.every(x => TC_TEST.TC.SND.has('p|' + x)), L);
    ok(!await ready(), 'Compare: the first way starts before the next one is asked for');
    await p.waitForFunction(L => L.every(x => TC_TEST.TC.SND.has('p|' + x)), L, { timeout: 30000 }); await p.waitForTimeout(500);
    ok(!(await at(p)).paused && await p.evaluate(() => TC_TEST.ui.sel) === first, 'the next one is ready while the first still plays');
    const n = db.fetched.length; await jump(p, (await at(p)).secs - 0.3); await p.waitForFunction(f => TC_TEST.ui.sel !== f, first, { timeout: 5000 }); const t0 = Date.now(); await plays(p);
    ok(!db.fetched.slice(n).some(f => L.includes(f)), `then it starts with nothing left to download (${Date.now() - t0} ms)`);
    ok(await p.evaluate(() => TC_TEST.TC.SND.size) <= 4, 'and still never more than two pairs of songs in memory');
    await p.waitForFunction(() => document.querySelector('#oRow [aria-pressed="true"]').dataset.way === TC_TEST.ui.sel, null, { timeout: 2000 }); ok(true, 'and the page shows the one that plays');
    // the look every 30 seconds draws nothing while nothing is new
    await p.click('#oPlay'); await p.evaluate(async () => { await TC_TEST.refresh(); window.__n = 0; new MutationObserver(() => window.__n++).observe(document.getElementById('oRow'), { childList: true }); await TC_TEST.refresh(); await TC_TEST.refresh(); });
    const n0 = await p.evaluate(() => window.__n); db.ratings.push({ id: 9001, option_id: first, user_id: H.ADMIN, kind: 'rate', rating: 4, winner: null, symptoms: [], good: [], suggest: [], note: null, style: 'tower', created_at: '2026-12-28T00:00:00Z', synced_at: '2026-12-28T00:00:00Z', result: null, client_id: 'c9001', mix_fp: null });
    await p.evaluate(() => TC_TEST.refresh()); await p.waitForTimeout(50); const n1 = await p.evaluate(() => window.__n);
    ok(n0 === 0 && n1 > 0, `nothing new: the page is not drawn again (${n0}), a new rating: it is (${n1})`);
  }
  { // ---- a longer mix before the rest is there: it plays on, and gets what it needs. News about other mixes waits until the playing stops
    const db = db0(), p = await T.phone(db, { w: 360, h: 780 }); await p.open('research-next.html'); await sel(p, '1-2-4-1'); await plays(p); await jump(p, 3); await plays(p);
    let top = 0; while ((await at(p)).bars > top) { top = (await at(p)).bars; await p.click('#oBars'); }                 // on to the longest
    while ((await at(p)).bars < top) await p.click('#oBars'); await p.waitForFunction(() => TC_TEST.TC.mix, null, { timeout: 9000 });
    ok(await p.evaluate(() => { const C = TC_TEST.TC, R = C.rest[1]; return C.def === C.want && (!R || C.covers(R, C.def, 'b')) && !TC_TEST.PL.paused; }), `changed to ${top} bars while it plays`);
    const row = () => p.evaluate(() => { const e = document.querySelector('#oRow').firstElementChild; if (e.__mine) return true; e.__mine = 1; return false; }); await row();
    db.options[3].updated_at = '2027-01-01T00:00:00Z'; await p.evaluate(() => TC_TEST.refresh()); ok(await row() && await p.evaluate(() => TC_TEST.ui.due), 'news about another mix does not redraw the page while it plays');
    await p.evaluate(() => TC_TEST.PL.pause()); await p.waitForFunction(() => !TC_TEST.ui.due); ok(!await row(), 'but does when it stops');
    await p.click('#oPlay'); await plays(p); await row(); db.options[0].updated_at = '2027-01-02T00:00:00Z'; await p.evaluate(() => TC_TEST.refresh()); ok(!await row(), 'news about the two songs on screen shows at once');
  }
  { // ---- the first type is how the PC mixed the pair, and older versions go by today's names
    const over = JSON.parse(JSON.stringify(O.blend)); over.def.recipe.mix = 'layer';
    const db = db0({ '1-2-4-1': O.blend, '1-2-2-1': over }), v = db.options[1]; v.data.variant = { n: 2, what: 'Cruise, 8-bar overlap', why: 'You suggested: cruise.', by: 'you' };
    const p = await T.phone(db, { w: 360, h: 780 }); await p.open('research-next.html');
    const first = async id => { await sel(p, id); await p.waitForTimeout(100); return p.evaluate(() => [document.querySelector('[data-style]').innerText.trim(), document.querySelector('#oLine b').textContent].join()); };
    ok(await first('1-2-4-1') === 'Bass swap,Bass swap' && await first('1-2-2-1') === 'Vocal over,Vocal over', 'a vocal over is called that, on its button and above it');
    await p.click('[data-fx="echo"]'); await p.waitForTimeout(100);
    ok(await p.innerText('[data-style]') === 'Bass swap', 'with an effect on it is a bass swap');
    ok(await p.evaluate(() => { const v = TC_TEST.OPTS()['1-2-2-1'].data.variant; return v.what + v.why; }) === 'Low-pass blend, 8-bar overlapYou suggested: low-pass blend.', 'older names show as today\'s');
    ok(await p.$eval('[data-way="1-2-2-1"]', e => e.innerText.includes('8 bars') && [...e.querySelectorAll('.wn,.wh')].every(x => x.scrollWidth <= x.clientWidth + 1)), 'and fit their tile');
  }
  { // ---- what a rating says
    const db = db0({ '1-2-4-1': O.blend, '1-2-2-1': O.echo, '2-3-4-1': O.blend }), p = await T.phone(db); await p.open('research-next.html');
    const rated = async (id, acts, r = 4) => {
      await sel(p, id); await plays(p); for (const a of acts) { await p.click(a); await plays(p); }
      const n = db.ratings.length; await p.click(`[data-or="${r}"]`); await p.waitForTimeout(3600);
      const x = db.ratings[n]; if (r === 4) await p.evaluate(() => { TC_TEST.ui.style = 'tower'; TC_TEST.ui.bars = TC_TEST.ui.fx = null; });
      return x || {};
    };
    let r = await rated('1-2-4-1', []);
    ok(r.style === 'tower' && r.mix_fp === 'live-blend', `the unchanged mix is rated as itself, in the version that played (${r.style})`);
    r = await rated('1-2-4-1', ['[data-style="glide"]', '#oBars']);
    ok(r.style === 'glide:16', `type and length as before (${r.style})`);
    r = await rated('1-2-4-1', ['[data-fx="echo"]', '[data-fx="flanger"]']);
    ok(r.style === 'tower:8+echo+flanger', `effects are part of what was rated (${r.style})`);
    r = await rated('1-2-2-1', []);
    ok(r.style === 'tower' && r.mix_fp === 'live-echo', 'a mix that has an effect of its own is rated as itself');
    r = await rated('1-2-2-1', ['[data-fx="echo"]']);
    ok(r.style === 'tower:8+', `taking it off is another version (${r.style})`);
  }
  { // ---- the reverb's level, for one mix: hold its button, or tap it on the waveform
    const db = db0({ '1-2-4-1': O.blend }), p = await T.phone(db, { w: 360, h: 780, dsf: 2 }); await p.open('research-next.html'); await sel(p, '1-2-4-1'); await plays(p);
    const there = () => p.locator('#tcLevel').count(), fx = () => p.evaluate(() => { const r = TC_TEST.heard(TC_TEST.OPTS()['1-2-4-1']).def.recipe; return r.fx.join('+') + '=' + (r.reverb_level || 100); });
    const cdp = await p.context().newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const mid = async s => { const b = await p.locator(s).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const hold = async () => { const [x, y] = await mid('[data-fx="reverb"]'); await touch('touchStart', x, y); await p.waitForTimeout(700); await touch('touchEnd'); await p.waitForTimeout(150); };
    const set = async v => { await p.$eval('#tcLevel input', (i, v) => { i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, v); await p.waitForTimeout(400); };
    ok(await there() === 0, 'nothing of it shows on the page');
    await hold(); ok(await there() === 1 && await fx() === 'reverb=100', 'holding the button turns the reverb on and opens its level: ' + await fx());
    ok(await wide(p) <= 0, 'it fits 360 px'); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'live-level-360.png') });
    await set(60); ok(await fx() === 'reverb=60' && !(await at(p)).paused, 'moving it is heard at once, without a stop: ' + await fx());
    await p.tap('#oLine'); ok(await there() === 0, 'a tap beside it closes it');
    const spot = await p.evaluate(() => { const o = TC_TEST.heard(TC_TEST.OPTS()['1-2-4-1']), g = TC_TEST.geom(o), s = TC_TEST.fxSpans(g, o.def, ['reverb'])[0], b = document.getElementById('oWave').getBoundingClientRect(); return { x: b.left + (s.t0 + s.t1) / 2 / g.secs * b.width, y: b.top + b.height * .35, low: b.top + b.height * .8, t: (s.t0 + s.t1) / 2 }; });
    await p.waitForTimeout(500); const b0 = await at(p); await p.touchscreen.tap(spot.x, spot.y); await p.waitForTimeout(150);
    ok(await there() === 1 && await p.innerText('#tcLevel output') === '60%' && Math.abs((await at(p)).t - b0.t) < 1.5, 'a tap on the reverb in the waveform opens it too, and does not jump');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'live-level-wave-360.png') });
    await p.touchscreen.tap(spot.x, spot.low); await p.waitForTimeout(150); ok(await there() === 0 && Math.abs((await at(p)).t - b0.t) < 2.5, 'the tap that closes it does not jump either');
    await p.waitForTimeout(500); await p.touchscreen.tap(spot.x, spot.low); await p.waitForTimeout(300); ok(Math.abs((await at(p)).t - spot.t) < 1.5 && await there() === 0, 'a tap on B under it jumps as before');
    const n = db.ratings.length; await p.click('[data-or="4"]'); await p.waitForTimeout(3600); ok((db.ratings[n] || {}).style === 'tower:8+reverb=60', 'the rating says the level: ' + (db.ratings[n] || {}).style);
    await p.tap('[data-fx="reverb"]'); await p.waitForTimeout(200); ok(await fx() === '=100' && await there() === 0, 'a short tap still just switches the reverb: ' + await fx());
  }
  { // ---- from the picked folder
    const db = db0(); for (const k of ['1-2-4-1', '1-2-2-1']) db.options.find(o => o.id === k).data.live.parts = null;
    const p = await T.phone(db, { w: 360, h: 780, dsf: 2 }); await p.open('research-next.html');
    ok(await p.locator('[data-fx]').count() === 0 && await p.evaluate(() => !TC_TEST.tcOK(TC_TEST.OPTS()['1-2-4-1'])), 'no parts and no folder: as before, without effects');
    await p.click('#oGear'); ok(await wide(p) <= 0, 'Settings fits 360 px');
    await p.locator('#sMusic').scrollIntoViewIfNeeded(); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'live-folder-360.png') }); await p.click('[data-close]');
    const said = await pick(p, folder());
    ok(said === 'Found 2 of the 2 songs in this list.', 'says how many songs it found: ' + said);
    ok(await p.evaluate(() => TC_TEST.TC.SND.size) === 0, 'picking the folder reads no song');
    db.fetched = []; await sel(p, '1-2-4-1'); await plays(p);
    ok(!db.fetched.length, 'plays from the folder and loads nothing');
    ok(await p.evaluate(async () => { const S = await Promise.all(TC_TEST.TC.SND.values()); return S.length === 2 && S[0].buf.duration < 25 && S[1].buf.duration < 60; }), 'only the part a mix can use stays in memory');
    ok(!db.calls.some(c => /insert|upload/.test(c)), 'nothing from the folder is sent anywhere');
  }
  { // ---- a file with the right name and another song in it: the part is used
    const db = db0(), p = await T.phone(db); await p.open('research-next.html');
    await pick(p, folder(true)); await sel(p, '1-2-4-1'); await plays(p);
    ok(await p.evaluate(() => TC_TEST.TC.deck.map(k => k[0]).join()) === 'p,f', 'another song under the same name is not used: that one comes from its part');
  }
  { // ---- neither, or it fails: as before
    const db = db0(); db.audio[partOf('b')] = null;
    const p = await T.phone(db); await p.open('research-next.html'); await sel(p, '1-2-4-1'); await plays(p, 'mp3'); await p.waitForTimeout(400);
    ok(db.fetched.includes('p/1-2-4-1-1.mp3'), 'a part that does not load: the preview plays instead');
    ok(/preview/.test(await toastText(p)), 'and it says so: ' + await toastText(p));
    ok(await p.locator('[data-fx]').count() === 0, 'and offers no effects then');
    const db2 = db0(); db2.audio[partOf('a')] = fs.readFileSync(path.join(dir, 'parts', partOf('a'))).subarray(40000);
    const q = await T.phone(db2); await q.open('research-next.html'); await sel(q, '1-2-4-1'); await plays(q, 'mp3');
    ok(true, 'a damaged part (no start mark): the preview plays');
    const db3 = db0({}), r = await T.phone(db3); await r.open('research-next.html'); await sel(r, '1-2-4-1'); await plays(r, 'mp3');
    ok(true, 'an older PC that sends no definition: the preview plays');
    await r.click('#oGear'); ok(await r.locator('#sMusic').count() === 0, 'and there is no Music folder button');
    const db4 = db0(), s = await T.phone(db4); await s.addInitScript(() => { delete window.AudioWorkletNode; }); await s.open('research-next.html'); await sel(s, '1-2-4-1'); await plays(s, 'mp3');
    ok(true, 'a browser without the live player: the preview plays');
  }
  { // ---- someone else with Research access
    const db = db0(), p = await T.phone(db, { uid: H.GUEST }); await p.open('research-next.html'); await sel(p, '1-2-4-1'); await plays(p, 'mp3');
    ok(!db.fetched.includes(partOf('a')), 'someone else hears the preview and never asks for a part');
    await p.click('#oGear'); ok(await p.locator('#sMusic').count() === 0, 'and has no Music folder button');
  }
  { // ---- a mix that has no preview on the phone plays too
    const db = db0(); const o = db.options.find(x => x.id === '1-2-4-1'); o.preview_path = null; o.data.pv = null; o.data.has_pv = false;
    const p = await T.phone(db); await p.open('research-next.html'); await sel(p, '1-2-4-1'); await plays(p);
    ok((await at(p)).on, 'a mix without a preview plays live');
    db.options.find(x => x.id === '1-2-2-1').data.live = O['12 bars'];
    const q = await T.phone(db); await q.open('research-next.html'); await sel(q, '1-2-2-1'); await plays(q);
    ok((await at(q)).bars === 12 && await q.textContent('#oBarsN') === '12', "a mix's own length is kept, also when it is not 4, 8 or 16");
    ok(await q.evaluate(() => { const T = TC_TEST, o = T.OPTS()['1-2-2-1']; for (const s of ['tower', 'glide', 'cruise', 'climb', 'formation', 'descent', 'handoff', 'merge', 'direct']) { T.ui.style = s; const h = T.heard(o), g = T.geom(h), M = T.mixOf(h, g);
      for (let t = 0; t < g.secs; t += 0.5) for (const v of [M.gA(t), M.gB(t), ...M.bandA(t), ...M.bandB(t), M.fA ? M.fA(t) : 0, M.fB ? M.fB(t) : 0]) if (!(v >= 0 && v <= 1)) return s;
      if (M.gA(0) !== 1 || M.gA(g.aOut + 0.1) !== 0 || M.gB(g.aOut + 0.1) !== 1) return s; } return 'ok'; }) === 'ok', 'the drawn curves of every type start with A and end with B');
  }
}

// A change while it plays: the sound never stops, and what plays afterwards is the new mix on the same beat.
async function seamless(T) {
  { // the songs and the mix are in the player before the tap, so Play starts at once
    const p = await T.phone(db0()); await p.open('research-next.html');
    const id = await p.evaluate(() => TC_TEST.ui.sel);
    if (id !== '1-2-4-1') { await sel(p, '1-2-4-1'); await plays(p); await p.evaluate(() => { TC_TEST.PL.pause(); }); }
    else {
      await p.waitForFunction(() => TC_TEST.TC.mix, null, { timeout: 10000 });
      T.ok(await p.evaluate(() => TC_TEST.PL.paused && !TC_TEST.TC.node.playing), 'the mix on screen is loaded before the tap, silently');
      await p.evaluate(() => { window.__l = 0; for (const k of ['track', 'mix']) { const f = TcPlayer.prototype[k]; TcPlayer.prototype[k] = function (...a) { __l++; return f.apply(this, a); }; } });
      const t0 = Date.now(); await p.click('#oPlay'); await plays(p); const ms = Date.now() - t0;
      T.ok(await p.evaluate(() => __l) === 0 && ms < 700, `Play starts at once (${ms} ms), nothing left to load`);
    }
  }
  { // a sound card at 192 kHz would make the player do up to 16 times the work: the page's sound stays at 48 kHz
    const p = await T.phone(db0()); await p.addInitScript(() => { const A = window.AudioContext; window.AudioContext = class extends A { constructor(o) { super(o || { sampleRate: 192000 }); } }; });
    await p.open('research-next.html'); await sel(p, '1-2-4-1'); await plays(p);
    T.ok(await p.evaluate(() => TC_TEST.actx().sampleRate) === 48000 && (await at(p)).on, 'a 192 kHz sound card: plays at 48 kHz');
  }
  const { ok } = T, db = db0(), p = await T.phone(db); await p.open('research-next.html');
  await sel(p, '1-2-4-1'); await plays(p);
  await p.evaluate(async () => {
    const c = TC_TEST.actx(), code = 'registerProcessor("rec", class extends AudioWorkletProcessor { process([i]) { if (i[0]) { let m = 0; for (const v of i[0]) m = Math.max(m, Math.abs(v)); this.port.postMessage([currentTime, m, i[0][0], i[0][127]]); } return true; } });';
    await c.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
    const r = window.__rec = new AudioWorkletNode(c, 'rec'); window.__got = []; r.port.onmessage = m => __got.push(m.data); TC_TEST.TC.node.node.connect(r); r.connect(c.destination);
    window.__stops = 0; const f = TC_TEST.TC.node.pause; TC_TEST.TC.node.pause = function () { __stops++; return f.call(this); };
  });
  const change = async (what, act, from = 12) => {
    await jump(p, from); await plays(p); await p.waitForTimeout(400);
    const settled = () => p.waitForFunction(() => TC_TEST.TC.mix && TC_TEST.TC.def === TC_TEST.TC.want, null, { timeout: 5000 });
    await p.evaluate(() => { __got.length = 0; __stops = 0; window.__t = []; window.__iv = setInterval(() => __t.push(TC_TEST.PL.time), 10); });
    const t0 = Date.now(); await act(); await settled(); const ms = Date.now() - t0; await p.waitForTimeout(400);
    const r = await p.evaluate(() => {
      clearInterval(__iv); let quiet = 0, run = 0, holes = 0, jump = 0;
      for (let i = 0; i < __got.length; i++) { run = __got[i][1] < 1e-4 ? run + 1 : 0; quiet = Math.max(quiet, run); if (i) { if (__got[i][0] - __got[i - 1][0] > 0.004) holes++; jump = Math.max(jump, Math.abs(__got[i][2] - __got[i - 1][3])); } }
      return { quiet: quiet * 128 / TC_TEST.actx().sampleRate * 1000, holes, jump, stops: __stops, back: Math.min(...__t.slice(1).map((t, i) => t - __t[i])) };
    }), x = await at(p);
    ok(r.stops === 0 && r.quiet < 12, `${what}: no pause (quietest stretch ${r.quiet.toFixed(0)} ms, heard after ${ms} ms)`);
    ok(Math.abs(x.core - x.beat) < 0.6 && Math.abs(x.secs - x.end) < 0.01 && !x.paused, `${what}: page and player agree on the beat (${x.beat.toFixed(1)}, ${x.core.toFixed(1)})`);
    return x;
  };
  ok((await change('another type', () => p.click('[data-style="climb"]'))).mix === 'climb', 'and it is the new type');
  await change('an effect', () => p.click('[data-fx="echo"]')); await change('reverb', () => p.click('[data-fx="reverb"]'));
  await change('loop roll', () => p.click('[data-fx="loop_roll"]')); await change('16 bars', () => p.click('#oBars')); await change('4 bars', () => p.click('#oBars'));
  await change('Drop swap', () => p.click('[data-style="direct"]')); await change('back from it', () => p.click('[data-style="glide"]'));
  const x = await change('seven taps in a second', async () => { for (const s of ['cruise', 'climb', 'descent', 'merge', 'glide', 'handoff', 'cruise']) { await p.evaluate(s => document.querySelector(`[data-style="${s}"]`).click(), s); await p.waitForTimeout(130); } });
  ok(x.mix === 'cruise' && await p.evaluate(() => TC_TEST.TC.mix.includes('|cruise|')), 'the last tap wins');
  // pause and seek half way through a change
  await jump(p, 12); await plays(p); await p.evaluate(() => { document.querySelector('[data-style="merge"]').click(); TC_TEST.PL.pause(); }); await p.waitForTimeout(500);
  const a = await at(p); await p.click('#oPlay'); await plays(p); const b = await at(p);
  ok(a.paused && b.mix === 'merge' && b.beat - a.beat > -0.2 && b.beat - a.beat < 1.2, 'pause during a change: goes on in the new type from there');
  await p.evaluate(() => { document.querySelector('[data-style="glide"]').click(); TC_TEST.PL.seek(6); }); await plays(p); await p.waitForTimeout(300); const c = await at(p);
  ok(c.mix === 'glide' && c.t > 6 && c.t < 8 && Math.abs(c.core - c.beat) < 0.6, 'a jump during a change lands where you tapped');
  // the old mix ends before the new one is ready
  await p.evaluate(() => { TC_TEST.PL.seek(TC_TEST.PL.secs - 0.25); }); await plays(p); await p.click('[data-style="climb"]'); await p.waitForTimeout(1200); const d = await at(p);
  ok(d.mix === 'climb' && !d.paused && Math.abs(d.core - d.beat) < 0.6, 'a change right at the end carries on normally');
}

// What the page sends to the speaker against the player on its own with the two whole songs.
async function sound(T) {
  const { ok } = T;
  const db = db0({ '1-2-4-1': O.blend, '1-2-2-1': O.cut });
  const capture = async (p, from, secs) => p.evaluate(async ([from, secs]) => {
    const T = TC_TEST, c = T.actx();
    if (!window.__rec) {
      const code = 'registerProcessor("rec", class extends AudioWorkletProcessor { constructor() { super(); this.k = false; this.port.onmessage = m => { this.k = m.data; }; } process([i]) { if (this.k && i[0]) this.port.postMessage([i[0].slice(), (i[1] || i[0]).slice()]); return true; } });';
      await c.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
      window.__rec = new AudioWorkletNode(c, 'rec', { channelCount: 2, channelCountMode: 'explicit' }); T.TC.node.node.connect(window.__rec); window.__rec.connect(c.destination);
    }
    T.PL.pause(); await new Promise(r => setTimeout(r, 200));
    const got = []; window.__rec.port.onmessage = m => got.push(m.data); window.__rec.port.postMessage(true);
    const o = T.OPTS()[T.ui.sel], h = T.heard(o); await T.PL.start(o, from);
    await new Promise(r => setTimeout(r, secs * 1000 + 600)); window.__rec.port.postMessage(false); T.PL.pause();
    const flat = k => { const x = new Float32Array(got.length * 128); got.forEach((b, i) => x.set(b[k], i * 128)); return x; };
    const L = flat(0), R = flat(1); let i0 = 0; while (i0 < L.length && L[i0] === 0 && R[i0] === 0) i0++;
    // the player alone, whole songs
    const sr = c.sampleRate, n = Math.floor(secs * sr), off = new OfflineAudioContext(2, n + 1024, sr), q = await TcPlayer.create(off, 'player/');
    for (const [d, f] of [[0, 'whole-a'], [1, 'whole-b']]) await q.track(d, await off.decodeAudioData(await (await fetch('/__audio/' + f)).arrayBuffer()));
    const info = await q.mix(h.def); await q.seek(info.start + from); await q.play();
    const out = await off.startRendering(), l = out.getChannelData(0); let j0 = 0; while (l[j0] === 0) j0++;
    let err = 0, sum = 0; const skip = 256;                      // the first block carries the last mix's volume over
    for (const [x, y] of [[L, l], [R, out.getChannelData(1)]]) for (let i = skip; i < n - 2048; i++) { const d = x[i0 + i] - y[j0 + i]; err += d * d; sum += y[j0 + i] ** 2; }
    let best = 0, top = -2; const seg = Math.floor(sr * 3), mid = Math.floor(n / 2 - seg / 2);
    for (let lag = -240; lag <= 240; lag++) { let xy = 0, xx = 0, yy = 0; for (let i = mid; i < mid + seg; i += 3) { const a = L[i0 + i + lag], b = l[j0 + i]; xy += a * b; xx += a * a; yy += b * b; } const r = xy / Math.sqrt(xx * yy + 1e-20); if (r > top) { top = r; best = lag; } }
    let pw = 0, ow = 0; for (let i = skip; i < n - 2048; i++) { pw += L[i0 + i] ** 2; ow += l[j0 + i] ** 2; }
    return { db: 10 * Math.log10(err / sum), lag: best / sr * 1000, r: top, level: 10 * Math.log10(pw / ow), sr };
  }, [from, secs]);
  const files = O.blend.files; db.audio['whole-a'] = fs.readFileSync(path.join(dir, 'songs', files.a)); db.audio['whole-b'] = fs.readFileSync(path.join(dir, 'songs', files.b));
  const cases = [['1-2-4-1', 'blend', []], ['1-2-4-1', 'Filter build with echo over 16 bars', ['[data-style="climb"]', '[data-fx="echo"]', '#oBars']], ['1-2-2-1', 'Drop swap', []]];
  for (const from of ['folder', 'parts']) {
    const p = await T.phone(db); await p.open('research-next.html'); if (from === 'folder') await pick(p, folder());
    for (const [id, name, acts] of cases) {
      await p.evaluate(() => { TC_TEST.ui.style = 'tower'; TC_TEST.ui.bars = TC_TEST.ui.fx = null; });
      await sel(p, id); await plays(p); for (const a of acts) { await p.click(a); await plays(p); }
      const x = await at(p), g = await capture(p, x.secs - 8 - 12, 14);
      if (from === 'folder') ok(g.db < -60, `${name}, songs from the folder: the same samples as the player with the whole songs (difference ${g.db.toFixed(0)} dB at ${g.sr} Hz)`);
      // the player lines the kicks up from what it hears and leaves less than 3 ms alone, so right at that edge MP3 and original can differ by 3 ms
      else ok(Math.abs(g.lag) < 1 && g.r > 0.85 && Math.abs(g.level) < 0.6, `${name}, from the parts: ${g.lag.toFixed(2)} ms apart, ${g.level.toFixed(2)} dB, match ${g.r.toFixed(3)} (difference ${g.db.toFixed(0)} dB, MP3 against the original)`);
    }
  }
}

// songs copied to the phone (tower/keep.js) play with no parts from the PC, in every type and effect, also with the screen off
async function kept(T) {
  const { ok } = T, o = JSON.parse(JSON.stringify(O.blend)); o.parts = null; const db = db0({ '1-2-4-1': o }), f = o.files;
  db.audio['whole-a'] = fs.readFileSync(path.join(dir, 'songs', f.a)); db.audio['whole-b'] = fs.readFileSync(path.join(dir, 'songs', f.b));
  const p = await T.phone(db); await p.open('research-next.html'); ok(!await p.evaluate(() => TC_TEST.tcOK(TC_TEST.OPTS()['1-2-4-1'])), 'no parts and no songs: it has to wait for the PC');
  await p.evaluate(async f => { for (const k of 'ab') await TCKeep.go([{ key: TCKeep.songKey(f[k], 0), kind: 'song', name: f[k], size: 0, get: async () => (await fetch('/__audio/whole-' + k)).blob() }]); }, f);
  await p.open('research-next.html', '&again'); db.fetched.length = 0; await sel(p, '1-2-4-1'); await plays(p); ok(true, 'after a reload the copies on the phone play the mix live');
  const types = await p.$$eval('[data-style]', e => e.map(x => x.dataset.style)), fx = await p.$$eval('[data-fx]', e => e.map(x => x.dataset.fx)), silent = [];
  const heard = () => p.evaluate(async () => { const n = TC_TEST.TC.node.node, c = TC_TEST.actx(), a = c.createAnalyser(); n.connect(a); const x = new Float32Array(2048); let top = 0; for (let i = 0; i < 8; i++) { await new Promise(r => setTimeout(r, 30)); a.getFloatTimeDomainData(x); top = Math.max(top, ...x.map(Math.abs)); } n.disconnect(a); return top; });
  for (const t of types) { await p.evaluate(t => { TC_TEST.ui.fx = null; document.querySelector(`[data-style="${t}"]`).click(); }, t); await plays(p); await p.waitForTimeout(250); await jump(p, 6); await plays(p); const v = await p.evaluate(() => TC_TEST.PL.mode); if (v !== 'tc' || await heard() < .005) silent.push(t); }
  await p.evaluate(() => { document.querySelector('[data-style="tower"], [data-style]').click(); });
  for (const x of fx) { await p.evaluate(x => document.querySelector(`[data-fx="${x}"]`).click(), x); await plays(p); await p.waitForTimeout(250); await jump(p, 6); await plays(p); const q = await at(p); if (!q.fx.includes(x) || await heard() < .005) silent.push(x); await p.evaluate(x => document.querySelector(`[data-fx="${x}"]`).click(), x); }
  ok(types.length === 9 && fx.length === 6 && !silent.length, `${types.length} types and ${fx.length} effects play live from the copies ${silent.join()}`); ok(!db.fetched.some(n => /mp3|whole/.test(n)), 'and nothing is loaded for them');
  await jump(p, 1); await plays(p); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); const a = await at(p); await p.waitForTimeout(1500); const b = await at(p);
  ok(b.on && !b.paused && b.t > a.t + 1 && await p.evaluate(() => TCNow.held && navigator.mediaSession.playbackState === 'playing' && / into /.test(navigator.mediaSession.metadata.title)), 'screen off: the live mix goes on, and the lock screen has it');
  await p.evaluate(() => TC_TEST.PL.pause()); ok(await p.evaluate(() => !TCNow.held), 'paused: the silent sound stops too');
  // 2 s after Pause the page lets go of the sound output; looking at another mix doesn't wake it; Play does, and the mix goes on
  const st = () => p.evaluate(() => TC_TEST.actx().state);
  ok(await st() === 'running', 'right after Pause the sound output is still held');
  await p.waitForFunction(() => TC_TEST.actx().state === 'suspended', null, { timeout: 4000 }); ok(true, 'two seconds after Pause the page lets go of the sound output');
  await p.evaluate(() => { const T = TC_TEST; T.TC.ahead(T.OPTS()[T.ui.sel]); }); await p.waitForTimeout(700); ok(await st() === 'suspended', 'getting a mix ready does not take it again');
  const t0 = (await at(p)).t; await p.click('#oPlay'); await plays(p); await p.waitForTimeout(900); const w = await at(p);
  ok(await st() === 'running' && w.on && w.t > t0 + .5, 'Play takes it again and the mix goes on from where it was');
}

(async () => {
  const T = await H.start();
  try { if (!only || only === 'play') await playing(T); if (!only || only === 'change') await seamless(T); if (!only || only === 'sound') await sound(T); if (!only || only === 'kept') await kept(T); }
  catch (e) { T.ok(false, 'stopped: ' + e.stack.split('\n').slice(0, 6).join(' | ')); }
  for (const d of TMP) fs.rmSync(d, { recursive: true, force: true });
  await T.stop();
})();
