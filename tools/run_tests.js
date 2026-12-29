// Runs this repo's tests side by side. From the repo root:
//   node tools/run_tests.js                everything (before a change goes live)
//   node tools/run_tests.js changed        only what the work since origin/main can affect (while working)
//   node tools/run_tests.js app offline    the tests with these words in their name
// The made-up songs and the player check need a Tower Control checkout: TC_REPO (default ../tower-control), and Python with numpy, scipy,
// librosa and soundfile: TC_PYTHON (default python3). JOBS = how many at a time (default: one per processor, at most 4).
// The scan test needs onnxruntime-web: ORT_DIST = its dist folder, else it is fetched with npm for this run.
// Exit code 1 = something failed or could not run.
const fs = require('fs'), os = require('os'), path = require('path'); const { spawn, execFileSync } = require('child_process');
const root = path.resolve(__dirname, '..'), rel = f => path.relative(root, f).split(path.sep).join('/'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const TC = path.resolve(process.env.TC_REPO || path.join(root, '../tower-control')), PY = process.env.TC_PYTHON || 'python3', JOBS = +process.env.JOBS || Math.min(4, os.cpus().length);
const songs = fs.mkdtempSync(path.join(os.tmpdir(), 'fr-songs-')), ORT = process.env.ORT_DIST || path.join(songs, 'node_modules/onnxruntime-web/dist'), SONGS = ['live', 'editor', 'found', 'mixes', 'offline'];
const SLOW_FIRST = ['outbox', 'scan', 'reviewed', 'links', 'offline', 'approval', 'mixes', 'audition_done', 'audition_title_fit'];
// app_test runs its own parts at once and live_test listens to sound as it plays: crowded, they fail now and then without a fault
const BY_ITSELF = ['app'], LAST = ['live'], LIVE_PARTS = ['play', 'change', 'sound', 'kept'];

const walk = d => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]);
const tests = walk('tools').filter(f => f.endsWith('_test.js')).map(f => ({ name: path.basename(f, '_test.js'), file: f, dir: path.dirname(f) }));
tests.push({ name: 'database', file: 'supabase/tests/run_all.sh', dir: 'supabase' });

// what each folder of tests opens: its pages, and every script and style they load
const PAGES = { 'tools/arrivals-test': ['arrivals/', 'research.html'], 'tools/research-test': ['research.html', 'research-next.html', 'player/'], 'tools/tower-test': ['tower/'], supabase: [] };
function uses(dir) {
  const all = ['arrivals', 'player', 'tower'].flatMap(walk), out = new Set(), todo = PAGES[dir].flatMap(p => p.endsWith('/') ? walk(p.slice(0, -1)) : [p]);
  while (todo.length) { const f = todo.pop(); if (out.has(f)) continue; out.add(f); if (!/\.(js|html)$/.test(f) || f.endsWith('/sw.js')) continue;      // sw.js lists files to keep, it doesn't use them
    for (const m of read(f).replace(/(^|\s)\/\/ .*/gm, '').matchAll(/([\w./-]*[\w-]+\.(?:js|css|wasm))\b/g)) { const name = '/' + m[1].replace(/^[./]+/, ''); todo.push(...all.filter(x => ('/' + x).endsWith(name))); } }
  return out;
}
function affected() {
  const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean), base = git('merge-base', 'HEAD', process.env.BASE || 'origin/main')[0];
  const changed = [...new Set([...git('diff', '--name-only', base), ...git('ls-files', '--others', '--exclude-standard')])].filter(f => !f.endsWith('.md')), use = {}, hit = new Set();
  for (const f of changed) { let known = false;
    for (const t of tests) { use[t.dir] ||= uses(t.dir); const shared = path.posix.dirname(f) === t.dir && !f.endsWith('_test.js');      // a helper that the folder's tests share
      if (f === t.file || shared || f.startsWith('supabase/') && t.dir === 'supabase' || use[t.dir].has(f) || read(t.file).includes(f)) { hit.add(t); known = true; } }
    if (!known) { console.log(`No test is known to cover ${f}, so everything runs.`); return tests; } }
  return [...hit];
}

const run = (cmd, args) => new Promise(done => { let text = ''; const p = spawn(cmd, args, { cwd: root }); for (const s of [p.stdout, p.stderr]) s.on('data', d => text += d);
  p.on('error', e => done({ code: 1, text: text + e.message })); p.on('close', code => done({ code, text })); });
const bad = []; let checks = 0;
async function test(t, part) {
  const s = Date.now(), args = SONGS.includes(t.name) ? [songs] : t.name === 'player_copy' ? [TC] : t.name === 'scan' ? [ORT] : [], r = await run(t.file.endsWith('.sh') ? 'bash' : 'node', [t.file, ...args, ...(part ? [part] : [])]);
  const name = t.name + (part ? ' ' + part : ''), wrong = r.code || /^FAILED/m.test(r.text); checks += (r.text.match(/^\s*ok\b/gm) || []).length; if (wrong) bad.push({ name, text: r.text });
  console.log(`${wrong ? 'FAILED' : 'ok    '} ${((Date.now() - s) / 1000).toFixed(1).padStart(6)} s  ${name}`);
}
// n at a time; two tests that start their page server on the same port never run at once
async function together(list, n, run) { const q = [...list], busy = new Set(), wake = [];
  const port = t => (read(t.file).match(/http\.server', '(\d+)'/) || [])[1];
  await Promise.all(Array.from({ length: n }, async () => { while (q.length) { const i = q.findIndex(t => !busy.has(port(t))); if (i < 0) { await new Promise(r => wake.push(r)); continue; }
    const [t] = q.splice(i, 1), p = port(t); if (p) busy.add(p); await run(t); busy.delete(p); wake.splice(0).forEach(r => r()); } })); }

(async () => {
  const s = Date.now(), what = process.argv.slice(2), rank = t => (SLOW_FIRST.indexOf(t.name) + 1) || 99;
  const list = (!what.length ? tests : what[0] === 'changed' ? affected() : tests.filter(t => what.some(w => t.name.includes(w)))).sort((a, b) => rank(a) - rank(b)), is = L => t => L.includes(t.name);
  console.log(`${list.length} of ${tests.length} tests, ${JOBS} at a time${list.length ? '' : '. Nothing to test.'}`);
  if (list.some(is(SONGS))) { const r = await run(PY, ['tools/research-test/live_songs.py', TC, songs]); if (r.code) { bad.push({ name: 'making the songs', text: r.text }); } }
  if (list.some(is(['scan'])) && !process.env.ORT_DIST) { const v = /onnxruntime-web (\d+\.\d+\.\d+)/.exec(read('tools/tower-test/scan_test.js'))[1];
    const r = await run('npm', ['install', '--silent', '--no-save', '--ignore-scripts', '--prefix', songs, `onnxruntime-web@${v}`]); if (r.code) bad.push({ name: 'fetching onnxruntime-web', text: r.text }); }
  await together(list.filter(t => !is(BY_ITSELF)(t) && !is(LAST)(t)), JOBS, t => test(t));
  for (const t of list.filter(is(BY_ITSELF))) await test(t);
  for (const t of list.filter(is(LAST))) await Promise.all(LIVE_PARTS.map(p => test(t, p)));
  fs.rmSync(songs, { recursive: true, force: true });
  for (const b of bad) console.log(`\n===== ${b.name}\n${b.text.split('\n').filter(l => !/^\s*ok\b/.test(l)).join('\n').slice(-5000)}`);
  console.log(`\n${checks} checks, ${Math.round((Date.now() - s) / 1000)} s. ${bad.length ? `${bad.length} FAILED: ${bad.map(b => b.name).join(', ')}` : 'All passed.'}`); process.exitCode = bad.length ? 1 : 0;
})();
