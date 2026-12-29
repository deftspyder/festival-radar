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
  const st = { cut: 0, asked: [], size: SONG, down: false, lib: { name: '', Songs: new Map(), Sets: new Map(), writes: [], picks: 0 } };
  const srv = require('http').createServer((q, r) => {
    const u = decodeURIComponent(q.url.split(/[?#]/)[0]); if (st.down) return q.socket.destroy(); if (st.hang) return;
    const send = (b, t) => { r.writeHead(200, { 'content-type': t, 'content-length': b.length }); r.end(b); };
    if (u.startsWith('/__lib/')) {              // the Tower Control folder, as the Android app would keep it
      const [, , dir, name] = u.split('/'), L = st.lib; if (st.unplugged || !L.name) { r.writeHead(404); return r.end(); }
      if (q.method === 'GET') { if (!L[dir].has(name)) { r.writeHead(404); return r.end(); } return send(st.garble ? Buffer.alloc(L[dir].get(name).length) : L[dir].get(name), 'application/octet-stream'); }
      const b = []; q.on('data', x => b.push(x)); return q.on('end', () => { L.writes.push(`${dir}/${name}`); L[dir].set(name, Buffer.concat(b)); r.writeHead(200); r.end(); });
    }
    if (u === '/__libinfo') return send(Buffer.from(JSON.stringify({ name: st.unplugged ? '' : st.lib.name, Songs: [...st.lib.Songs].map(([n, b]) => ({ n, size: b.length })), Sets: [...st.lib.Sets].map(([n, b]) => ({ n, size: b.length })) })), 'application/json');
    if (u === '/__libpick') { st.lib.picks++; if (!st.closes) st.lib.name = 'Documents/Tower Control'; return send(Buffer.from('{}'), 'application/json'); }
    if (u === '/__demo.js') return send(Buffer.from(demo), 'text/javascript');
    if (u.startsWith('/__song/')) { const n = u.slice(8); st.asked.push(n); if (st.cut && st.asked.length > st.cut) { r.writeHead(200, { 'content-length': SONG.length }); r.write(SONG.subarray(0, 9000)); return setTimeout(() => r.destroy(), 30); }
      return send(live && live.bytes[n] || st.size, 'audio/wav'); }
    if (/research-next|\/arrivals\/$/.test(u)) return send(Buffer.from('OTHER PAGE'), 'text/html');
    let f = path.join(root, u); if (f.endsWith('/')) f += 'index.html';
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } const t = TYPES[f.split('.').pop()] || 'text/plain'; send(/\/tower\/(index\.html|sw\.js)$/.test(f) ? Buffer.from(b.toString().replace(CDN, '/__demo.js').replace(/<link rel="(preconnect|stylesheet)" href="https[^>]*>/g, '')) : b, t); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });
  await ctx.addInitScript(f => { window.__FLAGS = f; try { localStorage.setItem('tc-music-asked', '1'); if (!sessionStorage.getItem('stay')) localStorage.removeItem('tc-place'); } catch (e) {} }, Object.assign({ delay: 100 }, live ? { live: live.flag, full: live.full } : {}));
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  const W = { st, p, ctx, base, browser,
    tap: a => p.click(`[data-a="${a}"]`, { timeout: 5000 }), txt: async s => { if (s === '.ofp') { s = '.ofp, .ofl1'; await p.waitForSelector(s, { timeout: 5000 }); await W.more(); } return p.textContent(s, { timeout: 5000 }); },
    // what is missing is one line; tapped, it says more (Bill, 28 Dec 2026)
    more: () => p.evaluate(() => { const b = document.querySelector('.ofl1 [aria-expanded="false"]'); if (b) b.click(); }), see: async (re, s = '#app', t = 15000) => { if (s === '.ofp') { for (const end = Date.now() + t; ; await p.waitForTimeout(100)) { await W.more().catch(() => {}); if (new RegExp(re).test(await p.evaluate(() => (document.querySelector('.ofp, .ofl1') || {}).textContent || ''))) return; if (Date.now() > end) throw Error('not seen: ' + re); } }
      return p.waitForFunction(([r, q]) => new RegExp(r).test((document.querySelector(q) || {}).textContent || ''), [re, s], { timeout: t }); },
    go: async (at = '') => { await p.goto('about:blank'); await p.goto(`${base}/tower/${at}`); await p.waitForSelector('.f-home, .f-bar, .done'); },
    // Perform, on the set's page: a tap when every transition is approved, held when some are not
    perform: async id => { if (await p.$('.f-old.body')) await W.tap('back'); await p.waitForSelector(`[data-a="perform:${id}"]`, { timeout: 5000 }); const held = await p.$(`[data-a="perform:${id}"][data-hold]`); await p.click(`[data-a="perform:${id}"]`, { delay: held ? 900 : 0, timeout: 5000 }); await p.waitForSelector('.f-old.body', { timeout: 5000 }); },
    // the player: Listen on the set's page starts it, the bar at the bottom opens it
    play: async id => { await W.tap('flisten:' + id); await W.tap('listen:' + id); await p.waitForSelector('.lsn'); }, listen: async id => { await W.go('#set=' + id); await W.play(id); },
    shot: n => SHOTS && p.screenshot({ path: path.join(SHOTS, n + '.png') }),
    // Dropbox, connected: every song of the PC's list except those named
    keep: id => p.evaluate(async id => { await TCKeep.wants(w => { w.sets[id] = []; }); window.dispatchEvent(new Event('online')); }, id),      // a set copied on its own, from before the switch
    sync: async () => { await W.go(); await p.waitForFunction(() => TC.D.lib.length); await W.dropbox(); await W.tap('go:settings'); await W.tap('alw'); },
    dropbox: (without = []) => p.evaluate(no => { const m = new Map(); TC.D.lib.forEach(y => { if (no.includes(y.title)) return; m.set(TCMusic.fold(y.file), { name: y.file, size: y.size, folder: 'MUSIC', url: async () => '/__song/' + encodeURIComponent(y.file), blob: async () => (await fetch('/__song/' + encodeURIComponent(y.file))).blob() }); }); Object.assign(TCMusic.S.dropbox, { status: 'on', folder: 'MUSIC', files: m, n: m.size }); }, without),
    offline: async on => { st.down = on; await ctx.setOffline(on); },
    done: async () => { await browser.close(); srv.close(); } };
  return W;
}
// the Android app's side of the folder (docs/contracts/android-app.md in Tower Control)
const towerApp = () => {
  const open = {}; let n = 0, info = async () => (await fetch('/__libinfo')).json();
  window.CALLS = []; window.TowerApp = { version: () => '1', takeSession: () => '', playing() {}, signIn() {}, libUrl: (d, x) => `/__lib/${d}/${encodeURIComponent(x)}`,
    call(id, name, args) { const a = JSON.parse(args); CALLS.push(name); const F = {
      'lib.where': async () => { const i = await info(); return i.name ? { name: i.name } : null; }, 'lib.pick': async () => { await fetch('/__libpick'); const i = await info(); return i.name ? { name: i.name } : null; }, 'lib.list': async () => (await info())[a.dir],
      'lib.begin': async () => { if (!(await info()).name) throw new Error('gone'); if (a.name.startsWith('.') || /[\/\\]/.test(a.name) || a.name.length > 200) throw new Error('bad name'); if (window.REFUSE) throw new Error(REFUSE); if ((await info())[a.dir].some(x => x.n === a.name && x.size === a.size)) return { name: a.name, have: true }; open[++n] = { a, b: [] }; return { id: n }; }, 'lib.append': async () => { const s = atob(a.b64); open[a.id].b.push(Uint8Array.from(s, c => c.charCodeAt(0))); return true; },
      'lib.finish': async () => { const o = open[a.id], b = new Blob(o.b); if (b.size !== o.a.size) throw new Error('size'); const L = (await info())[o.a.dir], was = L.find(x => x.n === o.a.name); let x = o.a.name; if (was && was.size === b.size) return { name: x }; if (was) x = x.replace(/(\.\w+)$/, ' (1)$1'); await fetch(TowerApp.libUrl(o.a.dir, x), { method: 'PUT', body: b }); return { name: x }; },
      'lib.cancel': async () => true, 'lib.put': async () => { await fetch(TowerApp.libUrl(a.dir, a.name), { method: 'PUT', body: a.text }); return true; } }[name];
      (F ? F() : Promise.reject(new Error('unknown'))).then(v => __tcAppReply(id, v, null), e => __tcAppReply(id, null, e.message)); } };
};
const parts = {
  async folder() {                            // the Tower Control folder (Bill, 27 Dec 2026)
    const W = await world(), { p, st } = W, L = st.lib, songs = () => p.evaluate(() => [...TCKeep.have.values()].filter(x => x.kind === 'song').map(x => !!x.lib)), idle = () => p.waitForFunction(() => !TCKeep.run && TC.list().every(s => (TCKeep.want.sets[s.id] || []).length && TCKeep.want.sets[s.id].every(k => TCKeep.have.has(k))), null, { timeout: 25000 });
    // songs copied by the app as it was, before there was a folder
    await W.sync(); await idle(); const before = (await songs()).length; ok(before > 5 && (await songs()).every(x => !x), 'before: the songs are in the page\'s own storage'); await p.evaluate(() => TCKeep.wants(w => { w.always = false; w.sets = {}; })); const got = st.asked.length;
    await W.ctx.addInitScript(towerApp); await W.go(); await p.waitForFunction(() => TC.D.lib.length); await W.dropbox(); await W.tap('go:settings'); ok(/Where copies are saved ?Choose a folder on this phone/.test(await W.txt('.body')) && !L.writes.length, 'in the new app: asks where, and writes nothing before that'); await W.shot('13-folder-choose');
    st.closes = true; await W.tap('tcf'); await p.waitForTimeout(400); ok(L.picks === 1 && await p.$('[data-a="tcf"]') && !L.writes.length, 'backing out of the chooser changes nothing');
    st.closes = false; await W.tap('tcf'); await W.see('Your synced songs and sets are in Documents'); await W.shot('14-folder-chosen');
    await p.waitForFunction(() => [...TCKeep.have.values()].filter(x => x.kind === 'song').every(x => x.lib), null, { timeout: 15000 }); ok(L.Songs.size === before && (await songs()).length === before && st.asked.length === got && [...L.Songs.values()].every(b => b.equals(SONG)), `the ${before} songs moved into the folder, each once, byte for byte, with nothing downloaded again`);
    ok(await p.evaluate(async () => { const d = await new Promise(r => { const q = indexedDB.open('tc-keep', 1); q.onsuccess = () => r(q.result); }), t = d.transaction('blob').objectStore('blob').getAllKeys(); return new Promise(r => { t.onsuccess = () => r(!t.result.some(k => k[0] === 's')); }); }), 'and are not stored twice');
    await p.waitForTimeout(900); const n = await p.evaluate(() => TC.D.sets.size); ok(L.Sets.size === n && [...L.Sets.values()].every(b => JSON.parse(b).items), `a copy of each of the ${n} sets: ${[...L.Sets.keys()].join(', ')}`);
    const w = L.writes.length; await W.go(); await p.waitForFunction(() => TC.D.lib.length); await p.waitForTimeout(1500); ok(L.writes.length === w && (await songs()).every(x => x), 'on the next visit it is all still there and nothing is written again');
    // it plays from there, and a new song goes there by itself
    ok(await p.evaluate(async () => { const y = [...TCKeep.have.values()].find(x => x.lib), f = TCKeep.song(y.name, y.size); return (await f.blob()).size; }) === SONG.length, 'a song is read from the folder');
    L.Songs.clear(); await W.go(); await p.waitForFunction(() => TC.D.lib.length); ok(!(await songs()).length, 'files taken out of the folder by hand are no longer called ready'); await W.dropbox(); await W.tap('go:settings'); await W.tap('alw'); await idle(); ok(L.Songs.size === before && (await songs()).every(x => x) && L.picks === 2, 'the next sync puts songs straight in the folder, and does not ask where again');
    // a new install: the page has forgotten everything, the folder is chosen again
    await p.evaluate(() => { indexedDB.deleteDatabase('tc-keep'); }); L.name = ''; await p.goto('about:blank'); await W.go(); await p.waitForFunction(() => TC.D.lib.length); const a0 = st.asked.length; await W.dropbox(); await W.tap('go:settings'); await W.tap('alw'); await W.see('sets are in Documents'); ok(L.picks === 3, 'turning Always sync on asks where, when that was not chosen'); await idle(); ok(st.asked.length === a0 && L.Songs.size === before, 'installed again: the songs in the folder are found, none is downloaded again');
    // the drive is unplugged
    st.unplugged = true; await W.go(); await p.waitForFunction(() => TC.D.lib.length); await W.dropbox(); await W.tap('go:settings'); await W.see("It isn't there. Plug the drive in"); await p.waitForFunction(() => /folder isn't there/.test(TCKeep.error)); ok(!(await p.$('[data-a="alwgo"]')) && st.asked.length === a0, 'the drive is gone: says so, and copies nothing elsewhere'); await W.shot('15-folder-gone');
    st.unplugged = false; await W.tap('back'); await W.tap('go:settings'); await W.see('sets are in Documents'); await p.waitForTimeout(1200); ok(!/isn't there/.test(await W.txt('.body')) && (await songs()).length === before && st.asked.length === a0, 'plugged in again: all there');
    ok(await p.evaluate(async () => { const a = new Uint8Array(1300001).map((_, i) => i * 7 + (i >> 9)), n = await TCLib.write('Songs', 'Big.bin', new Blob([a])), b = new Uint8Array(await (await TCLib.read('Songs', n)).arrayBuffer()); return b.length === a.length && a.every((v, i) => v === b[i]) && CALLS.filter(x => x === 'lib.append').length >= 3; }), 'a file larger than one piece arrives whole');
    ok(await p.evaluate(async () => (await TCLib.write('Songs', '.AC/DC ' + 'x'.repeat(300) + '.wav', new Blob(['a']))).length) < 200, 'a name the app would refuse is made fit');
    await p.evaluate(async () => { window.REFUSE = 'no such copy'; const b = new Blob([new Uint8Array(await (await fetch('/__song/x')).arrayBuffer())]), j = n => ({ key: TCKeep.songKey(n, b.size), kind: 'song', name: n, size: b.size, get: async () => b }); await TCKeep.go([j('One.wav'), j('Two.wav')], true); window.REFUSE = ''; }); ok(/couldn't be saved in the Tower Control folder \(no such copy\)/.test(await p.evaluate(() => TCKeep.error)), 'when the app refuses a song: said, with its own word, and the others are still tried'); await p.evaluate(() => { TCKeep.error = ''; });
    // a copy that comes back different is not trusted, and the old one stays
    await p.evaluate(() => TCKeep.wants(w => { w.always = false; w.sets = {}; })); st.garble = true; await p.evaluate(async () => { const b = await (await fetch('/__song/x')).blob(); await TCKeep.go([{ key: TCKeep.songKey('New one.wav', b.size), kind: 'song', name: 'New one.wav', size: b.size, get: async () => b }], true); }); ok(!(await p.evaluate(() => [...TCKeep.have.values()].some(x => x.name === 'New one.wav'))), 'a copy that reads back different is never called ready'); st.garble = false;
    await W.done();
  },
  async first() {                             // the welcome screen, Always sync on from before there was a folder, some songs copied (Bill's Galaxy, 28 Dec 2026)
    const W = await world(), { p, st } = W, L = st.lib, songs = () => p.evaluate(() => [...TCKeep.have.values()].filter(x => x.kind === 'song').map(x => !!x.lib));
    st.cut = 2; await W.sync(); await W.see('The connection was lost', '.body', 25000); st.cut = 0; ok((await songs()).join() === 'false,false', 'two songs copied by the app as it was'); const n = st.asked.length;
    await W.ctx.addInitScript(towerApp); await W.ctx.addInitScript(() => { try { localStorage.removeItem('tc-music-asked'); } catch (e) {} });
    await W.go(); await p.waitForSelector('.cnm'); await p.waitForFunction(() => TC.D.lib.length); await W.dropbox(); await p.evaluate(() => window.dispatchEvent(new Event('online'))); await p.waitForTimeout(2500);
    ok(/Connect your music ?Where your music is now[^]*Where copies are saved ?Choose a folder on this phone/.test(await W.txt('.cnm')) && st.asked.length === n && !L.writes.length && (await songs()).length === 2, 'Always sync was on already: it asks where copies go, copies nothing before that, and keeps the two'); await W.shot('16-welcome-choose');
    await p.evaluate(() => { window.SAW = []; new MutationObserver(() => { const e = document.querySelector('.cnm .stp:last-of-type'); if (e && TCKeep.run) SAW.push(e.textContent); }).observe(document.getElementById('app'), { childList: true, subtree: true }); });
    await W.tap('tcf'); await W.see('Updating ?Copying music to this phone. Keep the app open', '.cnm'); await W.shot('17-welcome-updating');
    await W.see('Music copied to this phone ?[1-9]\\d* MB ?Music to copy ?None', '.cnm', 25000); await W.shot('18-welcome-done'); ok((await p.evaluate(() => SAW)).length && !(await p.evaluate(() => SAW.some(x => /MB|GB/.test(x)))), 'while it copies: Updating, no numbers; then what is on the phone');
    await p.waitForFunction(() => [...TCKeep.have.values()].filter(x => x.kind === 'song').every(x => x.lib), null, { timeout: 15000 }); ok(L.picks === 1 && L.Songs.size === (await songs()).length && L.Songs.size > 5 && st.asked.length - n === L.Songs.size - 2, 'the two old copies move into the folder, only the rest is downloaded'); await W.done();
  },
  async always() {                            // Always sync sets locally (Bill, 27 Dec 2026)
    const W = await world(), { p, st } = W, net = t => p.evaluate(t => { navigator.connection.t = t; navigator.connection.dispatchEvent(new Event('change')); }, t), kept = () => p.evaluate(() => TCKeep.have.size), idle = () => p.waitForFunction(() => TCKeep.have.size && !TCKeep.run, null, { timeout: 20000 });
    await W.ctx.addInitScript(() => { const c = new EventTarget(); c.t = 'cellular'; Object.defineProperty(c, 'type', { get: () => c.t }); Object.defineProperty(navigator, 'connection', { value: c }); });
    await W.go(); await p.waitForFunction(() => TC.D.lib.length); await W.dropbox(); await W.tap('go:settings'); const s = await W.txt('.body'); ok(/Local file sync ?Music copied to this phone ?0 MB ?Music to copy ?\+\d+ MB.*Always sync sets locally.*Copies on Wi-Fi only/.test(s) && !/40 MB|not counted|Be aware/.test(s), 'Settings: what the next sync adds, and the switch, with no warning');
    await p.evaluate(() => { window.TCFree = async () => 48e9; window.TCTotal = async () => 256e9; }); await p.goBack(); await W.tap('go:settings'); await p.waitForSelector('.stb');
    { const b = await p.evaluate(() => ({ t: document.querySelector('.stb').parentNode.textContent, w: [...document.querySelectorAll('.stb i')].map(e => e.getBoundingClientRect().width / e.parentNode.getBoundingClientRect().width) })); ok(/Other phone files ?208 GB ?Music copied to this phone ?0 MB ?Music to copy ?\+\d+ MB ?Free on this phone ?48 GB/.test(b.t) && Math.abs(b.w[0] - .8125) < .02 && b.w[1] > .005, 'the storage bar: other files, the sets, the next sync, free ' + JSON.stringify(b)); }
    await p.evaluate(() => { window.TCTotal = () => Promise.reject(new Error('unknown')); }); await p.goBack(); await W.tap('go:settings'); await p.waitForFunction(() => !document.querySelector('.stb')); ok(/Free on this phone ?48 GB/.test(await W.txt('.body')), 'an app that cannot tell the whole storage: no bar, the free space stays');
    ok(/Turn on Always sync sets locally/.test(await W.txt('.body')) && !/then Perform/.test(await W.txt('.body')), 'nothing copied yet: points to the switch, not to Perform, which is too late');
    ok(/Connected music.*Local file sync/s.test(await W.txt('.body')), 'the names in Settings');
    ok(await p.getAttribute('.alw', 'aria-checked') === 'false', 'off at first'); await W.tap('alw'); await p.waitForTimeout(1500); ok(await p.getAttribute('.alw', 'aria-checked') === 'true' && !st.asked.length && /Waiting for Wi-Fi/.test(await W.txt('.body')), 'on mobile data nothing is copied, and it says why');
    await net('unknown'); await p.waitForTimeout(1200); ok(!st.asked.length && /doesn't say if it's on Wi-Fi/.test(await W.txt('.body')), 'nor when the phone does not say what it is on');
    await net('wifi'); await p.waitForFunction(() => TCKeep.run && TCKeep.run.i > 0, null, { timeout: 9000 }); await net('cellular'); await p.waitForFunction(() => !TCKeep.run); const half = await kept(), asked = st.asked.length; await p.waitForTimeout(1200); ok(half > 0 && st.asked.length === asked && await kept() === half, 'Wi-Fi lost half way: it stops and keeps what it has'); 
    await net('wifi'); await p.waitForFunction(() => TC.list().every(s => (TCKeep.want.sets[s.id] || []).length), null, { timeout: 9000 }); await p.waitForFunction(() => { const w = new Set(Object.values(TCKeep.want.sets).flat().filter(k => k[0] === 's')); return !TCKeep.run && [...w].every(k => TCKeep.have.has(k)); }, null, { timeout: 25000 }); ok(true, 'back on Wi-Fi: every song of every set is on the phone');
    await W.tap('back'); await W.tap('open:' + A); await W.perform(A); await W.see('Ready to play with no signal'); ok(!(await p.$('[data-a^="sheet:offrm"]')), 'a set is ready with no tap, and is not taken off one by one meanwhile');
    await W.tap('back'); await W.tap('add:' + A); await W.tap('sh:songs:pc'); await p.fill('[data-i="aq"]', 'tidewater'); const n = st.asked.length; await W.tap('tog:t:17'); await p.click('.f-sth [data-a="close"]'); await W.tap('auto'); await W.tap('place'); await p.waitForFunction(() => [...TCKeep.have.keys()].some(k => /tidewater/.test(k)), null, { timeout: 15000 }); ok(st.asked.length === n + 1, 'a song you add to a set follows by itself');
    // its mix follows a moment later: wait for all of it, then take that one mix away, so exactly one file is left for the next sync
    await p.waitForFunction(() => { const w = Object.values(TCKeep.want.sets).flat(); return !TCKeep.run && w.some(k => /^m:17-/.test(k)) && w.every(k => TCKeep.have.has(k)); }, null, { timeout: 15000 });
    const cut = await p.evaluate(async () => { const m = [...TCKeep.have.keys()].filter(k => /^m:17-/.test(k)), d = await new Promise((ok, no) => { const q = indexedDB.open('tc-keep', 1); q.onsuccess = () => ok(q.result); q.onerror = no; }), t = d.transaction(['info', 'blob'], 'readwrite'); ['info', 'blob'].forEach(s => t.objectStore(s).delete(m[0])); await new Promise((ok, no) => { t.oncomplete = ok; t.onabort = no; }); d.close(); return m; }); ok(cut.length > 0, 'and so does its mix');
    await W.go(); await W.tap('go:settings'); ok(await p.getAttribute('.alw', 'aria-checked') === 'true', 'remembered on the next visit'); { const m = (await W.txt('.body')).match(/Music copied to this phone ?[1-9]\d* MB ?Music to copy ?\+(\d+ MB).*1 file still to copy, (\d+ MB)/); ok(m && m[1] === m[2], 'the songs count as on this phone; only the one mix still to copy is left for the next sync'); } await W.tap('alw'); ok(!(await p.$('.sheet')) && /stays on this phone/.test(await W.txt('.toast')), 'turning it off says the copies stay'); { const n = await kept(); await p.waitForTimeout(1500); ok(n > 0 && await kept() === n && await p.getAttribute('.alw', 'aria-checked') === 'false', 'off: nothing is deleted'); } await W.done();
  },
  async set() {
    const W = await world(), { p, st } = W; await W.go('#set=' + A); await p.waitForFunction(() => TC.D.lib.length);
    await W.perform(A); ok(/Your music isn't connected/.test(await W.txt('.ofp')) && /Open Settings/.test(await W.txt('.ofp')), 'no music connected: says so, and leads to Settings');
    await W.dropbox(['Undertow']); await p.evaluate(() => { TC.D.lib.find(y => y.title === 'Undertow').size = 48044; }); await W.perform(A);
    const t = await W.txt('.ofp'); ok(/These songs aren't on this phone.*7 songs will stream.*turn on Always sync sets locally.*1 song can't be played:.*Undertow/.test(t) && !(await p.$('[data-a^="offgo"]')), 'Perform warns that the songs are not on the phone, and does not copy ' + t.slice(0, 160)); ok(!st.asked.length, 'nothing downloaded'); await W.shot('1-not-here');
    await W.keep(A); await W.see('1 of 8 songs isn.t on this phone', '.ofp'); await p.waitForFunction(() => !TCKeep.run && TCKeep.have.size === 14); ok(/Undertow/.test(await W.txt('.ofp')), 'one song missing: says which'); await W.shot('2-not-ready');
    await W.dropbox(); await p.evaluate(() => window.dispatchEvent(new Event('online'))); await W.see('Ready to play with no signal', '.ofp'); ok(st.asked.length === 8, 'the missing one follows by itself once it can be reached; nothing twice'); await W.shot('3-ready');
    ok(await p.evaluate(async () => { const f = TC.fileOf(TC.show('set_aaaaaaaaaaaa').items[0]), b = await f.blob(), r = await (await fetch('/__song/x')).arrayBuffer(), a = await b.arrayBuffer(); return f.kind === 'kept' && a.byteLength === r.byteLength && new Uint8Array(a).every((x, i) => x === new Uint8Array(r)[i]); }), 'the copy is the exact file, and it is what plays');
    { const is = []; for (const id of await p.evaluate(() => TC.list().filter(s => s.items.length && !s.unreadable).map(s => s.id))) { await W.go('#set=' + id); await p.waitForFunction(() => TC.D.lib.length); await W.dropbox(); await W.perform(id); if (/Ready to play with no signal/.test(await W.txt('.f-old.body'))) is.push(id); } ok(is.join() === A, 'only the set that was copied is called ready: ' + is); await W.shot('4-sets'); } await W.go();
    // no signal at all
    await p.waitForTimeout(1200); await W.offline(true); st.asked.length = 0; const t0 = Date.now(); await W.go(); ok(/Rooftop/.test(await W.txt('.f-home')), `opens with no signal, in ${((Date.now() - t0) / 1000).toFixed(1)} s`); await W.shot('5-home-no-signal');
    await W.see('New tracks need a signal', '.f-qkw'); ok(!(await p.$('.f-qk a')), 'new tracks say they need a signal, with no link to a page that would not open');
    await W.tap('go:settings'); await p.click('a[data-out]'); await W.see('needs a signal', '.toast'); ok(/\/tower\//.test(p.url()), 'Research says it needs a signal instead of a broken page'); await W.go('#set=' + A); await W.tap('approve:' + A); await W.see('needs a signal', '.f-toast'); ok(/\/tower\//.test(p.url()), 'and so do the transitions of a set');
    await W.go('#set=' + A); await W.perform(A); ok(/Ready to play with no signal/.test(await W.txt('.ofp')), 'still ready');
    await W.listen(A); await W.tap(`lm:1:${A}`); await W.see('Copper Skyline into Night Ferry', '.lsf'); await p.waitForFunction(() => /0:0[1-9]/.test(document.getElementById('lpt').textContent)); ok(true, 'its mixes play with no signal'); await W.shot('6-mixes-no-signal');
    await W.tap(`lm:2:${A}`); await W.see('^Copper Skyline', '.lp b'); await W.tap('step:1'); await W.see('^Night Ferry', '.lp b'); await p.waitForFunction(() => /0:0[1-9]/.test(document.getElementById('lpt').textContent)); await W.see('^Paper Lanterns', '.lp b'); ok(true, 'whole songs play with no signal, one after another; Next works'); await W.shot('7-songs-no-signal');
    // an edit made with no signal is kept and sent later
    await p.evaluate(id => TC.ops(id, [{ op: 'remove_item', occ: 'o8' }]), A); await W.go('#set=' + A); ok(await p.evaluate(id => TC.show(id).items.length, A) === 7 && await p.evaluate(() => TC.pending()) === 1, 'a change made with no signal is still there after closing the app');
    await W.offline(false); await p.evaluate(() => window.dispatchEvent(new Event('online'))); await p.waitForFunction(() => TC.pending() === 0 && !TC.D.old, null, { timeout: 15000 }); ok(true, 'and goes to the PC when the signal is back');
    await p.waitForFunction(id => TCKeep.want.sets[id].filter(k => (TCKeep.have.get(k) || {}).kind === 'song').length === 7, A, { timeout: 15000 }); await p.waitForTimeout(500); ok(await p.evaluate(() => [...TCKeep.have.values()].filter(x => x.kind === 'song').length) === 8, 'a song no longer in the set stays on the phone: the app never deletes a song by itself');
    await W.perform(A); await W.see('Ready to play with no signal'); ok(!/[Tt]ake off|[Dd]elete|[Rr]emove/.test(await W.txt('.ofp')), 'and no button takes songs off the phone'); await W.done();
  },
  async broken() {
    const W = await world(), { p, st } = W, body = x => W.see(x, '.body', 25000), perform = async () => { await W.go('#set=' + D); await p.waitForFunction(() => TC.D.lib.length); await W.dropbox(); await W.perform(D); };
    st.cut = 2; await W.sync(); await body('The connection was lost'); ok(await p.evaluate(() => [...TCKeep.have.values()].filter(x => x.kind === 'song').length) === 2, 'the connection dies half way: what came is kept, half a song is not'); await W.shot('8-connection-lost');
    st.cut = 0; const n = st.asked.length; await W.tap('alwgo'); await p.waitForFunction(() => !TCKeep.run && TC.list().every(s => (TCKeep.want.sets[s.id] || []).every(k => TCKeep.have.has(k))), null, { timeout: 25000 }); const songs = await p.evaluate(() => [...TCKeep.have.values()].filter(x => x.kind === 'song').length); ok(st.asked.length === n + songs - 2, 'Copy now only gets the rest');
    await perform(); ok(/Ready to play with no signal/.test(await W.txt('.ofp')), 'then the set is ready');
    // another file under the same name, the same size: it can't be opened, so it is never called ready
    await W.done();
  },
  async unreadable() {
    const W = await world(), { p, st } = W, perform = async () => { await W.go('#set=' + D); await p.waitForFunction(() => TC.D.lib.length); await W.dropbox(); await W.perform(D); };
    st.size = Buffer.alloc(SONG.length, 7); await W.sync(); await p.waitForFunction(() => !TCKeep.run && TCKeep.have.size, null, { timeout: 25000 }); await perform(); await W.see("This phone can't open this file", '.ofp'); ok(/aren't on this phone yet/.test(await W.txt('.ofp')), 'files the phone cannot open are named, and the set is not ready');
    st.size = SONG; await W.done();
    const X = await world(); await X.ctx.addInitScript(() => { if (navigator.storage) navigator.storage.estimate = async () => ({ quota: 1e6, usage: 9e5 }); }); await X.sync(); await X.see("isn't enough free space", '.body'); ok(!X.st.asked.length, 'a full phone: said before anything is downloaded'); await X.done();
  },
  async weak() {                              // connected, but nothing answers
    const W = await world(), { p } = W; await W.go(); await p.waitForFunction(() => TCKeep && caches.has('tc-shell-1')); await p.waitForTimeout(1500);
    await W.ctx.addInitScript(() => { const F = window.__FLAGS; F.down = true; }); await p.goto('about:blank'); const t0 = Date.now(); await p.goto(`${W.base}/tower/`); await p.waitForSelector('.f-home', { timeout: 12000 }); ok(/Rooftop/.test(await W.txt('.f-home')), `the database can't be reached: opens from the phone in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    W.st.hang = true; await p.goto('about:blank'); const t1 = Date.now(); await p.goto(`${W.base}/tower/`); await p.waitForSelector('.f-home', { timeout: 12000 }); const s1 = (Date.now() - t1) / 1000; ok(s1 < 8, `a signal so weak that nothing ever answers: opens in ${s1.toFixed(1)} s`); W.st.hang = false;
    await p.evaluate(() => localStorage.removeItem('sb-demo-auth-token')); await W.ctx.addInitScript(() => { window.__FLAGS.session = false; }); await p.goto('about:blank'); await p.goto(`${W.base}/tower/`); await p.waitForSelector('.cnm'); ok(/Sign in to continue/.test(await W.txt('.cnm')) && !/Rooftop/.test(await W.txt('.ph')) && await p.evaluate(() => TCKeep.get('snap')) === undefined, 'signed out: nothing is shown from the phone, and it is forgotten'); await W.done();
  },
  async early() {                             // a slow answer: what the phone kept shows meanwhile, then the answer takes its place
    const W = await world(), { p } = W, later = (slow, f) => W.ctx.addInitScript(([slow, f]) => { Object.assign(window.__FLAGS, { slow }, f); }, [slow, f || {}]); await W.go(); await p.waitForFunction(() => TCKeep && caches.has('tc-shell-1')); await p.waitForTimeout(1500);
    const age = () => p.evaluate(async () => { const s = await TCKeep.get('snap'); s.sets.forEach(([, v]) => { if (/Rooftop/.test(v.name)) v.name = 'Last night'; }); await TCKeep.put('snap', s); });
    await age(); await later(1500); await p.goto('about:blank'); const t0 = Date.now(); await p.goto(`${W.base}/tower/`); await W.see('Last night', '.f-home', 5000); const s0 = (Date.now() - t0) / 1000;
    ok(s0 < 1.4 && /Last night/.test(await W.txt('.f-home')) && !/No connection/.test(await W.txt('#app')), `a slow answer: opens from the phone in ${s0.toFixed(1)} s, with no word about the connection`);
    await W.see('Rooftop', '.f-home'); ok(!await p.evaluate(() => TC.D.early || TC.D.old || TC.D.offline) && !/Last night/.test(await W.txt('.f-home')), 'then shows what the database says');
    await p.waitForTimeout(1200); ok(/Rooftop/.test(JSON.stringify((await p.evaluate(() => TCKeep.get('snap'))).sets.map(x => x[1].name))), 'and that is what the phone keeps');
    await age(); await p.goto('about:blank'); await p.goto(`${W.base}/tower/#set=${A}`); await p.waitForSelector('[data-a^="perform:"]', { timeout: 12000 }); ok(await p.evaluate(() => !!TC.D.early), 'the same for a set it knows');
    await p.waitForFunction(() => !TC.D.early, null, { timeout: 12000 }); await p.evaluate(() => sessionStorage.setItem('stay', 1)); await p.goto('about:blank'); await p.goto(`${W.base}/tower/`); await p.waitForSelector('[data-a^="perform:"]', { timeout: 12000 }); const e0 = await p.evaluate(() => !!TC.D.early); await p.waitForFunction(() => !TC.D.early, null, { timeout: 12000 }); await p.waitForTimeout(200);
    ok(e0 && await p.evaluate(a => location.hash === '#set=' + a, A) && await p.$('[data-a^="perform:"]'), 'opened again it is at once where you were, and still there after the answer'); await p.evaluate(() => sessionStorage.removeItem('stay'));
    await p.goto('about:blank'); await p.goto(`${W.base}/tower/#set=set_nobody`); await p.waitForFunction(() => TC.D.ready, null, { timeout: 12000 }); ok(await p.evaluate(() => !TC.D.early), 'a set it has not seen waits for the answer');
    await age(); await later(1500, { admin: false }); await p.goto('about:blank'); await p.goto(`${W.base}/tower/`); await p.waitForFunction(() => /not switched on|invite/i.test(document.getElementById('app').innerText), null, { timeout: 12000 }).catch(() => {}); ok(!/Rooftop|Last night/.test(await W.txt('#app')), 'no longer allowed: nothing stays on screen');
    await W.ctx.addInitScript(() => { Object.assign(window.__FLAGS, { admin: true, slow: 7000 }); }); await p.goto('about:blank'); await p.goto(`${W.base}/tower/`); await W.see('Last night', '.f-home', 5000); await p.waitForFunction(() => TC.D.offline && TC.D.old, null, { timeout: 9000 }); ok(/Last night/.test(await W.txt('.f-home')), 'no answer after 6 seconds: said as before, and what the phone kept stays');
    // back from a mix or Arrivals on a slow connection (seen on the test phone, 28 Dec 2026): the answer that comes late shows at once
    await p.waitForFunction(() => !TC.D.old, null, { timeout: 40000 }); await age(); await p.evaluate(() => sessionStorage.setItem('tc-away', '1')); await p.goto('about:blank'); await p.goto(`${W.base}/tower/`);
    await p.waitForFunction(() => TC.D.old, null, { timeout: 12000 }); ok(/Last night/.test(await W.txt('.f-home')), 'back from a mix with a slow answer: what the phone kept');
    await p.waitForFunction(() => !TC.D.old, null, { timeout: 40000 }); await p.waitForTimeout(300); ok(/Rooftop/.test(await W.txt('.f-home')) && !/Last night/.test(await W.txt('.f-home')), 'the late answer is on screen the moment it arrives'); await W.done();
  },
  async research() {
    const W = await world(), { p, st } = W; await W.go(); await p.waitForFunction(() => TC.D.lib.length); await W.tap('go:settings'); await W.dropbox(); await W.tap('res'); await W.see('songs? to copy', '.sheet'); const t = await W.txt('.sheet'); ok(/17 songs to copy, 1 MB/.test(t), 'every Research song: how many and how big, first ' + t.slice(0, 200)); await W.shot('9-research-songs');
    await W.tap('resgo'); await W.see('17 of 17 here'); ok(st.asked.length === 17, 'copied, and Settings says so'); await W.shot('10-settings'); ok(!/Take off/.test(await W.txt('.body')), 'with no button that deletes them'); await W.done();
  },
  async screen() {                            // the lock screen: what the phone is told, and a call that interrupts
    const W = await world(), { p } = W; await p.addInitScript(() => { window.__H = {}; const o = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession); navigator.mediaSession.setActionHandler = (a, f) => { __H[a] = f; o(a, f); }; });
    await W.go('#set=' + C); await p.waitForFunction(() => TC.D.lib.length); await W.dropbox(); await W.play(C); await W.tap(`lm:2:${C}`); await W.tap(`jump:${C}:0`); await W.see('^Salt and Chrome', '.lp b');   // songs here last 6 seconds: start from the first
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
    await W.go('#set=' + C); await p.waitForFunction(() => TC.D.lib.length); await W.dropbox(); await W.perform(C); await W.keep(C); await W.see('Ready to play', '.ofp', 60000);
    const r = await p.evaluate(async () => { const o = [...TC.D.five.values()].flat().find(x => x.id === '1-2-1'), b = await TCKeep.mix(o)(), d = o.data.live.def, sr = 48000, dec = async b => new OfflineAudioContext(2, 1, sr).decodeAudioData(await b.arrayBuffer()), x = (await dec(b)).getChannelData(0);
      const ctx = new OfflineAudioContext(2, x.length, sr), q = await TcPlayer.create(ctx, '../player/'); for (const [i, t] of [[0, 1], [1, 2]]) { const y = TC.D.ref.get('t:' + t); await q.track(i, await dec(await TCKeep.song(y.file, y.size).blob())); }
      const info = await q.mix(d); await q.seek(info.start); await q.play(); const w = (await ctx.startRendering()).getChannelData(0); let e = 0, s = 0; for (let i = 2000; i < x.length - 2000; i++) { e += (x[i] - w[i]) ** 2; s += w[i] ** 2; } return { db: 10 * Math.log10(e / s), secs: x.length / sr, level: Math.sqrt(s / x.length), len: info.end - info.start }; });
    ok(r.db < -60 && r.level > .01 && Math.abs(r.secs - r.len) < 1, `a mix with an echo, made on the phone: the same as the player with the whole songs (${r.db.toFixed(0)} dB apart, ${r.secs.toFixed(1)} s)`);
    await p.waitForTimeout(1200); await W.offline(true); await W.listen(C); await W.tap(`lm:1:${C}`); await W.tap(`jump:${C}:2`); await W.see('Copper Skyline into Night Ferry', '.lp b'); await p.waitForFunction(() => /0:0[1-9]/.test(document.getElementById('lpt').textContent)); ok(true, 'and it plays with no signal'); await W.done();
  },
  async full() {                              // the whole set: full songs with their mixes between them, as one piece
    if (!dir) return console.log('skipped: the whole set (give the folder made by live_songs.py)');
    const L = JSON.parse(fs.readFileSync(path.join(dir, 'live.json'))), J = L.set, bytes = {}, songs = {};
    for (const [id, k] of [[6, 'b'], [8, 'a'], [9, 'b'], [10, 'a']]) { const b = fs.readFileSync(path.join(dir, 'songs', L.options.echo.files[k])), file = `Song ${id}.wav`; bytes[file] = b; songs[id] = { file, size: b.length, duration: L.duration[k] }; }
    const W = await world({ bytes, flag: undefined, full: { songs, live: { '8-9-1': { def: J[0], fp: 'x1' }, '9-10-1': { def: J[1], fp: 'x2' } } } }), { p } = W;
    await p.addInitScript(() => { window.__H = {}; const o = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession); navigator.mediaSession.setActionHandler = (a, f) => { __H[a] = f; o(a, f); }; window.__A = []; const A = window.Audio; window.Audio = function (...x) { const a = new A(...x); __A.push(a); return a; }; });
    const T = ['Undertow', 'Velvet Static', 'Low Orbit', 'Afterglow Drive'], title = t => p.waitForFunction(x => navigator.mediaSession.metadata && navigator.mediaSession.metadata.title === x, t, { timeout: 30000 }), at = () => p.evaluate(() => __A.find(a => /set\.wav/.test(a.src)).currentTime), runs = () => p.waitForFunction(t => { const a = __A.find(a => /set\.wav/.test(a.src)); return a && !a.paused && a.currentTime > t; }, 0, { timeout: 30000 });
    await W.go('#set=' + D); await p.waitForFunction(() => TC.D.lib.length); await W.dropbox(); await W.perform(D); await W.keep(D); await p.waitForFunction(() => !TCKeep.run && TCKeep.have.size >= 6, null, { timeout: 60000 }); await p.waitForTimeout(1200);
    await W.offline(true); await W.listen(D); await W.see('^Undertow', '.lp b'); await runs();
    ok(await p.getAttribute(`[data-a="lm:3:${D}"]`, 'aria-pressed') === 'true', 'no signal: Listen plays the full set by itself'); ok(/At 1 place without an approved transition/.test(await W.txt('.lsn')), 'and says where a song just follows'); await W.shot('11-full-set');
    await title(T[0]); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.waitForFunction(() => document.getElementById('lpd').textContent); await p.waitForTimeout(6000);
    await p.evaluate(() => __H.nexttrack()); await title(T[1]); ok(true, 'next from the lock screen: no mix there, so the next song');
    const t1 = await at(); await p.evaluate(() => __H.nexttrack()); await p.waitForTimeout(400); const t2 = await at(); ok(((t2 - t1 - .4) / (4 * J[0].tempo.a_beat_s)) % 1 < .25 || ((t2 - t1 - .4) / (4 * J[0].tempo.a_beat_s)) % 1 > .75, `next goes whole bars ahead, to right before the mix (${(t2 - t1).toFixed(1)} s)`);
    await title(`${T[1]} into ${T[2]}`); ok(true, 'and the mix plays, named on the lock screen'); await W.shot('12-full-set-mix');
    await p.evaluate(() => __H.nexttrack()); await title(T[2]); await p.evaluate(() => __H.pause()); await p.waitForTimeout(200); const a = await at(); await p.waitForTimeout(700); ok(await at() === a, 'pause'); await p.evaluate(() => __H.play()); await runs(); await p.waitForFunction(t => __A.find(a => /set\.wav/.test(a.src)).currentTime > t + .3, a); ok(true, 'and play goes on from there');
    await p.evaluate(() => __H.previoustrack()); await title(T[1]); ok(true, 'back to the song before');
    await W.tap(`jump:${D}:3`); await title(T[3]); await runs(); await p.waitForFunction(() => document.getElementById('lpd').textContent); ok(true, 'a tap on a song starts the set there');
    await p.evaluate(() => { const a = __A.find(a => /set\.wav/.test(a.src)); __H.seekto({ seekTime: 90 }); }); await p.waitForSelector('.lsf [aria-label="Play"]', { timeout: 15000 }); ok(true, 'and it stops after the last song');
    // one song can't be read: the set goes on without it
    await W.offline(false); await p.evaluate(() => { const f = TC.fileOf; const y = TC.show('set_dddddddddddd').items[1]; TCKeep.have.forEach(x => { if (x.name === 'Song 8.wav') x.bad = 'x'; }); TC.fileOf = z => { const r = f(z); return r && z.occ === y.occ ? Object.assign({}, r, { blob: async () => new Blob(['no']) }) : r; }; });
    await W.tap(`jump:${D}:0`); await title(T[0]); await p.waitForFunction(() => document.getElementById('lpd').textContent); await p.waitForTimeout(8000); await p.evaluate(() => __H.nexttrack()); await title(T[2]); ok(true, 'a song that can\'t be read is left out and the set goes on'); await W.done();
  },
};
const only = process.argv.slice(3);
Promise.all(Object.entries(parts).filter(([k]) => !only.length || only.includes(k)).map(([k, f]) => f().catch(e => ok(false, `${k}: ${e.message.split('\n').slice(0, 3).join(' ')} ${(e.stack.match(/offline_test\.js:\d+:\d+/g) || []).join(' ')}`))))
  .then(() => { ok(!errs.length, 'no page errors ' + errs.join(' | ')); console.log(failed ? `${failed} FAILED` : 'All passed.'); process.exit(); });
