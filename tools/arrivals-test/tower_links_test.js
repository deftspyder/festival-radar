// Back links when Arrivals and Audition are opened from Tower Control's phone app (tower/; Bill, 24 Dec 2026), and
// that both pages fit common phones.   Run: node tools/arrivals-test/tower_links_test.js   (SHOTS=<folder> for screenshots)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const root = path.resolve(__dirname, '../..'), U = 'http://127.0.0.1:8818/', shots = process.env.SHOTS;
  const srv = require('child_process').spawn('python3', ['-m', 'http.server', '8818', '-d', root], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch(), errs = [], ok = (c, m) => console.log((c ? 'ok  ' : (process.exitCode = 1, 'FAILED: ')) + m);
  for (const [w, h] of [[360, 640], [390, 844], [412, 915]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(__dirname + '/fake-supabase.js', 'utf8') }));
    await ctx.route(/beatport|fonts\.|google/, r => r.fulfill({ body: '' }));
    await ctx.route('**/tower/', r => r.fulfill({ contentType: 'text/html', body: 'TOWER' }));
    await ctx.addInitScript(() => { window.__REVIEWS = [{ track_id: 900003, verdict: 'want', chart: 'top-100', decided_at: new Date().toISOString() }]; });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    const wide = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), url = () => p.url().replace(U, '');
    await p.goto(U + 'arrivals/?from=tower'); await p.waitForSelector('.acard');
    ok(await p.isVisible('#backBtn') && !(await p.isVisible('#frLink')), `${w}x${h}: Arrivals from the app has Back`);
    ok(!/Audition/.test(await p.textContent('#main')) && await wide(), 'no Audition heading, no sideways scrolling');
    if (shots) await p.screenshot({ path: `${shots}/arrivals-${w}x${h}.png` });
    await p.click('a[href="#edit"]'); await p.waitForSelector('.ec'); await p.click('#backBtn'); await p.waitForSelector('.acard'); ok(url().startsWith('arrivals/?from=tower'), 'Back from Edit charts: Arrivals');
    await p.click('.acard.all'); await p.waitForSelector('#card .title'); ok(url() === 'arrivals/audition.html?from=tower-arrivals', 'into Audition');
    ok(await p.evaluate(() => { const r = document.querySelector('#decide').getBoundingClientRect(); return document.scrollingElement.scrollHeight <= innerHeight && r.bottom <= innerHeight; }), 'Audition fits one screen');
    if (shots) await p.screenshot({ path: `${shots}/audition-${w}x${h}.png` });
    await p.click('#backLink'); await p.waitForSelector('.acard'); ok(url() === 'arrivals/?from=tower', 'Back: Arrivals');
    await p.click('.tr .thumb.ph'); await p.waitForSelector('#card .title'); ok(/track=900003&from=tower-arrivals$/.test(url()), 'one Wanted track');
    await p.click('#backLink'); await p.waitForSelector('.tr'); ok(url() === 'arrivals/?from=tower', 'Back: Wanted on Arrivals, still from the app');
    await p.click('#backBtn'); await p.waitForURL('**/tower/'); ok(true, 'Back: the app');
    await p.goto(U + 'arrivals/audition.html?chart=top-100&from=tower'); await p.waitForSelector('#card .title');
    ok(/Home/.test(await p.textContent('#backLink')), 'Audition from the home: Back says Home'); await p.click('#backLink'); await p.waitForURL('**/tower/'); ok(true, 'and goes there');
    await p.goto(U + 'arrivals/'); await p.waitForSelector('.acard');
    ok(!(await p.isVisible('#backBtn')) && await p.isVisible('#frLink') && await p.getAttribute('.acard.all', 'href') === 'audition.html', 'opened by itself: links as before');
    await ctx.close();
  }
  ok(!errs.length, 'no page errors ' + errs.join(' | ')); await b.close(); srv.kill();
})();
