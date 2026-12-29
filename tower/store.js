/* Tower Control on the phone: the data layer for tower/index.html (Bill, 24 Dec 2026).
   The PC is the authority for sets (Tower Control repo, docs/contracts/phone-sets.md). It publishes each set to tc_sets;
   this shows the published set with this phone's own unhandled edits on top, keeps every edit in this browser's storage
   until the PC has answered it, and sends it to tc_set_edits. Only the owner's account can read or write these tables:
   the database checks that, not this page. What fits, lengths, places and plans are worked out on the PC, never here. */
(function () {
  "use strict";
  const sb = window.AR && AR.sb, OB = "tc-set-outbox";
  const D = { me: null, ready: false, sets: new Map(), shared: null, noTable: false, songs: {}, playlists: [], five: new Map(), synced: 0, offline: false, old: false, early: false, waves: {}, plan: null, lib: [], ref: new Map(), file: new Map() };
  const ls = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const clone = x => JSON.parse(JSON.stringify(x));
  const uuid = () => crypto.randomUUID ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
  const hex = n => uuid().replace(/-/g, "").slice(0, n);
  let onChange = () => {}, onRefused = () => {};

  /* ---------- edits: on the phone first, then sent in order until the database has them ---------- */
  let OUT = [];
  const readOut = () => { const a = ls.get(OB, []); return Array.isArray(a) ? a.filter(e => e && e.cid && e.set) : []; };
  const gone = new Set();
  function saveOut() {                       // another tab may have added edits since: keep them
    for (const e of readOut()) if (!gone.has(e.cid) && !OUT.some(x => x.cid === e.cid)) OUT.push(e);
    OUT.sort((a, b) => a.at - b.at);
    ls.set(OB, OUT);
  }
  const mine = () => OUT.filter(e => D.me && e.uid === D.me);
  const drop = e => { gone.add(e.cid); OUT = OUT.filter(x => x.cid !== e.cid); saveOut(); };
  function add(set, kind, payload, snap) {
    const last = OUT.length ? OUT[OUT.length - 1].at : 0;
    const e = { cid: uuid(), uid: D.me, set, kind, payload, at: Math.max(Date.now(), last + 1), id: null };
    if (snap) e.snap = snap;                 // Undo: what the set looked like before, for display until the PC answers
    OUT.push(e); saveOut(); send(); onChange();
    clearTimeout(polling); polling = setTimeout(poll, 2500);
    return e;
  }
  let busy = false, tries = 0, timer = 0;
  async function send() {
    if (busy || !D.me) return;
    busy = true;
    try {
      // your own mixes and spots first (a rating may be of one), then ratings (a set may lean on one), then the sets
      for (const e of mine().filter(x => !x.id && x.set === "_shared")) await sendEdit(e);
      await sendRatings();
      for (const e of mine().filter(x => !x.id)) await sendEdit(e);
      tries = 0; D.offline = false;
    } catch (x) {                            // no connection: the rest wait behind it, in order
      D.offline = true; clearTimeout(timer); timer = setTimeout(send, Math.min(60e3, 2000 * 2 ** Math.min(5, tries++)));
    } finally { busy = false; }
    onChange();
  }
  async function sendEdit(e) {
    const cols = "id,client_id,synced_at,result";
    let { data, error } = await sb.from("tc_set_edits").insert({ client_id: e.cid, set_id: e.set, kind: e.kind, payload: e.payload }).select(cols).single();
    if (error && error.code === "23505") ({ data, error } = await sb.from("tc_set_edits").select(cols).eq("client_id", e.cid).maybeSingle());   // it got through before, only the answer was lost
    if (error || !data) {
      if (error && /^(22|23|42)/.test(error.code || "")) { drop(e); onRefused("That change couldn't be saved. Nothing was changed."); return; }
      throw new Error((error || {}).message || "not sent");
    }
    e.id = data.id; saveOut();
  }
  /* Ratings Research could not send yet go first: an edit may lean on the mix you just approved. Same rules as
     research-next.html (its outbox, its ids): the id makes a repeat harmless. */
  async function sendRatings() {
    const box = ls.get("tcr-outbox", []);
    if (!Array.isArray(box)) return;
    for (const e of box.filter(x => x && x.cid && x.row && x.uid === D.me && !x.err)) {
      const { error } = await sb.from("tc_ratings").insert(Object.assign({}, e.row, { client_id: e.cid })).select("id").single();
      if (error && error.code !== "23505") { if (/^(22|23|42|PG)/.test(error.code || "")) continue; throw new Error(error.message); }
      ls.set("tcr-outbox", ls.get("tcr-outbox", []).filter(x => x.cid !== e.cid));
    }
  }

  /* ---------- loading ---------- */
  async function all(q) {
    const out = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await q().range(from, from + 999);
      if (error) throw Object.assign(new Error(error.message), { code: error.code });
      out.push(...(data || []));
      if (!data || data.length < 1000) return out;
    }
  }
  async function boot() {
    if (!sb) return "error";
    const { data: { session }, error: lost } = await sb.auth.getSession();
    if (!session && lost && signedIn()) return "error";          // still signed in, only no signal to renew it
    if (!session) { TCKeep.drop("snap"); return "signin"; }
    const { data: admin, error } = await sb.rpc("is_admin");
    if (error) return "error";
    if (admin !== true) return "invite";
    D.me = session.user.id; OUT = readOut();
    return "ok";
  }
  /* What this page showed last, kept on the phone: it opens from this when there is no signal (Bill, 26 Dec 2026). Only for the
     account that is still signed in here; signing out drops it. */
  const signedIn = () => { try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^sb-.+-auth-token$/.test(k)) return (JSON.parse(localStorage.getItem(k)).user || {}).id || null; } } catch (e) {} return null; };
  let snapT = 0;
  const snap = () => { clearTimeout(snapT); snapT = setTimeout(() => { if (D.me && !D.old && !D.early) TCKeep.put("snap", { uid: D.me, at: Date.now(), sets: [...D.sets], shared: D.shared, songs: D.songs, playlists: D.playlists, five: [...D.five], synced: D.synced }).catch(() => {}); }, 800); };
  // soon: only until the database answers, which it is expected to do in a moment; ready(s) says whether this copy will do
  async function recall(soon) {
    const s = await TCKeep.get("snap"), u = signedIn(); if (D.ready && !D.early) return true;      // the database answered after all
    if (!s || !u || s.uid !== u || (soon && !soon(s))) return false;
    Object.assign(D, { me: u, sets: new Map(s.sets), shared: s.shared, songs: s.songs, playlists: s.playlists, five: new Map(s.five), synced: s.synced, ready: true, offline: !soon, old: soon ? 0 : s.at, early: soon ? s.at : false }); OUT = readOut();
    loadLib((D.shared || {}).library); return true;
  }
  let setsAt = 0;
  async function loadSets(only) {              // only: just these sets, the ones a change of yours waits on
    try {
      const rows = await all(() => only ? sb.from("tc_sets").select("id,value").in("id", only).order("id") : sb.from("tc_sets").select("id,value").neq("id", "_library").neq("id", "_model").order("id"));
      D.noTable = false; if (only) only.forEach(i => { if (i !== "_shared") D.sets.delete(i); }); else { D.sets = new Map(); D.shared = null; setsAt = Date.now(); }
      for (const r of rows) if (r.id === "_shared") D.shared = r.value; else D.sets.set(r.id, r.value);
      loadLib((D.shared || {}).library); snap();
    } catch (e) { if (/^(42P01|PGRST205)$/.test(e.code || "")) D.noTable = true; else throw e; }
  }
  /* every song on your PC, to tell which file is which song: long, so it is kept here and fetched only when it changed */
  const LK = "tower-library"; let libAt = null;
  const kept = f => new Promise((ok, no) => { const r = indexedDB.open(LK, 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onerror = () => no(r.error); r.onsuccess = () => { const q = f(r.result.transaction("kv", "readwrite").objectStore("kv")); q.onsuccess = () => { r.result.close(); ok(q.result); }; q.onerror = () => no(q.error); }; });
  function useLib(rows) {
    D.lib = rows.map(([ref, track, file, size, title, artist, duration_s, bpm, cam, state]) => ({ ref, track, file, size, title: title || file, artist, duration_s: duration_s || 0, bpm, cam, state, analysed: state === "done", measured: state === "measured" }));
    D.ref = new Map(D.lib.map(x => [x.ref, x])); D.file = new Map(); D.lib.forEach(x => { if (x.file) { const k = TCMusic.fold(x.file); (D.file.get(k) || D.file.set(k, []).get(k)).push(x); } }); onChange();
  }
  async function loadLib(at) {
    if (!at || at === libAt) return; const was = libAt; libAt = at;
    try {
      const k = await kept(s => s.get(D.me)).catch(() => null); if (k && !was) useLib(k.songs); if (k && k.at === at) return;
      const { data, error } = await sb.from("tc_sets").select("value").eq("id", "_library").maybeSingle(); if (error || !data) throw new Error();
      useLib(data.value.songs); kept(s => s.put({ at, songs: data.value.songs }, D.me)).catch(() => {});
    } catch (e) { libAt = was; }
  }
  // the song on your PC that this file is; the size decides between two files with one name
  // a name that is there more than once, and no size to tell by: every song it could be
  const songsOfFile = f => { const L = D.file.get(TCMusic.fold(f.name)) || []; return f.size ? L.filter(x => x.size === f.size).slice(0, 1).concat(L).slice(0, 1) : L; };
  const songOfFile = f => { const L = D.file.get(TCMusic.fold(f.name)) || []; return L.length > 1 && f.size ? L.find(x => x.size === f.size) || L[0] : L[0] || null; };
  const rowOf = x => D.ref.get(x.ref) || (x.track && D.ref.get("t:" + x.track)) || null, fileOf = x => { const y = rowOf(x); return y ? TCMusic.find(y.file, false, y.size) : null; };
  // the songs behind every mix in Research, for keeping them all on this phone
  async function researchSongs() { const t = new Set(); (await all(() => sb.from("tc_options").select("id,a,b").order("id"))).forEach(o => { t.add(o.a); t.add(o.b); }); return [...t].map(id => D.ref.get("t:" + id)).filter(Boolean); }
  async function partUrl(path) { const { data, error } = await sb.storage.from("tc-parts").createSignedUrl(path, 3600); if (error || !data) throw new Error("no link"); return data.signedUrl; }
  async function loadMixes() {               // what is approved: only a 5 is an approval
    const [fives, rated] = await Promise.all([
      all(() => sb.from("tc_options").select("id,pair_code,a,b,score,rating,preview_path,data").eq("rating", 5).order("id")),
      all(() => sb.from("tc_ratings").select("id,option_id,user_id,kind,rating,synced_at").is("synced_at", null).order("id"))]);
    const box = ls.get("tcr-outbox", []), fresh = rated.filter(r => r.user_id === D.me).concat((Array.isArray(box) ? box : []).filter(e => e && e.row && e.uid === D.me).map(e => e.row));
    const last = {}; fresh.forEach(r => { if (r.kind === "rate" || r.kind === "clear") last[r.option_id] = r.kind === "rate" ? r.rating : null; });
    const ids = Object.keys(last).filter(k => last[k] === 5 && !fives.some(o => o.id === k)), more = [];
    for (const id of ids) { const { data } = await sb.from("tc_options").select("id,pair_code,a,b,score,rating,preview_path,data").eq("id", id).maybeSingle(); if (data) more.push(data); }
    D.five = new Map();
    fives.filter(o => !(o.id in last) || last[o.id] === 5).concat(more).forEach(o => { const k = o.a + ">" + o.b; (D.five.get(k) || D.five.set(k, []).get(k)).push(o); });
    D.five.forEach(l => l.sort((x, y) => y.score - x.score));
  }
  async function load() {
    const [songs, pls, meta] = await Promise.all([all(() => sb.from("tc_songs").select("*").order("id")), all(() => sb.from("tc_playlists").select("*").order("sort")),
      sb.from("tc_meta").select("key,value").eq("key", "sync").maybeSingle(), loadSets(), loadMixes()]);
    D.songs = Object.fromEntries(songs.map(s => [s.id, s])); D.playlists = pls;
    D.synced = ((meta.data || {}).value || {}).at || 0;
    D.ready = true; D.old = D.offline = D.early = false; snap();
    await settle();
  }
  // which of this phone's edits has the PC answered?
  async function settle() {
    for (const e of mine().filter(x => x.id && !x.done)) {
      const { data, error } = await sb.from("tc_set_edits").select("id,synced_at,result").eq("id", e.id).maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) { drop(e); continue; }      // removed on the other side
      if (!data.synced_at) break;            // in order: the later ones wait too
      const r = data.result || {}, okd = r.outcome === "applied";
      if (e.kind === "plan") { drop(e); if (D.plan && D.plan.cid === e.cid) D.plan.done(okd ? r.plan : null, r.error); continue; }
      if (!okd) { drop(e); onRefused(r.error || "Your PC couldn't make that change. Nothing was changed."); continue; }
      e.done = 1; saveOut();                 // applied: shown on top until the published set includes it
    }
    for (const e of mine().filter(x => x.done && isDel(x) && !D.sets.has(x.set))) mine().filter(x => x.set === e.set).forEach(drop);      // a deleted set: nothing of it is left to show
    for (const e of mine().filter(x => x.done)) { const v = e.set === "_shared" ? D.shared : D.sets.get(e.set); if (v && (v.seen || 0) >= e.id) drop(e); }
    takeUses();
  }
  /* what you chose with "Use in set" in the Transition Editor (tower/editor.js leaves it in tc-use): the set plays it as soon as that
     transition is approved on your PC. And a transition you took out of a set stays out, also when your PC filled the spot again. */
  const putBack = new Set();                 // once per visit for each, so a PC that says no is never asked again and again
  function takeUses() {
    const change = (id, op) => { const d = show(id), was = d.dirty; add(id, "edit", { ops: [op] }); if (!was) add(id, "save", {}); }, spot = (d, a, b) => d && d.joins.find((j, i) => d.items[i].track === a && d.items[i + 1].track === b);
    const left = (Array.isArray(ls.get("tc-use", [])) ? ls.get("tc-use", []) : []).filter(u => {
      if (!u || Date.now() - u.at > 7 * 864e5) return false;
      const d = show(u.set), j = spot(d, u.a, u.b); if (!d) return !D.sets.size; if (!j) return false;
      const m = (D.five.get(u.a + ">" + u.b) || []).find(o => { const v = (o.data || {}).variant; return u.id ? o.id === u.id : v && v.base === u.way ? !(u.had || []).includes(o.id) && (v.mix || "tower") === u.style : o.id === u.way && u.style === "tower" && (!u.as || u.as === "tower"); });
      if (!m) return true;
      if (T.unskip) T.unskip(u.set, u.a, u.b, m.id); if (j.mix_id !== m.id) change(u.set, { op: "select_mix", join: j.key, mix_id: m.id }); return false; });
    ls.set("tc-use", left);
    if (T.skips) for (const [id, a, b, x] of T.skips()) { const d = show(id), j = d && !d.waiting && spot(d, a, b); if (!j || !j.mix_id || !x.includes(j.mix_id) || putBack.has(id + j.key + j.mix_id)) continue; putBack.add(id + j.key + j.mix_id);
      const o = (D.five.get(a + ">" + b) || []).find(y => !x.includes(y.id)); change(id, o ? { op: "select_mix", join: j.key, mix_id: o.id } : { op: "clear_mix", join: j.key }); }
  }
  // has your PC sent anything since this phone last read it all? One small question; unsure counts as yes
  async function synced() { try { const { data, error } = await sb.from("tc_meta").select("key,value").eq("key", "sync").maybeSingle(); return !!error || (((data || {}).value || {}).at || 0) !== D.synced; } catch (e) { return true; } }
  let polling = 0;
  async function poll(full) {
    clearTimeout(polling);
    if (navigator.onLine === false) { if (!D.offline) { D.offline = true; onChange(); } }
    else if (!document.hidden && D.me && !D.early) {      // early: the first answer is still on its way
      try {
        if (mine().some(e => !e.id)) await send();
        if (full && !D.old && D.ready) full = await synced();      // back at the front: everything again only if your PC has sent since
        if (full || D.old) await load(); else { const w = [...new Set(mine().map(e => e.set))]; await loadSets(w.length && Date.now() - setsAt < 30000 ? w : null); await settle(); }      // while a change waits (every 3 s): only its set; all of them every 30 s as always
        D.offline = false;
      } catch (e) { D.offline = true; }
      onChange();
    }
    clearTimeout(polling); polling = setTimeout(poll, mine().length ? 3000 : 30000);
  }

  /* ---------- the set as shown ---------- */
  const est = (doc, by) => { doc.duration_s = Math.max(0, (doc.duration_s || 0) + by); doc.duration_confirmed = false; };
  const approved = (a, b) => (a && b && D.five.get(a.track + ">" + b.track)) || [];
  const isOpen = j => j.readiness ? j.readiness === "blocked" : j.status !== "ok";
  function rejoin(doc) {                     // after a change of order: mixes between songs that stay neighbours are kept
    const old = Object.fromEntries((doc.joins || []).map(j => [j.key, j]));
    doc.joins = doc.items.slice(1).map((b, i) => { const a = doc.items[i], key = a.occ + ">" + b.occ;
      return old[key] || { key, from: a.occ, to: b.occ, status: "missing", readiness: "blocked", mix_id: null, style: null, fix: null, local: 1 }; });
  }
  function useMix(j, o) { Object.assign(j, { mix_id: o.id, style: null, status: "ok", readiness: "ready", fix: null, local: 1 }); }
  function autoSelect(doc) { doc.joins.forEach((j, i) => { if (j.status !== "missing") return; const [a, b] = [doc.items[i], doc.items[i + 1]], no = T.skipped ? T.skipped(doc.id, a.track, b.track) : [], o = approved(a, b).find(x => !no.includes(x.id)); if (o) useMix(j, o); }); }
  const take = (list, occ) => { const i = list.findIndex(x => x.occ === occ); return i < 0 ? null : list.splice(i, 1)[0]; };
  const songOf = ref => {
    const s = ((D.shared || {}).arrivals || []).find(x => x.ref === ref); if (s) return clone(s);
    const l = D.ref.get(ref); if (l) return { ref, track: l.track, title: l.title, artist: l.artist, duration_s: l.duration_s, bpm: l.bpm, cam: l.cam, analysed: l.analysed, measured: l.measured };
    const t = /^t:(\d+)$/.exec(ref), q = t && D.songs[t[1]];
    return q ? { ref, track: q.id, title: q.title, artist: q.artist, duration_s: q.duration, bpm: q.bpm, cam: q.cam, analysed: true } : { ref, track: null, title: "Song", artist: "", duration_s: 0 };
  };
  /* how much shorter a set is because its songs overlap: at each approved transition the first song stops early and the next one is under way
     already. Only for transitions this phone has the times of; your PC sends the exact length */
  function saved(d) { const by = {}; D.five.forEach(l => l.forEach(o => { by[o.id] = o; })); return d.joins.reduce((t, j, i) => { const o = !T.isOpen(j) && by[j.mix_id], q = o && ((o.data || {}).live || {}).def, a = d.items[i]; return q && q.a && q.b && a ? t + Math.max(0, (a.duration_s || 0) - (q.a.claim_from_s || a.duration_s || 0)) + Math.max(0, q.b.entry_s || 0) : t; }, 0); }
  const OPS = {
    rename(d, o) { d.name = o.name; },
    add_standby(d, o) { d.standby.push(Object.assign(songOf(o.ref), { occ: o.key })); },
    remove_standby(d, o) { take(d.standby, o.occ); },
    insert_item(d, o) { const s = take(d.standby, o.occ); if (s) { d.items.splice(o.index == null ? d.items.length : o.index, 0, s); est(d, s.duration_s || 0); rejoin(d); } },
    move_item(d, o) { const s = take(d.items, o.occ); if (s) { d.items.splice(o.index, 0, s); d.duration_confirmed = false; rejoin(d); } },
    remove_item(d, o) { const s = take(d.items, o.occ); if (s) { d.standby.push(s); est(d, -(s.duration_s || 0)); rejoin(d); } },
    set_order(d, o) { order(d, o.order); },
    select_mix(d, o) { const j = d.joins.find(x => x.key === o.join), all = [...D.five.values()].flat(), m = all.find(x => x.id === o.mix_id); if (j && m) useMix(j, m); },
    clear_mix(d, o) { const j = d.joins.find(x => x.key === o.join); if (j) Object.assign(j, { mix_id: null, style: null, status: "missing", readiness: "blocked", fix: null, local: 1 }); },
    auto_select(d) { autoSelect(d); },
    place_added(d, o) { o.occs.forEach(k => { const x = d.standby.find(y => y.occ === ((d.keys || {})[k] || k)); if (x) x.placing = 1; }); },      // your PC finds the place
    plot(d, o) { if (o.standby) { const s = d.standby.filter(x => x.analysed !== false); s.forEach(x => { take(d.standby, x.occ); d.items.push(x); est(d, x.duration_s || 0); }); rejoin(d); autoSelect(d); } },
  };
  function order(d, list) {
    const pool = d.items.concat(d.standby), before = d.items;
    d.items = list.map(k => pool.find(x => x.occ === k)).filter(Boolean);
    d.standby = pool.filter(x => !d.items.includes(x));
    est(d, d.items.reduce((t, x) => t + (x.duration_s || 0), 0) - before.reduce((t, x) => t + (x.duration_s || 0), 0));
    rejoin(d);
  }
  function apply(d, e) {
    const p = e.payload || {};
    const was = saved(d);
    if (e.kind === "edit") { const nm = d.keys || {}; for (const o of p.ops) if (OPS[o.op]) OPS[o.op](d, Object.assign({}, o, nm[o.occ] ? { occ: nm[o.occ] } : {})); d.dirty = true; }
    else if (e.kind === "undo") { if (e.snap) Object.assign(d, clone(e.snap)); }
    else if (e.kind === "save") d.dirty = false;
    else if (e.kind === "use_plan") {
      const n = Number(e.at).toString(36); (p.songs || []).forEach((ref, i) => d.standby.push(Object.assign(songOf(ref), { occ: `n${i}.${n}` })));
      order(d, p.order.map(k => /^n\d+$/.test(k) ? `${k}.${n}` : k)); autoSelect(d); d.dirty = true;
    }
    if (e.kind === "edit" || e.kind === "use_plan") d.duration_s = Math.max(0, (d.duration_s || 0) + was - saved(d));
  }
  function fresh(e) {                        // a set just made here, before the PC has published it
    const p = e.payload, now = e.at / 1000;
    let d = { name: p.name, template: p.template || null, items: [], standby: [], joins: [], duration_s: 0, duration_confirmed: false };
    const src = p.copy_from && show(p.copy_from);
    if (src) {
      d = Object.assign(clone(src), { name: p.name }); delete d.id;
      for (const [ref, occ] of Object.entries(p.swap || {})) { const i = d.items.findIndex(x => x.occ === occ); if (i >= 0) { est(d, -(d.items[i].duration_s || 0)); d.items[i] = Object.assign(songOf(ref), { occ: "s" + i }); est(d, d.items[i].duration_s || 0); } }
      rejoin(d); autoSelect(d);
    }
    if (p.duration_s) d.target = { duration_s: p.duration_s, tolerance_s: p.tolerance_s || 0 };
    (p.songs || []).forEach((ref, i) => d.standby.push(Object.assign(songOf(ref), { occ: "o" + (i + 1) })));
    return Object.assign(d, { created_at: now, saved_at: now, updated_at: now, dirty: false, seen: 0, places: {}, making: true });
  }
  const isDel = e => e.kind === "edit" && e.payload.ops.some(o => o.op === "delete_set");
  function show(id) {
    const v = D.sets.get(id), es = mine().filter(e => e.set === id && e.kind !== "plan"); if (es.some(isDel)) return null;
    let d = v ? Object.assign(clone(v), { id }) : null, n = 0;
    if (d && d.unreadable) return Object.assign(d, { items: [], standby: [], joins: [] });
    for (const e of es) {
      if (e.kind === "create") { if (!d) { d = Object.assign(fresh(e), { id }); n++; } continue; }
      if (!d || (e.id && e.id <= (d.seen || 0))) continue;
      apply(d, e); d.updated_at = Math.max(d.updated_at || 0, e.at / 1000); n++;
    }
    if (d) d.waiting = n;                    // changes the PC has not confirmed yet
    return d;
  }
  const list = () => [...new Set([...D.sets.keys(), ...mine().filter(e => e.kind === "create").map(e => e.set)])].map(show).filter(Boolean)
    .sort((a, b) => (b.updated_at || b.saved_at || 0) - (a.updated_at || a.saved_at || 0));

  /* ---------- the types of set: the PC's list with this phone's own changes on top ---------- */
  function types() {
    const L = ((D.shared || {}).templates || []).slice();
    for (const e of mine().filter(x => x.set === "_shared" && x.kind === "edit" && !(x.id && x.id <= ((D.shared || {}).seen || 0)))) for (const o of e.payload.ops) {
      if (o.op !== "save_type" && o.op !== "delete_type") continue;         // your own mixes and spots: tower/mixes.js
      const i = L.findIndex(t => t.id === o.id), t = { id: o.id, name: o.name, note: "Your own", own: true, knots: o.points, points: o.points };
      if (o.op === "delete_type") { if (i >= 0) L.splice(i, 1); } else if (i >= 0) L[i] = t; else L.push(t);
    }
    return L;
  }

  /* ---------- what the pages ask for ---------- */
  const HIST = {};                           // set id -> what it looked like before each change made on this screen, for Undo
  const pic = d => { const { name, items, standby, joins, duration_s, duration_confirmed, dirty } = d; return clone({ name, items, standby, joins, duration_s, duration_confirmed, dirty }); };
  function edit(id, kind, payload) { const d = show(id); if (!d) return; (HIST[id] ||= []).push(pic(d)); return add(id, kind, payload); }
  // your PC gives each new spot the best approved transition. With one taken out of this set in play, the phone names each pick instead
  function reorder(id, ops) {
    const d = show(id), sk = d && T.skipped && d.items.concat(d.standby).some((a, i, L) => L.some(b => T.skipped(id, a.track, b.track).length));
    if (!sk) return { ops: ops.concat({ op: "auto_select", keep_user: true }) };
    ops.forEach(o => { if (OPS[o.op]) OPS[o.op](d, Object.assign({}, o, (d.keys || {})[o.occ] ? { occ: d.keys[o.occ] } : {})); }); const open = d.joins.filter(j => j.status === "missing").map(j => j.key); autoSelect(d);
    return { ops: ops.concat(d.joins.filter(j => open.includes(j.key) && j.mix_id).map(j => ({ op: "select_mix", join: j.key, mix_id: j.mix_id }))) };
  }
  const FINE = {};
  function heights(txt, m) {                 // a waveform file as m heights, the highest 1
    const bin = atob(JSON.parse(txt).data), n = Math.floor(bin.length / 3), v = [];
    for (let k = 0; k < m; k++) { let t = 0, c = 0; for (let f = Math.floor(k * n / m); f < Math.floor((k + 1) * n / m); f++) { t += bin.charCodeAt(f * 3) + bin.charCodeAt(f * 3 + 1) + bin.charCodeAt(f * 3 + 2); c++; } v.push(c ? t / c : 0); }
    const top = Math.max(1, ...v); return v.map(x => x / top);
  }
  const T = {
    D, ls, sb, boot, recall, rowOf, researchSongs, partUrl, load, poll, show, list, approved, isOpen, songOf, songOfFile, songsOfFile, fileOf, order, rejoin, autoSelect,
    on(change, refused) { onChange = change; onRefused = refused; },
    pending: () => mine().length,
    away: () => !D.synced || Date.now() / 1000 - Math.max(D.synced, (D.shared || {}).at || 0) > 600,      // the PC reports every 3 minutes: three missed in a row
    ops: (id, ops) => edit(id, "edit", { ops }), move: (id, ops) => edit(id, "edit", reorder(id, ops)),
    usePlan: (id, songs, ord) => edit(id, "use_plan", { songs, order: ord }),
    canUndo: d => !!((HIST[d.id] || []).length || d.can_undo),
    undo(id) { const snap = (HIST[id] || []).pop(); return add(id, "undo", {}, snap); },
    save: id => add(id, "save", {}), remove: id => add(id, "edit", { ops: [{ op: "delete_set" }] }), types,
    saveType(id, name, points) { id ||= "own_" + hex(8); add("_shared", "edit", { ops: [{ op: "save_type", id, name, points: points.map(p => [+p[0].toFixed(4), +p[1].toFixed(2)]) }] }); return id; },
    dropType: id => add("_shared", "edit", { ops: [{ op: "delete_type", id }] }),
    create(p) { const id = "set_" + hex(12); add(id, "create", p); return id; },
    key: () => "p" + hex(8),
    plan(id, p, done) { const e = add(id, "plan", p); D.plan = { cid: e.cid, done(r, err) { D.plan = null; done(r, err); } }; },
    stopPlan() { D.plan = null; },
    /* a song's waveform as 64 heights (0 to 9) and its sections: the small file the PC already sends for Research */
    wave(tid) {
      const s = D.songs[tid]; if (!s || !s.wave_path) return null;
      const w = D.waves[tid]; if (w) return w === 1 ? null : w;
      D.waves[tid] = 1;
      const kept = ls.get("tc-w", {})[tid]; if (kept && kept.p === s.wave_path && kept.u === s.updated_at) return (D.waves[tid] = kept.e);
      sb.storage.from("tc-previews").download(s.wave_path).then(({ data, error }) => { if (error) throw error; return data.text(); }).then(txt => {
        const e = heights(txt, 64).map(x => Math.round(x * 9)).join("");
        D.waves[tid] = e; const m = ls.get("tc-w", {}); m[tid] = { p: s.wave_path, u: s.updated_at, e }; ls.set("tc-w", m);
        clearTimeout(T.wt); T.wt = setTimeout(onChange, 120);
      }).catch(() => {});
      return null;
    },
    // the same file in 160 heights (0 to 1), for the wide waveform of the song that plays; not kept, only one is on screen
    fine(tid) {
      const s = D.songs[tid]; if (!s || !s.wave_path) return null;
      const w = FINE[tid]; if (w && w.p === s.wave_path && w.u === s.updated_at) return w.v;
      const mine = FINE[tid] = { p: s.wave_path, u: s.updated_at, v: null };
      sb.storage.from("tc-previews").download(s.wave_path).then(({ data, error }) => { if (error) throw error; return data.text(); }).then(txt => { mine.v = heights(txt, 160); onChange(); }).catch(() => { if (FINE[tid] === mine) setTimeout(() => { delete FINE[tid]; }, 15000); });
      return null;
    },
    async urls(paths) { const { data, error } = await sb.storage.from("tc-previews").createSignedUrls(paths, 3600); if (error) throw new Error(error.message); return Object.fromEntries((data || []).map(x => [x.path, x.signedUrl])); },
  };
  window.TC = T;
})();
