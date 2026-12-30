// tower/app-shell.js: the pages inside the Tower Control Android app, with a pretend app (window.TowerApp) behind them.
// Checks the remembered music folder, the lock screen's buttons, what the app is told is playing, and the sign-in session.
// Run: node tools/tower-test/app_shell_test.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.resolve(__dirname, '../..');
const TREE = { root: [{ n: 'Song A.flac', d: 'r/a', dir: false, size: 3000 }, { n: 'House', d: 'r/house', dir: true, size: -1 }, { n: 'notes.txt', d: 'r/n', dir: false, size: 5 }],
  'r/house': [{ n: 'Song B.mp3', d: 'r/house/b', dir: false, size: 4000 }, { n: '._junk.mp3', d: 'r/house/j', dir: false, size: 1 }] };
function wav(secs) { const n = 8000 * secs, b = Buffer.alloc(44 + n, 128); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40); return b; }
(async () => {
  const asked = [];
  const srv = require('http').createServer((q, r) => {
    const u = decodeURIComponent(q.url.split(/[?#]/)[0]);
    if (u.startsWith('/__file/')) { asked.push(u.slice(8)); r.writeHead(200, { 'access-control-allow-origin': '*' }); return r.end(Buffer.from('bytes of ' + u.slice(8))); }
    if (u === '/__beat.wav') { r.writeHead(200, { 'content-type': 'audio/wav' }); return r.end(wav(20)); }
    if (u === '/__page') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<script src="/tower/app-shell.js"></script><script src="/tower/nowplaying.js"></script><script src="/tower/music.js"></script>'); }
    fs.readFile(path.join(root, u), (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(b); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), ctx = await browser.newContext(), p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  // the pretend app: remembers a folder once it was picked (sessionStorage stands in for Android), answers a little later like the real one
  const app = ([tree, base]) => {
    window.calls = []; const later = (id, v, e) => setTimeout(() => window.__tcAppReply(id, v, e), 5);
    window.TowerApp = { version: () => '1', signIn() { calls.push(['signIn']); }, playing: (on, t, a) => calls.push(['playing', on, t, a]),
      fileUrl: (k, d) => `${base}/__file/${encodeURIComponent(k + '|' + d)}`,
      takeSession() { const s = sessionStorage.getItem('hand') || ''; sessionStorage.removeItem('hand'); return s; },
      call(id, name, args) { const a = JSON.parse(args); calls.push([name, a]);
        if (name === 'folder.pick') { const known = sessionStorage.getItem('kept-' + a.key); if (a.fresh || !known) { if (window.cancel) return later(id, null, null); sessionStorage.setItem('kept-' + a.key, '1'); window.choosers = (window.choosers || 0) + 1; }
          return window.unplugged ? later(id, null, 'gone') : later(id, { key: a.key, name: 'MUSIC', doc: 'root' }, null); }
        if (name === 'folder.list') return window.unplugged ? later(id, null, 'gone') : later(id, tree[a.doc], null);
        if (name === 'storage.free' && window.roomy) return later(id, 48200000000, null);
        later(id, null, 'unknown'); } };
  };
  await ctx.addInitScript(app, [TREE, base]);
  await p.goto(base + '/__page');
  const on = k => p.waitForFunction(k => TCMusic.S[k].status === 'on', k), S = k => p.evaluate(k => ({ status: TCMusic.S[k].status, n: TCMusic.S[k].n, folder: TCMusic.S[k].folder }), k);

  // the screen stays on only while asked, the app is told once per change, and an older app without the call is left alone
  assert.strictEqual(await p.evaluate(() => { TCApp.awake(true); TCApp.awake(false); return calls.some(c => c[0] === 'awake'); }), false);
  assert.deepStrictEqual(await p.evaluate(() => { TowerApp.awake = on => calls.push(['awake', on]); TCApp.awake(true); TCApp.awake(true); TCApp.awake(0); TCApp.awake(false); return calls.filter(c => c[0] === 'awake').map(c => c[1]); }), [true, false]);
  // the space free on the phone; an older app refuses the question
  assert.strictEqual(await p.evaluate(() => TCFree().catch(() => 'no')), 'no'); assert.strictEqual(await p.evaluate(() => { window.roomy = true; return TCFree(); }), 48200000000);
  // a folder is chosen once
  await p.evaluate(() => TCMusic.start()); assert.strictEqual((await S('usb')).status, 'off');
  await p.evaluate(() => TCMusic.pick('usb')); await on('usb');
  assert.deepStrictEqual(await S('usb'), { status: 'on', n: 2, folder: 'MUSIC' }, 'songs in the folder and the folder inside it, no junk');
  assert.strictEqual(await p.evaluate(() => choosers), 1);
  assert.strictEqual(await p.evaluate(async () => await (await TCMusic.find('song b.MP3').blob()).text()), 'bytes of tc-usb|r/house/b', 'a song is read through the app');
  assert.strictEqual(await p.evaluate(() => TCMusic.find('Song B.mp3').folder), 'House');
  // ... and is there again on the next visit with no tap and no chooser
  await p.reload(); await p.evaluate(() => TCMusic.start()); await on('usb');
  assert.strictEqual(await p.evaluate(() => window.choosers || 0), 0, 'no chooser on the next visit');
  assert.strictEqual((await S('usb')).n, 2);
  // choosing again opens the chooser for another folder
  await p.evaluate(() => TCMusic.pick('usb')); await p.waitForFunction(() => window.choosers === 1); await on('usb');
  // the other kind of folder is its own
  await p.evaluate(() => { window.cancel = true; return TCMusic.pick('phone'); }); assert.strictEqual((await S('phone')).status, 'off', 'backing out of the chooser changes nothing');
  // the drive is not plugged in
  await p.reload(); await p.evaluate(() => { window.unplugged = true; return TCMusic.start(); }); await p.waitForFunction(() => TCMusic.S.usb.status === 'gone');

  // what plays: an audio element the page never put on the page
  await p.reload();
  await p.evaluate(() => { window.a = new Audio('/__beat.wav'); return a.play(); });
  await p.waitForFunction(() => calls.some(c => c[0] === 'playing' && c[1] === true));
  await p.evaluate(() => __tcAppEvent('pause')); await p.waitForFunction(() => a.paused && calls[calls.length - 1][1] === false, null, { timeout: 5000 });
  await p.evaluate(() => __tcAppEvent('play')); await p.waitForFunction(() => !a.paused && calls[calls.length - 1][1] === true, null, { timeout: 5000 });
  // the page's own lock screen buttons and titles (nowplaying.js) reach the app
  await p.evaluate(() => { window.got = []; TCNow.on({ play: () => got.push('play'), pause: () => got.push('pause'), next: () => got.push('next') }); TCNow.show('One into Two', 'Research'); TCNow.state(true, 3, 60);
    for (const e of ['pause', 'play', 'next', 'previous']) __tcAppEvent(e); });
  assert.deepStrictEqual(await p.evaluate(() => got), ['pause', 'play', 'next']); assert.ok(await p.evaluate(() => !a.paused), 'the page decides what a button does once it has said so');
  await p.waitForFunction(() => { const c = calls[calls.length - 1]; return c[1] === true && c[2] === 'One into Two' && c[3] === 'Research'; }, null, { timeout: 5000 });
  // the silent sound nowplaying.js holds beside a live mix counts as playing too
  await p.evaluate(() => { a.pause(); TCNow.hold(true); }); await p.waitForFunction(() => TCNow.held && calls[calls.length - 1][1] === true, null, { timeout: 5000 });
  await p.evaluate(() => TCNow.hold(false)); await p.waitForFunction(() => calls[calls.length - 1][1] === false, null, { timeout: 5000 });
  // app 1.20 on: no silent sound, the app is told instead (it holds the phone's audio focus itself), and that counts as playing
  await p.addInitScript(() => { window.TowerApp.live = on => calls.push(['live', on]); }); await p.reload();
  await p.evaluate(() => { window.plays0 = 0; const P = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { plays0++; return P.apply(this, arguments); }; window.got = []; TCNow.on({ pause: () => { got.push('pause'); TCNow.hold(false); } }); TCNow.hold(true); TCNow.hold(true); });
  await p.waitForFunction(() => TCNow.held && calls.filter(c => c[0] === 'live').length === 1 && calls.some(c => c[0] === 'live' && c[1] === true) && calls[calls.length - 1][0] === 'playing' && calls[calls.length - 1][1] === true, null, { timeout: 5000 });
  assert.strictEqual(await p.evaluate(() => plays0), 0, 'no silent sound inside an app that holds the focus itself');
  await p.evaluate(() => __tcAppEvent('pause'));                                              // a call: the app lost the focus
  await p.waitForFunction(() => !TCNow.held && got.join() === 'pause' && calls.filter(c => c[0] === 'live').map(c => c[1]).join() === 'true,false' && calls[calls.length - 1][0] === 'playing' && calls[calls.length - 1][1] === false, null, { timeout: 5000 });
  // the live player
  await p.evaluate(() => { const s = document.createElement('script'); s.src = '/player/player.js'; document.head.append(s); return new Promise(r => s.onload = r); });
  await p.evaluate(async () => { const c = TcPlayer.context(); window.pl = await TcPlayer.create(c, '/player/'); window.mixing = true; Object.defineProperty(pl, 'playing', { get: () => window.mixing, set() {} }); });   // the player itself says it is silent: no songs in it
  await p.waitForFunction(() => calls[calls.length - 1][1] === true, null, { timeout: 5000 });
  await p.evaluate(() => { window.mixing = false; }); await p.waitForFunction(() => calls[calls.length - 1][1] === false, null, { timeout: 5000 });

  // the session from signing in is in place before the page asks; anything else is refused
  await p.evaluate(() => sessionStorage.setItem('hand', JSON.stringify({ k: 'sb-abc123-auth-token', v: '{"access_token":"x"}' }))); await p.reload();
  assert.strictEqual(await p.evaluate(() => localStorage.getItem('sb-abc123-auth-token')), '{"access_token":"x"}');
  await p.evaluate(() => sessionStorage.setItem('hand', JSON.stringify({ k: 'tc-dbx', v: 'nope' }))); await p.reload();
  assert.strictEqual(await p.evaluate(() => localStorage.getItem('tc-dbx')), null);

  // in a browser the file does nothing
  const q = await (await browser.newContext()).newPage(); await q.goto(base + '/__page');
  assert.deepStrictEqual(await q.evaluate(() => [typeof window.TCAppDir, typeof window.__tcAppEvent, typeof window.TCApp, /native code/.test(String(window.showDirectoryPicker || 'native code'))]), ['undefined', 'undefined', 'undefined', true]);

  // Dropbox connected from the app: the answer lands in the phone's browser and is handed on to the app; a browser's own connection is left alone
  const android = await browser.newContext({ userAgent: 'Mozilla/5.0 (Linux; Android 12) Chrome/120 Mobile' }), d = await android.newPage(); d.on('pageerror', e => errs.push(e.message));
  await d.route('**/app-signin.html*', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(root, 'tower/app-signin.html'), 'utf8') }));
  await d.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: 'window.supabase={createClient:()=>({auth:{onAuthStateChange(){},signInWithOAuth(){},signInWithOtp(){}}})}' }));
  await android.route(u => u.pathname === '/__tower/', r => r.fulfill({ contentType: 'text/html', body: '<script src="/tower/app-shell.js"></script><script>window.stayed = 1</script>' }));
  await d.goto(base + '/__tower/?code=abc_1-2&state=xyz&extra=1', { waitUntil: 'commit' }).catch(() => {}); await d.waitForSelector('#back:not([hidden])');
  assert.strictEqual(await d.getAttribute('#back', 'href'), 'intent://dropbox?code=abc_1-2&state=xyz#Intent;scheme=towercontrol;package=com.towercontrol.app;end');
  assert.ok(/One more step/.test(await d.textContent('#h')) && await d.isHidden('#ways') && !/code=/.test(d.url()));
  await d.goto(base + '/__tower/?error=access_denied&state=xyz', { waitUntil: 'commit' }).catch(() => {}); await d.waitForFunction(() => /wasn't connected/.test((document.querySelector('#h') || {}).textContent || ''));
  assert.ok(/wasn't connected/.test(await d.textContent('#h')) && /intent:\/\/dropbox\?error=access_denied&state=xyz#/.test(await d.getAttribute('#back', 'href')));
  const d2 = await android.newPage(); await d2.goto(base + '/__tower/'); await d2.evaluate(() => sessionStorage.setItem('tc-dbx-go', '{}')); await d2.goto(base + '/__tower/?code=abc&state=xyz');
  assert.strictEqual(await d2.evaluate(() => window.stayed), 1, 'this browser asked itself: it finishes itself');
  await q.route(u => u.pathname === '/__tower/', r => r.fulfill({ contentType: 'text/html', body: '<script src="/tower/app-shell.js"></script><script>window.stayed = 1</script>' }));
  await q.goto(base + '/__tower/?code=abc&state=xyz'); assert.strictEqual(await q.evaluate(() => window.stayed), 1, 'not an Android phone: as before');

  assert.deepStrictEqual(errs, []);
  await browser.close(); srv.close(); console.log('ok: app-shell.js');
})().catch(e => { console.error(e); process.exit(1); });
