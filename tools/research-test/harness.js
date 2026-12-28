// Shared by the Research page tests: a local web server for the repo, a made-up database behind fake-supabase.js,
// and helpers. Nothing here touches the live project.  Run a test:  node tools/research-test/outbox_test.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const root = path.resolve(__dirname, '../..');
const ADMIN = 'user-admin', GUEST = 'user-guest';

// one second of silence, so the page's own player really plays in the headless browser
function wav() {
  const n = 8000, b = Buffer.alloc(44 + n);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40); b.fill(128, 44);
  return b;
}
const secs = [['Intro', 0], ['Groove', 16], ['Peak', 32], ['Breakdown', 48], ['Peak', 64], ['Outro', 80]];
const song = (id, code, title) => ({ id, code, title, artist: 'Nobody', bpm: 124, cam: '8A', energy: 6, duration: 300, wave_path: null, updated_at: '2026-12-10T00:00:00Z',
  sections: secs.map(([label, bar], i) => ({ i, label, bar, bars: 16, t0: bar * 1.935, t1: (bar + 16) * 1.935 })) });
// one way to mix a pairing, as tower/fr_sync.py publishes it (tc_options)
function option(id, a, b, codes, n, score, more = {}) {
  const pc = `${codes[a]}2${codes[b]}`;
  return Object.assign({ id, pair_code: pc, opt_code: `${pc}-${n}`, a, b, score, rating: null, status: 'todo', preview_path: `p/${id}-1.mp3`, preview_rev: 1,
    updated_at: '2026-12-10T00:00:00Z',
    data: Object.assign({ name: 'Section · Peak (bar 64) → Groove (bar 16)', kind: 'section', a_sec: 4, b_sec: 1, sa: { label: 'Peak', bar: 64 }, sb: { label: 'Groove', bar: 16 },
      why: { short: 'same key' }, raw: score, adj: 0, fam: id, vn: 1, variant: null, custom: false, out: 'Not rated yet', fixing_now: false, make: false, fix_msg: null,
      crash: null, loop: { bar: 76, len: 4, t: 147 }, b_entry_t: 31, others: 0, held: false, beats_off: false, has_pv: true, stems: null, fp: 'fp-' + id, stale: null,
      pv: { secs: 1, b_starts_at: 0.2, swap_at: 0.5, a_out_at: 0.8, b_src0: 31, style: 'blend', fx: [], mix: null, overlap: 8 } }, more.data || {}) },
    Object.fromEntries(Object.entries(more).filter(([k]) => k !== 'data')));
}
function baseDb() {
  const codes = { 1: 'AA', 2: 'BB', 3: 'CC', 4: 'DD', 5: 'EE' };
  const songs = [song(1, 'AA', 'Alpha'), song(2, 'BB', 'Bravo'), song(3, 'CC', 'Charlie'), song(4, 'DD', 'Delta'), song(5, 'EE', 'Echo')];
  const options = [option('1-2-4-1', 1, 2, codes, 1, 95), option('1-2-2-1', 1, 2, codes, 2, 90), option('2-3-4-1', 2, 3, codes, 1, 93), option('3-4-4-1', 3, 4, codes, 1, 91),
    option('4-5-4-1', 4, 5, codes, 1, 89)];
  const fb = { symptoms: [{ id: 'click', label: 'Clicks or glitches', group: 'preview' }, { id: 'moment', label: 'Wrong moment', group: 'mix' }, { id: 'fit', label: "Just don't fit", group: 'songs' },
      { id: 'unsure', label: 'Not sure' }], good: [{ id: 'smooth', label: 'Smooth' }], groups: [{ id: 'preview', label: 'The preview' }, { id: 'mix', label: 'The mix' }, { id: 'songs', label: 'The songs' }],
    ratings: [], suggest: [{ id: 'mix_glide', label: 'Crossfade', mix: true }, { id: 'echo', label: 'Try an echo out' }, { id: 'flanger', label: 'Try a flanger' }, { id: 'filter', label: 'Try a filter sweep' },
      { id: 'reverb', label: 'Reverb wash out' }, { id: 'brake', label: 'Brake A' }, { id: 'roll', label: 'Loop roll out' }] };
  return { codes, songs, playlists: [], options, ratings: [], nextId: 1,
    meta: { sync: { at: Date.now() / 1000, options: options.length, research_playlist: 'all', min_score: 88 }, feedback: fb, up_next: { pairs: ['AA2BB', 'BB2CC', 'CC2DD', 'DD2EE'], name: 'Peak time' } },
    admin: true, members: [{ id: ADMIN, name: 'Bill', admin: true, access: true, arrivals: true, live: true }, { id: GUEST, name: 'Guest One', admin: false, access: true, arrivals: false, live: false }],
    // switches the tests flip
    down: false,          // no connection: every call fails like a lost network
    loseAnswer: 0,        // the next N inserts arrive, but their answer is lost on the way back
    v2: true,             // the database has client_id and mix_fp (false = the migration is not applied yet)
    refuse: null,         // option id whose ratings the database refuses (as a policy would)
    calls: [] };
}
const RCOLS = ['id', 'option_id', 'user_id', 'kind', 'rating', 'winner', 'symptoms', 'good', 'suggest', 'note', 'style', 'created_at', 'synced_at', 'result'];
// the made-up database: what the page's supabase calls do
function handle(db, uid, op) {
  db.calls.push(op.action === 'rpc' ? 'rpc:' + op.name : op.action + ':' + op.table);
  if (db.down) throw new Error('offline');
  if (op.action === 'rpc') {
    const r = { tc_allowed: true, is_admin: db.admin && uid === ADMIN, tc_names: { [GUEST]: 'Guest One' }, tc_members: db.members, ar_me: { sharing_on: false } };
    if (op.name === 'tc_set_access' || op.name === 'ar_set_access' || op.name === 'ar_set_live_testing') {
      const m = db.members.find(x => x.id === op.args.p_user); m[{ tc_set_access: 'access', ar_set_access: 'arrivals', ar_set_live_testing: 'live' }[op.name]] = op.args.p_on;
      return { data: null, error: null };
    }
    return op.name in r ? { data: r[op.name], error: null } : { data: null, error: { message: 'no such function ' + op.name } };
  }
  const v2col = s => /client_id|mix_fp/.test(s || '');
  if (op.action === 'insert') {
    if (op.table === 'tc_set_edits' && db.edits) {          // the owner's own changes, as tower/store.js sends them
      if (db.edits.some(e => e.client_id === op.row.client_id)) return { data: null, error: { code: '23505', message: 'duplicate key value' } };
      const e = Object.assign({ id: db.nextId++, user_id: uid, synced_at: null, result: null }, op.row); db.edits.push(e);
      return { data: e, error: null };
    }
    if (op.table !== 'tc_ratings') return { data: null, error: { code: '42501', message: 'new row violates row-level security policy' } };
    const row = op.row;
    if (!db.v2 && ('client_id' in row || 'mix_fp' in row)) return { data: null, error: { code: 'PGRST204', message: "Could not find the 'client_id' column of 'tc_ratings' in the schema cache" } };
    if (!db.v2 && v2col(op.returning)) return { data: null, error: { code: '42703', message: 'column tc_ratings.client_id does not exist' } };
    if (db.refuse && row.option_id === db.refuse) return { data: null, error: { code: '42501', message: 'new row violates row-level security policy for table "tc_ratings"' } };
    if (row.client_id && db.ratings.some(r => r.user_id === uid && r.client_id === row.client_id))
      return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "tc_ratings_client_key"' } };
    const full = Object.assign({ id: db.nextId++, user_id: uid, kind: 'rate', rating: null, winner: null, symptoms: [], good: [], suggest: [], note: null, style: null,
      created_at: new Date().toISOString(), synced_at: null, result: null }, db.v2 ? { client_id: null, mix_fp: null } : {}, row);
    db.ratings.push(full);
    if (db.loseAnswer > 0) { db.loseAnswer--; throw new Error('the answer was lost'); }
    return { data: full, error: null };
  }
  if (!db.v2 && v2col(op.cols)) return { data: null, error: { code: '42703', message: 'column tc_ratings.client_id does not exist' } };
  let rows = { tc_meta: Object.entries(db.meta).map(([key, value]) => ({ key, value, updated_at: '2026-12-10T00:00:00Z' })), tc_songs: db.songs, tc_playlists: db.playlists,
    tc_options: db.options, tc_ratings: db.ratings, tc_sets: db.sets, tc_set_edits: db.edits }[op.table];   // sets, edits: only when a test adds them
  if (!rows) return { data: null, error: { message: 'no such table ' + op.table } };
  if (op.table === 'tc_options' && db.asked) db.asked.push(op.filters.map(f => f[0]).join('+') || 'all');   // a test that wants to know what was asked for, in order
  for (const [f, col, v] of op.filters) rows = rows.filter(r => f === 'eq' ? String(r[col]) === String(v) : f === 'in' ? v.map(String).includes(String(r[col])) : r[col] > v);
  if (/:value->/.test(op.cols || '')) rows = rows.map(r => Object.fromEntries(op.cols.split(',').map(c => { const [as, at] = c.split(':'); return [as, at.split('->').reduce((v, k) => v == null ? null : v[k] ?? null, r)]; })));   // parts of a JSON column
  if (op.range) rows = rows.slice(op.range[0], op.range[1] + 1);
  if (op.single || op.maybe) return rows.length ? { data: rows[0], error: null } : op.maybe ? { data: null, error: null } : { data: null, error: { code: 'PGRST116', message: 'no rows' } };
  return { data: rows, error: null };
}
let port = 8830;
async function start(opts = {}) {
  const myPort = port++ + (process.pid % 50);
  const srv = require('child_process').spawn('python3', ['-m', 'http.server', String(myPort), '-d', root], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { await new Promise(r => setTimeout(r, 250)); if (await fetch(`http://127.0.0.1:${myPort}/index.html`, { method: 'HEAD' }).then(() => true, () => false)) break; }      // a busy computer needs longer than a moment
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const fake = fs.readFileSync(path.join(__dirname, 'fake-supabase.js'), 'utf8');
  const errs = [];
  let failed = 0;
  const ok = (c, m) => { if (!c) { failed++; process.exitCode = 1; } console.log((c ? 'ok  ' : 'FAILED: ') + m); };
  // a phone: its own storage, its own signed-in person, the shared made-up database
  async function phone(db, { w = 390, h = 844, uid = ADMIN, dsf = 1 } = {}) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf, isMobile: dsf > 1, hasTouch: true });
    await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ contentType: 'text/javascript', body: fake }));
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    // db.audio: file name -> its bytes, or null for one that is not there; anything else is a second of silence
    db.fetched = db.fetched || [];
    await ctx.route('**/__audio/**', r => { const n = decodeURIComponent(r.request().url().split('/__audio/')[1]); db.fetched.push(n);
      if (db.down) return r.abort();
      const b = (db.audio || {})[n], g = /bytes=(\d+)-(\d*)/.exec(r.request().headers().range || '');      // a stretch of it, as the real storage answers
      if (b && g && !db.noRange) { const x = b.subarray(+g[1], g[2] ? +g[2] + 1 : b.length); (db.bytes = db.bytes || []).push([n, x.length]); return x.length ? r.fulfill({ status: 206, contentType: 'audio/mpeg', body: x }) : r.fulfill({ status: 416, body: '' }); }
      return b === null ? r.fulfill({ status: 404, body: '' }) : r.fulfill({ contentType: b ? 'audio/mpeg' : 'audio/wav', body: b || wav() }); });
    await ctx.exposeFunction('__sb', op => handle(db, uid, op));
    await ctx.addInitScript(u => { window.__UID = u; }, uid);
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    p.open = async (page, q = '') => { await p.goto(`http://127.0.0.1:${myPort}/${page}?tctest${q}`); await p.waitForFunction(() => window.TC_TEST && document.querySelector('#oRates, #pairList, .gate, #hStart, .h-sets, .h-acts'), null, { timeout: 8000 }); await p.waitForTimeout(150); };
    p.T = fn => p.evaluate(fn);
    return p;
  }
  const stop = async () => { ok(errs.length === 0, 'no page errors ' + errs.join(' | ')); await browser.close(); srv.kill(); console.log(failed ? `${failed} FAILED` : 'All passed.'); };
  return { phone, ok, stop, errs, baseDb, option, ADMIN, GUEST };
}
module.exports = { start, baseDb, option, ADMIN, GUEST };
