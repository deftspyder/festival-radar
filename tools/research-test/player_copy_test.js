// The player in player/ is a copy of the Tower Control repo's engine/web. This fails when the two differ.
// Run: node tools/research-test/player_copy_test.js <Tower Control checkout>   (or TC_REPO=<checkout>)
const fs = require('fs'), path = require('path');
const from = process.argv[2] || process.env.TC_REPO, here = path.resolve(__dirname, '../../player');
if (!from) { console.log('Say where the Tower Control checkout is: node tools/research-test/player_copy_test.js <folder>'); process.exit(2); }
let bad = 0;
for (const f of ['player.js', 'worklet.js', 'mixdef.js', 'mixfind.js', 'level.js', 'scan.js', 'tags.js', 'dist/tc_engine.wasm']) {
  const a = path.join(from, 'engine/web', f), b = path.join(here, f);
  const same = fs.existsSync(a) && fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b));
  if (!same) bad++;
  console.log((same ? 'ok  ' : 'FAILED: ') + f + (same ? ' is the same' : ' differs: copy it again from engine/web'));
}
const lic = fs.readFileSync(path.join(here, 'LICENSES.txt'), 'utf8');
for (const l of ['signalsmith-stretch', 'signalsmith-linear']) {
  const ok = lic.includes(fs.readFileSync(path.join(from, 'engine/third_party', l, 'LICENSE.txt'), 'utf8').trim());
  if (!ok) bad++;
  console.log((ok ? 'ok  ' : 'FAILED: ') + l + "'s licence is included");
}
// how the effects are drawn on the waveform is the same on the PC (helper/ui/mix-draw.js) and here; only the colors differ until the PC gets the plain look (Bill, 28 Dec 2026)
const fxOf = (f, end) => { const s = fs.readFileSync(f, 'utf8').replace(/\r/g, ''), i = s.indexOf('function fxSpans'); return i < 0 ? null : s.slice(i, s.indexOf(end, i)).replace(/#[0-9a-f]{3,8}\b/g, '#').replace(/^ +/gm, '').trim(); };
const pc = fxOf(path.join(from, 'helper/ui/mix-draw.js'), '// look: {'), ph = fxOf(path.resolve(__dirname, '../../research-next.html'), 'function waveBody('), alike = !!pc && pc === ph;
if (!alike) bad++;
console.log((alike ? 'ok  ' : 'FAILED: ') + 'the effects are drawn as on the PC');
process.exit(bad ? 1 : 0);
