// Mixes the phone finds by itself on research-next.html (player/mixfind.js, tower/mixes.js), for two songs the PC has analyzed but sent
// no mix of. Songs are made up (live_songs.py, see live_test.js). What it finds is compared with the PC's in Tower Control's
// engine/web/test_mixfind.py. Run: node tools/research-test/found_test.js <folder> [name of one test]     (SHOTS=<folder>: screenshots)
const H = require('./harness.js'), fs = require('fs'), path = require('path');
const dir = process.argv[2], only = process.argv[3], SHOTS = process.env.SHOTS;
if (!dir || !fs.existsSync(path.join(dir, 'live.json'))) { console.log('First: python tools/research-test/live_songs.py <Tower Control checkout> <folder>, then give that folder.'); process.exit(2); }
const L = JSON.parse(fs.readFileSync(path.join(dir, 'live.json'))), DEF = L.options.blend.def, SONGS = L.options.blend.files, FILES = { a: 'Nobody - Alpha.wav', b: 'Nobody - Bravo.wav' };
const bpm = { 1: 124, 2: 126 }, bar = { 1: 240 / 124, 2: 240 / 126 }, names = ['Groove', 'Groove', 'Peak', 'Breakdown', 'Peak', 'Fade'];
const chroma = Array.from({ length: 12 }, (_, i) => i % 7 ? .2 : 1);
const song = (id, k, more = {}) => Object.assign({ name: 'song' + id, who: ['x' + id], file: FILES[k], bpm: bpm[id], cam: [8, 'A'], level: 6, dur: L.duration[k], bar_len: bar[id], sound: Array.from({ length: 12 }, (_, i) => i % 3 - 1), grid: DEF[k].grid,
  secs: names.slice(0, 5).map((_, i) => ({ i, bar: i * 8, bars: 8, t: i * 8 * bar[id], tonal: .6, vocal: false, bass: i !== 3, loud: .9, energy: i / 4, phrase: true, chroma, in: .7, out: .7, loop: [i * 8, 4, i * 8 * bar[id], .9] })) }, more);
const model = (more = {}) => ({ v: 1, weights: { harmony: 15, tempo: 15, phrasing: 15, energy: 15, clashes: 15, vibe: 15, loudness: 10 }, chunk_w: 12, min_score: 60, per_pair: 3, sound: [-.5, .5], songs: { t1: song(1, 'a'), t2: song(2, 'b', more), t9: song(9, 'a') } });
// the PC has sent nothing for Alpha into Bravo; the set waits on it
function db0(more = {}) {
  const db = H.baseDb(); db.options = db.options.filter(o => !(o.a === 1 && o.b === 2));
  db.songs.slice(0, 2).forEach((s, k) => { Object.assign(s, { bpm: bpm[k + 1], duration: L.duration[k ? 'b' : 'a'] });
    s.sections = names.map((label, i) => Object.assign({ i, label, bar: i * 8, bars: 8, t0: i * 8 * bar[k + 1], t1: (i + 1) * 8 * bar[k + 1] }, label === 'Fade' ? {} : { loop: [i * 8, 4, i * 8 * bar[k + 1]], bass: i !== 3 })); });
  db.edits = []; db.meta.approval = { v: 1, sets: [{ id: 'set_a', name: 'Party', joins: 2, ready: 0, left: 2, needs: [], improve: [] }], queue: [{ pair: 'BB2CC', cands: ['2-3-4-1'], needs: ['set_a|o2>o3'], sets: 1, completes: [] }] };
  db.sets = [{ id: '_shared', value: { v: 1, templates: [], mixes: [], panel: null, seen: 0, model: 'm1' } }, { id: '_model', value: model(more) },
    { id: 'set_a', value: { items: [{ occ: 'o1', track: 1 }, { occ: 'o2', track: 2 }, { occ: 'o3', track: 3 }], joins: [{ key: 'o1>o2', from: 'o1', to: 'o2', status: 'missing' }, { key: 'o2>o3', from: 'o2', to: 'o3', status: 'missing' }] } }];
  return db;
}
const PAIR = '&from=tower&pair=AA2BB&set=set_a', wait = (p, f, a) => p.waitForFunction(f, a, { timeout: 8000 });
const shot = (p, n) => SHOTS && p.screenshot({ path: path.join(SHOTS, n + '.png') });
const ops = db => db.edits.flatMap(e => e.payload.ops), sent = p => wait(p, () => !JSON.parse(localStorage.getItem('tc-set-outbox') || '[]').some(e => !e.id));
const cards = p => p.evaluate(() => [...document.querySelectorAll('#oRow [data-way]')].map(x => x.dataset.way));
async function open(T, db, q, music = true) {
  const p = await T.phone(db, { w: 412, h: 915, dsf: 2 }); await p.open('research-next.html', q);
  if (music) { await p.evaluate(() => TC_TEST.setSheet());      /* its own Settings: from Tower Control the gear leads to the app's */ await p.setInputFiles('#sMusicF', MUSIC); await p.waitForTimeout(150); await p.click('[data-close]'); }
  return p;
}
// a music folder of its own, inside a folder as on a phone
const MUSIC = fs.mkdtempSync(path.join(require('os').tmpdir(), 'music-')); fs.mkdirSync(path.join(MUSIC, 'House'));
for (const k of ['a', 'b']) fs.copyFileSync(path.join(dir, 'songs', SONGS[k]), path.join(MUSIC, 'House', FILES[k].toUpperCase()));
const TESTS = {
  async pair(T, ok) {
    const db = db0(), p = await open(T, db, PAIR); await shot(p, 'found');
    const C = await cards(p), s = await p.evaluate(() => { const T = TC_TEST, o = T.OPTS()[T.ui.sel]; return { id: o.id, found: o.data.found, ok: T.tcOK(o), score: document.querySelector('#oScore').textContent, bad: T.OPTS()['1-9-4-1'] }; });
    ok(C.length >= 2 && C.every(x => /^1-2-/.test(x)) && s.found && s.ok && /^Score \d\d$/.test(s.score), 'two songs your PC sent nothing for: their mixes are there, with a score ' + JSON.stringify([C, s]));
    ok(await p.isVisible('.te-d button.on') && db.edits.length === 0 && db.ratings.length === 0, 'ready to play and rate; nothing asked of your PC');
    await p.click('#oPlay'); await wait(p, () => TC_TEST.PL.on && TC_TEST.PL.mode === 'tc'); ok(true, 'it plays, mixed on the phone');
    await p.click('[data-style="climb"]'); await p.waitForTimeout(100); ok(await p.evaluate(() => TC_TEST.heard(TC_TEST.OPTS()[TC_TEST.ui.sel]).def.recipe.mix) === 'climb', 'every mix type works on it');
    await p.click('.te-d button.on'); await p.waitForTimeout(5500); await sent(p); await p.waitForTimeout(700);
    const [way] = ops(db), R = db.ratings.find(r => r.kind === 'rate');
    ok(way && way.op === 'add_way' && way.found === true && `${way.a}-${way.b}-${way.a_sec}-${way.b_sec}` === s.id && ops(db).length === 1, 'your PC hears of the way first, once ' + JSON.stringify(ops(db)));
    ok(R && R.option_id === s.id && R.rating === 5 && /^climb/.test(R.style) && !R.mix_fp && db.edits[0].id < R.id, 'then your approval of it ' + JSON.stringify(R));
  },
  async takesover(T, ok) {
    const db = db0(), p = await open(T, db, PAIR), id = (await cards(p))[0]; await p.click('.te-d button.on'); await p.waitForTimeout(5500); await sent(p); await p.waitForTimeout(700);
    await p.open('research-next.html', PAIR); ok((await cards(p)).filter(x => x === id).length === 1 && await p.evaluate(i => TC_TEST.OPTS()[i].data.found, id), 'still there after opening the page again');
    db.options.push(Object.assign(H.option(id, 1, 2, db.codes, 1, 91, { rating: 5 }), { updated_at: '2027-01-01T00:00:00Z' })); db.edits[0].synced_at = 'x'; db.edits[0].result = { outcome: 'applied' }; db.sets[0].value.seen = db.edits[0].id;
    await p.open('research-next.html', PAIR);
    ok(await p.evaluate(i => !TC_TEST.OPTS()[i].data.found && localStorage.getItem('tcr-ways') === '[]', id), 'once your PC sends it, its own version is the one used');
  },
  async drag(T, ok) {
    const db = db0(), p = await open(T, db, PAIR), before = await cards(p);
    await p.evaluate(() => { const o = TC_TEST.OPTS()[TC_TEST.ui.sel]; for (let i = 0; i < 5; i++) if (!TC_TEST.OPTS()[`1-2-${o.data.a_sec}-${i}`]) return TC_TEST.MX.moveTo('b', i); });
    const after = await cards(p); ok(after.length === before.length + 1 && before.every(x => after.includes(x)) && await p.locator('#oScore').textContent() === 'No score yet', 'a block dragged on a found mix makes one of yours beside it');
  },
  async nomusic(T, ok) {
    const db = db0(), p = await open(T, db, PAIR, false); await shot(p, 'found-no-music');
    ok(await p.locator('#oAskWay').isVisible() && /music isn't here/.test(await p.locator('#oEmpty').innerText()), 'without the music it says so, and offers your PC');
    await p.click('#oAskWay'); await sent(p); await p.waitForTimeout(400); const id = await p.evaluate(() => TC_TEST.ui.sel);
    ok(ops(db).length === 1 && db.ratings.length === 1 && db.ratings[0].kind === 'request' && db.ratings[0].option_id === id, 'your PC is asked for that mix'); ok(/getting this ready/.test(await p.locator('#oEmpty').innerText()), 'and it says your PC is on it');
  },
  async set(T, ok) {
    const db = db0(), p = await open(T, db, '&from=tower&act=complete&set=set_a'); const keys = await p.evaluate(() => [...document.querySelectorAll('#oNext [data-go], #oNext button')].length);
    ok(await p.evaluate(() => TC_TEST.ui.cp) === 'BB2CC' && /2 to approve/.test(await p.locator('#oCt').innerText()), 'a set: your PC\'s list first, and the pair it has nothing for counts too ' + keys);
    await p.click('[data-or="5"]'); await wait(p, () => TC_TEST.ui.cp === 'AA2BB'); ok((await cards(p)).length >= 2, 'then that pair, with what the phone found');
  },
  async edges(T, ok) {
    let db = db0({ cam: [3, 'B'], bpm: 97, level: 1, sound: Array(12).fill(0).map((_, i) => 1 - i % 3), secs: song(2, 'b').secs.map(s => Object.assign({}, s, { loud: 0, vocal: true, phrase: false, bars: 4 })) }), p = await open(T, db, PAIR, false);
    ok(/no transition to suggest/.test(await p.locator('#oEmpty').innerText()), 'two songs that don\'t go together: it says so'); await shot(p, 'found-none'); await p.close();
    db = db0(); db.sets[1].value.songs.t2 = undefined; p = await open(T, db, PAIR, false); ok(/when your PC has made them/.test(await p.locator('#oEmpty').innerText()), 'a song your PC hasn\'t analyzed: as before'); await p.close();
    db = db0(); delete db.sets[0].value.model; db.sets.splice(1, 1); p = await open(T, db, PAIR, false); ok(/when your PC has made them/.test(await p.locator('#oEmpty').innerText()), 'a PC that isn\'t updated yet: as before'); await p.close();
    db = db0(); p = await open(T, db, '', false); ok(!db.calls.length || await p.evaluate(() => !Object.values(TC_TEST.OPTS()).some(o => o.data.found)), 'Research opened by itself: nothing is added'); await p.close();
    db = db0(); db.admin = false; p = await T.phone(db, { uid: H.GUEST }); await p.open('research-next.html', PAIR); ok(!db.calls.some(c => /tc_set/.test(c)), 'a guest never asks for any of it'); await p.close();
  },
};
(async () => { const T = await H.start(); await Promise.all(Object.entries(TESTS).filter(([k]) => !only || only === k).map(async ([k, f]) => { const say = (c, m) => T.ok(c, `${k}: ${m}`); try { await f(T, say); } catch (e) { say(false, 'stopped: ' + e.message.split('\n').slice(0, 3).join(' ')); } })); await T.stop(); fs.rmSync(MUSIC, { recursive: true }); })();
