// Stand-in for supabase-js in the browser tests: an in-memory backend with the same rules as the migration
// (each member sees only their own rows; ar_allowed gates everything). Not shipped.
(function () {
  const ME = "22222222-2222-2222-2222-222222222222";
  const DB = window.__DB = window.__DB || {
    ar_charts: [{ slug: "top-100", name: "Top 100 (all genres)", sort: 0, updated_at: new Date(Date.now() - 3 * 36e5).toISOString() },
                { slug: "tech-house", name: "Tech House", sort: 2, updated_at: new Date(Date.now() - 5 * 36e5).toISOString() },
                { slug: "techno", name: "Techno", sort: 4, updated_at: null }],
    ar_tracks: [], ar_entries: [], ar_subs: [{ user_id: ME, chart: "top-100" }], ar_prefs: [], ar_reviews: [],
    me: { allowed: true, admin: false, invited: true, sharing_on: true, max_charts: 10 },
    members: [{ id: "1", name: "Bill", admin: true, access: true, arrivals: true }, { id: ME, name: "Ana", admin: false, access: false, arrivals: true },
              { id: "3", name: "Olly", admin: false, access: true, arrivals: false }],
    calls: [],
  };
  if (!DB.ar_tracks.length) {
    for (let i = 1; i <= 12; i++) DB.ar_tracks.push({ id: 900000 + i, title: "Synthetic " + i, mix: i % 2 ? "Extended Mix" : "Original Mix", artists: i === 1 ? 'Test Artist 1, MC "Quote" Tester' : "Test Artist " + i, isrc: "ZZTST26" + String(i).padStart(5, "0"),
      label: "Test Label", bpm: 124 + i, key: "A Minor", camelot: "8A", length: "6:0" + (i % 10), release_date: "2026-11-2" + (i % 10),
      url: "https://www.beatport.com/track/synthetic-" + i + "/" + (900000 + i), preview_url: "https://geo-samples.beatport.com/track/" + i + ".LOFI.mp3",
      preview_start_ms: 40000, preview_end_ms: 160000, waveform_url: null, art_url: null, sections: null });
    for (let i = 1; i <= 8; i++) DB.ar_entries.push({ chart: "top-100", track_id: 900000 + i, position: i, movement: i < 3 ? "NEW" : "+" + i, peak: i, first_seen: "2026-12-0" + (i % 5 + 1) });
    for (let i = 5; i <= 12; i++) DB.ar_entries.push({ chart: "tech-house", track_id: 900000 + i, position: i - 4, movement: "-1", peak: 1, first_seen: "2026-12-01" });
  }
  const mine = t => ["ar_subs", "ar_prefs", "ar_reviews"].includes(t);
  function Q(table) {
    let rows = () => DB[table].filter(r => DB.me.allowed && (!mine(table) || r.user_id === ME));
    const f = []; let single = false, op = "select", payload = null, ord = null;
    const q = {
      select() { return q; }, order(k) { ord = k; return q; }, range() { return q; },
      in(k, vs) { f.push(r => vs.includes(r[k])); return q; }, eq(k, v) { f.push(r => r[k] === v); return q; },
      maybeSingle() { single = true; return q; },
      insert(p) { op = "insert"; payload = p; return q; }, upsert(p) { op = "upsert"; payload = p; return q; }, delete() { op = "delete"; return q; },
      then(res, rej) {
        DB.calls.push([op, table, JSON.stringify(payload)]);
        if (!DB.me.allowed) return Promise.resolve(op === "select" ? { data: [], error: null } : { data: null, error: { message: "new row violates row-level security policy" } }).then(res, rej);
        if (op === "select") { let d = rows().filter(r => f.every(g => g(r))); if (ord) d = d.slice().sort((a, b) => a[ord] - b[ord]); return Promise.resolve({ data: single ? (d[0] || null) : d, error: null }).then(res, rej); }
        const items = [].concat(payload || []).map(p => Object.assign({ user_id: ME }, p));
        if (items.some(p => p.user_id !== ME)) return Promise.resolve({ error: { message: "row-level security" } }).then(res, rej);
        if (op === "insert" && table === "ar_subs" && rows().length >= DB.me.max_charts) return Promise.resolve({ error: { message: `You can follow up to ${DB.me.max_charts} charts. Unfollow one first.` } }).then(res, rej);
        if (op === "delete") { DB[table] = DB[table].filter(r => !(r.user_id === ME && f.every(g => g(r)))); return Promise.resolve({ error: null }).then(res, rej); }
        const key = table === "ar_reviews" ? r => r.user_id + ":" + r.track_id : table === "ar_prefs" ? r => r.user_id : r => r.user_id + ":" + r.chart;
        items.forEach(p => { DB[table] = DB[table].filter(r => key(r) !== key(p)); DB[table].push(p); });
        return Promise.resolve({ error: null }).then(res, rej);
      },
    };
    return q;
  }
  window.supabase = { createClient() { return {
    auth: { getSession: async () => ({ data: { session: DB.signedOut ? null : { user: { id: ME } } } }) },
    from: Q,
    rpc: async (name, args) => {
      DB.calls.push(["rpc", name, JSON.stringify(args || {})]);
      if (name === "ar_me") return { data: DB.me, error: null };
      if (name === "ar_allowed") return { data: DB.me.allowed, error: null };
      if (name === "is_admin") return { data: DB.me.admin, error: null };
      if (name === "tc_allowed") return { data: DB.me.admin, error: null };
      if (name === "tc_members") return { data: DB.members, error: null };
      if (name === "ar_set_access") { const m = DB.members.find(x => x.id === args.p_user); m.arrivals = args.p_on; return { data: null, error: null }; }
      if (name === "tc_set_access") { const m = DB.members.find(x => x.id === args.p_user); m.access = args.p_on; return { data: null, error: null }; }
      return { data: null, error: null };
    } }; } };
})();
