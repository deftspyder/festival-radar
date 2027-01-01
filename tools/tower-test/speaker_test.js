// tower/app-shell.js, a Google speaker plays instead of the phone: with a pretend app that says which speaker is in use and keeps the sound it is given.
// Checks what reaches the speaker (and that the phone is silent meanwhile) for audio elements and the live player, and what happens when a speaker fails or goes away.
// Run: node tools/tower-test/speaker_test.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), assert = require('assert'), http = require('http');
const root = path.resolve(__dirname, '../..');
// a mix of two made-up songs, 124 and 128 BPM
const MIX = {"mixdef_version": 1, "id": "t", "source": "generated", "recipe": {"style": "blend", "mix": null, "fx": [], "swap": 0.5, "overlap": 8, "mode": "keylock", "shift": 0, "both_bass": true}, "compiled_from": {"candidate": "t", "kind": null, "score": null}, "tempo": {"overlap_beats": 32, "a_beat_s": 0.483871, "b_beat_s": 0.46875, "b_mult": 1, "glide": "linear_beat_length", "keylock": true, "b_shift_semitones": 0, "overlap_s": 15.2495}, "swap_at": 16, "a": {"track": 1, "section": 2, "grid": {"bpm": 124.0, "bar_len_s": 1.935484, "bar0_s": 0.0, "grid_source": "test", "analysis_fp": "719ff24860bc"}, "loop": {"bar": 16, "len_bars": 4, "len_beats": 16, "start_s": 30.9677, "start_beat": 63.9999}, "claim_from_s": 30.9677, "claim_from_beat": 63.9999, "consumed_to_s": 38.7096, "consumed_to_beat": 79.9999, "out_at": 32}, "b": {"track": 2, "section": 1, "grid": {"bpm": 128.0, "bar_len_s": 1.875, "bar0_s": 0.0, "grid_source": "test", "analysis_fp": "263c2ce00f09"}, "entry_s": 15.0, "entry_beat": 32.0, "start_s": 15.0, "start_beat": 32.0, "end_s": 30.0, "end_beat": 64.0, "audible_from": 0}, "lanes": [{"deck": "a", "control": "volume", "interp": "linear", "points": [{"at": 0.0, "v": 1.0}, {"at": 16.0, "v": 1.0}, {"at": 32.0, "v": 0.0}]}, {"deck": "b", "control": "volume", "interp": "linear", "points": [{"at": 0.0, "v": 0.0}, {"at": 16.0, "v": 1.0}]}, {"deck": "a", "control": "eq_low", "interp": "linear", "points": [{"at": 16.0, "v": 1.0}, {"at": 17.0, "v": 0.0}]}, {"deck": "b", "control": "eq_low", "interp": "linear", "points": [{"at": 16.0, "v": 0.0}, {"at": 17.0, "v": 1.0}]}], "events": [], "requires": ["eq_low", "keylock", "loop", "tempo_glide", "volume"], "declick_ms": 5, "fingerprint": "0f1f726de7293727"};
function wav(secs, hz) { const n = 48000 * secs, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(48000, 24); b.writeUInt32LE(96000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(8000 * Math.sin(2 * Math.PI * hz * i / 48000)), 44 + 2 * i); return b; }
const A = wav(60, 400), B = wav(60, 900);
const serve = cors => new Promise(ok => { const s = http.createServer((q, r) => { const u = q.url.split(/[?#]/)[0];
  if (u === '/a.wav' || u === '/b.wav') { const b = u === '/a.wav' ? A : B, m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''), from = m ? +m[1] : 0, to = m && m[2] ? +m[2] : b.length - 1;
    r.writeHead(m ? 206 : 200, { 'content-type': 'audio/wav', 'accept-ranges': 'bytes', 'content-length': to - from + 1, ...(m ? { 'content-range': `bytes ${from}-${to}/${b.length}` } : {}), ...(cors ? { 'access-control-allow-origin': '*' } : {}) }); return r.end(b.subarray(from, to + 1)); }
  if (u === '/page') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<script src="/tower/app-shell.js"></script><script src="/player/player.js"></script>'); }
  fs.readFile(path.join(root, path.normalize(u)), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': u.endsWith('.wasm') ? 'application/wasm' : 'text/javascript' }); r.end(b); }); }).listen(0, '127.0.0.1', () => ok(s)); });
const at = s => `http://127.0.0.1:${s.address().port}`;
// the pretend app, and a record of what is joined to the phone's own way out
const app = () => {
  window.got = []; window.flushes = 0; window.told = [];
  const L = [{ id: 'k', name: 'Kitchen', group: false }, { id: 'g', name: 'Downstairs', group: true }]; let st = { looking: false, list: [], state: 'off', why: '', id: '', name: '' }; st = JSON.parse(sessionStorage.getItem('st') || 'null') || st;      // the app outlives a page
  const keep = () => sessionStorage.setItem('st', JSON.stringify(st)), set = o => { st = { ...st, ...o }; keep(); window.__tcAppSpeakers(st); };
  window.lost = why => set({ state: 'off', why });
  window.TowerApp = { version: () => '1', signIn() {}, playing: on => told.push(on), takeSession: () => '', fileUrl: () => '',
    speakerSound(rate, b64) { const s = atob(b64), d = new Int16Array(Uint8Array.from(s, c => c.charCodeAt(0)).buffer); let z = 0, p = 0; for (let i = 2; i < d.length; i += 2) { if (d[i - 2] < 0 && d[i] >= 0) z++; p = Math.max(p, Math.abs(d[i])); } got.push({ rate, n: d.length / 2, hz: z * rate / (d.length / 2), peak: p }); },
    speakerFlush() { flushes++; },
    call(id, name, args) { const a = JSON.parse(args); setTimeout(() => {
      if (name === 'speakers.find') { st = { ...st, looking: a.on, list: a.on ? L : st.list }; }
      else if (name === 'speakers.use') { const x = L.find(x => x.id === a.id) || { id: '', name: '' }; st = { ...st, id: x.id, name: x.name, why: '', state: a.id ? 'connecting' : 'off' }; if (a.id) setTimeout(() => window.dead ? set({ state: 'off', why: 'failed' }) : set({ state: 'on' }), 60); }
      else if (name !== 'speakers.state') return window.__tcAppReply(id, null, 'unknown');
      keep(); window.__tcAppReply(id, st, null); }, 5); } };
  const out = window.out = new Set(), P = AudioNode.prototype, c = P.connect, d = P.disconnect;
  P.connect = function (n) { if (n instanceof AudioDestinationNode) out.add(this); return c.apply(this, arguments); }; P.disconnect = function () { out.delete(this); return d.apply(this, arguments); };
  // what the phone itself lets hear: the engine or an element, joined straight to the way out
  window.loud = () => [...out].filter(n => (n instanceof MediaElementAudioSourceNode && !n.mediaElement.paused) || (window.pl && n === pl.node)).length;
};
(async () => {
  const srv = await serve(0), far = await serve(1), shut = await serve(0), browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), ctx = await browser.newContext(), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a), until = (f, a) => p.waitForFunction(f, a, { timeout: 8000 }), wait = ms => p.waitForTimeout(ms), ok = s => console.log('ok  ' + s);
  const hears = async (hz, why) => { await ev(() => { got.length = 0; }); await until(hz => got.length > 2 && got.slice(-2).every(g => Math.abs(g.hz - hz) < 15 && g.peak > 2000), hz).catch(async () => assert.fail(`${why}: ${JSON.stringify(await ev(() => got.slice(-3)))}`)); };
  const silent = async why => { await wait(500); await ev(() => { got.length = 0; }); await wait(500); assert.strictEqual(await ev(() => got.length), 0, why); };
  await ctx.addInitScript(app); await p.goto(at(srv) + '/page'); await wait(100);

  // the list, a speaker that doesn't answer, one that does
  await ev(() => { window.changed = 0; TCSpeakers.onchange = () => changed++; return TCSpeakers.find(); });
  assert.deepStrictEqual(await ev(() => [TCSpeakers.list.map(x => x.name), TCSpeakers.looking, TCSpeakers.on, changed]), [['Kitchen', 'Downstairs'], true, null, 1]);
  assert.deepStrictEqual(await ev(async () => { window.dead = 1; const r = await TCSpeakers.use('k'); window.dead = 0; return [r, TCSpeakers.failed, TCSpeakers.on, TCSpeakers.busy]; }), [false, 'k', null, null]);
  ok('the list, and a speaker that fails');

  // an audio element that plays already goes over to the speaker, and back
  await ev(() => { window.a = new Audio('/a.wav'); return a.play(); }); await wait(300); assert.strictEqual(await ev(() => got.length), 0, 'nothing is sent while the phone plays');
  assert.deepStrictEqual(await ev(async () => [await TCSpeakers.use('g'), TCSpeakers.on, TCSpeakers.failed]), [true, { id: 'g', name: 'Downstairs' }, null]);
  await hears(400, 'the song on the speaker'); assert.strictEqual(await ev(() => loud()), 0, 'the phone is silent');
  const secs = await ev(async () => { got.length = 0; const t = performance.now(); await new Promise(r => setTimeout(r, 2000)); return got.reduce((n, g) => n + g.n / g.rate, 0) / ((performance.now() - t) / 1000); }); assert.ok(Math.abs(secs - 1) < .12, 'as much sound as time: ' + secs);
  let f = await ev(() => flushes); await ev(() => a.pause()); await silent('a pause sends nothing'); await ev(() => a.play()); await hears(400, 'going on'); assert.strictEqual(await ev(() => flushes), f, 'pause and go on drops nothing');
  await ev(() => { a.currentTime = 20; }); await until(f => flushes > f, f); await hears(400, 'after a jump');
  await ev(() => { a.src = '/b.wav'; return a.play(); }); await hears(900, 'another song in the same element');
  await ev(() => TCSpeakers.use('')); await silent('disconnected'); assert.strictEqual(await ev(() => a.paused), true, 'disconnecting pauses, so the phone is never suddenly loud'); await ev(() => a.play()); await silent('back on the phone'); assert.strictEqual(await ev(() => loud()), 1, 'Play goes on from the phone');
  ok('a song: to the speaker, pause, go on, jump, another song, back to the phone');

  // the speaker goes away by itself
  await ev(() => TCSpeakers.use('k')); await hears(900, 'again'); await ev(() => lost('gone')); await until(() => a.paused); assert.strictEqual(await ev(() => TCSpeakers.on), null);
  ok('a speaker that goes away: paused, not loud from the phone');

  // songs from another address: one that lets its sound be passed on, one that doesn't
  await ev(() => TCSpeakers.use('k')); await ev(u => { window.b = new Audio(u); return b.play(); }, at(far) + '/a.wav'); await hears(400, 'from another address'); await ev(() => b.pause());
  await ev(u => { b.src = u; return b.play(); }, at(far) + '/b.wav'); await hears(900, 'the next one from there'); await ev(() => b.pause());
  await ev(() => TCSpeakers.use('')); await ev(u => { window.c = new Audio(u); return c.play(); }, at(far) + '/b.wav'); await wait(300); await ev(() => TCSpeakers.use('k')); await hears(900, 'one that was playing already'); await ev(() => c.pause());
  await ev(u => { window.d = new Audio(u); return d.play(); }, at(shut) + '/a.wav'); await silent('can\'t be passed on'); assert.ok(await ev(() => !d.paused && d.currentTime > .3), 'then it plays on the phone');
  await ev(() => d.pause()); await ev(() => d.play()); await wait(300); assert.ok(await ev(() => !d.paused)); await ev(() => d.pause());
  ok('songs from another address');

  // the live player
  await ev(async mix => {
    window.cx = TcPlayer.context(); window.pl = await TcPlayer.create(cx, '/player/'); const buf = async u => cx.decodeAudioData(await (await fetch(u)).arrayBuffer());
    await pl.track(0, await buf('/a.wav')); await pl.track(1, await buf('/b.wav')); window.info = await pl.mix(mix); await pl.seek(info.start); await pl.play();
  }, MIX);
  await until(() => pl.playing); await until(() => got.length && got[got.length - 1].peak > 1000); assert.strictEqual(await ev(() => loud()), 0, 'the phone is silent');
  f = await ev(() => flushes); await ev(() => pl.pause()); await until(() => !pl.playing); await silent('a pause'); await ev(() => pl.play()); await until(() => got.length > 3); assert.strictEqual(await ev(() => flushes), f, 'going on drops nothing');
  await ev(() => pl.pause()); await until(() => !pl.playing); await ev(async () => { await pl.seek(pl.time + 5); await pl.play(); }); assert.ok(await ev(f => flushes > f, f), 'a jump drops what was on its way'); await until(() => pl.playing);
  await ev(() => TCSpeakers.use('')); await until(() => !pl.playing); await ev(() => pl.play()); await silent('back on the phone'); assert.deepStrictEqual(await ev(() => [pl.playing, loud()]), [true, 1]);
  await ev(() => TCSpeakers.use('k')); await until(() => got.length > 2 && !loud()); await ev(() => lost('gone')); await until(() => !pl.playing);
  ok('a live mix: the same');

  // the end of a song: the app hears that it stopped only once the speaker has played the rest; a pause is told at once
  await ev(() => TCSpeakers.use('k')); await ev(() => { window.e = new Audio('/a.wav'); return e.play(); }); await hears(400, 'a last song'); await ev(() => { e.pause(); e.currentTime = 59.2; return e.play(); }); await until(() => e.ended); await wait(1200); assert.strictEqual(await ev(() => told[told.length - 1]), true); await until(() => told[told.length - 1] === false);
  await ev(() => { e.currentTime = 5; return e.play(); }); await until(() => told[told.length - 1]); assert.ok(await ev(async () => { const t = performance.now(); e.pause(); while (told[told.length - 1]) await new Promise(r => setTimeout(r, 5)); return performance.now() - t; }) < 100, 'a pause is told at once'); await ev(() => TCSpeakers.use(''));
  ok('the end of a song, and a pause');

  // another page of the app while a speaker is in use: it stays in use, and what the last page was playing is dropped
  await ev(() => TCSpeakers.use('g')); await p.reload(); await until(() => TCSpeakers.on && TCSpeakers.on.id === 'g' && flushes === 1); await ev(() => { window.a = new Audio('/a.wav'); return a.play(); }); await hears(400, 'on the next page');
  ok('the next page keeps the speaker');

  // an older app, and a browser: nothing of this
  const q = await (await browser.newContext()).newPage(); await q.addInitScript(() => { window.TowerApp = { version: () => '1', playing() {}, takeSession: () => '', call() {} }; }); await q.goto(at(srv) + '/page'); assert.strictEqual(await q.evaluate(() => typeof window.TCSpeakers), 'undefined');
  ok('an older app has no speakers');
  assert.deepStrictEqual(errs, []); await browser.close(); for (const s of [srv, far, shut]) { s.closeAllConnections(); s.close(); }
})().catch(e => { console.error(e); process.exit(1); });
