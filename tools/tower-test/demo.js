// A made-up database and a pretend PC for the Tower Control phone app: used by app_test.js and by the clickable preview
// (build_preview.js). Not shipped. Every song and set is invented. The pretend PC only answers in the shapes of
// docs/contracts/phone-sets.md (Tower Control repo); the real set logic is tested there, in tower/tests/test_phone_sets.py.
(function () {
  "use strict";
  const ME = "user-owner", KEY = "demo-db", now = () => Date.now() / 1000, day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const F = Object.assign({ down: false, lose: 0, refuse: "", pcOff: false, noTable: false, delay: 500, session: true, admin: true, sets: true }, window.__FLAGS || {});
  const N = [["Copper Skyline", "Mara Vento", 126, "8A", 312], ["Night Ferry", "Olsen & Pike", 126, "8A", 288], ["Paper Lanterns", "Juno Hale", 127, "9A", 341], ["Slow Meridian", "Kite Theory", 127, "9A", 305],
    ["Glass Harbour", "Tessa Lund", 128, "10A", 330], ["Undertow", "Noor Ashby", 128, "10A", 296], ["Signal Fire", "Dov Castell", 128, "11A", 318], ["Velvet Static", "Mara Vento", 129, "11A", 275],
    ["Low Orbit", "Hollis Wren", 129, "12A", 344], ["Afterglow Drive", "Juno Hale", 130, "12A", 301], ["Salt and Chrome", "Pilar Oaks", 124, "7A", 322], ["Midnight Atlas", "Kite Theory", 125, "7A", 290],
    ["Bright Machines", "Olsen & Pike", 128, "10A", 316], ["Honey Voltage", "Noor Ashby", 127, "9A", 284], ["Runway Lights", "Tessa Lund", 129, "11A", 333], ["Ember Lane", "Hollis Wren", 126, "8A", 299], ["Tidewater", "Rhea Malone", 127, "9A", 307], ["Northbound", "Dov Castell", 128, "10A", 294], ["Lucid Avenue", "Pilar Oaks", 129, "11A", 326]];
  const secs = d => [["Intro", 0, .1], ["Groove", .1, .28], ["Break", .28, .4], ["Drop", .4, .62], ["Break", .62, .72], ["Drop", .72, .9], ["Outro", .9, 1]].map(([label, a, b], i) => ({ i, label, bar: Math.round(a * d / 1.9), bars: 16, t0: a * d, t1: b * d }));
  const code = i => String.fromCharCode(65 + (i >> 2), 65 + i % 4 * 5);
  const SEC2 = [[5, 1], [6, 0], [4, 2]], STY = ["merge", "layer", "glide", "climb", "cruise", "direct"];
  function seed() {
    const songs = N.map(([title, artist, bpm, cam, duration], i) => ({ id: i + 1, code: code(i), title, artist, bpm, cam, energy: 5 + i % 4, duration, wave_path: `w/${i + 1}.json`, updated_at: "2026-12-20T00:00:00Z", sections: secs(duration) }));
    const opt = (a, b, n, score, rating = 5) => ({ id: `${a}-${b}-${n}`, pair_code: code(a - 1) + "2" + code(b - 1), a, b, score, rating, preview_path: `p/${a}-${b}-${n}.mp3`, data: { pv: { mix: STY[(a + b + n) % 6] }, a_sec: SEC2[(a + n) % 3][0], b_sec: SEC2[(a + n) % 3][1] } });
    const o = [];
    for (let i = 1; i < 10; i++) o.push(opt(i, i + 1, 1, 94 - i));
    o.push(opt(1, 2, 2, 88), opt(11, 12, 1, 92), opt(12, 1, 1, 90), opt(5, 13, 1, 91), opt(13, 7, 1, 89), opt(4, 6, 1, 90), opt(2, 4, 1, 87), opt(3, 17, 1, 91), opt(17, 4, 1, 90), opt(5, 18, 1, 92), opt(18, 6, 1, 88), opt(9, 15, 1, 90, null), opt(3, 14, 1, 93, null), opt(7, 15, 1, 88, null));
    const item = (t, i) => { const s = songs[t - 1]; return { occ: "o" + (i + 1), ref: "t:" + t, track: t, title: s.title, artist: s.artist, duration_s: s.duration, bpm: s.bpm, cam: s.cam, status: "ok", identity: "ok", analysed: true, placed: null }; };
    const set = (id, name, tracks, stand, mins, ago, tpl) => { const items = tracks.map(item), standby = stand.map((t, i) => item(t, items.length + i)), t = now() - ago * 86400;
      return { id, value: { v: 1, at: now(), seen: 0, name, template: tpl, target: mins ? { duration_s: mins * 60, tolerance_s: 120 } : null, created_at: t, saved_at: t, updated_at: t, rev: 1, dirty: false, can_undo: null, keys: {}, items, standby, joins: [], duration_s: 0, duration_confirmed: true, readiness: "ready", places: {} } }; };
    const db = { songs, options: o, playlists: [{ id: 3, name: "Warm up", sort: 1, tracks: [11, 12, 1, 2, 14, 16] }, { id: 4, name: "Peak", sort: 2, tracks: [6, 7, 8, 9, 10, 13, 15] }], ratings: [], edits: [], nextId: 1, nextOcc: 40,
      sets: F.sets ? [set("set_aaaaaaaaaaaa", "2026-12-20 Rooftop", [1, 2, 3, 4, 5, 6, 7, 8], [14], 40, 1, "journey"), set("set_bbbbbbbbbbbb", "2026-12-18 Warehouse", [5, 13, 7, 15, 9, 10], [], 30, 3, "peak"), set("set_cccccccccccc", "2026-12-12 Warm Up", [11, 12, 1, 2, 3], [16], 25, 9, "opener"), set("set_dddddddddddd", "2026-12-08 Late Room", [6, 8, 9, 10], [], 0, 15, "closing")] : [],
      shared: { v: 1, at: now(), place_added: !F.oldPc, delete_set: !F.oldPc, default_template: "peak", arrivals: [[17, 0], [18, 1], [19, 3]].map(([t, d]) => { const s = songs[t - 1]; return { ref: "f:" + t + "x", track: t, title: s.title, artist: s.artist, duration_s: s.duration, bpm: s.bpm, cam: s.cam, analysed: true, found: day(d) }; }),
        templates: [["opener", "Opener", "Starts low, ends ready", [[0, 118], [.5, 121], [1, 125]]], ["peak", "Peak time", "High and steady", [[0, 125], [.4, 128], [.8, 130], [1, 129]]], ["journey", "Journey", "Up, down and up again", [[0, 120], [.3, 126], [.5, 123], [.85, 129], [1, 125]]],
          ["festival", "Festival", "Short and fast", [[0, 126], [.3, 130], [.6, 128], [1, 132]]], ["closing", "Closing", "Brings the room down", [[0, 128], [.5, 125], [1, 118]]], ["steady", "Steady groove", "One tempo throughout", [[0, 124], [1, 124]]]].map(([id, name, note, points]) => ({ id, name, note, points, knots: points })) },
      charts: [["top-100", "Top 100", 3], ["tech-house", "Tech House", 2], ["melodic-house", "Melodic House & Techno", 4]] };
    db.sets.forEach(r => pub(db, r.value));
    return db;
  }
  const best = (db, a, b) => db.options.filter(o => o.a === a && o.b === b && o.rating === 5).sort((x, y) => y.score - x.score)[0];
  // songs Syndicate doesn't know, measured by the PC: BPM and key, no mixes. The rows of the song list, as in LIB
  const MEASURED = [["f:ms", null, "Ona Reyes - Measured.wav", 48044, "Measured", "Ona Reyes", 260, 126, "7A", "measured"]];
  function pub(db, v) {                       // joins, length and places as the PC would publish them
    const old = Object.fromEntries(v.joins.map(j => [j.key, j]));
    v.joins = v.items.slice(1).map((b, i) => { const a = v.items[i], key = a.occ + ">" + b.occ, k = old[key]; if (k && (k.mix_id || v.cleared && v.cleared[key])) return Object.assign(k, { local: undefined }); const o = best(db, a.track, b.track);
      return { key, from: a.occ, to: b.occ, status: o ? "ok" : "missing", readiness: o ? "ready" : "blocked", mix_id: o ? o.id : null, style: o ? o.data.pv.mix : null, fix: o ? null : "listen" }; });
    const len = L => L.reduce((t, x) => t + x.duration_s, 0) - Math.max(0, L.length - 1) * 31; v.duration_s = len(v.items); v.duration_confirmed = true;
    v.places = {}; v.standby.forEach(x => { v.places[x.occ] = Array.from({ length: v.items.length + 1 }, (_, i) => { const a = v.items[i - 1], b = v.items[i], d = Math.min(...[a, b].filter(Boolean).map(y => Math.abs(y.bpm - x.bpm) * 6 + Math.abs(parseInt(y.cam) - parseInt(x.cam)) * 5), 60);
      return { index: i, after: a ? a.occ : null, fit: Math.max(20, 96 - d - (i ? 0 : 6)), duration_s: v.duration_s + x.duration_s - 31, to_approve: (a && !best(db, a.track, x.track) ? 1 : 0) + (b && !best(db, x.track, b.track) ? 1 : 0) }; }).sort((p, q) => q.fit - p.fit).slice(0, 3); });
    // best fit first, much simpler than the real one: how far the BPM is from the set's own line or songs
    const T = db.shared.templates.find(t => t.id === v.template), ask = v.items.map(x => x.bpm).concat(T ? T.points.map(p => p[1]) : []), off = x => Math.min(...ask.map(b => Math.abs(b - x.bpm)));
    v.fits = ask.length ? db.songs.filter(x => !v.items.concat(v.standby).some(y => y.track === x.id)).sort((a, b) => off(a) - off(b) || a.title.localeCompare(b.title)).map(x => x.id).concat(MEASURED.map(m => m[0]).filter(r => !v.items.concat(v.standby).some(y => y.ref === r))) : [];
    v.at = now();
  }
  let DB; try { DB = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) {} DB = DB || seed();
  const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) {} };
  keep();
  const strip = d => { const v = JSON.parse(JSON.stringify(d)); for (const k of ["id", "waiting", "making"]) delete v[k]; return v; };

  /* ---------- the pretend PC: answers the oldest edit ---------- */
  const past = {};
  function pc() {
    if (F.pcOff || F.down) return;
    DB.shared.at = now();
    for (const e of DB.edits.filter(x => !x.synced_at && Date.now() - x.t > F.delay)) {
      if (e.set_id === "_shared") { if (!F.refuse) for (const o of e.payload.ops) { const L = DB.shared.templates, i = L.findIndex(t => t.id === o.id), t = { id: o.id, name: o.name, note: "Your own", own: true, points: o.points, knots: o.points }; if (o.op === "delete_type") { if (i >= 0) L.splice(i, 1); } else if (i >= 0) L[i] = t; else L.push(t); } DB.shared.seen = e.id; e.synced_at = new Date().toISOString(); e.result = F.refuse ? { outcome: "refused", error: F.refuse } : { outcome: "applied", error: null }; F.refuse = ""; continue; }
      const row = DB.sets.find(r => r.id === e.set_id), fin = (outcome, more) => { e.synced_at = new Date().toISOString(); e.result = Object.assign({ outcome, error: null }, more); };
      if (F.refuse) { fin("refused", { error: F.refuse }); F.refuse = ""; continue; }
      if (e.kind === "plan") { fin("applied", { plan: plan(row.value, e.payload) }); continue; }
      if (row) for (const o of e.payload.ops || []) if (o.op === "clear_mix") (row.value.cleared ||= {})[o.join] = 1; else if (o.op === "auto_select") row.value.cleared = {};      // taken out stays open, until a change that chooses again
      const T = window.TC, mine = JSON.parse(localStorage.getItem("tc-set-outbox") || "[]"); if (mine.some(x => x.set === e.set_id && x.kind !== "plan" && (!x.id || x.id > e.id))) { if (DB.edits.some(x => !x.synced_at && x.id > e.id && x.set_id === e.set_id && x.kind !== "plan")) { fin("applied"); continue; } return; }
      if (e.kind === "edit" && e.payload.ops[0].op === "delete_set") { DB.sets = DB.sets.filter(x => x !== row); fin("applied"); continue; }
      const d = T.show(e.set_id); if (!d) { fin("refused", { error: "This set isn't on your PC any more." }); continue; }
      const put = d.standby.filter(x => x.placing); if (put.length) { put.forEach(x => delete x.placing); d.standby = d.standby.filter(x => !put.includes(x)); d.items = plan(Object.assign({}, d, { target: null }), { items: put, songs: [], out: [], locked: [] }).items; T.rejoin(d); }
      const v = strip(d), names = v.keys || {}; v.keys = names; [...v.items, ...v.standby].forEach(x => { if (!/^o\d+$/.test(x.occ)) { const o = "o" + DB.nextOcc++; v.joins.forEach(j => { if (j.from === x.occ) j.from = o; if (j.to === x.occ) j.to = o; j.key = j.from + ">" + j.to; }); names[x.occ] = o; x.occ = o; } });
      if (e.kind === "create" || !v.joins) { v.v = 1; v.name = /^\d{4}-/.test(v.name) ? v.name : day(0) + " " + v.name; }
      if (row) v.cleared = row.value.cleared; pub(DB, v); v.seen = e.id; (past[e.set_id] ||= []).push(1); if (row) row.value = v; else DB.sets.push({ id: e.set_id, value: v }); fin("applied", { name: v.name });
    }
    keep();
  }
  setInterval(pc, 200);
  function plan(v, p) {
    const sg = p.items ? p.items.slice() : p.songs.map((ref, i) => Object.assign({}, window.TC.songOf(ref), { key: "n" + i, new: true })), own = v.items.map(x => Object.assign({}, x, { key: x.occ, new: false })), all = own.concat(sg);
    let L = p.order ? p.order.map(k => all.find(x => x.key === k)) : own.slice();
    if (!p.order) for (const x of sg) { let at = 0, c = 1e9; for (let i = 0; i <= L.length; i++) { const d = [L[i - 1], L[i]].filter(Boolean).reduce((t, y) => t + Math.abs(y.bpm - x.bpm) + Math.abs(parseInt(y.cam) - parseInt(x.cam)) / 2, 0); if (d < c) { c = d; at = i; } } L.splice(at, 0, x); }
    L = L.filter(x => !p.out.includes(x.key));
    const len = L.reduce((t, x) => t + x.duration_s, 0) - (L.length - 1) * 31, lim = v.target ? v.target.duration_s + v.target.tolerance_s : null, take = []; let t = len;
    if (lim) for (const x of L.filter(y => !y.new && !p.locked.includes(y.key)).reverse()) { if (t <= lim) break; take.push(x.key); t -= x.duration_s - 31; }
    return { items: L, joins: L.slice(1).map((b, i) => ({ from: L[i].key, to: b.key, ok: !!best(DB, L[i].track, b.track) })), duration_s: len, limit_s: lim, take_out: take };
  }

  /* ---------- the parts of supabase-js the pages use ---------- */
  const NOT = [["short", "Airhorn", 4, "failed"], ["long", "Whole Night", 2731, "failed"], ["bad", "Broken File", 156, "failed"], ["cloud", "Far Away", 200, "online_only"]].map(([r, t, d, st]) => ["f:" + r, null, t + ".wav", 48044, t, "Quill Moreau", d, null, null, st]);
  const LIB = () => DB.songs.map(s => ["t:" + s.id, s.id, s.file || `${s.artist} - ${s.title}.wav`, s.size || 48044, s.title, s.artist, s.duration, s.bpm, s.cam, "done"]).concat([["f:zz", null, "Quill Moreau - Unmixed.wav", 48044, "Unmixed", "Quill Moreau", 288, ...(F.scanned ? [124, "5A", "measured"] : [null, null, "queued"])]], NOT, MEASURED);
  /* Arrivals: charts to follow, and songs picked from them that went to different places. All made up */
  const CH = [["house", "House"], ["afro-house", "Afro House"], ["nu-disco", "Nu Disco / Disco"], ["techno-peak", "Techno (Peak Time / Driving)"], ["minimal", "Minimal / Deep Tech"], ["trance", "Trance (Main Floor)"], ["drum-bass", "Drum & Bass"]];
  const charts = () => DB.charts.concat(CH).flatMap(([s, n]) => s === "top-100" ? [[s, n]] : [[s, n], [s + "-hype", n + " (Hype)"]]).map(([slug, name], i) => ({ slug, name, sort: i, updated_at: iso(0) }));
  const iso = d => new Date(Date.now() - d * 864e5).toISOString(), TN = [["Harbour Bell", "Isla Fenwick"], ["Velvet Static", "Otto Reyes"], ["Low Tide Lights", "Marlow & Finch"], ["Paper Satellites", "Juno Hale"], ["Cinder Road", "Dara Quinn"], ["Glass Elevator", "Noor Ashby"], ["Northbound", "Kite Theory"], ["Amber Waves Return", "Tessa Lund, Olsen & Pike"], ["Silver Tongue", "Mara Vento"], ["Midnight Orchard", "Remy Sol"]];
  const track = i => { const [t, a] = TN[i % 10], v = Math.floor(i / 10); return { id: i + 1, title: t + (v ? " " + (["", "II", "III"][v] || v + 1) : ""), artists: a, mix: i % 3 ? "Extended Mix" : "Original Mix", bpm: 122 + i % 9, camelot: `${1 + i * 5 % 12}${i % 2 ? "A" : "B"}`, preview_url: i % 7 === 5 ? "" : "p/preview" + i + ".mp3" }; };
  const REV = () => DB.rev ||= [[6, 0, null], [7, .1, null], [16, .2, null, "failed"], [8, 1, null], [17, 5, null, "failed"], [25, .3, { mornye: iso(.2) }, "verification"], [9, 1.2, { mornye: iso(1) }, "completed"], [26, 5, { csv: iso(2) }], [18, 5, { csv: iso(2) }], [27, 9, { csv: iso(2), mornye: iso(8) }], [28, 10, { text: iso(10) }]]
    .map(([t, ago, sent, pc], i) => ({ track_id: t, verdict: "want", chart: DB.charts[i % 3][0], decided_at: iso(ago), acquired_at: null, pc_status: pc || null, pc_status_at: pc ? iso(ago / (pc === "verification" ? 4 : 2)) : null, sent }));
  const SUBS = () => DB.subs ||= DB.charts.map(([chart]) => ({ chart, created_at: "2026-12-01T00:00:00Z" })), PC = () => DB.pc ||= [{ auto: false, mode: "mornye", pc_at: iso(0), waiting: 0, owned: [], used: { _at: 1, 26: { in: ["2026-12-18 Warehouse"], e: 7 }, 9: { in: ["a", "b"], e: 8 }, 18: { was: ["2026-12-08 Late Room"], e: 6 } } }];
  const T = { tc_songs: () => DB.songs, tc_options: () => DB.options, tc_playlists: () => DB.playlists, tc_ratings: () => DB.ratings, tc_set_edits: () => DB.edits, tc_meta: () => [{ key: "sync", value: { at: F.syncAt || (F.pcOff ? now() - 7200 : now()) } }],
    tc_sets: () => DB.sets.concat({ id: "_shared", value: Object.assign({ library: "v1" }, DB.shared) }, { id: "_library", value: { v: 1, songs: LIB() } }), ar_charts: charts, ar_subs: () => SUBS(),
    ar_entries: () => DB.charts.flatMap(([chart, , n], c) => Array.from({ length: n }, (_, i) => ({ chart, track_id: c * 10 + i + 1, position: i + 1, peak: i + 1, first_seen: day(i) }))), ar_tracks: () => Array.from({ length: Math.max(30, DB.charts.length * 10) }, (_, i) => track(i)), ar_reviews: () => F.sets ? REV() : [], ar_prefs: () => [], ar_pc: () => PC() };
  function Q(table) {
    const f = []; let one = 0, row = null, r0 = null, how = "";
    const run = async () => {
      await new Promise(r => setTimeout(r, F.slow || 5));
      if (F.down) return { data: null, error: { message: "Failed to fetch" } };
      if (F.noTable && /^tc_set/.test(table)) return { data: null, error: { code: "PGRST205", message: "no table" } };
      if (row && /^ar_/.test(table)) { const L = T[table](), K = table === "ar_subs" ? "chart" : "track_id"; if (how === "delete") L.filter(x => f.every(g => g(x))).forEach(x => L.splice(L.indexOf(x), 1)); else if (how === "update") L.filter(x => f.every(g => g(x))).forEach(x => Object.assign(x, row)); else { const o = table === "ar_pc" ? L[0] : L.find(x => x[K] === row[K]); if (o) Object.assign(o, row); else L.push(Object.assign({}, row)); } keep(); return { data: null, error: null }; }
      if (row) {
        if (table === "tc_set_edits") { if (DB.edits.some(e => e.client_id === row.client_id)) return { data: null, error: { code: "23505", message: "duplicate" } };
          const e = Object.assign({ id: DB.nextId++, user_id: ME, synced_at: null, result: null, t: Date.now() }, row); DB.edits.push(e); keep(); if (F.lose) { F.lose--; return { data: null, error: { message: "Failed to fetch" } }; } return { data: Object.assign({}, e), error: null }; }
        const e = Object.assign({ id: DB.nextId++, user_id: ME, synced_at: null, kind: "rate" }, row); DB.ratings.push(e); keep(); return { data: e, error: null };
      }
      let d = (T[table] || (() => []))().filter(x => f.every(g => g(x))); if (r0) d = d.slice(r0[0], r0[1] + 1); d = JSON.parse(JSON.stringify(d));
      return one ? { data: d[0] || null, error: d[0] || one === 2 ? null : { code: "PGRST116", message: "no rows" } } : { data: d, error: null };
    };
    const q = { select: () => q, order: () => q, range: (a, b) => (r0 = [a, b], q), neq: (k, v) => (f.push(x => x[k] !== v), q), eq: (k, v) => (f.push(x => String(x[k]) === String(v)), q), is: (k, v) => (f.push(x => (x[k] == null ? null : x[k]) === v), q), in: (k, v) => (f.push(x => v.includes(x[k])), q),
      insert: r => (row = r, q), upsert: r => (row = r, q), update: r => (how = "update", row = r, q), delete: () => (how = "delete", row = {}, q), single: () => (one = 1, q), maybeSingle: () => (one = 2, q), then: (a, b) => run().then(a, b) };
    return q;
  }
  function wavefile(n) { const s = DB.songs[n - 1], b = []; for (let i = 0; i < 320; i++) { const x = secs(1).findIndex(k => i / 320 < k.t1), a = [.35, .6, .3, 1, .3, .95, .4][x] * (.78 + .22 * Math.abs(Math.sin(i * (n + 3) * .7))); b.push(a * 200, a * 150, a * 90); } return JSON.stringify({ data: btoa(String.fromCharCode(...b)) }); }
  function beat(path) {                        // 6 seconds of a soft made-up beat, so Review has something to play
    const r = 8000, n = r * (window.__BEAT || 6), h = [...path].reduce((t, c) => t + c.charCodeAt(), 0) % 7, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, s) => [...s].forEach((c, i) => { b[o + i] = c.charCodeAt(); });
    w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, r, true); v.setUint32(28, r, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, "data"); v.setUint32(40, n, true);
    for (let i = 0; i < n; i++) { const t = i / r, k = t % .47, c = 110 * 2 ** (h / 12); b[44 + i] = 128 + 40 * Math.exp(-k * 14) * Math.sin(6.283 * (52 * k + 5 * (1 - Math.exp(-k * 30)))) + 9 * (1 - Math.exp(-k * 9)) * (Math.sin(6.283 * c * t) + Math.sin(6.283 * c * 1.5 * t)); }
    return URL.createObjectURL(new Blob([b], { type: "audio/wav" }));
  }
  // a real mix of two songs (offline_test.js): their names, lengths and sizes, and the mix as the PC publishes it
  if (F.live) { [1, 2].forEach((id, i) => { const s = DB.songs[id - 1], k = "ab"[i]; s.duration = F.live.duration[k]; s.file = F.live.files[k]; s.size = F.live.size[k]; }); const o = DB.options.find(x => x.id === "1-2-1"); o.preview_path = null; o.data.live = F.live.live; }
  // songs with real sound and the mixes between them (offline_test.js full): { songs: { id: { file, size, duration } }, live: { option id: live } }
  if (F.full) { DB.songs.forEach(s => Object.assign(s, F.full.songs[s.id])); DB.options.forEach(o => { if (F.full.live[o.id]) { o.preview_path = null; o.data.live = F.full.live[o.id]; } }); }
  try { localStorage.setItem("sb-demo-auth-token", JSON.stringify({ user: { id: ME } })); if (!F.session) localStorage.removeItem("sb-demo-auth-token"); } catch (e) {}
  window.supabase = { createClient: () => ({
    auth: { getSession: async () => ({ data: { session: F.session ? { user: { id: ME } } : null } }) }, from: Q,
    channel() { const c = { on: () => c, subscribe: () => c }; return c; }, removeChannel() {},
    rpc: async name => (F.slow && await new Promise(r => setTimeout(r, F.slow)), F.down) ? { data: null, error: { message: "Failed to fetch" } } : { data: name === "is_admin" ? F.admin : name === "ar_me" ? { allowed: true, admin: F.admin, invited: true, max_charts: 10 } : null, error: null },
    storage: { from: () => ({ download: async p => ({ data: new Blob([wavefile(+/\d+/.exec(p)[0])]), error: null }), createSignedUrls: async ps => ({ data: ps.map(path => ({ path, signedUrl: beat(path) })), error: null }) }) },
  }) };
  window.DEMO = { F, get DB() { return DB; }, keep, approve(pair, id) { const o = DB.options.find(x => id ? x.id === id : x.pair_code === pair); if (o) o.rating = 5; else { const c = pair.split("2"), a = DB.songs.find(s => s.code === c[0]).id, b = DB.songs.find(s => s.code === c[1]).id; DB.options.push({ id: `${a}-${b}-1`, pair_code: pair, a, b, score: 90, rating: 5, preview_path: `p/${a}-${b}-1.mp3`, data: { pv: { mix: "layer" } } }); } keep(); } };
})();
