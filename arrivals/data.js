/* Arrivals beta: the data layer for arrivals/index.html and arrivals/audition.html.
   Everything comes from Festival Radar's Supabase project, signed in with the member's Festival Radar account.
   Shared chart data (ar_charts, ar_tracks, ar_entries) is sent by Tower Control on Bill's PC and is read only here.
   The member's own follows, picks, history and preferences (ar_subs, ar_reviews, ar_review_log, ar_prefs) are theirs
   alone: row level security checks every request (supabase/migrations/20261206000000_arrivals_beta.sql), so hiding
   a button is never what protects anything.
   AR.api(path, body) answers the same few routes the PC's Audition page calls (/api/tower/arrivals/review,
   /api/settings, /api/tower/arrivals/settings), so that page runs here almost unchanged. */
(function () {
  const SB_URL = "https://jgxxrmvhjnwpzlxmmgvs.supabase.co";
  const SB_KEY = "sb_publishable_ssrd2j825Mi3CJVEMxBvwA_eq4OHvkY";   // the same public key as index.html
  const sb = window.supabase ? window.supabase.createClient(SB_URL, SB_KEY,
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }) : null;

  // Audition & Playback and Review settings members can change (keys and choices as in Tower Control's Arrivals Settings)
  const I = (key, label, kind, def, hint, choices, device) => ({ key, label, kind, default: def, hint: hint || "", choices: choices || [], device: !!device });
  const SCHEMA = [
    I("aud_clip", "Clip playback", "choice", "full", "Also the FULL / TOUR / 30s / 60s button on the Audition screen. Tour plays the opening, then a few seconds around each section change (a track without sections plays in full).",
      [["full", "Whole preview"], ["tour", "Tour"], ["30", "30 s"], ["60", "60 s"]]),
    I("aud_start", "Clip start", "choice", "0", "", [["0", "Start of preview"], ["15", "Skip 15 s"]]),
    I("aud_loop", "Loop each track until I decide", "bool", false, "At the end of the clip it plays again. Used when Autoplay is off. The AUTO / LOOP / OFF button on the Audition screen sets both."),
    I("aud_autoplay", "Autoplay next track", "bool", true, "At the end of the clip the next track plays. The AUTO / LOOP / OFF button on the Audition screen sets both."),
    // set by the sort on the To review list (Audition follows it), not shown in the Audition sheet (Bill, 7 Dec 2026)
    I("arrivals_review_order", "To review order", "choice", "newest", "", [["newest", "Newest first"], ["position", "Chart position"], ["chart", "By chart"]]),
    I("aud_swipe", "Swipe on phone", "choice", "right-want", "This device only.", [["right-want", "Right = Want"], ["right-pass", "Right = Pass"]], true),
    I("aud_vibrate", "Vibrate on a decision", "bool", true, "This device only.", null, true),
  ];
  const PREF_KEYS = new Set(SCHEMA.filter(i => !i.device).map(i => i.key));

  // Wanted progress your linked Tower Control PC reports (ar_reviews.pc_status): the PC's own words for each step
  const PC_STATUS = { waiting: "Waiting", held: "Waiting", submitted: "Submitted", verification: "Verification required", downloading: "Downloading",
    checking: "Checking", filing: "Filing", completed: "Completed", failed: "Failed", review: "Needs you", paused: "Paused",
    cancelled: "Cancelled" };

  const st = { me: null, gate: null, charts: [], subs: [], subAt: new Map(), entries: [], tracks: new Map(), reviews: new Map(), prefs: {}, pc: null };

  const REVIEW_COLS = "track_id,verdict,chart,decided_at,acquired_at,pc_status,pc_status_at,sent";
  async function all(q) {          // a select, paged past PostgREST's 1,000-row cap
    const out = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await q().range(from, from + 999);
      if (error) throw new Error(error.message);
      out.push(...(data || []));
      if (!data || data.length < 1000) return out;
    }
  }
  async function loadTracks(ids) {
    const need = [...new Set(ids)].filter(id => !st.tracks.has(id));
    for (let i = 0; i < need.length; i += 150) {
      const part = need.slice(i, i + 150);
      const { data, error } = await sb.from("ar_tracks").select("*").in("id", part);
      if (error) throw new Error(error.message);
      (data || []).forEach(t => st.tracks.set(t.id, t));
    }
  }

  // Who is this, and may they in? {ok} or {gate: "signin" | "invite" | "waiting" | "error", ...}
  async function boot() {
    if (!sb) return (st.gate = { gate: "error", msg: "The sign-in library didn't load. Check your connection and reload." });
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return (st.gate = { gate: "signin" });
    const { data: me, error } = await sb.rpc("ar_me");
    if (error || !me) return (st.gate = { gate: "invite" });
    st.me = Object.assign({ user: session.user }, me);
    if (!me.allowed) return (st.gate = { gate: me.invited ? "waiting" : "invite" });
    await load();
    return (st.gate = { ok: true });
  }

  async function load() {
    const [charts, subs, reviews, prefs] = await Promise.all([
      all(() => sb.from("ar_charts").select("*").order("sort")),
      all(() => sb.from("ar_subs").select("chart,created_at")),
      all(() => sb.from("ar_reviews").select(REVIEW_COLS)),
      sb.from("ar_prefs").select("prefs").maybeSingle(),
    ]);
    st.charts = charts; st.subs = subs.map(s => s.chart);
    st.subAt = new Map(subs.map(s => [s.chart, Date.parse(s.created_at) || 0]));
    // Maybe was removed (Bill, 7 Dec 2026): an old Maybe counts as not marked, so the track is back in To review
    st.reviews = new Map(reviews.filter(r => r.verdict === "want" || r.verdict === "pass").map(r => [r.track_id, r]));
    st.prefs = (prefs && prefs.data && prefs.data.prefs) || {};
    await loadPc();
    await loadEntries();
  }
  async function loadEntries() {
    st.entries = st.subs.length ? await all(() => sb.from("ar_entries").select("*").in("chart", st.subs)) : [];
    await loadTracks(st.entries.map(e => e.track_id).concat([...st.reviews.keys()]));
  }

  const chartName = slug => (st.charts.find(c => c.slug === slug) || {}).name || slug;
  const pref = k => (k in st.prefs ? st.prefs[k] : (SCHEMA.find(i => i.key === k) || {}).default);
  function rowOf(t, e) {           // the same row shape the PC pages use
    return Object.assign({}, t, {
      track_id: t.id, chart: e ? e.chart : "", chart_name: e ? chartName(e.chart) : "", position: e && e.position != null ? e.position : "",
      movement: e && e.position != null ? (e.movement || "") : "OFF", peak: e ? (e.peak ?? "") : "", first_seen: e ? (e.first_seen || "") : "",
      age: e && e.first_seen ? Math.max(0, Math.round((Date.parse(today()) - Date.parse(e.first_seen)) / 864e5)) : "",
      review: (st.reviews.get(t.id) || {}).verdict,
    });
  }
  // Days since the track was first seen on the chart, as the PC's Age column (empty: already there at the first read)
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  // An entry with no position has dropped off the chart but stays up for review until rated (Bill, 9 Dec 2026)
  const posOf = e => (e && e.position != null ? e.position : Infinity);
  function best() {                // each track once, on the followed chart where it places highest
    const m = new Map();
    st.entries.forEach(e => { const b = m.get(e.track_id); if (!b || posOf(e) < posOf(b)) m.set(e.track_id, e); });
    return m;
  }
  // To review: every track on a followed chart not yet marked Want or Pass (a newly followed chart: all of it)
  // Tracks your linked PC says you already own by exact ISRC or Beatport ID: never up for review, as on the PC
  // (ar_pc.owned, your own account only; Bill, 9 Dec 2026)
  const ownedIds = () => new Set((st.pc && st.pc.owned) || []);
  function queue() {
    const out = [], own = ownedIds();
    best().forEach((e, id) => {
      const t = st.tracks.get(id); if (!t) return;
      const v = (st.reviews.get(id) || {}).verdict;
      if (v === "want" || v === "pass" || own.has(id)) return;
      out.push(rowOf(t, e));
    });
    const order = pref("arrivals_review_order");
    const byPos = (a, b) => (a.position === "" ? Infinity : a.position) - (b.position === "" ? Infinity : b.position) || 0;
    if (order === "position") out.sort(byPos);
    else if (order === "chart") out.sort((a, b) => (a.chart !== "top-100") - (b.chart !== "top-100") || a.chart_name.localeCompare(b.chart_name) || byPos(a, b));
    else out.sort((a, b) => String(b.first_seen || "").localeCompare(String(a.first_seen || "")) || byPos(a, b));
    return out;
  }
  // Wanted: still-wanted first (newest first), then the ones marked acquired. Each shows the chart it was picked on.
  function wanted() {
    const b = best();
    return [...st.reviews.values()].filter(r => r.verdict === "want")
      .sort((x, y) => !!(x.acquired_at || x.pc_status === "completed") - !!(y.acquired_at || y.pc_status === "completed") || String(y.decided_at).localeCompare(String(x.decided_at)))
      .map(r => {
        const t = st.tracks.get(r.track_id); if (!t) return null;
        const e = (r.chart && st.entries.find(x => x.chart === r.chart && x.track_id === r.track_id)) || b.get(r.track_id);
        const row = rowOf(t, e);
        if (r.chart) Object.assign(row, { chart: r.chart, chart_name: chartName(r.chart) });
        if (r.chart && (!e || e.chart !== r.chart)) Object.assign(row, { position: "", movement: "OFF" });
        // Completed on your Tower Control PC counts as got it, the same as the check mark here (Bill, 8 Dec 2026)
        row.acquired_at = r.acquired_at || (r.pc_status === "completed" ? (r.pc_status_at || r.decided_at) : null);
        row.pc_status = r.pc_status || null;
        row.pc_label = PC_STATUS[r.pc_status] || "";
        Object.assign(row, { decided_at: r.decided_at, pc_status_at: r.pc_status_at || null, sent: r.sent || null });   // Reviewed music
        return row;
      }).filter(Boolean);
  }
  async function setAcquired(trackId, on) {
    const id = Number(trackId), r = st.reviews.get(id);
    if (!r || r.verdict !== "want") return;
    const acquired_at = on ? new Date().toISOString() : null;
    const { error } = await sb.from("ar_reviews").update({ acquired_at }).eq("track_id", id);
    if (error) throw new Error(error.message);
    r.acquired_at = acquired_at;
  }
  // Reviewed music: remember where these saved songs were sent (mornye, csv, text). A linked PC sends those marked mornye.
  async function markSent(ids, way) {
    const at = new Date().toISOString(), sets = new Map();
    for (const id of ids) {
      const r = st.reviews.get(id); if (!r || r.verdict !== "want") continue;
      const k = JSON.stringify(Object.assign({}, r.sent, { [way]: at }));
      sets.set(k, (sets.get(k) || []).concat(id));
    }
    for (const [k, l] of sets) for (let i = 0; i < l.length; i += 150) {
      const part = l.slice(i, i + 150), { error } = await sb.from("ar_reviews").update({ sent: JSON.parse(k) }).in("track_id", part);
      if (error) throw new Error("Couldn't send. Check your connection.");
      part.forEach(id => { const r = st.reviews.get(id); if (r) r.sent = JSON.parse(k); });
    }
  }
  function chart(slug) {
    // the chart as it is now, then tracks that dropped off it and aren't rated yet
    const own = ownedIds();
    return st.entries.filter(e => e.chart === slug && (e.position != null || !(st.reviews.has(e.track_id) || own.has(e.track_id)))).sort((a, b) => posOf(a) - posOf(b) || 0)
      .map(e => st.tracks.get(e.track_id) && rowOf(st.tracks.get(e.track_id), e)).filter(Boolean);
  }

  async function setReview(trackId, verdict, chartSlug) {
    const id = Number(trackId);
    if (verdict) {
      const row = { user_id: st.me.user.id, track_id: id, verdict, chart: chartSlug || null, decided_at: new Date().toISOString() };
      if (verdict !== "want") row.acquired_at = null;          // only a Want can be acquired
      if ((st.reviews.get(id) || {}).verdict !== "want") row.sent = null;     // a new pick: not sent anywhere yet
      const { error } = await sb.from("ar_reviews").upsert(row);
      if (error) throw new Error(error.message);
      st.reviews.set(id, Object.assign({}, st.reviews.get(id), row, { acquired_at: verdict === "want" ? ((st.reviews.get(id) || {}).acquired_at || null) : null }));
    } else {
      const { error } = await sb.from("ar_reviews").delete().eq("track_id", id);
      if (error) throw new Error(error.message);
      st.reviews.delete(id);
    }
  }
  async function follow(slug, on) {
    if (on) {
      const { error } = await sb.from("ar_subs").insert({ chart: slug });
      if (error) throw new Error(/follow up to/.test(error.message) ? error.message : "Couldn't follow it: " + error.message);
      st.subs.push(slug); st.subAt.set(slug, Date.now());
    } else {
      const { error } = await sb.from("ar_subs").delete().eq("chart", slug);
      if (error) throw new Error(error.message);
      st.subs = st.subs.filter(s => s !== slug);
    }
    await loadEntries();
  }
  // A chart just followed has no songs until Tower Control reads it (within about a minute while the PC is on;
  // Bill, 17 Dec 2026). unread(): followed charts with no positions yet. waiting(): those followed in the last
  // 15 min, which get a spinner; the page looks for their songs every 5 s and redraws when they arrive.
  const unread = () => st.subs.filter(c => !st.entries.some(e => e.chart === c));
  const waiting = slug => unread().includes(slug) && Date.now() - (st.subAt.get(slug) || 0) < 15 * 60000;
  let newTimer = null;
  function watchNew(onChange) {
    clearInterval(newTimer);
    newTimer = setInterval(async () => {
      const want = unread().filter(waiting);
      if (!want.length) { clearInterval(newTimer); newTimer = null; onChange(); return; }
      try {
        const got = await all(() => sb.from("ar_entries").select("*").in("chart", want));
        if (!got.length) return;
        const [charts] = await Promise.all([all(() => sb.from("ar_charts").select("*").order("sort")), loadTracks(got.map(e => e.track_id))]);
        st.charts = charts;
        st.entries = st.entries.filter(e => !want.includes(e.chart)).concat(got);
        onChange();
      } catch (e) {}
    }, 5000);
  }

  async function setPrefs(patch) {
    const next = Object.assign({}, st.prefs);
    Object.entries(patch).forEach(([k, v]) => { if (PREF_KEYS.has(k)) next[k] = v; });
    const { error } = await sb.from("ar_prefs").upsert({ user_id: st.me.user.id, prefs: next });
    if (error) throw new Error(error.message);
    st.prefs = next;
    return next;
  }

  // Smart Audition's Tour, as tower/sections/tour.py: the opening, then a few seconds around each section change.
  // Sections come from the PC (ar_tracks.sections, preview time in ms, made from Beatport's preview only).
  function tour(secs, dur, opening = 10, before = 3, after = 5) {
    const MIN_PART = 1, JOIN = 0.5, r3 = x => Math.round(x * 1000) / 1000;
    if (!secs.length) return { ok: false, segments: [], why: "Not analyzed yet", changes: 0 };
    const segs = opening > 0 ? [[0, Math.min(dur, opening)]] : [];
    let changes = 0;
    for (const s of secs.slice(1)) {
      const b = s.start_s;
      if (b >= dur - MIN_PART) break;
      const x = Math.max(0, b - before), y = Math.min(dur, b + after), last = segs[segs.length - 1];
      if (last && b < last[1] + MIN_PART) continue;
      if (last && x < last[1] + JOIN) last[1] = r3(y);
      else if (y - x >= MIN_PART) segs.push([r3(x), r3(y)]);
      else continue;
      changes++;
    }
    const out = segs.filter(s => s[1] - s[0] >= MIN_PART);
    return changes ? { ok: true, segments: out, why: "", changes } : { ok: false, segments: [], why: "No section changes found", changes: 0 };
  }
  // Sections not made yet (null): Tower Control is still analyzing this preview. Look again now and then
  // (at most every 20 s per track), so Tour starts as soon as they arrive. [] = analyzed, no clear sections.
  const lastLook = new Map();
  async function freshSections(id) {
    const t = st.tracks.get(Number(id));
    if (!t || t.sections != null || Date.now() - (lastLook.get(t.id) || 0) < 20000) return;
    lastLook.set(t.id, Date.now());
    try {
      const { data } = await sb.from("ar_tracks").select("sections").eq("id", t.id).maybeSingle();
      if (data && data.sections != null) t.sections = data.sections;
    } catch (e) {}
  }
  function sectionsView(id) {
    const t = st.tracks.get(Number(id)), raw = t && t.sections;
    if (t && raw == null) return { track_id: Number(id), source: "preview", state: "waiting", sections: [], plans: { tour: tour([], 0) } };
    const list = Array.isArray(raw) ? raw : raw && Array.isArray(raw.sections) ? raw.sections : [];
    const secs = list.filter(s => s && s.end_ms > s.start_ms).sort((a, b) => a.start_ms - b.start_ms)
      .map(s => ({ label: s.label, start_s: s.start_ms / 1000, end_s: s.end_ms / 1000, conf: s.confidence }));
    if (!secs.length) return { track_id: Number(id), source: "preview", state: "none", sections: [], plans: { tour: tour([], 0) } };
    const win = t.preview_end_ms > t.preview_start_ms ? (t.preview_end_ms - t.preview_start_ms) / 1000 : 0;
    const dur = Math.max(win, secs[secs.length - 1].end_s);
    const n = (k, d) => { const v = Number(st.prefs[k]); return Number.isFinite(v) && v >= 0 ? v : d; };
    return { track_id: Number(id), source: "preview", state: "ready", duration: dur, sections: secs,
             plans: { tour: tour(secs, dur, n("tour_open", 10), n("tour_before", 3), n("tour_after", 5)) } };
  }

  // The PC page's routes, answered from here
  async function api(path, body) {
    if (path === "/api/tower/arrivals/settings") return { categories: [{ items: SCHEMA }] };
    if (path === "/api/settings") return body === undefined ? Object.assign({}, st.prefs) : setPrefs(body);
    if (path === "/api/tower/arrivals/review") {
      if (body === undefined) return { tracks: queue() };
      await setReview(body.track_id, body.verdict, body.chart);
      return { left: queue().length };
    }
    if (path === "/api/tower/arrivals/wanted") return { tracks: wanted().filter(r => !r.acquired_at) };
    if (path === "/api/tower/arrivals/sections/prefetch") return { ok: true };       // the PC analyzes; nothing to ask for here
    if (path.startsWith("/api/tower/arrivals/sections/")) { const id = path.split("/").pop().split("?")[0]; await freshSections(id); return sectionsView(id); }
    throw new Error("unknown route " + path);
  }

  // CSV made in the browser from the member's own view (Excel-friendly UTF-8 with BOM)
  const CSV_COLS = ["chart_name", "position", "movement", "peak", "artists", "title", "mix", "remixers", "label", "bpm",
    "key", "camelot", "genre", "release", "release_date", "length", "status", "url", "chart", "track_id", "isrc"];
  function csv(rows, name) {
    const cell = v => { const s = v == null ? "" : String(v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const lines = [CSV_COLS.join(",")].concat(rows.map(r => CSV_COLS.map(c => cell(c === "status" ? (r.acquired_at ? "acquired" : (r.review || "")) : r[c])).join(",")));
    save("﻿" + lines.join("\r\n") + "\r\n", "text/csv", `arrivals-${name}-${new Date().toISOString().slice(0, 10)}.csv`);
  }
  function save(text, type, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: type + ";charset=utf-8" }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  // Your own picks as your linked Tower Control PC updates them (Wanted progress, completed, picks made on the PC),
  // within seconds (Bill, 8 Dec 2026). Supabase Realtime says when one of your rows changed; while it isn't connected,
  // the page looks every 5 s while it is open and on screen. onChange runs only when something actually changed.
  const mineKey = m => JSON.stringify([...m.values()].map(r => [r.track_id, r.verdict, r.chart, r.acquired_at, r.pc_status, r.pc_status_at, r.sent]).sort());
  async function refreshMine() {
    const rows = await all(() => sb.from("ar_reviews").select(REVIEW_COLS));
    const next = new Map(rows.filter(r => r.verdict === "want" || r.verdict === "pass").map(r => [r.track_id, r]));
    if (mineKey(next) === mineKey(st.reviews)) return false;
    await loadTracks([...next.keys()]);
    st.reviews = next;
    return true;
  }
  // Your linked PC's Retry / Auto / countdown (ar_pc, Bill 9 Dec 2026): the PC writes its mode, next retry and how many
  // tracks wait; this page writes only its requests. No row (or no table yet) = nothing from a PC: st.pc stays null.
  const PC_COLS = "auto,mode,next_retry_at,waiting,pc_at,want_auto,want_auto_at,retry_req_at,owned,used";
  async function loadPc() {
    const { data, error } = await sb.from("ar_pc").select(PC_COLS).maybeSingle();
    const next = error ? null : data || null, changed = JSON.stringify(next) !== JSON.stringify(st.pc);
    st.pc = next;
    return changed;
  }
  async function pcAsk(patch) {          // { want_auto: bool } or { retry: true }
    const now = new Date().toISOString();
    const row = patch.retry ? { retry_req_at: now } : { want_auto: !!patch.want_auto, want_auto_at: now };
    const { error } = await sb.from("ar_pc").upsert(Object.assign({ user_id: st.me.user.id }, row));
    if (error) throw new Error("Couldn't reach your PC's settings. Check your connection.");
    st.pc = Object.assign({}, st.pc, row);
  }
  // Auto as last set here until the PC has caught up, then as the PC says
  const autoOn = () => { const P = st.pc || {}, pend = P.want_auto_at && (!P.pc_at || new Date(P.want_auto_at) > new Date(P.pc_at)); return pend ? !!P.want_auto : !!P.auto; };
  function watchMine(onChange) {
    if (!sb || !st.me) return;
    let live = false, busy = false, again = false;
    const look = async () => {
      if (busy) { again = true; return; }
      if (document.hidden) return;
      busy = true;
      try { const a = await refreshMine(), b = await loadPc(); if (a || b) onChange(); } catch (e) { /* the next look tries again */ }
      busy = false;
      if (again) { again = false; look(); }
    };
    sb.channel("ar-mine")
      .on("postgres_changes", { event: "*", schema: "public", table: "ar_reviews", filter: "user_id=eq." + st.me.user.id }, look)
      .on("postgres_changes", { event: "*", schema: "public", table: "ar_pc", filter: "user_id=eq." + st.me.user.id }, look)
      .subscribe(status => { const was = live; live = status === "SUBSCRIBED"; if (live && !was) look(); });
    setInterval(() => { if (!live) look(); }, 5000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) look(); });
  }

  // True once a Tower Control PC linked to this account has reported on any of its Wants (ar_reviews.pc_status):
  // that PC fetches Wanted tracks itself, so there's nothing to send from here (Bill, 8 Dec 2026)
  const pcLinked = () => [...st.reviews.values()].some(r => r.pc_status_at || r.pc_status);
  window.AR = { pcLinked, pcAsk, watchMine, watchNew, unread, waiting, sb, st, boot, load, api, queue, wanted, chart, chartName, setReview, setAcquired, follow, setPrefs, pref, csv, save, markSent, autoOn, SCHEMA };
})();
