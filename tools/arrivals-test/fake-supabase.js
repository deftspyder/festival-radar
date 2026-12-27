// Stand-in for supabase-js in the browser tests: an in-memory backend with the same rules as the migration
// (each member sees only their own rows; ar_allowed gates everything). Not shipped.
(function () {
  const ME = "22222222-2222-2222-2222-222222222222";
  const DB = window.__DB = window.__DB || {
    ar_charts: [{ slug: "top-100", name: "Top 100 (all genres)", sort: 0, updated_at: new Date(Date.now() - 3 * 36e5).toISOString() },
                { slug: "tech-house", name: "Tech House", sort: 2, updated_at: new Date(Date.now() - 5 * 36e5).toISOString() },
                { slug: "tech-house-hype", name: "Tech House (Hype)", sort: 3, updated_at: null },
                { slug: "techno", name: "Techno", sort: 4, updated_at: null }],
    ar_tracks: [], ar_entries: [], ar_subs: [{ user_id: ME, chart: "top-100" }], ar_prefs: [], ar_reviews: [], ar_pc: [],
    me: { allowed: true, admin: false, invited: true, sharing_on: true, max_charts: 10 },
    members: [{ id: "1", name: "Bill", admin: true, access: true, arrivals: true, live: false }, { id: ME, name: "Ana", admin: false, access: false, arrivals: true, live: false },
              { id: "3", name: "Olly", admin: false, access: true, arrivals: false, live: false }],
    calls: [],
  };
  if (window.__ME) Object.assign(DB.me, window.__ME);
  if (window.__REVIEWS && !DB.ar_reviews.length) DB.ar_reviews.push(...window.__REVIEWS.map(r => Object.assign({ user_id: ME }, r)));   // seeded picks   // a test can sign in as someone else (e.g. an admin)
  const SYN_WAVE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1000 100' preserveAspectRatio='none'%3E%3Cpath d='M2.5 35v29M7.5 36v28M12.5 34v32M17.5 37v27M22.5 35v31M27.5 35v29M32.5 37v27M37.5 35v31M42.5 37v27M47.5 35v30M52.5 37v27M57.5 36v27M62.5 35v30M67.5 33v33M72.5 36v27M77.5 36v28M82.5 34v32M87.5 33v35M92.5 34v31M97.5 35v30M102.5 33v35M107.5 37v27M112.5 33v34M117.5 36v29M122.5 36v28M127.5 36v27M132.5 36v29M137.5 33v33M142.5 36v28M147.5 34v31M152.5 25v50M157.5 27v46M162.5 26v49M167.5 29v42M172.5 29v42M177.5 28v44M182.5 25v51M187.5 26v47M192.5 27v46M197.5 25v49M202.5 26v47M207.5 27v45M212.5 24v52M217.5 25v51M222.5 28v45M227.5 25v49M232.5 26v48M237.5 23v53M242.5 24v51M247.5 27v45M252.5 23v55M257.5 29v43M262.5 27v47M267.5 24v52M272.5 28v43M277.5 26v48M282.5 29v42M287.5 25v50M292.5 24v52M297.5 25v49M302.5 4v92M307.5 11v79M312.5 6v88M317.5 7v85M322.5 7v85M327.5 9v82M332.5 4v91M337.5 3v94M342.5 9v83M347.5 6v87M352.5 14v73M357.5 6v88M362.5 7v87M367.5 3v95M372.5 5v91M377.5 11v78M382.5 10v80M387.5 6v87M392.5 14v72M397.5 9v82M402.5 12v75M407.5 13v74M412.5 14v73M417.5 5v89M422.5 13v74M427.5 11v77M432.5 10v81M437.5 4v92M442.5 13v73M447.5 9v82M452.5 8v84M457.5 4v92M462.5 5v91M467.5 4v92M472.5 11v78M477.5 9v81M482.5 10v80M487.5 4v92M492.5 3v94M497.5 13v75M502.5 34v32M507.5 34v32M512.5 34v32M517.5 33v35M522.5 32v36M527.5 34v33M532.5 35v30M537.5 33v34M542.5 33v34M547.5 32v36M552.5 30v40M557.5 32v37M562.5 32v35M567.5 32v36M572.5 32v37M577.5 35v31M582.5 31v39M587.5 31v38M592.5 31v39M597.5 31v38M602.5 20v59M607.5 20v59M612.5 23v54M617.5 18v64M622.5 23v54M627.5 23v54M632.5 22v56M637.5 22v55M642.5 21v58M647.5 23v53M652.5 14v71M657.5 13v75M662.5 13v74M667.5 10v80M672.5 14v72M677.5 4v92M682.5 7v86M687.5 13v75M692.5 11v77M697.5 10v80M702.5 10v80M707.5 13v74M712.5 4v91M717.5 3v95M722.5 9v82M727.5 9v83M732.5 13v73M737.5 13v74M742.5 10v79M747.5 11v78M752.5 5v91M757.5 12v75M762.5 14v72M767.5 3v94M772.5 8v84M777.5 13v75M782.5 8v84M787.5 14v72M792.5 8v84M797.5 3v94M802.5 4v92M807.5 6v88M812.5 11v77M817.5 10v80M822.5 12v75M827.5 5v90M832.5 8v84M837.5 5v90M842.5 10v79M847.5 12v77M852.5 29v43M857.5 28v45M862.5 28v43M867.5 29v43M872.5 29v43M877.5 29v42M882.5 32v36M887.5 30v40M892.5 31v38M897.5 33v34M902.5 33v34M907.5 32v37M912.5 32v37M917.5 29v42M922.5 28v45M927.5 31v39M932.5 28v44M937.5 28v45M942.5 28v44M947.5 31v38M952.5 32v36M957.5 32v36M962.5 32v36M967.5 32v36M972.5 30v41M977.5 28v44M982.5 28v43M987.5 30v39M992.5 29v41M997.5 29v43' stroke='%23d9d9d9' stroke-width='3.2'/%3E%3C/svg%3E";   // a drawn test waveform (odd tracks)
  if (!DB.ar_tracks.length) {
    for (let i = 1; i <= 12; i++) DB.ar_tracks.push({ id: 900000 + i, title: "Synthetic " + i, mix: i % 2 ? "Extended Mix" : "Original Mix", artists: i === 1 ? 'Test Artist 1, MC "Quote" Tester' : "Test Artist " + i, isrc: "ZZTST26" + String(i).padStart(5, "0"),
      label: "Test Label", bpm: 124 + i, key: "A Minor", camelot: "8A", length: "6:0" + (i % 10), release_date: "2026-11-2" + (i % 10),
      url: "https://www.beatport.com/track/synthetic-" + i + "/" + (900000 + i), preview_url: "https://geo-samples.beatport.com/track/" + i + ".LOFI.mp3",
      preview_start_ms: 40000, preview_end_ms: 160000, waveform_url: i % 2 ? SYN_WAVE : null, art_url: null,
      sections: i % 2 ? [{ label: "intro", start_ms: 0, end_ms: 8000 }, { label: "build", start_ms: 8000, end_ms: 14000 }, { label: "drop", start_ms: 14000, end_ms: 20000 }] : null });
    for (let i = 1; i <= 8; i++) DB.ar_entries.push({ chart: "top-100", track_id: 900000 + i, position: i, movement: i < 3 ? "NEW" : "+" + i, peak: i, first_seen: "2026-12-0" + (i % 5 + 1) });
    for (let i = 5; i <= 12; i++) DB.ar_entries.push({ chart: "tech-house", track_id: 900000 + i, position: i - 4, movement: "-1", peak: 1, first_seen: "2026-12-01" });
  }
  const mine = t => ["ar_subs", "ar_prefs", "ar_reviews", "ar_pc"].includes(t);
  function Q(table) {
    let rows = () => DB[table].filter(r => DB.me.allowed && (!mine(table) || r.user_id === ME));
    const f = []; let single = false, op = "select", payload = null, ord = null;
    const q = {
      select() { return q; }, order(k) { ord = k; return q; }, range() { return q; },
      in(k, vs) { f.push(r => vs.includes(r[k])); return q; }, eq(k, v) { f.push(r => r[k] === v); return q; },
      maybeSingle() { single = true; return q; },
      insert(p) { op = "insert"; payload = p; return q; }, upsert(p) { op = "upsert"; payload = p; return q; }, delete() { op = "delete"; return q; }, update(p) { op = "update"; payload = p; return q; },
      then(res, rej) {
        DB.calls.push([op, table, JSON.stringify(payload)]);
        if (!DB.me.allowed) return Promise.resolve(op === "select" ? { data: [], error: null } : { data: null, error: { message: "new row violates row-level security policy" } }).then(res, rej);
        if (op === "select") { let d = rows().filter(r => f.every(g => g(r))); if (table === "ar_reviews") d = d.map(r => Object.assign({}, r));   // copies, as a real answer is
          if (ord) d = d.slice().sort((a, b) => a[ord] - b[ord]); return Promise.resolve({ data: single ? (d[0] || null) : d, error: null }).then(res, rej); }
        const items = [].concat(payload || []).map(p => Object.assign({ user_id: ME }, p));
        if (items.some(p => p.user_id !== ME)) return Promise.resolve({ error: { message: "row-level security" } }).then(res, rej);
        if (op === "insert" && table === "ar_subs" && rows().length >= DB.me.max_charts) return Promise.resolve({ error: { message: `You can follow up to ${DB.me.max_charts} charts. Unfollow one first.` } }).then(res, rej);
        if (op === "update") { DB[table].forEach(r => { if (r.user_id === ME && f.every(g => g(r))) Object.assign(r, payload); }); return Promise.resolve({ error: null }).then(res, rej); }
        if (op === "delete") { DB[table] = DB[table].filter(r => !(r.user_id === ME && f.every(g => g(r)))); return Promise.resolve({ error: null }).then(res, rej); }
        const key = table === "ar_reviews" ? r => r.user_id + ":" + r.track_id : table === "ar_prefs" || table === "ar_pc" ? r => r.user_id : r => r.user_id + ":" + r.chart;
        items.forEach(p => { const old = DB[table].find(r => key(r) === key(p)); DB[table] = DB[table].filter(r => key(r) !== key(p)); DB[table].push(Object.assign({}, old, p)); });   // PostgREST upsert merges
        return Promise.resolve({ error: null }).then(res, rej);
      },
    };
    return q;
  }
  window.supabase = { createClient() { return {
    auth: { getSession: async () => ({ data: { session: DB.signedOut ? null : { user: { id: ME } } } }) },
    from: Q,
    // Realtime (data.js watchMine): never connects here, so the page uses its 5 s fallback
    channel() { const c = { on: () => c, subscribe: cb => { if (cb) cb("CLOSED"); return c; } }; return c; },
    rpc: async (name, args) => {
      DB.calls.push(["rpc", name, JSON.stringify(args || {})]);
      if (name === "ar_me") return { data: DB.me, error: null };
      if (name === "ar_allowed") return { data: DB.me.allowed, error: null };
      if (name === "is_admin") return { data: DB.me.admin, error: null };
      if (name === "tc_allowed") return { data: DB.me.admin, error: null };
      if (name === "tc_members") return { data: DB.members, error: null };
      if (name === "ar_set_access") { const m = DB.members.find(x => x.id === args.p_user); m.arrivals = args.p_on; return { data: null, error: null }; }
      if (name === "ar_set_live_testing") { if (!DB.me.admin) return { data: null, error: { message: "not allowed" } }; const m = DB.members.find(x => x.id === args.p_user); m.live = args.p_on; return { data: null, error: null }; }
      if (name === "tc_set_access") { const m = DB.members.find(x => x.id === args.p_user); m.access = args.p_on; return { data: null, error: null }; }
      return { data: null, error: null };
    } }; } };
})();
