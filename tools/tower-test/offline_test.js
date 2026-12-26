// Play offline, opening with no signal, and playing with the screen off, on the Tower Control phone app: made-up data
// (demo.js), the real service worker, and a "Dropbox" that this file serves, so its connection can be cut.
// Run: node tools/tower-test/offline_test.js [<folder made by tools/research-test/live_songs.py>]   (the folder adds the mix made on the phone)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '../..'), demo = fs.readFileSync(path.join(__dirname, 'demo.js'), 'utf8'), dir = process.argv[2], SHOTS = process.env.SHOTS;
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', wasm: 'application/wasm', webmanifest: 'application/json' };
const A = 'set_aaaaaaaaaaaa', C = 'set_cccccccccccc', D = 'set_dddddddddddd', CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
let failed = 0; const errs = [], ok = (c, m) => { if (!c) { failed++; process.exitCode = 1; } console.log((c ? 'ok  ' : 'FAILED: ') + m); };
function beat(secs) { const n = 8000 * secs, b = Buffer.alloc(44 + n); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40); for (let i = 0; i < n; i++) b[44 + i] = 128 + 60 * Math.sin(i / 8); return b; }
const SONG = beat(6);                         // 48,044 bytes, the size demo.js says every song has

async function world(live) {                  // one server, one phone
  const st = { cut: 0, asked: [], size: SONG, down: false };
  const srv = require('http').createServer((q, r) => {
    const u = decodeURIComponent(q.url.split(/[?#]/)[0]); if (st.down) return q.socket.destroy(); if (st.hang) return;
    const send = (b, t) => { r.writeHead(200, { 'content-type': t, 'content-length': b.length }); r.end(b); };
    if (u === '/__demo.js') return send(Buffer.from(demo), 'text/javascript');
    if (u.startsWith('/__song/')) { const n = u.slice(8); st.asked.push(n); if (st.cut && st.asked.length > st.cut) { r.writeHead(200, { 'content-length': SONG.length }); r.write(SONG.subarray(0, 9000)); return setTimeout(() => r.destroy(), 30); }
      return send(live && live.bytes[n] || st.size, 'audio/wav'); }
    if (/research-next|\/arrivals\/$/.test(u)) return send(Buffer.from('OTHER PAGE'), 'text/html');
    let f = path.join(root, u); if (f.endsWith('/')) f += 'index.html';
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } const t = TYPES[f.split('.').pop()] || 'text/plain'; send(/\/tower\/(index\.html|sw\.js)$/.test(f) ? Buffer.from(b.toString().replace(CDN, '/__demo.js').replace(/<link rel="(preconnect|stylesheet)" href="https[^>]*>/g, '')) : b, t); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });
  await ctx.addInitScript(f => { window.__FLAGS = f; }, Object.assign({ delay: 100 }, live ? { live: live.flag } : {}));
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  const W = { st, p, ctx, base, browser,
    tap: a => p.click(`[data-a="${a}"]`, { timeout: 5000 }), txt: s => p.textContent(s, { timeout: 5000 }), see: (re, s = '#app', t = 15000) => p.waitForFunction(([r, q]) => new RegExp(r).test((document.querySelector(q) || {}).textContent || ''), [re, s], { timeout: t }),
    go: async (at = '') => { await p.goto('about:blank'); await p.goto(`${base}/tower/${at}`); await p.waitForSelector('.home, .stage, .cards, .done'); },
    shot: n => SHOTS && p.screenshot({ path: path.join(SHOTS, n + '.png') }),
    // Dropbox, connected: every song of the PC's list except those named
    dropbox: (without = []) => p.evaluate(no => { const m = new Map(); TC.D.lib.forEach(y => { if (no.includes(y.title)) return; m.set(TCMusic.fold(y.file), { name: y.file, size: y.size, folder: 'MUSIC', url: async () => '/__song/' + encodeURIComponent(y.file), blob: async () => (await fetch('/__song/' + encodeURIComponent(y.file))).blob() }); }); Object.assign(TCMusic.S.dropbox, { status: 'on', folder: 'MUSIC', files: m, n: m.size }); }, without),
    offline: async on => { st.down = on; await ctx.setOffline(on); },
    done: async () => { await browser.close(); srv.close(); } };
  return W;
}
const parts = {
  async set() {
    const W = await world(), { p, st } = W; await W.go('#set=' + A); await p.waitForFunction(() => TC.D.lib.length);
    await W.tap(`stage:${A}:perform`); ok(/Play offline/.test(await W.txt('.ofp')) && /8 songs can't be copied yet/.test(await W.txt('.ofp')) && /Connect your music/.test(await W.txt('.ofp')), 'no music connected: says so, and leads to Settings');
    await W.dropbox(['Undertow']); await p.evaluate(() => { TC.D.lib.find(y => y.title === 'Undertow').size = 48044; }); await W.tap(`stage:${A}:perform`);
    const t = await W.txt('.ofp'); ok(/7 songs and 7 mixes to this phone, about 98 MB/.test(t) && /1 song can't be copied yet:.*Undertow/.test(t), 'the size before anything is downloaded, and the song that is missing ' + t.slice(0, 160)); ok(!st.asked.length, 'nothing downloaded yet'); await W.shot('1-play-offline');
    await W.tap('offgo:' + A); await W.see('Not ready to play offline yet'); ok(/7 of 8 songs and 7 of 7 mixes/.test(await W.txt('.ofp')) && /Undertow/.test(await W.txt('.ofp')), 'one song missing: not ready, and says which'); await W.shot('2-not-ready');
    await W.dropbox(); await p.evaluate(() => window.dispatchEvent(new Event('online'))); await W.see('Ready to play with no signal', '.ofp'); ok(st.asked.length === 8, 'the missing one follows by itself once it can be reached; nothing twice'); await W.shot('3-ready');
    ok(await p.evaluate(async () => { const f = TC.fileOf(TC.show('set_aaaaaaaaaaaa').items[0]), b = await f.blob(), r = await (await fetch('/__song/x')).arrayBuffer(), a = await b.arrayBuffer(); return f.kind === 'kept' && a.byteLength === r.byteLength && new Uint8Array(a).every((x, i) => x === new Uint8Array(r)[i]); }), 'the copy is the exact file, and it is what plays');
    await W.go('#sets'); await W.see('Offline'); await W.shot('4-sets'); ok((await p.$$('.ofl')).length === 1, 'the list of sets marks the one that is ready');
    // no signal at all
    await p.waitForTimeout(1200); await W.offline(true); st.asked.length = 0; const t0 = Date.now(); await W.go(); ok(/Rooftop/.test(await W.txt('.home')), `opens with no signal, in ${((Date.now() - t0) / 1000).toFixed(1)} s`); await W.shot('5-home-no-signal');
    await p.click('a.acard.edx, a.acard[href*="research"]'); await W.see('needs a signal'); ok(/\/tower\//.test(p.url()), 'Research says it needs a signal instead of a broken page');
    await W.go('#set=' + A); await W.tap(`stage:${A}:perform`); ok(/Ready to play with no signal/.test(await W.txt('.ofp')), 'still ready');
    await W.go('#sets'); await W.tap('listen:' + A); await W.see('Copper Skyline into Night Ferry', '.lsf'); await p.waitForFunction(() => /0:0[1-9]/.test(document.getElementById('lpt').textContent)); ok(true, 'its mixes play with no signal'); await W.shot('6-mixes-no-signal');
    await W.tap(`lm:2:${A}`); await W.see('^Copper Skyline', '.lp b'); await W.tap('step:1'); await W.see('^Night Ferry', '.lp b'); await p.waitForFunction(() => /0:0[1-9]/.test(document.getElementById('lpt').textContent)); await W.see('^Paper Lanterns', '.lp b'); ok(true, 'whole songs play with no signal, one after another; Next works'); await W.shot('7-songs-no-signal');
    // an edit made with no signal is kept and sent later
    await p.evaluate(id => TC.ops(id, [{ op: 'remove_item', occ: 'o8' }]), A); await W.go('#set=' + A); ok(await p.evaluate(id => TC.show(id).items.length, A) === 7 && await p.evaluate(() => TC.pending()) === 1, 'a change made with no signal is still there after closing the app');
    await W.offline(false); await p.evaluate(() => window.dispatchEvent(new Event('online'))); await p.waitForFunction(() => TC.pending() === 0 && !TC.D.old, null, { timeout: 15000 }); ok(true, 'and goes to the PC when the signal is back');
    await p.waitForFunction(() => [...TCKeep.have.values()].filter(x => x.kind === 'song').length === 7, null, { timeout: 15000 }); ok(true, 'a song no longer in the set is cleared off the phone');
    await W.tap(`stage:${A}:perform`); await W.tap('sheet:offrm:' + A); await W.tap('offrm:' + A); await p.waitForFunction(() => TCKeep.have.size === 0); ok(true, 'Take off this phone clears the copies'); await W.done();
  },
  async broken() {
    const W = await world(), { p, st } = W; await W.go('#set=' + D); await p.waitForFunction(() => TC.D.lib.length); await W.dropbox(); await W.tap(`stage:${D}:perform`);
    st.cut = 2; await W.tap('offgo:' + D); await W.see('The connection was lost', '.ofp', 25000); ok(/2 of 4 songs/.test(await W.txt('.ofp')), 'the connection dies half way: what came is kept, half a song is not'); await W.shot('8-connection-lost');
    st.cut = 0; const n = st.asked.length; await W.tap('offgo:' + D); await W.see('Ready to play', '.ofp'); ok(st.asked.length === n + 2, 'Continue only gets the rest');
    // another file under the same name, the same size: it can't be opened, so it is never called ready
    await W.tap('sheet:offrm:' + D); await W.tap('offrm:' + D); st.size = Buffer.alloc(SONG.length, 7); await W.tap('offgo:' + D); await W.see("This phone can't open this file", '.ofp'); ok(/Not ready/.test(await W.txt('.ofp')), 'files the phone cannot open are named, and the set is not ready');
    st.size = SONG; await W.tap('offgo:' + D).catch(() => {}); await W.done();
    const X = await world(); await X.go('#set=' + D); await X.p.waitForFunction(() => TC.D.lib.length); await X.dropbox(); await X.p.evaluate(() => { navigator.storage.estimate = async () => ({ quota: 1e6, usage: 9e5 }); }); await X.tap(`stage:${D}:perform`); await X.tap('offgo:' + D); await X.see("isn't enough free space", '.ofp'); ok(!X.st.asked.length, 'a full phone: said before anything is downloaded'); await X.done();
  },
  async weak() {                              // connected, but nothing answers
    const W = await world(), { p } = W; await W.go(); await p.waitForFunction(() => TCKeep && caches.has('tc-shell-1')); await p.waitForTimeout(1500);
    await W.ctx.addInitScript(() => { const F = window.__FLAGS; F.down = true; }); await p.goto('about:blank'); const t0 = Date.now(); await p.goto(`${W.base}/tower/`); await p.waitForSelector('.home', { timeout: 12000 }); ok(/Rooftop/.test(await W.txt('.home')), `the database can't be reached: opens from the phone in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    W.st.hang = true; await p.goto('about:blank'); const t1 = Date.now(); await p.goto(`${W.base}/tower/`); await p.waitForSelector('.home', { timeout: 12000 }); const s1 = (Date.now() - t1) / 1000; ok(s1 < 8, `a signal so weak that nothing ever answers: opens in ${s1.toFixed(1)} s`); W.st.hang = false;
    await p.evaluate(() => localStorage.removeItem('sb-demo-auth-token')); await W.ctx.addInitScript(() => { window.__FLAGS.session = false; }); await p.goto('about:blank'); await p.goto(`${W.base}/tower/`); await W.see('Sign in first'); ok(await p.evaluate(() => TCKeep.get('snap')) === undefined, 'signed out: nothing is shown from the phone, and it is forgotten'); await W.done();
  },
  async research() {
    const W = await world(), { p, st } = W; await W.go(); await p.waitForFunction(() => TC.D.lib.length); await W.tap('go:settings'); await W.dropbox(); await W.tap('res'); await W.see('songs? to copy', '.sheet'); const t = await W.txt('.sheet'); ok(/17 songs to copy, 1 MB/.test(t), 'every Research song: how many and how big, first ' + t.slice(0, 200)); await W.shot('9-research-songs');
    await W.tap('resgo'); await W.see('17 of 17 here'); ok(st.asked.length === 17, 'copied, and Settings says so'); await W.shot('10-settings'); await W.tap('sheet:resrm'); await W.tap('resrm'); await p.waitForFunction(() => TCKeep.have.size === 0); ok(true, 'and taken off'); await W.done();
  },
  async screen() {                            // the lock screen: what the phone is told, and a call that interrupts
    const W = await world(), { p } = W; await p.addInitScript(() => { window.__H = {}; const o = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession); navigator.mediaSession.setActionHandler = (a, f) => { __H[a] = f; o(a, f); }; });
    await W.go('#sets'); await p.waitForFunction(() => TC.D.lib.length); await W.dropbox(); await W.tap('listen:' + C); await W.tap(`lm:2:${C}`); await W.see('^Salt and Chrome', '.lp b');
    const m = () => p.evaluate(() => [navigator.mediaSession.metadata && navigator.mediaSession.metadata.title, navigator.mediaSession.playbackState].join(' '));
    await p.waitForFunction(() => /0:0[1-9]/.test(document.getElementById('lpt').textContent)); ok(await m() === 'Salt and Chrome playing', 'the lock screen shows the song: ' + await m());
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.waitForFunction(() => navigator.mediaSession.metadata.title === 'Midnight Atlas', null, { timeout: 12000 }); ok(true, 'screen off: the next song follows by itself');
    await p.evaluate(() => __H.nexttrack()); await p.waitForFunction(() => navigator.mediaSession.metadata.title === 'Copper Skyline'); await p.evaluate(() => __H.pause()); await p.waitForTimeout(200); ok(await m() === 'Copper Skyline paused' && await p.getAttribute('.op', 'aria-label') === 'Play', 'next and pause from the lock screen, and the page follows');
    await p.evaluate(() => __H.play()); await p.waitForTimeout(300); ok(await p.getAttribute('.op', 'aria-label') === 'Pause', 'and play'); await W.done();
  },
  async made() {                              // a mix with no recording: made on the phone from its two songs, then played with no signal
    if (!dir) return console.log('skipped: the mix made on the phone (give the folder made by live_songs.py)');
    const L = JSON.parse(fs.readFileSync(path.join(dir, 'live.json'))), o = JSON.parse(JSON.stringify(L.options.echo)), bytes = {}, size = {}; o.parts = null; for (const k of 'ab') { const b = fs.readFileSync(path.join(dir, 'songs', o.files[k])); bytes[o.files[k]] = b; size[k] = b.length; }
    const W = await world({ bytes, flag: { live: o, files: o.files, size, duration: L.duration } }), { p } = W;
    await W.go('#set=' + C); await p.waitForFunction(() => TC.D.lib.length); await W.dropbox(); await W.tap(`stage:${C}:perform`); await W.tap('offgo:' + C); await W.see('Ready to play', '.ofp', 60000);
    const r = await p.evaluate(async () => { const o = [...TC.D.five.values()].flat().find(x => x.id === '1-2-1'), b = await TCKeep.mix(o)(), d = o.data.live.def, sr = 48000, dec = async b => new OfflineAudioContext(2, 1, sr).decodeAudioData(await b.arrayBuffer()), x = (await dec(b)).getChannelData(0);
      const ctx = new OfflineAudioContext(2, x.length, sr), q = await TcPlayer.create(ctx, '../player/'); for (const [i, t] of [[0, 1], [1, 2]]) { const y = TC.D.ref.get('t:' + t); await q.track(i, await dec(await TCKeep.song(y.file, y.size).blob())); }
      const info = await q.mix(d); await q.seek(info.start); await q.play(); const w = (await ctx.startRendering()).getChannelData(0); let e = 0, s = 0; for (let i = 2000; i < x.length - 2000; i++) { e += (x[i] - w[i]) ** 2; s += w[i] ** 2; } return { db: 10 * Math.log10(e / s), secs: x.length / sr, level: Math.sqrt(s / x.length), len: info.end - info.start }; });
    ok(r.db < -60 && r.level > .01 && Math.abs(r.secs - r.len) < 1, `a mix with an echo, made on the phone: the same as the player with the whole songs (${r.db.toFixed(0)} dB apart, ${r.secs.toFixed(1)} s)`);
    await p.waitForTimeout(1200); await W.offline(true); await W.go('#sets'); await W.tap('listen:' + C); await W.tap(`jump:${C}:2`); await W.see('Copper Skyline into Night Ferry', '.lp b'); await p.waitForFunction(() => /0:0[1-9]/.test(document.getElementById('lpt').textContent)); ok(true, 'and it plays with no signal'); await W.done();
  },
};
const only = process.argv.slice(3);
Promise.all(Object.entries(parts).filter(([k]) => !only.length || only.includes(k)).map(([k, f]) => f().catch(e => ok(false, `${k}: ${e.message.split('\n').slice(0, 3).join(' ')} ${(e.stack.match(/offline_test\.js:\d+:\d+/g) || []).join(' ')}`))))
  .then(() => { ok(!errs.length, 'no page errors ' + errs.join(' | ')); console.log(failed ? `${failed} FAILED` : 'All passed.'); process.exit(); });
