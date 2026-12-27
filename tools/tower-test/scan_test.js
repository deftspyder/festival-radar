// Scanning songs on the phone (tower/scanner.js, tower/scan/worker.js) with made-up songs: finishing, pausing, exiting and going on, low
// battery, files that can't be scanned, a lost connection. Whether the answers are the PC's: engine/web/test_scan.py in Tower Control.
// Run: node tools/tower-test/scan_test.js <folder with onnxruntime-web 1.31.1's dist files>
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), root = path.resolve(__dirname, '../..'), ort = process.argv[2];
if (!ort) { console.log('Say where onnxruntime-web/dist is'); process.exit(2); }
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm' }; let failed = 0; const ok = (c, m) => { if (!c) { failed++; process.exitCode = 1; } console.log((c ? 'ok  ' : 'FAILED: ') + m); };
const PAGE = '<!doctype html><script src="../player/tags.js"></script><script src="scanner.js"></script>';
// a made-up song, 16-bit mono WAV: kick, hats and a bass at this BPM, the bass and kick out for 8 bars, with an ID3 tag
const MAKE = `(secs, bpm, key) => { const r = 22050, n = r * secs, x = new Int16Array(n), b = 60 / bpm, q = b * r; let s = 1;
  for (let i = 0; i < n; i++) { const k = Math.floor(i / q), t = (i - k * q) / r, quiet = k >= 64 && k < 96, h = ((i / q + .5) % 1) * b; s = s * 16807 % 2147483647;
    x[i] = 9000 * (quiet ? 0 : (k % 4 ? 1 : 1.4) * Math.sin(6.2832 * (50 * t - 6 * Math.exp(-30 * t))) * Math.exp(-12 * t)) + 5000 * (quiet ? 0 : Math.sin(6.2832 * (Math.floor(k / 16) % 2 ? 55 : 65.4) * i / r) * Math.min(1, t * 8)) + 2500 * (s / 2147483647 - .5) * Math.exp(-50 * h); }
  const T = (id, v) => { const o = new Uint8Array(11 + v.length); [...id].forEach((c, i) => o[i] = c.charCodeAt()); o[7] = v.length + 1; [...v].forEach((c, i) => o[11 + i] = c.charCodeAt()); return o; }, f = [T('TIT2', 'Made up ' + bpm), T('TKEY', key), T('TBPM', String(bpm))], m = f.reduce((a, y) => a + y.length, 0);
  const id = new Uint8Array(10 + m); [73, 68, 51, 3, 0, 0, 0, 0, m >> 7, m & 127].forEach((v, i) => id[i] = v); let at = 10; f.forEach(y => { id.set(y, at); at += y.length; }); const pad = id.length % 2, d = n * 2, h = new DataView(new ArrayBuffer(44)), w = (o, s) => [...s].forEach((c, i) => h.setUint8(o + i, c.charCodeAt()));
  w(0, 'RIFF'); h.setUint32(4, 36 + d + 8 + id.length + pad, true); w(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, r, true); h.setUint32(28, r * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); w(36, 'data'); h.setUint32(40, d, true);
  const c = new DataView(new ArrayBuffer(8)); [...'id3 '].forEach((y, i) => c.setUint8(i, y.charCodeAt())); c.setUint32(4, id.length, true); return new Blob([h, x, c, id, new Uint8Array(pad)], { type: 'audio/wav' }); }`;
(async () => {
  const srv = require('http').createServer((q, r) => { const u = q.url.split('?')[0]; if (u === '/tower/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(PAGE); } fs.readFile(path.join(root, u), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[u.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const browser = await chromium.launch(), base = `http://127.0.0.1:${srv.address().port}/tower/`;
  async function phone(setup) {
    const ctx = await browser.newContext(), p = await ctx.newPage(); p.on('pageerror', e => ok(false, 'page error ' + e.message)); const net = { down: false, asked: 0 };
    await ctx.route('https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/**', q => { net.asked++; if (net.down) return q.abort(); const f = q.request().url().split('/').pop().split('?')[0]; q.fulfill({ body: fs.readFileSync(path.join(ort, f)), contentType: TYPES[f.split('.').pop()], headers: { 'access-control-allow-origin': '*' } }); });
    await p.addInitScript(() => { Object.defineProperty(navigator, 'gpu', { value: undefined, configurable: true }); const b = new EventTarget(); b.level = .8; b.charging = false; window.__bat = b; navigator.getBattery = async () => b; });
    if (setup) await p.addInitScript(setup); await p.goto(base);
    const boot = () => p.evaluate(`{ const make = ${MAKE}; const F = window.F = {}; const add = (n, b) => { F[n] = { name: n, size: b.size, blob: async () => b }; }; add('a.wav', make(62, 126, 'F#m')); add('b.wav', make(62, 122, '8A')); add('short.wav', make(20, 120, 'C')); add('bad.mp3', new Blob(['not a song'.repeat(900)])); window.seen = []; TCScan.on(() => { const R = TCScan.run; if (R) seen.push(R.state + ' ' + R.i + '/' + R.n + ' ' + (R.song || {}).name); }); }`);
    await boot(); return { ctx, p, net, boot, go: L => p.evaluate(L => { window.done = false; TCScan.go(L.map(n => F[n])).then(() => { window.done = true; }); }, L), done: () => p.waitForFunction(() => window.done, null, { timeout: 90000 }), state: s => p.waitForFunction(s => TCScan.run && TCScan.run.state === s, s, { timeout: 60000 }), have: () => p.evaluate(() => [...TCScan.have.values()]) };
  }
  const parts = {
    async whole() {
      const P = await phone(); await P.go(['a.wav', 'short.wav', 'bad.mp3']); await P.done(); const h = Object.fromEntries((await P.have()).map(x => [x.name, x])), a = h['a.wav'];
      ok(a && Math.abs(a.bpm - 126) < .02 && a.cam === '11A' && a.key_name === 'F#m' && a.title === 'Made up 126', 'a song: BPM, key and title ' + JSON.stringify(a)); ok(/too short/.test(h['short.wav'].error) && /can't open/.test(h['bad.mp3'].error), 'a short one and a broken one say why');
      const r = await P.p.evaluate(() => TCScan.record(F['a.wav'])); ok(r.sections.length > 1 && r.grid.source === 'own' && r.bar_energy.length === r.n_bars, `the full analysis is kept, ${r.sections.length} sections`);
      await P.p.reload(); await P.boot(); const n = P.net.asked; await P.go(['a.wav', 'short.wav', 'bad.mp3']); await P.done(); ok(P.net.asked === n && (await P.have()).length === 3, 'remembered on the next visit, nothing scanned twice'); await P.ctx.close();
    },
    async pause() {
      const P = await phone(); await P.go(['a.wav', 'b.wav']); await P.p.waitForFunction(() => TCScan.run && TCScan.run.state === 'scan' && TCScan.run.i === 1 && TCScan.run.part > 0, null, { timeout: 90000 }); await P.p.evaluate(() => TCScan.pause()); await P.p.waitForTimeout(1500);
      const s = await P.p.evaluate(() => ({ s: TCScan.run.state, i: TCScan.run.i, w: seen.length })); await P.p.waitForTimeout(1500); ok(s.s === 'paused' && s.i === 1 && await P.p.evaluate(() => seen.length) === s.w, 'Pause stops at once and keeps the finished song');
      await P.p.evaluate(() => TCScan.resume()); await P.state('scan'); await P.done(); ok((await P.have()).map(x => Math.round(x.bpm)).sort().join() === '122,126', 'Resume does the rest'); await P.ctx.close();
    },
    async exit() {
      const P = await phone(); await P.go(['a.wav', 'b.wav']); await P.p.waitForFunction(() => TCScan.run && TCScan.run.i === 1, null, { timeout: 90000 }); await P.p.evaluate(() => TCScan.stop()); await P.done(); ok((await P.have()).length === 1 && !await P.p.evaluate(() => TCScan.run), 'Exit keeps the finished song');
      await P.go(['a.wav', 'b.wav']); ok(await P.p.evaluate(() => TCScan.run && TCScan.run.i) === 1, 'it goes on where it stopped'); await P.p.evaluate(() => TCScan.pause()); await P.p.waitForTimeout(300); await P.p.evaluate(() => TCScan.stop()); await P.done(); ok(true, 'Exit while paused'); await P.ctx.close();
    },
    async battery() {
      const P = await phone(() => { window.__low = 1; }); await P.p.evaluate(() => { __bat.level = .2; }); await P.go(['a.wav']); await P.state('low'); ok(P.net.asked === 0, 'low battery: it waits, nothing is loaded'); await P.p.evaluate(() => { __bat.charging = true; __bat.dispatchEvent(new Event('chargingchange')); }); await P.done(); ok((await P.have()).length === 1, 'plugged in, it goes on by itself');
      await P.p.evaluate(() => { __bat.charging = false; }); await P.go(['b.wav']); await P.state('low'); await P.p.evaluate(() => TCScan.resume()); await P.done(); ok((await P.have()).length === 2, 'Resume goes on at your own wish'); await P.ctx.close();
    },
    async lost() {
      const P = await phone(); P.net.down = true; await P.go(['a.wav']); await P.done(); ok(/connection was lost/.test(await P.p.evaluate(() => TCScan.error)) && !(await P.have()).length, 'no connection: it says so, and the song is not marked'); P.net.down = false; await P.go(['a.wav']); await P.done(); ok((await P.have()).length === 1 && !await P.p.evaluate(() => TCScan.error), 'and works once it is back');
      await P.p.evaluate(() => { F['b.wav'].blob = async () => { throw new Error('gone'); }; }); await P.go(['b.wav']); await P.done(); ok(/connection was lost/.test(await P.p.evaluate(() => TCScan.error)), 'a song that can\'t be reached stops it too'); await P.ctx.close();
    },
  };
  const only = process.argv.slice(3);
  await Promise.all(Object.entries(parts).filter(([k]) => !only.length || only.includes(k)).map(([k, f]) => f().catch(e => ok(false, k + ': ' + e.message.split('\n')[0]))));
  await browser.close(); srv.close(); console.log(failed ? failed + ' FAILED' : 'All passed.');
})();
