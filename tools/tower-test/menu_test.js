// The Tower Control entry in Festival Radar's menu: its home, with the sections under it (Bill, 24 Dec 2026).
// Run: node tools/tower-test/menu_test.js   (SHOTS=<folder> for screenshots)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), root = path.resolve(__dirname, '../..');
const ok = (c, m) => { if (!c) process.exitCode = 1; console.log((c ? 'ok  ' : 'FAILED: ') + m); }, shots = process.env.SHOTS;
const WANT = 'Tower Control>tower/|Arrivals>arrivals/?from=tower|Sets>tower/#sets|Research>research-next.html?from=tower|Settings>tower/#settings';
(async () => {
  const srv = require('http').createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split(/[?#]/)[0])); if (f.endsWith('/')) f += 'index.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.css') ? 'text/css' : 'text/javascript' }); r.end(b || ''); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}/`, b = await chromium.launch();
  for (const w of [360, 412, 768, 1280]) {
    const p = await b.newPage({ viewport: { width: w, height: 800 }, deviceScaleFactor: 2 }), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(u => !u.href.startsWith(base), r => r.abort()); await p.goto(base); await p.waitForSelector('#mn-tower', { state: 'attached' });
    const box = w < 701 ? '#mn-tower' : '#dn-tower'; ok(await p.isHidden(box), `${w}: hidden until the admin check says yes`);
    await p.evaluate(() => ['dn-tower', 'mn-tower', 'dn-admin', 'mn-admin'].forEach(i => { document.getElementById(i).hidden = false; }));      // what an admin sees
    await p.click(w < 701 ? '#mn-btn' : '#dn-tc-btn');
    const got = await p.$$eval(box + ' a', L => L.map(a => ({ t: a.textContent + '>' + a.getAttribute('href'), r: a.getBoundingClientRect().toJSON(), top: (() => { const r = a.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === a; })() })));
    ok(got.map(x => x.t).join('|') === WANT, 'home, then its sections'); ok(got.every(x => x.top && x.r.left >= 0 && x.r.right <= w), 'every link is on screen and can be tapped');
    if (w > 700) ok(await p.evaluate(() => document.querySelector('#dn-tower').getBoundingClientRect().right <= document.querySelector('.dn-right').getBoundingClientRect().left), 'the bar has room for it');
    if (shots) await p.screenshot({ path: `${shots}/menu-${w}.png`, clip: { x: 0, y: 0, width: w, height: 560 } });
    await p.keyboard.press('Escape'); ok(await p.isHidden(w < 701 ? '#mn-panel' : '#dn-tc-list'), 'Escape closes it'); await p.close();
  }
  await b.close(); srv.close();
})();
