// Audition's FULL / TOUR / 30s / 60s button with sections from the PC (ar_tracks.sections). Run: node tools/arrivals-test/audition_tour_test.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
function wav(secs = 20, rate = 8000) {
  const n = secs * rate, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(3000 * Math.sin(i / 8)), 44 + i * 2);
  return b;
}
(async () => {
  const root = path.resolve(__dirname, '../..');
  const srv = require('child_process').spawn('python3', ['-m', 'http.server', '8815', '-d', root], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(__dirname + '/fake-supabase.js', 'utf8') }));
  await ctx.route('https://geo-samples.beatport.com/**', r => r.fulfill({ contentType: 'audio/wav', body: wav() }));
  await ctx.route(/google\.com/, r => r.fulfill({ body: '' }));
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const ok = (c, m) => console.log((c ? 'ok  ' : (process.exitCode = 1, 'FAILED: ')) + m);
  await p.goto('http://127.0.0.1:8815/arrivals/audition.html'); await p.waitForSelector('#clip'); await p.waitForTimeout(800);
  ok((await p.textContent('#clip')).trim() === 'FULL', 'starts in FULL');
  const odd = await p.evaluate(() => row().track_id % 2 === 1);       // odd ids carry sections in the fake data
  if (!odd) { await p.click('#next'); await p.waitForTimeout(500); }
  await p.click('#clip'); await p.waitForTimeout(600);
  ok((await p.textContent('#clip')).trim() === 'TOUR', 'one tap: TOUR');
  ok(/Opening \+ \d+ section change/.test(await p.textContent('#modelbl')), 'Tour plan from the PC sections: ' + await p.textContent('#modelbl'));
  ok(await p.evaluate(() => Array.isArray(segs) && segs.length >= 2), 'Tour has parts to play');
  await p.screenshot({ path: require('os').tmpdir() + '/audition-tour.png' });
  const box = await p.locator('#wave').boundingBox();
  await p.mouse.click(box.x + box.width * 0.5, box.y + box.height / 2); await p.waitForTimeout(400);
  ok((await p.textContent('#clip')).trim() === 'FULL', 'tapping the waveform in Tour switches to FULL');
  await p.click('#clip'); await p.waitForTimeout(300); await p.click('#next'); await p.waitForTimeout(600);
  ok(/Finding sections, playing in full/i.test(await p.textContent('#modelbl')), 'a track not analyzed yet says so and plays in full: ' + await p.textContent('#modelbl'));
  await p.evaluate(() => { const t = window.__DB.ar_tracks.find(x => x.id === row().track_id); t.sections = [{ label: "build", start_ms: 0, end_ms: 14000 }, { label: "drop", start_ms: 14000, end_ms: 20000 }]; });
  await p.waitForTimeout(3800);
  ok(/Opening \+ \d+ section change/.test(await p.textContent('#modelbl')), 'sections arriving later start the Tour: ' + await p.textContent('#modelbl'));
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); srv.kill();
})();
