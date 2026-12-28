// The Tower Control phone app (tower/) in a real browser against made-up data and a pretend PC (demo.js).
// Nothing here touches the live project.   Run: node tools/tower-test/app_test.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const root = path.resolve(__dirname, '../..'), demo = fs.readFileSync(path.join(__dirname, 'demo.js'), 'utf8');
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png' };
const A = 'set_aaaaaaaaaaaa', B = 'set_bbbbbbbbbbbb', D = 'set_dddddddddddd';
let failed = 0; const errs = [];
const ok = (c, m) => { if (!c) { failed++; process.exitCode = 1; } console.log((c ? 'ok  ' : 'FAILED: ') + m); };
(async () => {
  const srv = require('http').createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split(/[?#]/)[0])); if (f.endsWith('/')) f += 'index.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[f.split('.').pop()] || 'text/plain' }); r.end(b || ''); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  async function phone({ w = 390, h = 844, flags = {}, at = '', wait = true, setup } = {}) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, serviceWorkers: 'block' });
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: demo }));
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await ctx.route(/research-next\.html|\/arrivals\/(\?|audition)/, r => r.fulfill({ contentType: 'text/html', body: 'OTHER PAGE' }));
    await ctx.addInitScript(f => { if (location.protocol !== 'http:') return; window.__FLAGS = Object.assign(f, JSON.parse(sessionStorage.getItem('flags') || '{}')); window.__BEAT = 1; if (!/tcstay=1/.test(document.cookie)) localStorage.removeItem('tc-place'); if (!f.ask) localStorage.setItem('tc-music-asked', '1'); }, Object.assign({ delay: 100 }, flags));
    if (setup) await setup(ctx);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    p.tap = (a, o) => p.click(`[data-a="${a}"]`, Object.assign({ timeout: 4000 }, o));
    p.txt = s => p.textContent(s, { timeout: 4000 }); p.has = async s => !!(await p.$(s));
    // opened anew, as on a phone that had not kept a place; stay: as the same phone opening the app again (it opens where it was)
    p.go = async (x = '', stay = false) => { await ctx.addCookies([{ name: 'tcstay', value: stay ? '1' : '0', url: base }]); await p.goto('about:blank'); await p.goto(`${base}/tower/${x}`); if (wait) await p.waitForSelector('.home, .stage, .cards, .cnm'); };
    p.home = `${base}/tower/`; p.show = id => p.evaluate(i => { const s = TC.show(i); return s && { order: s.items.map(x => x.title), standby: s.standby.map(x => x.title), dirty: s.dirty, waiting: s.waiting, seen: s.seen, name: s.name, open: s.joins.filter(TC.isOpen).length, joins: s.joins, dur: s.duration_s }; }, id);
    p.synced = id => p.waitForFunction(i => { const s = TC.show(i); return TC.pending() === 0 && s && !s.waiting; }, id, { timeout: 15000 });
    p.pcset = id => p.evaluate(i => { const r = DEMO.DB.sets.find(x => x.id === i); return r && { name: r.value.name, order: r.value.items.map(x => x.title), standby: r.value.standby.map(x => x.title), dirty: r.value.dirty, target: r.value.target, template: r.value.template }; }, id);
    p.edits = () => p.evaluate(() => DEMO.DB.edits.map(e => ({ kind: e.kind, set: e.set_id, p: e.payload })));
    p.back = async () => { await p.goBack(); await p.waitForTimeout(80); };
    p.toast = () => p.txt('.toast'); p.title = () => p.txt('.top h2'); p.flag = f => p.evaluate(x => { Object.assign(DEMO.F, x); sessionStorage.setItem('flags', JSON.stringify(x)); }, f);
    p.link = async re => { await p.waitForURL(re, { timeout: 4000 }).catch(() => {}); return p.url(); };
    p.done = () => ctx.close();
    await p.go(at); return p;
  }
  // a pretend scanner: a song is done when the test calls next()
  const SCANNER = c => c.addInitScript(() => { let v; Object.defineProperty(window, 'TCScan', { get: () => v, set(x) { v = x; const on = x.on; x.on = f => { window.tick = f; on(f); };
        x.go = async (L, own) => { const T = x.left(L), R = x.run = { n: L.length, i: L.length - T.length, part: 0, state: 'scan', left: null, own }; for (const f of T) { R.song = f; tick(); await new Promise(r => { window.next = r; }); if (R.stop) break; x.have.set(x.key(f), {}); R.i++; } x.run = null; tick(); };
        x.stop = () => { if (x.run) { x.run.stop = 1; next(); } }; x.pause = () => { x.run.state = 'paused'; tick(); }; x.resume = () => { x.run.state = 'scan'; tick(); }; } }); });
  const FILES = p => p.evaluate(() => { const m = new Map(); ['Quill Moreau - Unmixed.wav', 'Only Here 1.mp3', 'Only Here 2.mp3'].forEach(n => m.set(TCMusic.fold(n), { name: n, size: 48044, folder: 'M', blob: async () => new Blob([n]) })); Object.assign(TCMusic.S.phone, { status: 'on', files: m, n: 3 }); });
  const parts = {
    async home() {
      for (const [w, h] of [[360, 640], [360, 560], [390, 844], [412, 915]]) { const p = await phone({ w, h }); await p.waitForSelector('.chip b');
        const r = await p.evaluate(() => { const b = document.querySelector('.home'); return { fit: b.scrollHeight <= b.clientHeight + 1, side: document.documentElement.scrollWidth <= innerWidth, n: b.querySelectorAll('.tile').length }; });
        ok(r.fit && r.side && r.n === 3, `home ${w}x${h}: three tiles on one screen ${JSON.stringify(r)}`); await p.done(); }
      const p = await phone(); await p.waitForSelector('.chip b');
      ok(/9/.test(await p.txt('.acard.all')) && (await p.$$('.tile:first-of-type a.chip')).length === 3, 'Arrivals: the count to hear and each chart');
      ok(await p.getAttribute('.acard.all', 'href') === '../arrivals/audition.html?from=tower', 'All Charts opens Audition');
      ok(/2\s*complete/.test(await p.txt('.tile:nth-of-type(2)')) && /3\s*Research/.test(await p.txt('.tile:nth-of-type(2)')), 'Arrange: sets complete and not yet, mixes to approve');
      await p.tap('go:settings'); await p.tap('cs:2'); await p.tap('txt:1.25'); await p.go(); ok(await p.has('.hs.s2') && /1\.25/.test(await p.getAttribute('.ph', 'style')), 'Settings are remembered');
      for (const x of ['0.8', '1.25']) { await p.tap('go:settings'); await p.tap('txt:' + x); const z = await p.$$eval('[data-a^="txt:"]', L => L.map(e => ({ s: parseFloat(getComputedStyle(e).fontSize), fits: e.scrollWidth <= e.clientWidth })));
        ok(z.every((b, i) => b.fits && Math.abs(b.s - 14 * [.8, .9, 1, 1.125, 1.25][i]) < .1), `Text size ${x}: each button shows its own size`); await p.go(); }
      await p.tap('go:settings'); await p.waitForFunction(() => window.TC && TC.D.shared); await p.tap('txt:1'); const pc = () => p.evaluate(() => [...document.querySelectorAll('.body h3.h')].find(h => h.textContent === 'Your PC').nextElementSibling.textContent), quiet = s => p.evaluate(s => { TC.D.synced = TC.D.shared.at = Date.now() / 1000 - s; document.querySelector('[data-a="txt:1"]').click(); }, s);
      await quiet(240); let y = await pc(); ok(/^Connected\s*Everything is synced\s*Last heard from (\w+ \d+, )?\d+:\d\d\s[AP]M/.test(y), 'Your PC: Connected, and the time under it: ' + y);
      await quiet(660); y = await pc(); ok(/^Not connected.*Last heard from/s.test(y), 'three check-ins missed: Not connected: ' + y);
      await quiet(3 * 86400); y = await pc(); ok(/^Not connected.*Last heard from [A-Z][a-z]+ \d+, \d+:\d\d\s[AP]M/s.test(y), 'not today: with the date: ' + y); await p.go();
      for (const x of ['0.8', '0.9']) { await p.tap('go:settings'); const px = () => p.$eval('.body h3.h', e => parseFloat(getComputedStyle(e).fontSize)); await p.tap('txt:1'); const n = await px(); await p.tap('txt:' + x); ok(Math.abs(await px() - n * x) < .1 && await p.getAttribute(`[data-a="txt:${x}"]`, 'aria-pressed') === 'true', `Text size ${x} makes the text smaller`); await p.go(); ok(new RegExp(x).test(await p.getAttribute('.ph', 'style')), `Text size ${x} is remembered`); }
      await p.done();
    },
    async moving() {
      const p = await phone(); await p.tap('go:sets'); await p.fill('[data-i="q"]', 'ware'); ok((await p.$$('.cards .sc')).length === 1 && await p.inputValue('[data-i="q"]') === 'ware', 'search finds a set and keeps what was typed');
      await p.fill('[data-i="q"]', ''); await p.tap('filter:Complete'); ok((await p.$$('.cards .sc')).length === 2, 'only complete sets');
      await p.tap('open:' + A); ok(p.url().endsWith('#set=' + A), 'a set has its own address'); const hl = await p.evaluate(() => history.length); await p.tap(`sheet:stand:${A}`); await p.back(); ok(!(await p.has('.sheet')) && await p.title() === 'Rooftop', "the phone's Back closes a panel first");
      ok(await p.evaluate(() => history.length) === hl && p.url().endsWith('#set=' + A), 'without adding a page to the history (Chrome\'s Back would skip Home after one)');
      await p.back(); ok(await p.title() === 'Sets', 'then goes back to Sets'); await p.back(); ok(await p.title() === 'Tower Control', 'then home');
      await p.go('#set=' + B); ok(await p.title() === 'Warehouse', 'a link opens a set'); await p.tap('back'); await p.waitForTimeout(100); ok(await p.title() === 'Tower Control', 'and Back leads home');
      await p.goto('about:blank'); await p.goto(p.home + '#settings'); await p.waitForFunction(() => document.querySelector('.top h2')?.textContent === 'Settings', null, { timeout: 4000 }); ok(true, 'a link opens Settings'); await p.done();
    },
    async rename() {
      const p = await phone({ at: '#set=' + A }), was = (await p.show(A)).name; await p.tap('rename:' + A); ok(await p.inputValue('[data-i="rname"]') === 'Rooftop', 'rename: the box holds the name you see');
      for (const x of ['2026-12-18 Warehouse', 'warehouse']) { await p.fill('[data-i="rname"]', x); await p.tap('renamed:' + A); ok(/already/.test(await p.txt('.terr')), 'a name in use is refused, also with another date: ' + x); } await p.tap('close');
      await p.tap('rename:' + A); await p.fill('[data-i="rname"]', ' '); await p.tap('renamed:' + A); ok(/name first/.test(await p.txt('.terr')), 'no empty name');
      await p.fill('[data-i="rname"]', 'Sunset <b>'); await p.keyboard.press('Enter'); ok(await p.title() === 'Sunset <b>' && !(await p.show(A)).dirty, 'the new name shows at once, with nothing left to save');
      await p.synced(A); const q = await p.pcset(A); ok(q.name === (/^\d{4}-\d\d-\d\d /.exec(was) || [''])[0] + 'Sunset <b>' && !q.dirty, 'the PC has it, the date in front stays: ' + q.name);
      const e = (await p.edits()).slice(-2); ok(e[0].p.ops[0].op === 'rename' && e[1].kind === 'save', 'sent as a rename and a save'); await p.click('.toast button'); ok((await p.show(A)).name === was, 'Undo brings the old name back'); await p.synced(A);
      await p.tap('rename:' + A); await p.fill('[data-i="rname"]', 'Set'); await p.tap('renamed:' + A); ok(await p.title() === '2026-12-20 Set', 'a set without a real name always shows its date'); await p.done();
    },
    async names() {
      const p = await phone(), day = await p.evaluate(() => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); });
      await p.tap('new:blank'); await p.fill('[data-i="name"]', 'warehouse'); await p.tap('named'); ok(await p.title() === 'Name your set' && /already/.test(await p.txt('.terr')), 'a new set can not take a name in use');
      await p.fill('[data-i="name"]', ''); await p.tap('named'); ok(await p.title() === day, 'an empty name becomes the date'); await p.tap('create'); const id = /set=(\w+)/.exec(p.url())[1]; await p.synced(id); ok((await p.show(id)).name === day && await p.title() === day, 'saved and shown as the date');
      await p.back(); await p.tap('new:blank'); ok(await p.inputValue('[data-i="name"]') === day + ' v2', 'the next one that day gets v2 filled in'); await p.tap('named'); await p.tap('create'); ok(await p.title() === day + ' v2', 'and shows it with its date'); await p.done();
    },
    async remove() {
      let p = await phone({ at: '#set=' + A }); await p.tap('rename:' + A); await p.tap('sheet:sdel:' + A); ok(/Delete the set “Rooftop”\?/.test(await p.txt('.sheet h2')) && /ratings stay/.test(await p.txt('.sheet')), 'delete asks first, with the name');
      await p.tap('close'); ok(await p.title() === 'Rooftop' && !(await p.edits()).length, 'Keep it changes nothing');
      await p.flag({ refuse: 'No.' }); await p.tap('rename:' + A); await p.tap('sheet:sdel:' + A); await p.tap('sdelete:' + A); ok(await p.title() === 'Tower Control' && await p.show(A) === null && !(await p.has(`[data-a="open:${A}"]`)), 'gone at once, and back home');
      await p.synced(A); ok((await p.show(A)).name === '2026-12-20 Rooftop', 'if the PC refuses, the set comes back'); 
      await p.tap('go:sets'); await p.tap('open:' + A); await p.tap('rename:' + A); await p.tap('sheet:sdel:' + A); await p.tap('sdelete:' + A); ok(await p.title() === 'Sets', 'back to the list it was opened from');
      await p.waitForFunction(() => TC.pending() === 0, null, { timeout: 15000 }); ok(await p.pcset(A) === undefined || !(await p.pcset(A)), 'gone on the PC, nothing left to send'); await p.done();
      p = await phone(); await p.tap('new:blank'); await p.tap('named'); await p.flag({ pcOff: true }); await p.tap('create'); const id = /set=(\w+)/.exec(p.url())[1]; await p.tap('rename:' + id); await p.tap('sheet:sdel:' + id); await p.tap('sdelete:' + id); await p.flag({ pcOff: false });
      await p.waitForFunction(() => TC.pending() === 0, null, { timeout: 15000 }); ok(await p.show(id) === null, 'a set deleted before the PC ever saw it stays gone'); await p.done();
      p = await phone({ flags: { oldPc: true }, at: '#set=' + A }); await p.tap('rename:' + A); ok(!(await p.has('.del')), 'an older PC: no delete offered'); await p.done();
    },
    async edits() {
      const p = await phone({ at: '#set=' + A }); const s0 = await p.show(A);
      await p.tap(`sheet:song:${A}:o2`); await p.tap(`tostand:${A}:o2`); let s = await p.show(A);
      ok(s.order.length === 7 && s.standby.at(-1) === s0.order[1] && s.dirty && s.open === 1, 'To Standby: out of the set at once, one mix to approve'); ok(/Moved to Standby/.test(await p.toast()), 'says so, with Undo');
      await p.click('.toast button'); s = await p.show(A); ok(s.order.join() === s0.order.join() && !s.open, 'Undo from the message brings it back at once'); await p.synced(A);
      const e = await p.edits(); ok(e.map(x => x.kind).join() === 'edit,undo' && e[0].p.ops[1].op === 'auto_select' && e[0].p.ops[1].keep_user === true, 'two edits reached the PC, in order'); ok((await p.pcset(A)).order.join() === s0.order.join(), 'the PC has the same set');
      await p.tap(`sheet:stand:${A}`); await p.tap(`sheet:place:${A}:o9:0`); ok((await p.$$('.sol')).length === 3, 'three places, best first'); await p.tap(`sheet:place:${A}:o9:1`); await p.click('.foot.in .pri'); await p.synced(A);
      s = await p.pcset(A); ok(s.order.length === 9 && !s.standby.length && s.dirty, 'placed, and on the PC'); await p.tap('save:' + A); await p.synced(A); ok(!(await p.pcset(A)).dirty && await p.isDisabled(`[data-a="save:${A}"]`), 'Save');
      // an older PC doesn't place songs: into Standby, and placed before the PC has given it its own name
      await p.flag({ oldPc: true }); await p.evaluate(() => { DEMO.DB.shared.place_added = false; TC.D.shared.place_added = false; });
      await p.tap(`stage:${A}:discover`); await p.tap('sheet:arr:' + A); await p.tap('add:' + A + ':f:17x'); await p.tap('close', { position: { x: 5, y: 5 } }); ok((await p.show(A)).standby.at(-1) === 'Tidewater', 'a new arrival goes to Standby'); await p.synced(A); await p.tap(`sheet:stand:${A}`); ok(await p.has('[data-a*="sheet:place:' + A + ':o"]'), 'it can be placed under the name the PC gave it'); await p.done();
      const q = await phone({ at: '#set=' + A, flags: { oldPc: true } }); await q.tap(`stage:${A}:discover`); await q.tap(`sheet:pls:${A}`); await q.tap(`sheet:plist:${A}:3`); await q.tap(`addall:${A}:3`); await q.synced(A); ok((await q.pcset(A)).standby.length === 4, 'Add all from a playlist leaves out what is already there');
      await q.back(); await q.tap(`library:${A}`); await q.fill('[data-i="lq"]', 'lucid'); await q.tap(`add:${A}:t:19`); ok(/Standby/.test(await q.txt('.list')), 'and from the music library'); await q.done();
    },
    async mixes() {
      const p = await phone({ at: '#set=' + A }); await p.tap(`join:${A}:o1>o2`); await p.tap(`use:${A}:o1>o2:1-2-2`); await p.synced(A); ok((await p.show(A)).joins[0].mix_id === '1-2-2', 'another approved mix for this set'); await p.done();
      const q = await phone({ at: '#set=' + B }); await q.tap(`approve:${B}`); let u = await q.link(/research-next/); ok(/act=complete&set=set_b/.test(u), 'Approve 2 mixes opens Research for this set');
      await q.go('#set=' + B); await q.tap(`join:${B}:o3>o4`); u = await q.link(/research-next/); const pair = /pair=([^&]+)/.exec(u); ok(pair && /from=tower/.test(u) && /set=set_b/.test(u), 'an open mix opens that pair in Research');
      await q.go('#set=' + B); ok((await q.show(B)).open === 2, 'back without approving: nothing changes');
      await q.setViewportSize({ width: 360, height: 480 }); await q.tap(`join:${B}:o3>o4`); await q.link(/research-next/); await q.evaluate(() => sessionStorage.setItem('tc-away', JSON.stringify(Object.assign(JSON.parse(sessionStorage.getItem('tc-away')), { rated: 4 }))));
      await q.go('#set=' + B); ok(/Smooth saved\. This spot still needs a G6/.test(await q.toast()) && (await q.show(B)).open === 2, 'back after a Smooth: says what the spot still needs');
      ok(await q.evaluate(a => { const e = [...document.querySelectorAll('[data-a]')].find(x => x.dataset.a === a).getBoundingClientRect(); return document.querySelector('.body').scrollTop > 0 && e.top > 60 && e.bottom < innerHeight; }, `join:${B}:o3>o4`), 'at the same place in the list'); await q.setViewportSize({ width: 390, height: 844 });
      await q.tap(`join:${B}:o3>o4`); await q.link(/research-next/); await q.evaluate(c => { const db = JSON.parse(sessionStorage.getItem('demo-db')); const o = db.options.find(x => x.pair_code === c); o.rating = 5; sessionStorage.setItem('demo-db', JSON.stringify(db)); }, decodeURIComponent(pair[1]));
      await q.go('#set=' + B); ok(/Approved\. 4 of 5 ready/.test(await q.toast()) && (await q.show(B)).open === 1, 'back after a G6: that mix is in the set'); await q.synced(B); ok((await q.edits()).length === 1, 'one edit for it'); await q.done();
    },
    async drag() {
      const p = await phone({ at: '#set=' + A }), s0 = await (p.waitForTimeout(500).then(() => p.show(A))), g = await p.$('.sg[data-ix="0"] .grip'), box = async i => (await p.$(`.sg[data-ix="${i}"]`)).boundingBox(), q = await g.boundingBox(), b2 = await box(2);
      await p.mouse.move(q.x + 5, q.y + 10); await p.mouse.down(); await p.mouse.move(q.x + 5, q.y + 80, { steps: 4 }); await p.mouse.move(q.x + 5, b2.y + b2.height / 2, { steps: 6 }); await p.waitForTimeout(200);
      ok(await p.has('.sg.lift') && await p.has('.slot') && (await p.$$('.jn.bad')).length > 0, 'the song lifts, a slot opens and the mix points change while dragging'); await p.mouse.up(); await p.waitForTimeout(350);
      const s = await p.show(A); ok(s.order[2] === s0.order[0] && s.order[0] === s0.order[1], 'dropped in its new place'); await p.synced(A); ok((await p.pcset(A)).order.join() === s.order.join(), 'and on the PC'); await p.tap(`undo:${A}`); await p.synced(A); ok((await p.pcset(A)).order.join() === s0.order.join(), 'Undo'); await p.done();
    },
    async making() {
      let p = await phone({ flags: { oldPc: true } }); await p.tap('new:blank'); await p.fill('[data-i="name"]', 'Harbour <b>'); ok(/^\d{4}-\d\d-\d\d Harbour <b>$/.test(await p.txt('[data-nm]')), 'a name is text, never page code, and shows how it is saved'); await p.keyboard.press('Enter'); ok(await p.title() === 'Harbour <b>' && await p.isVisible('.foot [data-a="create"]'), 'the name comes first, then the type and length'); await p.back(); ok(await p.inputValue('[data-i="name"]') === 'Harbour <b>', 'Back returns to the name'); await p.tap('named'); await p.tap('tpl:journey'); await p.tap('goal:90'); await p.tap('create');
      ok(/Fill your set/.test(await p.txt('.body')), 'a blank set opens at Discover'); let id = /set=(\w+)/.exec(p.url())[1]; await p.synced(id); let s = await p.pcset(id); ok(s.name.endsWith(' Harbour <b>') && s.target.duration_s === 5400 && s.template === 'journey', 'made on the PC with its type and length');
      await p.back(); ok(await p.title() === 'Tower Control', 'Back goes home, not to the form'); await p.tap('new:blank'); ok(/^\d{4}-\d\d-\d\d$/.test(await p.inputValue('[data-i="name"]')) && await p.evaluate(() => { const e = document.activeElement; return e.dataset.i === 'name' && e.selectionEnd === 10 && !e.selectionStart; }), 'the date is filled in and picked, so typing replaces it'); await p.tap('named'); ok(/90 min/.test(await p.txt('.tps .opt.on')) && /Journey/.test(await p.txt('.tpt.on')), 'the last type and length are remembered');
      await p.tap('create'); id = /set=(\w+)/.exec(p.url())[1]; const f = await p.txt('.body'); ok(/Previous sets/.test(f) && f.indexOf('Previous sets') < f.indexOf('Music on your PC') && f.indexOf('Music on your PC') < f.indexOf('New from Arrivals'), 'songs you already have come first, Arrivals last');
      await p.tap('sheet:psets:' + id); await p.tap(`sheet:pset:${id}:${A}`); await p.click('.sheet .li .key'); ok((await p.show(id)).standby.length === 1, 'one song from a previous set'); await p.tap(`addset:${id}:${A}`); const n = (await p.show(id)).standby.length, a = await p.show(A); ok(n === a.order.length + a.standby.length && !(await p.has('[data-a^="addset"]')), 'or all of them, each once');
      await p.tap('close', { position: { x: 5, y: 5 } }); await p.waitForTimeout(100); await p.tap('sheet:arr:' + id); ok(/Tidewater/.test(await p.txt('.sheet')), 'new songs are still one tap away'); await p.tap('close', { position: { x: 5, y: 5 } }); await p.waitForTimeout(100);
      await p.click('.foot [data-a$=":arrange"]'); await p.tap('placeall:' + id); await p.synced(id); s = await p.pcset(id); ok(s.order.length > 1 && s.order.length + s.standby.length === n, 'Place them for me: placed, on the PC too'); ok((await p.show(A)).order.join() === a.order.join(), 'the set they came from is unchanged'); await p.done();
      p = await phone(); await p.tap('new:blank'); await p.tap('named'); await p.tap('new:dup'); await p.tap(`new:dup:${A}`); await p.tap('swap:f:17x'); await p.tap('sheet:rep:f:17x'); await p.tap('rep:f:17x:o5'); await p.tap('create'); id = /set=(\w+)/.exec(p.url())[1]; s = await p.show(id); ok(s.order.length === 8 && s.order[4] === 'Tidewater', 'a copy with the new song where you chose'); await p.synced(id);
      ok((await p.edits())[0].p.swap['f:17x'] === 'o5' && (await p.show(A)).order[4] === 'Glass Harbour', 'the copied set is unchanged'); await p.done();
    },
    async plan() {
      const p = await phone({ at: '#set=' + A }), s0 = await p.show(A); await p.tap('addnew:' + A); for (const k of ['17', '18']) await p.tap(`pickn:f:${k}x`); await p.tap('plot'); ok(/finding the best places/.test(await p.txt('.body')), 'the PC is asked');
      await p.waitForSelector('.sg.pr', { timeout: 9000 }); ok((await p.$$('.sg.pr')).length === 10 && await p.has('.need .rd'), 'the plan, with what to take out'); ok((await p.show(A)).order.length === 8, 'nothing has changed yet');
      await p.tap('lock:n0'); await p.tap('replot'); await p.waitForSelector('.sg.pr', { timeout: 9000 }); ok((await p.edits()).at(-1).p.locked.join() === 'n0', 'Plot again holds the locked song'); await p.tap('takeall'); ok(/Everything fits/.test(await p.txt('.need')), 'Take out marked'); await p.tap('useplan'); await p.waitForTimeout(150);
      const s = await p.show(A); ok(await p.title() === 'Rooftop' && s.order.includes('Tidewater') && s.order.length < 10, 'Use this plan'); await p.synced(A); ok((await p.pcset(A)).order.join() === s.order.join(), 'and on the PC'); await p.tap(`undo:${A}`); await p.synced(A); ok((await p.pcset(A)).order.join() === s0.order.join(), 'one Undo takes it back');
      await p.back(); ok(await p.title() === 'Tower Control', 'Back is home'); await p.done();
    },
    async trouble() {
      let p = await phone({ at: '#set=' + A }); await p.flag({ down: true }); await p.tap(`sheet:song:${A}:o2`); await p.tap(`tostand:${A}:o2`); await p.tap(`sheet:song:${A}:o3`); await p.tap(`tostand:${A}:o3`); await p.waitForTimeout(300);
      ok((await p.show(A)).order.length === 6 && /No connection/.test(await p.txt('.pcn')), 'no connection: your changes show, and it says they are kept'); ok((await p.evaluate(() => JSON.parse(localStorage.getItem('tc-set-outbox')).length)) === 2, 'they are kept on the phone');
      await p.flag({ down: false }); await p.go('#set=' + A); ok((await p.show(A)).order.length === 6, 'still there after a reload'); await p.synced(A); ok((await p.pcset(A)).order.length === 6 && (await p.edits()).length === 2, 'sent once each when back'); await p.done();
      p = await phone({ at: '#set=' + A, flags: { lose: 1 } }); await p.tap(`sheet:song:${A}:o2`); await p.tap(`tostand:${A}:o2`); await p.synced(A); ok((await p.edits()).length === 1, 'the answer lost on the way: still sent only once'); await p.done();
      p = await phone({ at: '#set=' + A }); await p.flag({ refuse: 'That song is not in the set any more.' }); await p.tap(`sheet:song:${A}:o2`); await p.tap(`tostand:${A}:o2`); await p.waitForFunction(() => TC.pending() === 0, null, { timeout: 9000 }); ok((await p.show(A)).order.length === 8 && /not in the set any more/.test(await p.toast()), "refused: the PC's words, and the set as it is"); await p.done();
      p = await phone({ at: '#set=' + A, flags: { pcOff: true } }); await p.evaluate(() => { DEMO.DB.shared.at = Date.now() / 1000 - 7200; }); await p.go('#set=' + A); await p.tap(`sheet:song:${A}:o2`); await p.tap(`tostand:${A}:o2`); await p.waitForTimeout(300); ok((await p.show(A)).order.length === 7, 'PC off: the change shows and waits'); await p.tap(`sheet:stand:${A}`); await p.click('.sheet .pri'); ok(/PC/.test(await p.txt('.sheet .wait')), 'finding a place says it needs the PC'); await p.done();
      p = await phone({ flags: { noTable: true } }); ok(/once your PC sends them/.test(await p.txt('.tile:nth-of-type(2)')), 'before the database update: says where sets will appear'); await p.done();
      p = await phone({ flags: { sets: false } }); ok(/No sets yet/.test(await p.txt('.tile:nth-of-type(3)')), 'no sets yet'); await p.tap('go:sets'); ok(/No sets yet/.test(await p.txt('.none')), 'on Sets too'); await p.done();
    },
    async gates() {
      let p = await phone({ flags: { session: false }, wait: false }); await p.waitForSelector('.cnm'); ok(/1Sign in\s*Sign in[^]*2Connect your music[^]*3Set up sync/.test(await p.txt('.cnm')) && /Music to copy ?Sign in to see/.test(await p.txt('.cnm')) && await p.isDisabled('.cnm > .key') && !(await p.has('.cnm .st.ok')), 'signed out: the welcome screen, sign in first'); await p.tap('alw'); ok(await p.getAttribute('.cnm .wtg', 'aria-checked') === 'true' && await p.has('.cnm'), 'the switch works before signing in'); await p.route(u => u.pathname === '/', r => r.fulfill({ contentType: 'text/html', body: 'Festival Radar' })); await Promise.all([p.waitForURL(u => !/\/tower\//.test(u.href)), p.tap('signin')]); ok(true, 'Sign in leads to Festival Radar'); await p.done();
      p = await phone({ flags: { session: false }, wait: false, setup: c => c.addInitScript(() => { window.TCApp = { signIn() { window.__IN = 1; } }; }) }); await p.waitForSelector('.cnm'); await p.tap('signin'); ok(await p.evaluate(() => window.__IN === 1), 'in the Android app: Sign in opens the app\'s own sign-in'); await p.done();
      p = await phone({ flags: { admin: false }, wait: false }); await p.waitForSelector('.done'); ok(/Not switched on/.test(await p.txt('.done')) && !(await p.evaluate(() => TC.D.sets.size)), 'someone else: nothing is loaded'); await p.done();
      p = await phone({ flags: { down: true }, wait: false }); await p.waitForSelector('.done'); ok(/Couldn't connect/.test(await p.txt('.done')), 'no connection at the start'); await p.done();
    },
    // scanning on the phone (Bill, 27 Dec 2026): the screens, with a pretend scanner; the real one is tested in scan_test.js
    async scan() {
      const p = await phone({ at: '#settings', wait: false, setup: SCANNER }), run = () => p.evaluate(() => TCScan.run && { state: TCScan.run.state, i: TCScan.run.i }), is = s => p.waitForFunction(s => (TCScan.run ? TCScan.run.state : 'none') === s, s), page = () => p.txt('.scn'), next = () => p.evaluate(() => next());
      await p.waitForFunction(() => window.TC && TC.D.lib.length); await FILES(p); await p.waitForSelector('[data-a="sheet:skipped"]');
      ok(/Analyze these 2 songs\?/.test(await p.txt('.sheet')) && !(await run()), 'music came in: it asks, and nothing starts by itself; a song the PC has is left to it'); await p.tap('sheet:skipped'); ok(/can't be used until they're analyzed/.test(await p.txt('.sheet')) && await p.has('.sheet [data-a="scanyes"]'), 'Skip says what that means, and Analyze is still there'); await p.tap('close');
      await p.waitForTimeout(1500); ok(!(await p.has('.sheet')) && /2 songs left to analyze/.test(await p.txt('.body')), 'not asked again; Settings says how many are left');
      await p.tap('scanyes'); ok(/Only Here 1/.test(await page()) && /0 of 2 songs/.test(await page()), 'its own page: the song and how far it is'); await p.tap('scanpause'); ok(/Resume/.test(await p.txt('.foot')) && /Paused/.test(await page()), 'Pause turns into Resume'); await p.waitForTimeout(1300); ok((await run()).state === 'paused', 'and it stays paused'); await p.tap('scanpause');
      await p.tap('back'); await p.waitForSelector('[data-a="scansee"]'); ok((await run()).state === 'scan' && /2 songs left to analyze.*Analyzing now/s.test(await p.txt('.body')), 'you can leave its page, and it goes on');
      await p.evaluate(() => { TCKeep.run = { n: 1, i: 0, done: 0, now: 0, total: 1, stop() {} }; }); await is('paused'); ok(true, 'it gives way while sets are copied'); await p.evaluate(() => { TCKeep.run = null; }); await is('scan'); ok(true, 'and goes on by itself');
      await p.tap('back'); await p.tap('go:sets'); await p.tap('listen:' + D); await is('paused'); ok(true, 'it stops while music plays'); await p.tap('back'); await is('scan'); ok(true, 'and goes on after it'); while (!(await p.has('[data-a="go:settings"]'))) await p.tap('back'); await p.tap('go:settings');
      await p.tap('scansee'); await next(); await p.waitForFunction(() => /1 of 2/.test(document.querySelector('.scn').textContent)); await next(); await p.waitForFunction(() => /All 2 songs are analyzed/.test(document.querySelector('.scn').textContent)); ok((await p.txt('.foot')).trim() === 'Done', 'finished: only Done'); await p.tap('back'); await p.waitForSelector('.anl'); ok(/1 song left to analyze. Your PC does it/.test(await p.txt('.body')) && !(await p.has('[data-a="scanyes"]')), 'only the song for the PC is left: nothing to start here');
      await p.tap('back'); await p.evaluate(i => { const x = TC.D.sets.get(i).items[0]; Object.assign(x, { ref: 'f:zz', track: null, title: 'Unmixed', analysed: false, measured: false }); }, D); await p.tap('go:sets'); await p.tap('open:' + D);
      ok(/1 song in this set hasn't been analyzed yet.*Unmixed/s.test(await p.txt('.sheet')), 'opening a set says which song is not analyzed'); await p.tap('sheet:skipped:set:' + D); ok(/can't be used until/.test(await p.txt('.sheet')), 'Skip there says the same'); await p.tap('scanthese:set:' + D); ok(/Unmixed/.test(await page()) && /0 of 1 song/.test(await page()), 'and Analyze does that song'); await next(); await p.waitForFunction(() => /The song is analyzed/.test(document.querySelector('.scn').textContent)); await p.tap('back'); await p.waitForSelector('.stage'); ok(!(await p.has('.sheet')), 'back in the set, no second alert');
      await p.go('#sets'); await p.waitForFunction(i => window.TC && TC.D.sets.get(i) && TC.D.lib.length, D); await p.waitForTimeout(500); await p.evaluate(i => { const x = TC.D.sets.get(i).items[0]; Object.assign(x, { ref: 'f:old', track: null, title: 'Unmixed', analysed: false, measured: false, identity: 'ambiguous' }); }, D); await p.tap('open:' + D); ok(!(await p.has('.sheet')), 'a song the PC can\'t match to a file is not called "not analyzed"'); await p.done();
    },
    async review() {
      const p = await phone({ at: '#sets' }); await p.tap('listen:' + D); await p.waitForFunction(() => /Low Orbit into Afterglow/.test(document.querySelector('.lsf').textContent), null, { timeout: 9000 }); ok(true, 'Review plays the approved mixes in order and skips the join without one');
      await p.waitForSelector('.lsf [aria-label="Play"]', { timeout: 6000 }); ok(true, 'and stops at the end'); await p.tap(`jump:${D}:2`, { position: { x: 20, y: 20 } }).catch(() => {}); await p.back(); ok(await p.title() === 'Sets', 'Back stops it and returns'); await p.done();
    },
  };
  // a second of silence as a wav, and a folder made of the browser's own private storage in place of the phone's
  const wav = Buffer.alloc(8044, 128); wav.write('RIFF', 0); wav.writeUInt32LE(8036, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(8000, 40);
  parts.folder = async () => {
    const setup = c => c.addInitScript(b64 => { if (location.protocol !== 'http:') return;
      window.showDirectoryPicker = async () => { if (window.__cancel) throw new DOMException('no', 'AbortError'); const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('My music', { create: true }), sub = await d.getDirectoryHandle('House', { create: true });
        const put = async (at, n) => { const w = await (await at.getFileHandle(n, { create: true })).createWritable(); await w.write(Uint8Array.from(atob(b64), c => c.charCodeAt())); await w.close(); };
        await put(d, 'Mara Vento - Copper Skyline.wav'); await put(sub, 'Tessa Lund - Runway Lights.wav'); await put(sub, 'Somebody - Unknown.wav'); await put(sub, 'cover.jpg'); return d; }; }, wav.toString('base64'));
    const p = await phone({ at: '#set=' + A, setup }); await p.tap(`stage:${A}:discover`); ok(!/Connect more/.test(await p.txt('.body')) && !(await p.has(`[data-a="source:${A}:usb"]`)), 'a set does not ask to connect music'); await p.tap('back'); await p.tap('go:settings'); { const t = await p.$$eval('.wpl button', L => L.map(e => [e.getBoundingClientRect().top, e.getBoundingClientRect().height, e.scrollWidth <= e.clientWidth, e.innerText.replace(/\s+/g, ' ')])); ok(t.length === 3 && t.every(x => x[0] === t[0][0] && x[1] === t[0][1] && x[2]) && /^This phone.*Connect\|USB drive.*Connect\|Dropbox.*Connect$/.test(t.map(x => x[3]).join('|')), 'Connected music: three tiles in a row, the same size: ' + t.map(x => x[3]).join(', ')); } await p.click('[data-a="srcpick:usb"]');
    await p.waitForFunction(() => TCMusic.S.usb.status === 'on'); await p.waitForSelector('.sheet [data-a="sheet:skipped"]'); await p.tap('sheet:skipped'); await p.tap('close'); await p.back(); await p.tap('open:' + A); await p.tap(`stage:${A}:discover`); await p.tap(`source:${A}:usb`); const t = await p.txt('.list'); ok(/Runway Lights/.test(t) && /Copper Skyline/.test(t) && !/cover/.test(t), 'the songs in it, also inside folders'); ok(/Somebody - Unknown\.wavNot on your PC/.test(t), 'a song your PC does not have says so, without Add');
    await p.tap(`add:${A}:t:15`); await p.synced(A); ok((await p.pcset(A)).order.includes('Runway Lights'), 'a song from the drive goes into the set'); await p.back(); await p.tap(`stage:${A}:arrange`);
    await p.tap(`sheet:song:${A}:o1`); await p.tap('song:t:1'); await p.waitForFunction(() => /Pause/.test(document.querySelector('.sheet').textContent), null, { timeout: 3000 }); await p.waitForFunction(() => /Listen/.test(document.querySelector('.sheet').textContent), null, { timeout: 5000 }); ok(true, 'Listen plays the whole song from the drive'); await p.tap('close', { position: { x: 5, y: 5 } });
    await p.tap(`sheet:song:${A}:o2`); ok(!(await p.has('[data-a="song:t:2"]')), 'a song that is not there has no Listen');
    await p.go(); await p.tap('go:settings'); await p.waitForFunction(() => TCMusic.S.usb.status === 'on'); await p.waitForTimeout(150); ok(/USB drive ?3 songs/.test(await p.txt('.body')), 'the folder is still there on the next visit');
    ok(/Dropbox/.test(await p.txt('.body')) && !/Google Drive/.test(await p.txt('.body')), 'Dropbox is offered; Google Drive is not before it is set up'); await p.tap('sheet:src:usb'); await p.tap('srcoff:usb'); await p.waitForTimeout(150); ok(/USB drive ?Connect/.test(await p.txt('.body')), 'Disconnect'); await p.done();
  };
  // the first screen after signing in (Bill, 27 Dec 2026): music is asked for once on each phone, and can be skipped
  parts.first = async () => {
    const picker = c => c.addInitScript(b64 => { if (location.protocol !== 'http:') return; window.showDirectoryPicker = async () => { const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('My music', { create: true }), w = await (await d.getFileHandle('Mara Vento - Copper Skyline.wav', { create: true })).createWritable(); await w.write(Uint8Array.from(atob(b64), c => c.charCodeAt())); await w.close(); return d; }; }, wav.toString('base64'));
    let p = await phone({ flags: { ask: 1 }, w: 360, h: 640 }); ok(await p.txt('.cnm h1') === 'Welcome to Tower Control' && /1Signed in[^]*2Connect your music[^]*3Set up sync/.test(await p.txt('.cnm')) && /This phone[^]*USB drive[^]*Dropbox/.test(await p.txt('.cnm')) && /Always sync sets locally/.test(await p.txt('.cnm')) && !/Be aware/.test(await p.txt('.cnm')), 'nothing connected: the first screen asks for music, with the ways to connect');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !/Free on this phone/.test(await p.txt('.cnm')), 'no sideways scroll, and no free space where it is not known');
    { const m = await p.evaluate(() => ({ fit: document.querySelector('.wsc').scrollHeight <= innerHeight, at: [...document.querySelectorAll('.stp')].map(s => { const n = s.querySelector('.num').getBoundingClientRect(), h = s.querySelector('h2').getBoundingClientRect(); return [n.left, h.left, Math.round(n.top + n.height / 2 - h.top - h.height / 2)].join(); }) })); ok(m.fit && m.at.length === 3 && new Set(m.at).size === 1 && m.at[0].endsWith(',0'), 'all on one screen at 360 x 640, the numbers lined up ' + m.at); }
    await p.go(); ok(await p.has('.cnm'), 'closed without choosing: asked again'); await p.tap('firstok:skip'); ok(await p.has('.home') && /later in Settings/.test(await p.toast()), 'Skip leads home and says where to connect later');
    await p.waitForTimeout(200); await p.tap('go:sets'); await p.tap('open:' + A); await p.tap('back'); await p.waitForTimeout(100); ok(await p.title() === 'Sets', 'Back works as before after it'); await p.go(); ok(await p.has('.home') && !(await p.has('.cnm')), 'and it is not asked again'); await p.done();
    p = await phone({ flags: { ask: 1 }, setup: picker, at: '#set=' + A }); ok(await p.has('.cnm'), 'a link to a set: music first'); await p.tap('srcpick:phone'); await p.waitForSelector('[data-a="firstok"]'); await p.waitForFunction(() => /This phone1 song/.test(document.querySelector('.cnm').textContent)); ok(/Music to copy ?\+\d+ MB/.test(await p.txt('.cnm')) && !await p.has('.stb'), 'a folder on the phone: read, and what the sets take from the real files; no bar where the phone\'s storage is not known ' + await p.txt('.cnm'));
    await p.tap('sheet:src:phone'); await p.back(); ok(await p.has('.cnm') && !(await p.has('.sheet')), "the phone's Back closes a panel, not the screen"); await p.tap('firstok'); await p.waitForTimeout(200); ok(await p.title() === 'Rooftop', 'Continue leads to the set that was asked for'); await p.back(); ok(await p.has('.home'), 'then Back leads home'); await p.done();
    p = await phone({ flags: { ask: 1 }, setup: async c => { await picker(c); await c.addInitScript(() => { window.TowerApp = 0; }); } }); await p.tap('srcpick:phone'); await p.waitForSelector('[data-a="firstok"]'); await p.go(); ok(await p.has('.home') && !(await p.has('.cnm')), 'music connected already: straight to home'); await p.done();
    p = await phone({ flags: { ask: 1 }, setup: c => c.addInitScript(() => { window.TCFree = async () => 48.2e9; }) }); await p.waitForFunction(() => /Free on this phone ?48\.2 GB/.test(document.querySelector('.cnm').textContent)); ok(/Music to copy ?Connect music to see/.test(await p.txt('.cnm')) && !/MB/.test(await p.txt('.cnm')), 'in the Android app: the space free on the phone; no size for the sets before music is connected'); await p.tap('alw'); await p.tap('firstok:skip'); await p.tap('go:settings'); ok(/Local file sync ?Connect your music to see how much space your sets will take\. ?Free on this phone ?48\.2 GB/.test(await p.txt('.body')) && (await p.txt('.body')).split('Free on this phone').length === 2, 'Settings: the free space under Local file sync, once'); await p.waitForTimeout(2000); ok(!/still to copy|Copying/.test(await p.txt('.body')) && !(await p.evaluate(() => TCKeep.have.size || TCKeep.run)), 'switched on with no music connected: nothing to copy yet'); await p.done();
  };
  // music connected on the welcome screen before signing in: the screen is still there afterwards, for the sync step
  parts.setup = async () => {
    const p = await phone({ flags: { ask: 1, session: false }, wait: false, w: 360, h: 640, setup: async c => { await c.addInitScript(b64 => { if (location.protocol !== 'http:') return; window.TCFree = async () => 48e9; window.TCTotal = async () => 256e9; window.showDirectoryPicker = async () => { const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('My music', { create: true }), w = await (await d.getFileHandle('Mara Vento - Copper Skyline.wav', { create: true })).createWritable(); await w.write(Uint8Array.from(atob(b64), c => c.charCodeAt())); await w.close(); return d; }; }, wav.toString('base64')); } });
    await p.waitForSelector('.cnm .stb'); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/r1.png' }); await p.tap('srcpick:phone'); await p.waitForFunction(() => /This phone1 song/.test(document.querySelector('.cnm').textContent)); ok(/Music to copy ?Sign in to see/.test(await p.txt('.cnm')) && await p.isDisabled('.cnm > .key'), 'music first: connected, and it still asks to sign in');
    await p.evaluate(() => sessionStorage.setItem('flags', JSON.stringify({ session: true }))); await p.go(); await p.waitForSelector('.cnm'); await p.waitForFunction(() => /Music to copy ?\+\d+ MB/.test(document.querySelector('.cnm').textContent)); ok(/1Signed in/.test(await p.txt('.cnm')) && await p.has('[data-a="firstok"]'), 'signed in: back on the welcome screen, with what the next sync adds'); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/r2.png' });
    await p.tap('firstok'); ok(await p.has('.home') && !(await p.has('.cnm')), 'Continue leads home'); await p.go(); ok(!(await p.has('.cnm')), 'and it does not come back'); await p.done();
  };
  parts.dropbox = async () => {
    const seen = []; let signedOut = false; const J = (r, b, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(b) });
    const F = (n, size = 5) => ({ '.tag': 'file', name: n, path_lower: '/music/' + n.toLowerCase(), size });
    const setup = async c => { await c.addInitScript(() => { window.TC_DROPBOX_KEY = 'testkey'; });
      await c.route('https://www.dropbox.com/**', r => { const u = new URL(r.request().url()); seen.push(Object.fromEntries(u.searchParams)); return r.fulfill({ status: 302, headers: { location: `${u.searchParams.get('redirect_uri')}?code=abc&state=${u.searchParams.get('state')}` } }); });
      await c.route('https://files.test/**', r => r.fulfill({ contentType: 'audio/wav', body: wav }));
      await c.route('https://api.dropboxapi.com/**', async r => { const q = r.request(), at = new URL(q.url()).pathname; if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
        if (at === '/oauth2/token') { const b = Object.fromEntries(new URLSearchParams(q.postData())); seen.push(b); return signedOut ? J(r, { error: 'invalid_grant' }, 400) : J(r, { access_token: 't', expires_in: 14400, refresh_token: 'rrr' }); }
        const b = JSON.parse(q.postData()); seen.push(Object.assign({ at }, b));
        if (at.endsWith('get_temporary_link')) return J(r, { link: 'https://files.test/x.wav' }); if (at.endsWith('/continue')) return J(r, { entries: b.cursor === 'c1' ? [F('Olsen & Pike - Night Ferry.wav')] : b.cursor === 'c2' ? [{ '.tag': 'deleted', name: 'x', path_lower: '/music/mara vento - copper skyline.wav' }] : [], cursor: b.cursor === 'c1' ? 'c2' : 'c3', has_more: false });
        return b.recursive ? J(r, { entries: [F('Mara Vento - Copper Skyline.wav'), F('notes.txt')], cursor: 'c1', has_more: true }) : J(r, { entries: b.path ? [] : [{ '.tag': 'folder', name: 'Music', path_lower: '/music', path_display: '/Music' }, F('a.wav')], cursor: 'x', has_more: false }); }); };
    const p = await phone({ setup }); await p.tap('go:settings'); ok(/only reads these folders/.test(await p.txt('.body')), 'Settings says it only reads'); await p.tap('dbin:dropbox'); await p.waitForSelector('[data-a="dbtick:0"]', { timeout: 6000 });
    ok(seen[0].code_challenge_method === 'S256' && seen[0].scope === 'files.metadata.read files.content.read' && seen[0].token_access_type === 'offline' && seen[1].code_verifier.length >= 43 && !('client_secret' in seen[1]), 'signed in on Dropbox with read-only permissions and no secret'); ok(!/code=/.test(p.url()), 'the code is taken out of the address');
    await p.tap('dbtick:0'); await p.tap('dbok'); await p.waitForFunction(() => TCMusic.S.dropbox.n === 2 && TCMusic.S.dropbox.status === 'on'); await p.waitForTimeout(150); ok(/Dropbox ?2 songs/.test(await p.txt('.body')), 'the songs in the folder you ticked');
    await p.go('#set=' + A); await p.waitForFunction(() => TCMusic.S.dropbox.status === 'on'); ok(await p.evaluate(() => TCMusic.S.dropbox.n === 1), 'next visit: only what changed is read, a deleted song is gone');
    await p.tap(`sheet:song:${A}:o2`); await p.tap('song:t:2'); await p.waitForFunction(() => /Pause/.test(document.querySelector('.sheet').textContent), null, { timeout: 3000 }); ok(true, 'Listen plays from Dropbox'); await p.tap('close', { position: { x: 5, y: 5 } });
    const f = await phone({ setup, flags: { ask: 1 } }); await f.tap('dbin:dropbox'); await f.waitForSelector('[data-a="dbtick:0"]', { timeout: 6000 }); ok(await f.has('.cnm'), 'from the first screen, Dropbox leads back to it, at the folders'); await f.tap('dbtick:0'); await f.tap('dbok'); await f.waitForSelector('[data-a="firstok"]'); await f.tap('firstok'); ok(await f.has('.home'), 'then Continue'); await f.done();
    signedOut = true; await p.go(); await p.tap('go:settings'); await p.waitForFunction(() => TCMusic.S.dropbox.status === 'ask'); await p.waitForTimeout(150); ok(/Sign in again/.test(await p.txt('.body')), 'signed out at Dropbox: asks to sign in again'); await p.tap('sheet:src:dropbox'); await p.tap('srcoff:dropbox'); await p.waitForTimeout(150); ok(!(await p.evaluate(() => localStorage.getItem('tc-dbx'))), 'Disconnect forgets the sign-in');
    ok(!seen.some(x => /upload|delete|move|copy|create/.test(x.at || '')), 'nothing but reading was asked of Dropbox'); await p.done();
  };
  parts.drive = async () => {
    const seen = []; let expired = false; const F = (id, name, up) => ({ id, name, size: '5', parents: [up], mimeType: /\./.test(name) ? 'audio/x' : 'application/vnd.google-apps.folder' });
    const all = [F('m1', 'Music', 'ROOT'), F('h1', 'House', 'm1'), F('s1', 'Mara Vento - Copper Skyline.wav', 'm1'), F('s2', 'Olsen & Pike - Night Ferry.wav', 'h1'), F('n1', 'notes.txt', 'm1'), F('o1', 'Other.wav', 'ROOT')];
    const setup = async c => { await c.addInitScript(() => { window.TC_DRIVE_CLIENT = 'testclient'; });
      await c.route('https://accounts.google.com/**', r => r.fulfill({ contentType: 'text/javascript', body: `window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken(){window.__ASK=(window.__ASK||[]).concat({scope:o.scope,hint:o.login_hint});setTimeout(()=>window.__NO?o.error_callback({type:'popup_closed'}):o.callback({access_token:'g'+window.__ASK.length,expires_in:3600,scope:o.scope}),30)}})}}}` }));
      await c.route('https://www.googleapis.com/**', r => { const q = r.request(), u = new URL(q.url()), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }; if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
        seen.push(q.method() + ' ' + u.pathname); if (expired) return r.fulfill({ status: 401, headers: h, json: {} }); if (u.searchParams.get('alt')) return r.fulfill({ headers: h, contentType: 'audio/wav', body: wav });
        if (/about/.test(u.pathname)) return r.fulfill({ headers: h, json: { user: { emailAddress: 'dj@example.com' } } });
        const Q = u.searchParams.get('q'), ids = [...Q.matchAll(/'([^']+)' in parents/g)].map(m => m[1] === 'root' ? 'ROOT' : m[1]), L = all.filter(f => ids.includes(f.parents[0]) && (!/mimeType/.test(Q) || /folder/.test(f.mimeType))), at = +u.searchParams.get('pageToken') || 0;
        return r.fulfill({ headers: h, json: { files: L.slice(at, at + 2), nextPageToken: L.length > at + 2 ? String(at + 2) : undefined } }); }); };
    const p = await phone({ setup }); await p.tap('go:settings'); await p.tap('sheet:src:drive'); ok(/only read/.test(await p.txt('.sheet')), 'Google Drive says it can only read');
    await p.evaluate(() => { window.__NO = 1; }); await p.tap('dbin:drive'); await p.waitForTimeout(200); ok(/wasn't connected/.test(await p.toast()), 'closing the Google window says so'); await p.evaluate(() => { window.__NO = 0; });
    await p.tap('dbin:drive'); await p.waitForSelector('[data-a="dbtick:0"]'); ok(await p.evaluate(() => __ASK.every(a => a.scope === 'https://www.googleapis.com/auth/drive.readonly')), 'asks for reading only');
    await p.tap('dbin2:0'); await p.waitForFunction(() => /House/.test(document.querySelector('.sheet').textContent)); ok(/^Music/.test(await p.txt('.sheet h2')), 'a folder opens under its own name'); await p.tap('dbdir:drive:'); await p.waitForFunction(() => /Google Drive/.test(document.querySelector('.sheet h2').textContent) && document.querySelector('[data-a="dbtick:0"]'));
    await p.tap('dbtick:0'); await p.tap('dbok'); await p.waitForFunction(() => TCMusic.S.drive.status === 'on' && TCMusic.S.drive.n === 2); await p.waitForTimeout(150); ok(/Google Drive ?2 songs/.test(await p.txt('.body')), 'songs in the folder and the folders inside it, over several pages');
    await p.go('#set=' + A); await p.waitForFunction(() => TCMusic.S.drive.status === 'on'); await p.tap(`sheet:song:${A}:o2`); await p.tap('song:t:2'); await p.waitForFunction(() => /Pause/.test(document.querySelector('.sheet').textContent), null, { timeout: 3000 }); ok(await p.evaluate(() => !window.__ASK), 'Listen plays from Google Drive, without signing in again within the hour');
    await p.evaluate(() => sessionStorage.removeItem('tc-drv')); await p.go('#set=' + A); await p.waitForFunction(() => TCMusic.S.drive.status === 'ask'); ok(await p.evaluate(() => !window.__ASK && TCMusic.S.drive.n === 2), 'an hour later: the songs are still listed and no window opens by itself');
    await p.tap(`sheet:song:${A}:o2`); await p.tap('song:t:2'); await p.waitForFunction(() => /Pause/.test(document.querySelector('.sheet').textContent), null, { timeout: 3000 }); ok(await p.evaluate(() => __ASK.length === 1 && __ASK[0].hint === 'dj@example.com'), 'tapping Listen signs in again, same account, and plays');
    await p.go(); await p.tap('go:settings'); await p.tap('sheet:src:drive'); await p.tap('srcoff:drive'); await p.waitForTimeout(150); ok(await p.evaluate(() => !localStorage.getItem('tc-drv-who') && !sessionStorage.getItem('tc-drv')) && /Google Drive ?Connect/.test(await p.txt('.body')), 'Disconnect forgets it');
    ok(seen.every(x => x.startsWith('GET ')), 'nothing but reading was asked of Google Drive'); await p.done();
  };
  parts.types = async () => {
    for (const [w, h] of [[360, 640], [412, 915], [1100, 860]]) {
      const p = await phone({ w, h }); await p.tap('new:blank'); await p.fill('[data-i="name"]', 'Dusk'); await p.tap('named'); await p.tap('tpl:peak'); await p.tap('tedit');
      const n = () => p.locator('#tych circle').count(), off = a => p.locator(`[data-a="${a}"]`).isDisabled();
      const at = f => p.evaluate(f => { const l = document.querySelector('.ln2'), r = document.querySelector('#tych').getBoundingClientRect(), q = l.getPointAtLength(l.getTotalLength() * f); return [q.x + r.left, q.y + r.top]; }, f);
      ok(await p.title() === 'Peak time' && await n() === 4 && await off('trm') && await off('tsave') && await off('tundo'), `${w}: the editor opens on the type, nothing to save yet`);
      ok(await p.evaluate(() => { const b = document.querySelector('.tye'); return b.scrollHeight <= b.clientHeight + 1 && document.documentElement.scrollWidth <= innerWidth; }), `${w}: it fits on one screen`);
      await p.tap('tadd'); ok(await n() === 5 && !(await off('trm')) && /BPM/.test(await p.txt('#typt')), `${w}: Add point`); await p.tap('trm'); ok(await n() === 4, `${w}: Remove point`);
      await p.tap('tundo'); await p.tap('tundo'); ok(await n() === 4 && await off('tundo'), `${w}: Undo takes both back`);
      await p.mouse.click(...await at(.55)); ok(await n() === 5, `${w}: a tap on the line adds a point`); await p.tap('tundo'); await p.mouse.click(...await at(0)); ok(await off('trm'), `${w}: the first point can't be removed`);
      const [x, y] = await at(.55); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 5, y + 30, { steps: 5 }); await p.evaluate(() => TC.poll()); await p.waitForTimeout(100); await p.mouse.move(x + 8, y + 50, { steps: 5 }); await p.mouse.up();
      ok(await n() === 5 && await p.has('.was') && !(await off('tsave')), `${w}: dragging the line bends it, also while the list is refreshed`); await p.tap('trange:hi:1'); await p.tap('trange:lo:-1');
      await p.goBack(); await p.waitForSelector('.sheet'); ok(/Leave without saving/.test(await p.txt('.sheet')), `${w}: Back asks first`); await p.tap('tsave', { position: { x: 20, y: 10 } }).catch(() => {}); if (!(await p.has('[data-a="tnew"]'))) await p.click('.sheet [data-a="tsave"]');
      await p.tap('tnew'); ok(/name first/.test(await p.txt('.terr')), `${w}: it needs a name`);
      await p.fill('[data-i="tname"]', 'peak TIME'); await p.tap('tnew'); ok(/already have/.test(await p.txt('.terr')), `${w}: a name of its own`); await p.fill('[data-i="tname"]', 'Slow <b>burn'); await p.press('[data-i="tname"]', 'Enter'); await p.waitForSelector('.tps');
      ok(await p.txt('.tpt.on b') === 'Slow <b>burn' && await p.title() === 'Dusk', `${w}: back on New set with your type picked and the name kept`);
      const same = await p.evaluate(async () => {
        const pts = (e, X, Y) => e.getAttribute('d').slice(1).split('L').map(q => q.split(' ').map(Number)).map(q => [X(q[0]), Y(q[1])]);
        const T = pts(document.querySelector('.tpt.on .ln'), x => x / 150, y => y / 100); document.querySelector('[data-a="tedit"]').click(); await new Promise(r => setTimeout(r, 60));
        const W = document.querySelector('#tych').clientWidth - 56, H = Math.round(W * 2 / 3), E = pts(document.querySelector('.ln2'), x => (x - 40) / W, y => (y - 30) / H);
        const f = x => { let i = 1; while (i < E.length - 1 && E[i][0] < x) i++; const a = E[i - 1], b = E[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); };
        return Math.max(...T.map(q => Math.abs(q[1] - f(q[0])))); });
      ok(same < .01, `${w}: tile and editor show the same line (${(same * 100).toFixed(1)}%)`);
      if (w === 360) {
        await p.waitForFunction(() => TC.pending() === 0, null, { timeout: 15000 }); await p.tap('tadd'); await p.tap('tsave'); await p.tap('tover'); await p.waitForSelector('.tps');
        await p.waitForFunction(() => TC.pending() === 0 && DEMO.DB.shared.templates.at(-1).knots.length === 6, null, { timeout: 15000 }); ok(true, 'Save over reaches the PC');
        await p.tap('create'); await p.waitForFunction(() => DEMO.DB.edits.some(e => e.kind === 'create' && /^own_[0-9a-f]{8}$/.test(e.payload.template))); ok(true, 'a new set carries your type');
        await p.go(); await p.tap('new:blank'); await p.tap('named'); ok(await p.txt('.tpt.on b') === 'Slow <b>burn', 'and it is picked the next time');
        await p.tap('tedit'); await p.tap('sheet:tdel'); await p.tap('tdelete'); await p.waitForSelector('.tps'); ok((await p.$$('.tpt')).length === 6 && await p.txt('.tpt.on b') === 'Peak time', 'Delete');
        await p.waitForFunction(() => TC.pending() === 0 && DEMO.DB.shared.templates.length === 6, null, { timeout: 15000 });
        await p.flag({ refuse: 'You already have a type with that name.' }); await p.tap('tedit'); await p.tap('tadd'); await p.tap('tsave'); await p.fill('[data-i="tname"]', 'Other'); await p.tap('tnew');
        await p.waitForFunction(() => /already have/.test((document.querySelector('.toast') || {}).textContent), null, { timeout: 15000 }); ok((await p.$$('.tpt')).length === 6, 'when the PC says no, the type goes away and it says why');
      }
      await p.done();
    }
    const p = await phone(); await p.evaluate(() => { TC.D.shared.templates.forEach(t => { t.knots = undefined; }); }); await p.tap('new:blank'); await p.tap('named'); ok(!(await p.has('[data-a="tedit"]')) && (await p.$$('.tpt')).length === 6, 'an older PC: no editor offered'); await p.done();
  };
  // a restart opens where you were: the same set, page, open list, search and place in it (Bill, 28 Dec 2026)
  parts.place = async () => {
    const p = await phone({ at: '#set=' + A }); await p.tap(`stage:${A}:discover`); await p.tap(`sheet:pls:${A}`); await p.tap(`sheet:plist:${A}:3`);
    await p.evaluate(() => { document.querySelector('.sheet').scrollTop = 40; });
    const words = await p.txt('.sheet'); await p.go('', true);
    ok(await p.has('.sheet') && p.url().endsWith('#set=' + A) && await p.txt('.sheet') === words, 'closed and opened again: the same set with the same playlist open');
    await p.back(); ok(!(await p.has('.sheet')) && await p.title() === 'Rooftop', 'Back closes that list'); await p.back(); ok(await p.has('.home'), 'and Back again is Home');
    await p.tap('open:' + A); await p.go('#set=' + B, true); ok(p.url().endsWith('#set=' + B) && await p.title() !== 'Rooftop', 'an address that names another set wins');
    await p.go('', true); ok(p.url().endsWith('#set=' + B), 'then that set is the place');
    await p.back(); await p.go('', true); ok(await p.has('.home') && !/#/.test(p.url()), 'left on Home: opens on Home');
    await p.tap('open:' + A); await p.goto('about:blank'); await p.goto(p.home + '#settings'); await p.waitForFunction(() => document.querySelector('.top h2')?.textContent === 'Settings', null, { timeout: 4000 }); ok(true, 'an address that names another screen wins too');
    // seen on the test phone, 28 Dec 2026: in a playlist, over to another app and back, Back twice to Home, the app is ended: it opened in the old playlist
    await p.go('#set=' + A); await p.tap(`stage:${A}:discover`); await p.tap(`sheet:pls:${A}`); await p.tap(`sheet:plist:${A}:3`);
    const front = h => p.evaluate(h => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, h), noted = () => p.evaluate(() => localStorage.getItem('tc-place'));
    await front(true); ok(/plist/.test(await noted()), 'in the background: the playlist is noted'); await front(false); ok(await noted() === null, 'back at the front: the note is gone');
    await p.evaluate(() => { for (const t of ['pagehide']) addEventListener(t, e => e.stopImmediatePropagation(), true); });      // ended by the phone: the page gets no word
    await p.go('', true); ok(await p.has('.home'), 'ended while at the front: no old place, it opens on Home');
    await p.done();
  };
  parts.twice = async () => {
    const p = await phone(); const open = async () => { await p.tap('open:' + A); await p.tap(`stage:${A}:discover`); };
    const fill = more => p.evaluate(more => {
      const f = (name, folder, size) => ({ name, folder, size, blob: async () => new Blob([new Uint8Array(size || 1)]) }), M = L => new Map(L.map(x => [TCMusic.fold(x.name), x]));
      const set = (k, L) => Object.assign(TCMusic.S[k], { status: 'on', folder: 'MUSIC', files: M(L), n: L.length }), a = 'Mara Vento - Copper Skyline.wav', b = 'Tessa Lund - Runway Lights.wav';
      set('phone', [f(a, 'House'), f(b, 'MUSIC')]); set('dropbox', [f(a, 'MUSIC/House', 7), f(b, 'MUSIC', 5)].concat(more ? [f('Rhea Malone - Tidewater.wav', 'MUSIC/Late', 5)] : [])); }, more);
    await fill(false); await open(); ok(await p.has(`[data-a="source:${A}:phone"]`) && !(await p.has(`[data-a="source:${A}:dropbox"]`)), 'the same folder twice: one entry to pick songs from');
    await p.back(); await p.tap('go:settings'); ok(/Dropbox\s*Same songs/.test(await p.txt('.body')), 'Settings says so'); await p.back();
    await fill(true); await open(); ok(/1 more song\. The rest are also under This phone/.test(await p.txt(`[data-a="source:${A}:dropbox"]`)), 'only what Dropbox has on its own is counted there');
    await p.tap(`source:${A}:dropbox`); ok((await p.$$('.list .li')).length === 1 && /Tidewater/.test(await p.txt('.list')), 'and listed there');
    const pick = await p.evaluate(async () => { const f = (size, folder) => ({ name: 'x.wav', folder, blob: async () => new Blob([new Uint8Array(size)]) }), a = f(3, 'A'); a.also = [f(9, 'B')]; TCMusic.S.phone.files = new Map([['x.wav', a]]);
      const out = []; for (const s of [9, 3, 0]) out.push((await TCMusic.find('x.wav', false, s).blob()).size); return out.join(); });
    ok(pick === '9,3,3', 'two files with one name: the size your PC knows decides which one plays'); await p.done();
  };
  parts.placing = async () => {
    const p = await phone({ at: '#set=' + A }), s0 = await p.show(A); await p.tap(`stage:${A}:discover`); ok(/go to their best place/.test(await p.txt('.body')), 'Discover says where added songs go');
    await p.tap(`library:${A}`); await p.flag({ pcOff: true }); await p.fill('[data-i="lq"]', 'tidewater'); await p.tap(`add:${A}:t:17`); ok(/Your PC is placing it/.test(await p.toast()) && (await p.txt(`[data-a="unadd:${A}:t:17"]`)) === 'Added', 'a song you add says Added at once, while your PC places it');
    await p.back(); await p.tap(`sheet:stand:${A}`); ok(/Being placed/.test(await p.txt('.sheet')) && (await p.$$('.sheet .pri')).length === s0.standby.length, 'it cannot be placed by hand meanwhile'); await p.tap('close', { position: { x: 5, y: 5 } }); await p.flag({ pcOff: false }); await p.synced(A);
    let s = await p.show(A); ok(s.order.includes('Tidewater') && s.order.filter(x => x !== 'Tidewater').join() === s0.order.join() && s.standby.join() === s0.standby.join(), 'then it is in the set, the other songs in the same order'); ok((await p.pcset(A)).order.join() === s.order.join(), 'on the PC too');
    await p.tap(`undo:${A}`); await p.synced(A); s = await p.show(A); ok(s.order.join() === s0.order.join() && s.standby.join() === s0.standby.join(), 'one Undo takes it out again');
    await p.done();
    const m = await phone({ at: '#set=' + A }); await m.tap(`stage:${A}:discover`); await m.tap(`library:${A}`); await m.fill('[data-i="lq"]', 'measured'); ok(/126 BPM/.test(await m.txt('.list')) && /Best fit/.test(await m.txt('.list')), 'a song Syndicate does not know is ranked by its BPM');
    await m.tap(`add:${A}:f:ms`); ok(/placing it/.test(await m.toast()), 'and placed like the others'); await m.synced(A); ok((await m.show(A)).order.includes('Measured'), 'it is in the set');
    const j = await m.evaluate(i => { const s = TC.show(i), x = s.items.find(y => y.ref === 'f:ms'); return s.joins.find(k => k.from === x.occ || k.to === x.occ).key; }, A); await m.back(); await m.tap(`stage:${A}:arrange`); await m.tap(`join:${A}:${j}`); ok(/No mixes for Measured yet. Add it to Syndicate/.test(await m.toast()), 'its join says why there are no mixes'); await m.evaluate(() => { TC.D.shared.set_pairs = true; }); await m.tap(`join:${A}:${j}`); ok(/No mixes for Measured yet. Your PC makes them/.test(await m.toast()), 'a PC that makes them says so'); await m.done();
    const q = await phone(); await q.tap('new:blank'); await q.tap('named'); await q.tap('create'); const id = /set=(\w+)/.exec(q.url())[1]; await q.synced(id); await q.tap(`sheet:psets:${id}`); await q.tap(`sheet:pset:${id}:${B}`); await q.tap(`addset:${id}:${B}`); await q.synced(id); const n = await q.pcset(id); ok(n.order.length === (await q.show(B)).order.length && !n.standby.length, 'Add all into a new set: all placed'); await q.done();
  };
  parts.fits = async () => {
    const p = await phone({ at: '#set=' + A }), titles = () => p.$$eval('.list h3:not(.h)', L => L.map(x => x.textContent)), want = () => p.evaluate(i => DEMO.DB.sets.find(x => x.id === i).value.fits.map(t => t === 'f:ms' ? 'Measured' : DEMO.DB.songs[t - 1].title), A);
    await p.tap(`stage:${A}:discover`); await p.tap(`library:${A}`); const f = await want(), t = await titles();
    ok(f.length > 5 && t.slice(0, f.length).join() === f.join(), 'Music on your PC: the songs that fit the set best come first, in the order the PC gave'); const rest = t.slice(f.length);
    ok(rest.length > 0 && rest.includes('Unmixed') && rest.join() === [...rest].sort((a, b) => a.localeCompare(b)).join() && /Best fit for this set/.test(await p.txt('.list')) && /Other songs, A to Z/.test(await p.txt('.list')), 'then the rest from A to Z, under its own heading');
    await p.click('.list .li [data-a^="add:"]'); await p.synced(A); ok((await want())[0] !== f[0] && (await titles()).join() === t.join() && /Added/.test(await p.txt('.list .li')), 'adding a song moves nothing while the list is open');
    await p.tap('back'); await p.waitForTimeout(80); await p.tap(`library:${A}`); ok((await titles())[0] === (await want())[0], 'the next time the list is up to date');
    await p.fill('[data-i="lq"]', 'mara'); ok((await titles()).length === 2, 'search works on both'); await p.done();
    const q = await phone({ at: '#set=' + A }); await q.evaluate(i => { TC.D.sets.get(i).fits = undefined; }, A); await q.tap(`stage:${A}:discover`); await q.tap(`library:${A}`);
    const u = await q.$$eval('.list h3', L => L.map(x => x.textContent)); ok(u.join() === [...u].sort((a, b) => a.localeCompare(b)).join() && !(await q.has('.list .h')), 'an older PC: everything from A to Z, as before'); await q.done();
  };
  parts.unscanned = async () => {
    const p = await phone({ at: '#set=' + A }), n = (await p.edits()).length, row = r => p.$eval(`[data-a="noscan:${r}"]`, e => e.closest('.li').textContent), press = r => p.click(`[data-a="noscan:${r}"]`, { force: true });
    await p.tap(`stage:${A}:discover`); ok(/aren't analyzed yet can't be added/.test(await p.txt('.body')), 'Discover says songs have to be scanned first'); await p.tap(`library:${A}`); await p.fill('[data-i="lq"]', 'quill'); ok(/Not analyzed yet/.test(await row('f:zz')) && !(await p.has(`[data-a="add:${A}:f:zz"]`)), 'a song that is not scanned is listed, says so and has no working Add');
    await press('f:zz'); ok(/hasn't been analyzed yet.*Unmixed.*won't work until it's analyzed.*can't reach the file. Your PC analyzes it/s.test(await p.txt('.sheet')) && !(await p.has('[data-a^="scanthese"]')), 'its gray Add says it is not scanned, and who can scan it'); await p.tap('close'); for (const [r, re] of [['f:short', /Under a minute/], ['f:long', /Over 20 minutes/], ['f:bad', /couldn't analyze/], ['f:cloud', /Online only/]]) { await press(r); ok(re.test(await row(r)) && re.test(await p.toast()), 'a file that is never scanned says why: ' + r); }
    ok((await p.edits()).length === n, 'nothing was sent to the PC');
    await p.evaluate(() => { const f = { name: 'Quill Moreau - Unmixed.wav', size: 48044, folder: 'M', blob: async () => { window.__BEAT = 20; const u = (await supabase.createClient().storage.from('x').createSignedUrls(['a'])).data[0].signedUrl; window.__BEAT = 1; return (await fetch(u)).blob(); } }; TCMusic.S.phone.files = new Map([[TCMusic.fold(f.name), f]]); TCMusic.S.phone.status = 'on'; });
    await p.fill('[data-i="lq"]', 'unmixed'); ok(!(await p.has('.hk.no')), 'its headphones are not gray'); await p.tap('hsong:f:zz'); await p.waitForFunction(() => document.querySelector('.hk.on') && !document.querySelector('.hk.on .spin'), null, { timeout: 5000 }); ok(true, 'and it plays');
    await p.fill('[data-i="lq"]', ''); const box = await p.$$eval('.ha > *', L => [...new Set(L.map(e => { const b = e.getBoundingClientRect(); return [b.width, b.height, b.left].join(); }))]); ok(box.length === 1, 'a gray Add has the size of the others ' + box.join(' / '));
    await p.flag({ scanned: true }); await p.evaluate(() => { DEMO.DB.shared.library = 'v2'; }); await p.evaluate(() => TC.load()); await p.fill('[data-i="lq"]', 'unmixed'); await p.tap(`add:${A}:f:zz`); await p.synced(A); ok((await p.show(A)).order.includes('Unmixed'), 'once it is scanned it can be added'); await p.done();
    const m = await phone({ at: '#set=' + D }); await m.evaluate(() => { const a = TC.D.shared.arrivals[0]; Object.assign(a, { ref: 'f:nw', track: null, title: 'Just In', analysed: false, measured: false }); }); await m.tap(`stage:${D}:discover`); await m.tap('sheet:arr:' + D); ok(/Not analyzed yet/.test(await m.txt('.sheet .uns')), 'New from Arrivals too'); await m.done();
    const q = await phone({ at: '#set=' + D }); await q.evaluate(i => { const x = DEMO.DB.sets.find(s => s.id === i).value.items[0]; Object.assign(x, { ref: 'f:zz', track: null, title: 'Unmixed', analysed: false }); return TC.load(); }, B); await q.tap(`stage:${D}:discover`); await q.tap(`sheet:psets:${D}`); await q.tap(`sheet:pset:${D}:${B}`);
    const rows = await q.$$eval('.sheet .ha .key', L => L.filter(e => e.textContent === 'Add' && !e.classList.contains('nos')).length); ok(await q.has('.sheet .nos') && (await q.txt('[data-a^="addset"]')) === 'Add all ' + rows, 'Add all counts only songs that can be added'); await q.tap(`addset:${D}:${B}`); await q.synced(D); const e = (await q.edits()).at(-1).p.ops.filter(o => o.op === 'add_standby'); ok(e.length === rows && !e.some(o => o.ref === 'f:zz'), 'and adds only those'); await q.done();
  };
  parts.listen = async () => {
    const p = await phone({ at: '#set=' + D }), list = async pid => { await p.tap(`stage:${D}:discover`); await p.tap(`sheet:pls:${D}`); await p.tap(`sheet:plist:${D}:${pid}`); };
    await list(3); ok(await p.has('.sheet [data-a="go:settings"]') && !(await p.has('.hk:not(.no)')), 'nothing connected: the list says to connect your music'); await p.tap(`hsong:t:11`); ok(/Connect your music/.test(await p.toast()), 'and so does a tap on the headphones');
    await p.evaluate(async () => { const M = TCMusic, wav = async n => { window.__BEAT = 20; const u = (await supabase.createClient().storage.from('x').createSignedUrls([n])).data[0].signedUrl; window.__BEAT = 1; return (await fetch(u)).blob(); };      // all but song 12 are on this phone
      M.S.phone.files = new Map(TC.D.lib.filter(x => x.track !== 12).map(x => [M.fold(x.file), { name: x.file, size: x.size, folder: 'M', blob: () => wav(x.file) }])); M.S.phone.status = 'on'; });
    await p.fill('[data-i="pq"]', ''); await p.click(`.sheet [data-a="sheet:pls:${D}"]`); await p.tap(`sheet:plist:${D}:3`); ok((await p.$$('.hk.no')).length === 1 && !(await p.has('.hn')), 'only the song that is out of reach has gray headphones'); await p.tap('hsong:t:12'); ok(/can reach/.test(await p.toast()), 'and says why');
    const on = () => p.$$eval('.hk.on', L => L.map(e => e.dataset.a).join()), sound = () => p.waitForFunction(() => document.querySelector('.hk.on') && !document.querySelector('.hk.on .spin'), null, { timeout: 5000 });
    await p.tap('hsong:t:11'); await sound(); ok(await on() === 'hsong:t:11', 'the headphones play the song'); await p.tap(`add:${D}:t:1`); await p.synced(D); ok(await on() === 'hsong:t:11' && (await p.show(D)).order.includes('Copper Skyline'), 'it plays on while a song is added');
    const box = await p.$$eval('.ha > *', L => [...new Set(L.map(e => { const b = e.getBoundingClientRect(); return [b.width, b.height, b.left].join(); }))]); ok(box.length === 1, 'headphones, Add and Added: one size, one edge ' + box.join(' / '));
    await p.tap('hsong:t:1'); await sound(); ok(await on() === 'hsong:t:1', 'another song takes over'); await p.tap('hsong:t:1'); ok(await on() === '', 'a second tap stops it');
    const s1 = await p.show(D); await p.tap(`unadd:${D}:t:1`); ok(await p.has(`[data-a="add:${D}:t:1"]`), 'Added, tapped: Add again at once'); await p.synced(D); let s = await p.pcset(D); ok(!s.order.concat(s.standby).includes('Copper Skyline'), 'and out of the set on the PC, not left in Standby');
    await p.click('.toast button'); await p.synced(D); ok((await p.show(D)).order.join() === s1.order.join(), 'Undo puts it back where it was'); await p.flag({ pcOff: true }); await p.tap(`add:${D}:t:2`); await p.tap(`unadd:${D}:t:2`); await p.flag({ pcOff: false }); await p.synced(D); s = await p.pcset(D); ok(!s.order.concat(s.standby).includes('Night Ferry') && await p.has(`[data-a="add:${D}:t:2"]`), 'added and taken out before the PC answered: not in the set');
    await p.fill('[data-i="pq"]', 'olsen'); ok((await p.$$eval('.sheet .li h3', L => L.map(x => x.textContent))).join() === 'Night Ferry' && !(await p.has('[data-a^="addall"]')) && await p.inputValue('[data-i="pq"]') === 'olsen', 'search by artist, without an Add all that would add more than is shown'); await p.fill('[data-i="pq"]', 'zzz'); ok(/No songs match/.test(await p.txt('.sheet')), 'nothing found says so');
    await p.fill('[data-i="pq"]', ''); await p.tap('hsong:t:11'); await sound(); await p.click(`.sheet [data-a="sheet:pls:${D}"]`); await p.tap(`sheet:plist:${D}:3`); ok(await on() === '', 'leaving the list stops the song'); await p.tap('close', { position: { x: 5, y: 5 } });
    await p.tap('sheet:arr:' + D); await p.tap('hsong:f:17x'); await sound(); ok(await on() === 'hsong:f:17x', 'New from Arrivals plays too'); await p.tap('close', { position: { x: 5, y: 5 } });
    await p.tap(`library:${D}`); await p.tap('hsong:t:3'); await sound(); ok(await on() === 'hsong:t:3', 'and Music on your PC'); await p.back(); await p.tap(`library:${D}`); ok(await on() === '', 'Back stops it');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll'); await p.done();
  };
  const only = process.argv.slice(2);
  await Promise.all(Object.entries(parts).filter(([k]) => !only.length || only.includes(k)).map(([k, f]) => f().catch(e => ok(false, `${k}: ${e.message.split('\n').slice(0, 3).join(' ')} ${(e.stack.match(/app_test\.js:\d+:\d+/g) || []).join(' ')}`))));
  ok(!errs.length, 'no page errors ' + errs.join(' | ')); await browser.close(); srv.close(); console.log(failed ? `${failed} FAILED` : 'All passed.');
})();
