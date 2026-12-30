/* Your own mixes in Research on the phone (Bill, 23 and 25 Dec 2026): the mix editor (drag the volume, bass and filter lines),
   saving, the mix panel, and dragging where a song goes out and the next comes in.
   The PC keeps them (Tower Control: tower/own_mixes.py, docs/contracts/phone-sets.md, row `_shared`). This shows what the PC
   sent with this phone's own unsent changes on top. What a mix does is worked out in player/mixdef.js, never here.
   Two ways into the editor (Bill, 29 Dec 2026): New makes a tile for any song and asks for its name; the pencil on a transition
   changes that one transition only. Such an edit is kept as an own mix too, named after its transition (editKey), so your PC needs
   nothing new; it never shows as a tile anywhere else, and its transition keeps one: editing again replaces it.
   Built-in mixes can't be saved over, and a saved mix never changes: saving over one gives it a new id in the same place, so
   ratings and sets keep exactly what was heard.
   Research hands over what it needs (R) and calls the functions returned at the end. */
window.TcMixes = R => {
  "use strict";
  const { $, esc, ui, PL, TC } = R, M = window.TcMixdef, clone = x => JSON.parse(JSON.stringify(x)), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const hex = n => R.newId().replace(/-/g, "").slice(0, n);
  const on = () => R.admin() && R.CAN_TC && !!SHARED && Array.isArray(SHARED.mixes);      // an older PC doesn't know own mixes: everything stays as it was

  /* ---------- changes: kept on this phone, sent before the ratings that lean on them (the same outbox as tower/store.js) ---------- */
  const OB = "tc-set-outbox"; let SHARED = null, GAPS = [], busy = false, next = 0, tries = 0;
  const box = () => { const a = read(OB, []); return Array.isArray(a) ? a.filter(e => e && e.cid && e.set) : []; };
  const mine = () => box().filter(e => e.uid === R.me() && e.set === "_shared" && e.kind === "edit" && e.payload && Array.isArray(e.payload.ops));
  const patch = (cid, f) => write(OB, box().map(e => e.cid === cid ? f(e) : e).filter(Boolean));
  function add(ops) {
    const a = box(), last = a.reduce((m, e) => Math.max(m, e.at || 0), 0);
    a.push({ cid: R.newId(), uid: R.me(), set: "_shared", kind: "edit", payload: { ops }, at: Math.max(Date.now(), last + 1), id: null });
    write(OB, a); next = 0; R.flush();
  }
  const refused = (e, why) => { patch(e.cid, () => null); const w = e.payload.ops.find(o => o.op === "add_way"); if (w) write(WK, drafts().filter(d => idOf(d) !== `${w.a}-${w.b}-${w.a_sec}-${w.b_sec}`)); R.toast(why || "Your PC couldn't make that change. Nothing was changed.", 9000); inject(); R.render(); };
  // true when nothing is left to send, so what leans on it may go
  async function send() {
    if (!R.admin() || busy) return !busy;
    if (Date.now() < next) return false;
    busy = true;
    try {
      const cols = "id,client_id,synced_at,result";
      for (const e of mine().filter(x => !x.id)) {
        const late = new Promise(ok => setTimeout(() => ok({ data: null, error: { message: "timed out" } }), 15000));
        let { data, error } = await Promise.race([R.sb.from("tc_set_edits").insert({ client_id: e.cid, set_id: e.set, kind: e.kind, payload: e.payload }).select(cols).single(), late]);
        if (error && error.code === "23505") ({ data, error } = await R.sb.from("tc_set_edits").select(cols).eq("client_id", e.cid).maybeSingle());   // it got through before, only the answer was lost
        if (data) { patch(e.cid, x => Object.assign(x, { id: data.id })); continue; }
        if (error && /^(22|23|42)/.test(error.code || "")) { refused(e, "That change couldn't be saved. Nothing was changed."); continue; }
        next = Date.now() + Math.min(60e3, 2000 * 2 ** Math.min(5, tries++)); return false;
      }
      tries = 0; return true;
    } catch (x) { next = Date.now() + 5000; return false; }
    finally { busy = false; }
  }
  async function load() {
    if (!R.admin()) return;
    const { data, error } = await R.sb.from("tc_sets").select("id,value").eq("id", "_shared").maybeSingle();
    if (error) return;                                       // no such table yet, or offline: as before
    if (data) SHARED = data.value;
    if (R.link.act === "complete" && R.link.set) {           // the set the app opened: its joins without a mix, also those your PC has nothing for yet
      const { data: d } = await R.sb.from("tc_sets").select("id,value").eq("id", R.link.set).maybeSingle(), v = (d || {}).value;
      if (v && v.items) { const at = Object.fromEntries(v.items.map(x => [x.occ, x.track])); GAPS = v.joins.filter(j => j.status === "missing" && at[j.from] && at[j.to]).map(j => [at[j.from], at[j.to]]); }
    }
    await readSongs();
    for (const e of mine().filter(x => x.id && !x.done)) {   // what your PC said about each change, in order
      const { data: d, error: bad } = await R.sb.from("tc_set_edits").select("id,synced_at,result").eq("id", e.id).maybeSingle();
      if (bad) break;
      if (!d) { patch(e.cid, () => null); continue; }
      if (!d.synced_at) break;
      if ((d.result || {}).outcome === "applied") patch(e.cid, x => Object.assign(x, { done: 1 })); else refused(e, (d.result || {}).error);
    }
    for (const e of mine()) if (e.done && ((SHARED || {}).seen || 0) >= e.id) patch(e.cid, () => null);
  }

  /* ---------- the mixes and the panel, with this phone's own changes on top ---------- */
  const PEN = "\u270e", EDITED = "Edited", isEdit = n => String(n || "").startsWith(PEN), plain = n => String(n || "").replace(/\u270e\S*/g, EDITED);
  const editKey = o => { const k = PEN + o.id; return k.length <= 24 ? k : PEN + o.id.replace(/\d+/g, n => (+n).toString(36)); };      // a name has 24 letters at most on your PC
  const editOf = o => o && on() ? state().mixes.find(m => m.only === editKey(o)) || null : null;
  const fits = (id, o) => { const m = get(id); return !m || !m.only || !!o && m.only === editKey(o); };         // an edit plays in its own transition, nowhere else
  const withEdit = (L, o) => { const m = editOf(o); return m ? [...L, m.id] : L; };
  function state() {
    let L = ((SHARED || {}).mixes || []).slice(), P = (SHARED || {}).panel || null;
    for (const e of mine()) if (!(e.id && e.id <= ((SHARED || {}).seen || 0))) for (const o of e.payload.ops) {
      if (o.op === "save_mix") { const i = L.findIndex(m => m.id === (o.replaces || o.mix.id)); if (i >= 0) L[i] = o.mix; else L.push(o.mix); if (P && o.replaces) P = P.map(x => x === o.replaces ? o.mix.id : x); }
      else if (o.op === "set_panel") P = o.panel;
    }
    L = L.map(m => isEdit(m.name) ? Object.assign({}, m, { name: EDITED, only: m.name }) : m);
    const tiles = L.filter(m => !m.only), all = [...R.STYLES, ...tiles.map(m => m.id)];
    P = P ? P.filter(x => all.includes(x)) : all;
    return { mixes: L, tiles, panel: P.length ? P : all, all };
  }
  const get = id => /^own_/.test(id || "") && on() ? state().mixes.find(m => m.id === id) || null : null;
  const recipe = m => ({ id: m.id, name: m.name, at: m.at, lines: m.lines, hp: m.hp, bands: m.bands, cut: m.cut });
  const levelOf = m => m && (m.fx || []).includes("reverb") && m.reverb_level || 100;
  const nameOf = (id, def) => R.MIXN[id] || (get(id) || {}).name || ((def || {}).recipe && def.recipe.own && def.recipe.own.id === id && plain(def.recipe.own.name)) || null;

  /* ---------- how a mix looks: its own lines, and the icons of its effects in the corner ---------- */
  const LINE = { v: ["Volume", "v"], b: ["Bass", "e"], f: ["Filter", "f"] }, REST = { v: 1, b: 1, f: 0 };
  const icon = (L, keep) => { const P = R.PALS[R.SET.pal], q = (d, floor) => ["f", "b", "v"].map((n, i) => { const p = n === "b" && keep ? L[d + n] && [[0, 1], [1, 1]] : L[d + n];
    return p ? `<path d="M${p.map(([t, v]) => `${(3 + t * 44).toFixed(1)} ${(floor - 2 + i - v * 10).toFixed(1)}`).join("L")}" stroke="${P[LINE[n][1]]}"/>` : ""; }).join("");
    return `<svg class="si" viewBox="1 0 48 30" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M2 15.5H48" stroke="#5c5c60" style="stroke-width:1"/><g stroke-linejoin="round" stroke-linecap="round">${q("A", 13)}${q("B", 28)}</g></svg>`; };
  const fxIcon = f => { const b = R.FX_BTN.find(x => R.FX_ID[x[0]] === f); return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${b[2]}"/></svg>`; };
  const fxName = f => (R.FX_BTN.find(x => R.FX_ID[x[0]] === f) || [f])[0];
  const badges = fx => fx && fx.length ? `<span class="mx-fx">${fx.slice(0, fx.length > 2 ? 1 : 2).map(f => `<i title="${fxName(f)}">${fxIcon(f)}</i>`).join("")}${fx.length > 2 ? `<i>+${fx.length - 1}</i>` : ""}</span>` : "";
  const tile = (m, keep) => icon(m.lines, keep && !m.bands) + badges(m.fx) + `<span>${esc(m.name)}</span>`;
  const said = m => m.name + (m.fx.length ? ", with " + m.fx.map(fxName).join(" and ") : "");

  /* nine mixes show; the rest scroll inside the same window, and the line under it says so */
  let top = 0, shown = "";
  function roll() {
    const e = $("oTypes"), m = $("oTypesMore"); if (!e || !m) return;
    const k = e.children, over = k.length > 9;
    e.style.maxHeight = over ? k[8].offsetTop + k[8].offsetHeight + "px" : ""; m.hidden = !over; if (!over) return;
    const n = [...k].filter(x => x.offsetTop + x.offsetHeight / 2 > e.scrollTop + e.clientHeight).length;
    m.dataset.n = n; m.innerHTML = `${n ? `${n} more ${n > 1 ? "mixes" : "mix"}` : "Back to the top"}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${n ? "M6 9l6 6 6-6" : "M6 15l6-6 6 6"}"/></svg>`;
  }
  function window9(cur) {                                    // after the tiles were drawn again: where you had scrolled to, or the one just chosen
    const e = $("oTypes"); if (!e) return; roll();
    const t = e.querySelector(".on"), k0 = e.children[0];
    if (cur !== shown && t) { const a = t.offsetTop - k0.offsetTop, z = t.offsetTop + t.offsetHeight; top = a < top ? a : z > top + e.clientHeight ? z - e.clientHeight : top; }
    shown = cur; e.scrollTop = top; roll();
    e.onscroll = () => { top = e.scrollTop; roll(); };
    $("oTypesMore").onclick = () => e.scrollTo({ top: +$("oTypesMore").dataset.n ? e.scrollTop + e.clientHeight : 0, behavior: still ? "auto" : "smooth" });
  }

  /* ---------- another out and in: drag the outlined blocks on the two song strips ----------
     A new spot is only on this phone until you rate it: then your PC gets it, with the rating, and keeps it as one more way. */
  const WK = "tcr-ways", own = o => !!o.data.mine && !o.data.found, drafts = () => { const a = read(WK, []); return Array.isArray(a) ? a : []; }, idOf = w => `${w.a}-${w.b}-${w.sa}-${w.sb}`;
  const sec = (t, i) => (R.song(t).sections || []).find(s => s.i === i);
  const live = o => ((o || {}).data || {}).live || {};
  function make(w) {
    if (w.found) { const c = findWays(w.a, w.b).find(x => x.id === idOf(w)); return c ? foundWay(c, true) : null; }
    const L = Object.values(R.opts()).filter(o => o.a === w.a && o.b === w.b && !own(o) && live(o).def && live(o).def.recipe.mode === w.mode && live(o).def.recipe.shift === w.shift), base = L.find(o => o.id === w.from) || L[0];
    const A = sec(w.a, w.sa), B = sec(w.b, w.sb); if (!base || !A || !B || !A.loop || !B.loop) return null;
    const id = idOf(w), def = M.place(live(base).def, A, B, id), o = { id, pair_code: base.pair_code, opt_code: base.pair_code + " yours", a: w.a, b: w.b, score: 0, rating: null, status: "todo", preview_path: null, updated_at: "",
      data: { mine: true, from: w.from, sent: !!w.sent, name: `Yours · ${A.label} (bar ${A.bar}) → ${B.label} (bar ${B.bar})`, kind: "section", a_sec: A.i, b_sec: B.i, sa: { label: A.label, bar: A.bar }, sb: { label: B.label, bar: B.bar }, why: {}, raw: 0, fam: id, vn: 1,
        variant: null, custom: true, out: "Not rated yet", pv: { style: "blend", fx: [], mix: null }, live: { def, fp: "mine-" + id, files: live(base).files || {}, parts: {} } } };
    return borrow(o);
  }
  function borrow(o) {
    // a stretch your PC already sent for another mix of the same song will do when it covers this one
    for (const k of ["a", "b"]) { const [s0, s1] = TC.span(o, k), len = R.song(o[k]).duration || 1e9;
      const p = Object.values(R.opts()).find(x => !x.data.mine && x[k] === o[k] && live(x).def && ((live(x).parts || {})[k] || {}).path && TC.span(x, k)[0] <= s0 + .5 && Math.min(len, TC.span(x, k)[1]) >= Math.min(len, s1) - .5);
      if (p) o.data.live.parts[k] = live(p).parts[k]; }
    return o;
  }
  /* ---------- the ways TCM finds right here, for two songs your PC has analyzed but sent no such mix of (player/mixfind.js) ----------
     The same ways, scores and definitions as your PC's own; it takes one over once you rate it or ask for it. */
  let MODEL = null; const FOUND = new Map();
  const wantPairs = () => { const L = GAPS.slice(), [a, b] = R.link.pair ? R.link.pair.split("2").map(R.byCode) : []; if (a && b) L.push([a, b]); for (const w of drafts()) if (w.found) L.push([w.a, w.b]); return L; };
  async function readSongs() {                               // only the songs these pairs need: the row has all of them
    const key = (SHARED || {}).model; if (!key || !window.TcMixfind) return;
    if (!MODEL || MODEL.key !== key) { MODEL = { key, songs: {} }; FOUND.clear(); }
    const M1 = MODEL, need = [...new Set(wantPairs().flat())].filter(t => !(("t" + t) in M1.songs)); if (!need.length) return;
    for (let i = 0; i < need.length; i += 40) {
      const part = need.slice(i, i + 40), { data, error } = await R.sb.from("tc_sets").select(["weights", "chunk_w", "min_score", "per_pair", "sound"].map(k => `${k}:value->${k}`).concat(part.map(t => `t${t}:value->songs->t${t}`)).join(",")).eq("id", "_model").maybeSingle();
      if (error || !data) return;                            // offline: tried again on the next look
      const { weights, chunk_w, min_score, per_pair, sound } = data; Object.assign(M1, { weights, chunk_w, min_score, per_pair, sound });
      for (const t of part) M1.songs["t" + t] = data["t" + t] || null;
    }
    FOUND.clear();
  }
  function findWays(a, b) {
    const k = a + "-" + b; if (!MODEL || !MODEL.weights) return [];
    if (!FOUND.has(k)) try { FOUND.set(k, window.TcMixfind.find(MODEL, a, b)); } catch (e) { FOUND.set(k, []); }
    return FOUND.get(k);
  }
  function foundWay(c, sent) {
    const A = R.song(c.a), B = R.song(c.b), sa = sec(c.a, c.a_sec), sb = sec(c.b, c.b_sec), m = MODEL.songs, def = clone(c.def), pc = A.code + "2" + B.code, r = def.recipe; if (!sa || !sb) return null;
    return borrow({ id: c.id, pair_code: pc, opt_code: pc, a: c.a, b: c.b, score: c.score, rating: null, status: "todo", preview_path: null, updated_at: "",
      data: { mine: true, found: true, sent, name: `${{ section: "Section", end: "End to start", layer: "Vocal over" }[c.kind]} · ${sa.label} (bar ${sa.bar}) → ${sb.label} (bar ${sb.bar})`, kind: c.kind, a_sec: c.a_sec, b_sec: c.b_sec, sa: { label: sa.label, bar: sa.bar }, sb: { label: sb.label, bar: sb.bar }, why: c.why, raw: c.score, fam: c.id, vn: 1,
        variant: null, custom: false, out: "Not rated yet", pv: { style: r.style, fx: [], mix: r.mix }, live: { def, fp: ["found", c.id, def.a.grid.analysis_fp, def.b.grid.analysis_fp].join("-"), files: { a: m["t" + c.a].file, b: m["t" + c.b].file }, parts: {} } } });
  }
  // the pairs of the open set your PC has nothing to hear for, and that were found here: they go behind its own list
  const none = key => { const [a, b] = key.split("2").map(R.byCode), S = (MODEL || {}).songs || {}; return !!(S["t" + a] && S["t" + b]) && !findWays(a, b).length; };      // both analyzed, and nothing worth suggesting
  const gaps = () => [...new Set(GAPS.filter(([a, b]) => findWays(a, b).length && !Object.values(R.opts()).some(o => o.a === a && o.b === b && o.rating === 5)).map(([a, b]) => R.song(a).code + "2" + R.song(b).code))];

  function inject() {                                        // after your PC's list came in: its own version of a spot replaces this phone's
    const O = R.opts(); for (const k of Object.keys(O)) if (O[k].data.mine) delete O[k];
    if (!on()) return;
    const keep = drafts().filter(w => !O[idOf(w)]); if (keep.length !== drafts().length) write(WK, keep);
    for (const [a, b] of wantPairs()) for (const c of findWays(a, b)) if (!O[c.id]) { const o = foundWay(c, keep.some(w => w.found && idOf(w) === c.id)); if (o) O[c.id] = o; }
    for (const w of keep) if (!w.found) { const o = make(w); if (o) O[o.id] = o; }
  }
  const mineOK = o => !!(o && o.data.mine && live(o).def);
  const canDrag = o => on() && !o.data.variant && !!live(o).def && R.liveOK(o) && !!(sec(o.a, o.data.a_sec) || {}).loop && !!(sec(o.b, o.data.b_sec) || {}).loop;
  const bars = s => Math.max(1, s.bars || 1);
  function card(o, isOn) {                                   // the two songs, big enough to take hold of
    const strip = (d, tid, i) => { const S = R.song(tid).sections || [], tot = S.reduce((n, s) => n + bars(s), 0); let at = 0, l = 0, w = 0;
      const html = S.map((s, k) => { if (s.i === i) { l = at; w = bars(s); } at += bars(s); return `<i class="${s.i === i ? "hl" : ""}" style="flex:${bars(s)} 0 0;background:${R.SECN[k % 8]}"></i>`; }).join(""), s = sec(tid, i) || {}, k = S.findIndex(x => x.i === i);
      return { mid: (l + w / 2) / tot * 100, html: `<span class="trk" data-t="${d}">${html}${isOn ? `<button type="button" class="blk" data-b="${d}" role="slider" aria-valuemin="0" aria-valuemax="${S.length - 1}" aria-valuenow="${k}" aria-valuetext="${esc(s.label)}, bar ${s.bar}" aria-label="Where ${esc(R.shortT(R.song(tid)))} ${d === "a" ? "goes out" : "comes in"}" style="left:${l / tot * 100}%;width:max(12px,${w / tot * 100}%)"><i style="background:${R.SECN[k % 8]}"></i></button>` : ""}</span>` }; };
    const a = strip("a", o.a, o.data.a_sec), b = strip("b", o.b, o.data.b_sec), sa = o.data.sa || {}, sb = o.data.sb || {};
    return `<span class="map">${a.html}<svg width="100%" height="4" aria-hidden="true"><line x1="${a.mid.toFixed(1)}%" y1="0" x2="${b.mid.toFixed(1)}%" y2="4"/></svg>${b.html}</span><span class="wc"><b>${esc(sa.label || "?")} → ${esc(sb.label || "?")}</b> Out bar ${esc(sa.bar ?? "?")} · In bar ${esc(sb.bar ?? "?")}${o.data.custom ? " · Yours" : ""}</span>`;
  }
  let G = null;                                              // the block being dragged
  function moveTo(d, i) {
    const o = R.opts()[ui.sel]; if (!o || !canDrag(o)) return false;
    const S = R.song(o[d]).sections || [], s = S.find(x => x.i === i), was = d === "a" ? o.data.a_sec : o.data.b_sec;
    if (!s || !s.loop || i === was || (d === "a" && s === S[0])) return false;
    const r = live(o).def.recipe, again = own(o) && !o.data.sent && R.rating(o.id) == null;      // still being placed: it moves. Anything else stays, and yours goes beside it
    const w = { a: o.a, b: o.b, sa: d === "a" ? i : o.data.a_sec, sb: d === "b" ? i : o.data.b_sec, mode: r.mode, shift: r.shift, from: again ? o.data.from : o.id, at: Date.now() }, id = idOf(w);
    if (!PL.paused) { G && (G.play = true); PL.stop(); }
    PL.paused = true; PL.pos = 0; if (ui.cmp) ui.cmp.run = false; if (ui.pend) R.undo();
    if (!R.opts()[id]) {
      const dr = make(w); if (!dr) return false;
      write(WK, drafts().filter(x => x.sent || !(x.a === w.a && x.b === w.b)).concat(w));             // one that isn't rated yet per two songs
      for (const [k, x] of Object.entries(R.opts())) if (own(x) && !x.data.sent && x.a === w.a && x.b === w.b) delete R.opts()[k];
      R.opts()[id] = dr;
    } else if (!R.ways().some(x => x.id === id)) {                                                    // your PC has it, but it can't play here
      if (G && G.told !== id) { G.told = id; R.toast("TCM has this one, but it isn't on your phone yet. Tap All ways to ask for it."); }
      return false;
    } else if (again) { delete R.opts()[o.id]; write(WK, drafts().filter(x => idOf(x) !== o.id)); }   // dropped on one that is already there: that one
    ui.sel = id; R.renderOne(); grab(); return true;
  }
  const grab = () => { const e = G && $("oRow").querySelector(`[aria-pressed="true"] [data-b="${G.d}"]`); if (e) e.classList.add("dr"); };
  function bindRow() {
    const row = $("oRow"); if (!row || row.dataset.mx) return; row.dataset.mx = 1;
    row.addEventListener("pointerdown", e => { const b = e.target.closest("[data-b]"); if (!b || G || e.button) return; e.preventDefault(); row.setPointerCapture(e.pointerId);
      const r = b.getBoundingClientRect(), t = b.parentNode.getBoundingClientRect(); G = { id: e.pointerId, d: b.dataset.b, dx: r.x + r.width / 2 - e.clientX, x: t.x, w: t.width, play: false }; row.style.overflowX = "hidden"; grab(); });
    row.addEventListener("pointermove", e => { if (!G || e.pointerId !== G.id) return; const o = R.opts()[ui.sel]; if (!o) return;
      const S = R.song(o[G.d]).sections || [], n = S.reduce((q, s) => q + bars(s), 0), at = (e.clientX + G.dx - G.x) / G.w * n; let k = 0, m = 0;
      for (; k < S.length - 1 && at >= m + bars(S[k]); k++) m += bars(S[k]); if (S[k]) moveTo(G.d, S[k].i); });
    const go = e => { if (!G || e.pointerId !== G.id) return; const g = G; G = null; row.style.overflowX = ""; row.querySelectorAll(".dr").forEach(x => x.classList.remove("dr"));
      const o = R.opts()[ui.sel]; if (g.play && o && R.tcOK(o)) R.loadPlay(o); };                     // it was playing: hear the new spot
    row.addEventListener("pointerup", go); row.addEventListener("pointercancel", go);
    row.addEventListener("touchmove", e => { if (G) e.preventDefault(); }, { passive: false });       // the page and the row stay still under a block
    row.addEventListener("click", e => { if (e.target.closest("[data-b]")) e.stopPropagation(); }, true);
    row.addEventListener("keydown", e => { const b = e.target.closest("[data-b]"), q = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (!b || !q) return; e.preventDefault(); const o = R.opts()[ui.sel], d = b.dataset.b, S = R.song(o[d]).sections;
      const s = S[S.findIndex(x => x.i === (d === "a" ? o.data.a_sec : o.data.b_sec)) + q]; if (s && moveTo(d, s.i)) $("oRow").querySelector(`[aria-pressed="true"] [data-b="${d}"]`).focus(); });
  }
  // your PC has to know the spot before it gets the rating of it
  function tellWay(o) {
    if (!o || !o.data.mine || o.data.sent) return;
    const r = live(o).def.recipe, found = o.data.found ? { found: true } : null; o.data.sent = true;
    write(WK, found ? drafts().concat({ a: o.a, b: o.b, sa: o.data.a_sec, sb: o.data.b_sec, found: 1, sent: 1, at: Date.now() }) : drafts().map(w => idOf(w) === o.id ? Object.assign(w, { sent: 1 }) : w));
    add([{ op: "add_way", a: o.a, b: o.b, a_sec: o.data.a_sec, b_sec: o.data.b_sec, keylock: r.mode === "keylock", shift: r.shift, ...found }]);
  }

  /* ---------- the editor: the picture nearly as wide as the screen, one line at a time ---------- */
  let REV = 0, E = null, drag = null, raf = 0, closing = false;
  const I = { x: "M6 6l12 12M18 6L6 18", un: "M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3", re: "M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3", minus: "M5 12h14", plus: "M5 12h14M12 5v14", lock: "M6 11h12v9H6zM8 11V8a4 4 0 018 0v3" };
  const ic = k => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[k]}"/></svg>`;
  const opt = () => E && R.opts()[E.opt], beats = () => R.barsFor(opt()) * 4;
  const flat = q => q === "b" && E.how === "one" && !E.both && !E.bands;      // one of the two parts has no bass, so in this transition nothing changes over: the bass stays up, as the Transition Editor draws it
  const pts = k => !flat(k[1]) && E.S.lines[k] || [[0, REST[k[1]]], [1, REST[k[1]]]], fixed = (k, i) => i === (k[0] === "A" ? 0 : pts(k).length - 1);      // A plays alone before the mix and B after it
  const same = () => JSON.stringify(E.S) === JSON.stringify(E.from);
  const geo = (w, h) => { const m = w < 700 ? .1 : .12, l = w * m, r = w * (1 - m), mid = h / 2, pad = 16, off = { v: 0, b: 9, f: 18 };
    return { l, r, mid, X: t => l + t * (r - l), T: x => (x - l) / (r - l), Y: (d, n, v) => (d === "A" ? mid : h) - pad - v * (mid - pad * 2 - off[n]), V: (d, n, y) => ((d === "A" ? mid : h) - pad - y) / (mid - pad * 2 - off[n]) }; };
  const draftOf = o => E && o && E.opt === o.id ? E : null;                                            // what plays while you edit (Research tcDef)
  const change = f => { R.tcChange(() => { f(); E.rev = ++REV; E.own = { id: "own_00000000", name: "Edited", lines: clone(E.S.lines), at: clone(E.S.at), hp: E.hp, bands: E.bands, cut: E.cut }; }); show(); };
  const did = was => { if (JSON.stringify(was) !== JSON.stringify(E.S)) { E.un.push(was); E.re = []; } };

  // how: "one" = the pencil, only this transition; "new" = the New tile; anything else = Research's own Edit button, as it always was
  function open(how) {
    const o = R.opts()[ui.sel]; if (!on() || !o || !R.tcOK(o) || !R.liveOK(o) || E) return;
    if (ui.cmp) ui.cmp.run = false; if (ui.pend) R.undo();
    const id = R.tcStyle(o), m = get(id), def = R.tcDef(o).def, L = M.lines(def), fx = def.recipe.fx.slice().sort(), base = m ? { fx: m.fx.slice().sort(), level: levelOf(m) } : { fx: R.liveFx(o).slice().sort(), level: R.ownLevel(o) }, lev = f => f.includes("reverb");
    const at0 = clone((m && m.at) || {}), S = { lines: L.lines, at: at0, fx, level: lev(fx) ? R.tcLevel(o) : 100 };
    E = { how: how === "one" || how === "new" ? how : "", opt: o.id, id, name: m ? m.name : R.styleName(id === "tower" ? R.ownStyle(o) : id), mine: !!m && !m.only, S, from: clone({ lines: L.lines, at: at0, fx: base.fx, level: lev(base.fx) ? base.level : 100 }), hp: L.hp, bands: L.bands, cut: L.cut, both: def.recipe.both_bass, act: "v", sel: null, un: [], re: [], rev: ++REV };
    E.own = { id: "own_00000000", name: "Edited", lines: clone(S.lines), at: clone(S.at), hp: L.hp, bands: L.bands, cut: L.cut };
    const s = document.createElement("section"); s.id = "mxEd"; s.className = "mx-scr"; s.setAttribute("role", "dialog"); s.setAttribute("aria-modal", "true"); s.setAttribute("aria-label", "Edit mix");
    s.innerHTML = `<div class="mx-top"><button type="button" class="mx-key sq" id="mxX" aria-label="Close the editor">${ic("x")}</button><h1><span id="mxName"></span><small id="mxState"></small></h1><button type="button" class="mx-key go" id="mxSave">Save</button></div>
      <div class="mx-sg"><b>A</b>${esc(R.shortT(R.song(o.a)))}</div><div class="mx-pic" id="mxPic"><canvas aria-label="The mix. Drag a dot, or pull a line."></canvas><i class="hd" hidden></i></div><div class="mx-sg"><b>B</b>${esc(R.shortT(R.song(o.b)))}</div><div class="mx-rul" id="mxRul"></div>
      <div class="mx-rd"><p id="mxRead" aria-live="polite"></p><button type="button" class="mx-key" id="mxRem">Remove dot</button><button type="button" class="mx-key sq" id="mxUn" aria-label="Undo">${ic("un")}</button><button type="button" class="mx-key sq" id="mxRe" aria-label="Redo">${ic("re")}</button></div>
      <div class="mx-lines" id="mxLines">${Object.entries(LINE).map(([k, [n, c]]) => `<button type="button" data-l="${k}" style="--c:${R.PALS[R.SET.pal][c]}">${n}</button>`).join("")}</div>
      <div class="o-try icons mx-efx"><div class="o-fx" id="mxFx">${R.FX_BTN.map(([c, name, d]) => `<button type="button" data-fx="${R.FX_ID[c]}" aria-label="${esc(name)}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg><span>${c}</span></button>`).join("")}</div></div>
      <div class="o-tr" id="mxTr"><div class="c"><button type="button" data-t="oBack" aria-label="Back to B in">${R.ICON.back}</button>B in</div><div class="c"><button type="button" data-t="oBars" aria-label="Overlap length: tap for another"><b></b></button>Bars</div><button type="button" class="o-play" data-t="play"></button><div class="c"><button type="button" data-t="oLoop" aria-label="Loop: play it again from the top">${R.ICON.loop}</button>Loop</div></div>`;
    const from = $("oWaveBox").getBoundingClientRect(); document.body.append(s); document.body.classList.add("mx-open");
    try { history.pushState({ mx: 1 }, ""); } catch (e) {}
    bind(s); show();
    const b = $("mxPic").getBoundingClientRect();
    if (!still && s.animate) $("mxPic").animate([{ transformOrigin: "0 0", transform: `translate(${from.x - b.x}px,${from.y - b.y}px) scale(${from.width / b.width},${from.height / b.height})` }, { transformOrigin: "0 0", transform: "none" }], { duration: 220, easing: "ease-out" });
    if (JSON.stringify(E.S) !== JSON.stringify(E.from) || !PL.paused) change(() => {}); $("mxX").focus({ preventScroll: true });
  }
  const back = () => { if (history.state && history.state.mx) { closing = true; history.back(); } };
  function shut(f) { const el = $("mxEd"); if (!E) return; R.tcChange(() => { E = null; drag = null; f && f(); }); cancelAnimationFrame(raf); raf = 0; if (el) el.remove(); document.body.classList.remove("mx-open"); back(); }
  function askClose() {
    if (same()) return shut();
    R.sheet(`<h2 class="h" id="shTitle">Save your changes first?</h2>${E.how ? "" : `<p class="small muted">You changed ${esc(E.name)}.</p>`}<button type="button" class="mx-key go" id="mxYes">Save</button><div class="mx-two"><button type="button" class="mx-key" id="mxNo">Don't save</button><button type="button" class="mx-key" data-close>Keep editing</button></div>`);
    $("mxYes").onclick = save1; $("mxNo").onclick = () => { R.closeSheet(); shut(); };
  }
  window.addEventListener("popstate", () => { if (closing) { closing = false; return; } const go = E ? askClose : $("mxPan") ? panDone : null; if (!go) return; if (E && !same()) try { history.pushState({ mx: 1 }, ""); } catch (e) {} if ($("sheetRoot").innerHTML) R.closeSheet(); go(); });

  function show() {
    if (!E || !$("mxEd")) return; const o = opt(); if (!o) return shut();
    const n = beats(), B = n / 4, s = E.sel;
    $("mxName").textContent = { one: "Edit transition", new: "New tile" }[E.how] || E.name; $("mxState").textContent = E.how === "one" ? (editOf(o) && editOf(o).id !== E.id ? "Replaces your earlier edit here" : "Only this transition") : E.how === "new" ? "For any song" : same() ? (E.mine ? "Your mix" : "Built-in mix") : "Changed, not saved"; $("mxSave").disabled = same(); $("mxUn").disabled = !E.un.length; $("mxRe").disabled = !E.re.length;
    $("mxLines").querySelectorAll("[data-l]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.l === E.act)));
    $("mxFx").querySelectorAll("[data-fx]").forEach(b => { const x = E.S.fx.includes(b.dataset.fx); b.classList.toggle("on", x); b.setAttribute("aria-pressed", String(x)); });
    const g = geo($("mxPic").clientWidth || 300, 1), st = B > 16 ? 4 : B > 8 ? 2 : 1; let r = ""; for (let i = 0; i < B; i += st) if (!i || B - i >= st) r += `<span style="left:${g.X(i / B)}px">${i ? i + 1 : "B in"}</span>`; $("mxRul").innerHTML = r + `<span style="left:${g.X(1)}px">A out</span>`;
    const bl = s && s.fx && E.S.fx.includes(s.fx) && where(s.fx), said1 = f => { const b = Math.round(f * n); return b >= n ? "A out" + (b > n ? ` +${b - n} beats` : "") : `bar ${Math.floor(b / 4) + 1}.${b % 4 + 1}`; };      // bar.beat: one line, so nothing moves
    const p = s && !s.fx && E.S.lines[s.k];
    if (p && p[s.i]) { const [t, v] = p[s.i], b = t * n, pc = Math.round(v * 100), end = fixed(s.k, s.i);
      $("mxRead").innerHTML = `<b>${LINE[s.k[1]][0]} ${s.k[0]}: ${s.k[1] === "f" ? (pc ? pc + "% in" : "open") : pc + "%"}</b>${end ? (s.k[0] === "A" ? "A plays alone before this" : "B plays alone after this") : t === 0 ? "B in" : t === 1 ? "A out" : `Bar ${Math.floor(b / 4 + 1e-6) + 1}, beat ${Math.round(b % 4) % 4 + 1}`}`; $("mxRem").disabled = s.i === 0 || s.i === p.length - 1; }
    else if (bl) { $("mxRead").innerHTML = `<b>${fxName(s.fx)}</b>${said1(bl[0]).replace(/^b/, "B")} to ${said1(bl[1])}`; $("mxRem").disabled = true; }
    else { $("mxRead").textContent = E.act === "b" && !E.both && !E.bands ? "One of these two parts has no bass, so the bass stays up here." + (E.how === "one" ? "" : " Your bass line counts for other songs.") : "Tap a line to add a dot."; $("mxRem").disabled = true; }
    controls(); draw();
  }
  let cols = null;                                           // the two waveforms at this size, kept while you drag
  function waves(w, h) {
    const o = opt(), hv = R.heard(o), gm = R.geom(hv), wa = R.waveGet(o.a), wb = R.waveGet(o.b), n = beats(), key = [o.id, n, w, h, wa && wa.state, wb && wb.state].join("|");
    if (cols && cols.key === key) return cols;
    const g = geo(w, h), t = hv.def.tempo, side = (wv, map, secs, d) => { const out = []; if (!wv || wv.state !== "ok") return out;
      for (let x = 0; x < w; x += 2) { const f = g.T(x); if (d === "A" ? f > 1 : f < 0) continue; const s0 = map(gm.bIn + M.timeAt(t, f * n)), s1 = map(gm.bIn + M.timeAt(t, g.T(x + 2) * n)); if (s0 == null) continue;
        const fa = Math.max(0, Math.floor(s0 * wv.rate)), fb = Math.min(wv.n, Math.max(fa + 1, Math.floor((s1 != null && s1 > s0 ? s1 : s0 + .05) * wv.rate))), m = [0, 0, 0];
        for (let q = fa; q < fb; q++) for (let b = 0; b < 3; b++) m[b] = Math.max(m[b], wv.data[q * 3 + b]);
        let k = 0; while (k < secs.length - 1 && s0 >= secs[k + 1].t0) k++;
        out.push([x, f, m[0] / 255, Math.max(m[1] * .74, m[2] * .5) / 255, R.SECN[k % 8]]); }
      const top = Math.max(.4, ...out.map(q => Math.max(q[2], q[3]))); for (const q of out) { q[2] /= top; q[3] /= top; } return out; };
    return cols = { key, A: side(wa, gm.mapA, gm.A.sections || [], "A"), B: side(wb, gm.mapB, gm.B.sections || [], "B"), wait: [wa, wb].some(x => x && x.state === "loading") };
  }
  function draw() {
    const cv = $("mxPic").querySelector("canvas"), w = cv.clientWidth, h = cv.clientHeight, k = window.devicePixelRatio || 1; if (!w || !h) return;
    if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
    const c = cv.getContext("2d"), g = geo(w, h), P = R.PALS[R.SET.pal], n = beats(), L = E.S.lines, at = (d, q, t) => M.lineAt(pts(d + q), Math.max(0, Math.min(1, t))), W = waves(w, h); c.setTransform(k, 0, 0, k, 0, 0);
    c.clearRect(0, 0, w, h); c.fillStyle = "#ffffff0d"; c.fillRect(g.l, 0, g.r - g.l, h);
    const bass = (E.both || E.bands) && L.Ab && L.Bb;
    for (const [d, floor] of [["A", g.mid], ["B", h]]) for (const [x, t, lo, hi, col] of W[d]) { const v = at(d, "v", t) * (1 - .45 * at(d, "f", t)) * (g.mid - 14), a = lo * (bass ? at(d, "b", t) : 1) * v, b = hi * v; c.fillStyle = col; c.globalAlpha = .36; c.fillRect(x, floor - Math.max(a, b), 1.5, Math.max(a, b)); c.globalAlpha = .4; c.fillRect(x, floor - b, 1.5, b); }
    c.globalAlpha = 1; if (W.wait) setTimeout(() => E && draw(), 400);
    const v1 = (x, dash) => { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); };
    c.lineWidth = 1; c.strokeStyle = "#5c5c60"; c.beginPath(); c.moveTo(0, g.mid + .5); c.lineTo(w, g.mid + .5); c.stroke();
    c.strokeStyle = "#ffffff17"; for (let i = 1; i < n / 4; i++) v1(Math.round(g.X(i * 4 / n)) + .5);
    c.setLineDash([3, 3]); c.strokeStyle = "#8a8a96"; v1(Math.round(g.X(0)) + .5); v1(Math.round(g.X(1)) + .5); c.setLineDash([]);
    for (const { k, a, z, y, H } of blocks()) { const on = E.sel && E.sel.fx === k, name = fxName(k), l = Math.max(0, a), r = Math.min(w, z), tw = c.measureText(name).width;
      c.font = "600 13px system-ui, sans-serif"; c.textBaseline = "middle"; c.fillStyle = "#c4c4c8"; c.globalAlpha = .09; c.fillRect(l, 0, r - l, g.mid); c.globalAlpha = 1;
      c.beginPath(); c.roundRect(l, y, Math.max(8, r - l), H, 6); c.fillStyle = on ? "#5a5a62" : "#3a3a40"; c.globalAlpha = .92; c.fill(); c.globalAlpha = 1; c.lineWidth = on ? 2 : 1; c.strokeStyle = on ? "#fff" : "#8a8a96"; c.stroke();
      c.fillStyle = on ? "#fff" : "#c4c4c8"; if (canMove()) for (const x of k === "loop_roll" ? [l + 5] : [l + 5, r - 8]) c.fillRect(x, y + H * .25, 3, H * .5);
      const fits = r - l > tw + 30, tx = fits ? l + 15 : l - tw - 8 > 0 ? l - tw - 8 : r + 8; if (!fits) { c.globalAlpha = .75; c.fillStyle = "#0d0d0e"; c.fillRect(tx - 4, y + 3, tw + 8, H - 6); c.globalAlpha = 1; } c.fillStyle = "#fff"; c.fillText(name, tx, y + H / 2 + 1); }
    for (const q of ["f", "b", "v"].filter(x => x !== E.act).concat(E.act)) for (const d of "AB") { const act = q === E.act; if (!L[d + q] && !act) continue;
      const p = pts(d + q), xy = p.map(([t, v]) => [g.X(t), g.Y(d, q, v)]), dim = act ? 1 : .42; if (d === "A") xy.unshift([0, xy[0][1]]); else xy.push([w, xy[xy.length - 1][1]]);
      c.strokeStyle = P[LINE[q][1]]; c.lineJoin = "round"; c.beginPath(); xy.forEach((z, i) => i ? c.lineTo(...z) : c.moveTo(...z)); c.globalAlpha = .25 * dim; c.lineWidth = act ? 9 : 6; c.stroke(); c.globalAlpha = dim; c.lineWidth = act ? 3.5 : 2.25; c.stroke();
      if (act && !flat(q)) p.forEach(([t, v], i) => { const s = E.sel && !E.sel.fx && E.sel.k === d + q && E.sel.i === i, x = g.X(t), y = g.Y(d, q, v); if (s) { c.globalAlpha = .3; c.beginPath(); c.arc(x, y, 22, 0, 7); c.fillStyle = P[LINE[q][1]]; c.fill(); c.globalAlpha = 1; } c.beginPath(); c.arc(x, y, s ? 11 : fixed(d + q, i) ? 5 : 8.5, 0, 7); c.fillStyle = s ? "#fff" : "#0d0d0e"; c.fill(); c.lineWidth = 3; c.stroke(); });
      c.globalAlpha = 1; }
    head();
  }
  function head() {
    const o = opt(), e = $("mxPic") && $("mxPic").querySelector(".hd"); if (!e || !o) return; const is = PL.is(o) && (!PL.paused || PL.pos > 0); e.hidden = !is;
    if (is) { const gm = R.geom(R.heard(o)), x = geo($("mxPic").clientWidth, 1).X(gm.beat(PL.time) / beats()); e.hidden = x < 0 || x > $("mxPic").clientWidth; e.style.transform = `translateX(${x}px)`; }
  }
  function controls() {
    const tr = $("mxTr"), o = opt(); if (!tr || !o) return; const p = PL.playing(o), b = tr.querySelector("[data-t=play]"), l = tr.querySelector("[data-t=oLoop]");
    b.innerHTML = p ? R.ICON.pause : R.ICON.play; b.setAttribute("aria-label", p ? "Pause" : "Play"); tr.querySelector("[data-t=oBars] b").textContent = beats() / 4; l.classList.toggle("on", R.SET.loop); l.setAttribute("aria-pressed", String(R.SET.loop));
    if (p && !raf) { const step = () => { raf = 0; if (!E) return; head(); if (!PL.paused) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); } else head();
  }

  // the effects as blocks: [start, end, the moment A is caught], in shares of the overlap; where nobody moved them, from what plays
  const where = k => { if (drag && drag.fx === k && E.S.at[k]) return E.S.at[k]; const hv = R.heard(opt()), gm = R.geom(hv), n = beats(), s = R.fxSpans(gm, hv.def, hv.def.recipe.fx).find(x => x.k === k); if (!s) return null; const f = x => gm.beat(x) / n; return k === "reverb" ? [f(s.t0), f(s.full), f(s.out)] : [f(s.t0), f(s.full)]; };
  function blocks() { const cv = $("mxPic").querySelector("canvas"), g = geo(cv.clientWidth, cv.clientHeight), L = E.S.fx.map(k => [k, where(k)]).filter(x => x[1]), H = Math.max(18, Math.min(30, (g.mid - 44) / Math.max(1, L.length) - 4)); return L.map(([k, w], i) => ({ k, w, a: g.X(w[0]), z: g.X(w[1]), y: 34 + i * (H + 4), H })); }
  const canMove = () => !!(SHARED || {}).mix_at;             // an older PC would forget where they were put
  function grabFx(x, y, wide) { if (!canMove()) return null; const cw = $("mxPic").clientWidth; for (const b of blocks()) { const l = Math.max(0, b.a), r = Math.min(cw, b.z), pad = wide ? 10 : 4; if (y < b.y - 2 || y > b.y + b.H + 2 || x < l - pad || x > r + pad) continue; const e = Math.min(wide ? 22 : 14, Math.max(8, (r - l) / 3)); return { ...b, part: x < l + e ? "a" : x > r - e ? "z" : "all" }; } return null; }
  const RING = { echo: 1, reverb: 1 };
  function put(k, w0, part, df) {                            // whole beats; a block can't leave the part where A still plays, only what rings on can
    const n = beats(), q = v => Math.round(v * n) / n, min = (k === "loop_roll" ? 2 : 1) / n, ring = RING[k], C = (v, a, b) => Math.max(a, Math.min(b, v)); let [s, e, m] = w0;
    if (k === "reverb") { if (part === "a") s = C(q(s + df), Math.max(0, m - 16 / n), m - min); else if (part === "z") e = C(q(e + df), m + 2 / n, m + 16 / n); else { const d = C(q(s + df), 0, 1 - (m - s)) - s; s += d; e += d; m += d; } return [s, e, m]; }
    if (k === "loop_roll") return [C(q(s + df), 0, e - min), e];      // the sound engine can't go back to the song after a roll yet, so it ends where A leaves
    if (part === "a") s = C(q(s + df), k === "echo" ? 1 / n : 0, Math.min(ring ? 1 : 9, e - min)); else if (part === "z") e = C(q(e + df), s + (k === "echo" ? 2 / n : min), ring ? s + 16 / n : 1); else { const d = C(q(s + df), k === "echo" ? 1 / n : 0, ring ? 1 : 1 - (e - s)) - s; s += d; e += d; }
    return [s, e]; }
  function bind(s) {
    const pic = $("mxPic"), cv = pic.querySelector("canvas"), hop = (a, b) => { if (!a.length || drag) return; change(() => { b.push(clone(E.S)); E.S = a.pop(); E.sel = null; }); };
    $("mxX").onclick = askClose; $("mxSave").onclick = save1; $("mxUn").onclick = () => hop(E.un, E.re); $("mxRe").onclick = () => hop(E.re, E.un);
    $("mxRem").onclick = () => change(() => { const w = clone(E.S); E.S.lines[E.sel.k].splice(E.sel.i, 1); E.sel = null; did(w); });
    $("mxLines").onclick = e => { const b = e.target.closest("[data-l]"); if (b) { E.act = b.dataset.l; E.sel = null; show(); } };
    $("mxFx").onclick = e => { const b = e.target.closest("[data-fx]"); if (b) change(() => { const w = clone(E.S), f = b.dataset.fx; E.S.fx = E.S.fx.includes(f) ? E.S.fx.filter(x => x !== f) : [...E.S.fx, f].sort(); if (!E.S.fx.includes("reverb")) E.S.level = 100; delete E.S.at[f]; E.sel = E.S.fx.includes(f) ? { fx: f } : null; did(w); }); };
    window.TcLevel && TcLevel.hold($("mxFx"), '[data-fx="reverb"]', b => { const r = b.getBoundingClientRect(), w = clone(E.S); if (!E.S.fx.includes("reverb")) change(() => { E.S.fx = [...E.S.fx, "reverb"].sort(); }); E.un.push(w); E.re = [];
      TcLevel.open({ name: "Reverb", value: E.S.level, x: r.left + r.width / 2, y: r.top, onlevel: v => { if (E) change(() => { E.S.level = v; }); } }); });
    $("mxTr").onclick = e => { const b = e.target.closest("[data-t]"); if (!b) return; if (b.dataset.t !== "play") { $(b.dataset.t).click(); return show(); }
      const o = opt(); R.ctx(); if (PL.playing(o)) PL.pause(); else if (PL.is(o) && PL.pos > 0) PL.start(o, PL.pos); else { const gm = R.geom(R.heard(o)); R.loadPlay(o, Math.max(0, gm.bIn - R.barLen(o))); } controls(); };
    s.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); $(e.shiftKey ? "mxRe" : "mxUn").click(); } else if (e.key === "Escape" && !$("sheetRoot").innerHTML) askClose(); });
    const spot = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    pic.onpointerdown = e => { if (drag || e.button) return; const [x, y] = spot(e), g = geo(cv.clientWidth, cv.clientHeight), d = y < g.mid ? "A" : "B", t = Math.max(0, Math.min(1, g.T(x))), n = beats();
      // a dot of the chosen line first, then the nearest line; the chosen line wins when they are close
      const block = grabFx(x, y, e.pointerType !== "mouse"), onDot = pts(d + E.act).some(([a, v], i) => !flat(E.act) && !fixed(d + E.act, i) && Math.hypot(g.X(a) - x, g.Y(d, E.act, v) - y) < 16);
      if (block && !onDot) { e.preventDefault(); pic.setPointerCapture(e.pointerId); E.sel = { fx: block.k }; drag = { id: e.pointerId, was: clone(E.S), fx: block.k, part: block.part, w: block.w.slice(), g, x, y, far: Math.max(0, block.z - cv.clientWidth), moved: false }; return show(); }
      const dot = q => { let b = null; if (!flat(q)) pts(d + q).forEach(([a, v], i) => { const z = Math.hypot(g.X(a) - x, g.Y(d, q, v) - y); if (z < 30 && !fixed(d + q, i) && (!b || z < b.z)) b = { z, i }; }); return b; }, far = q => Math.abs(g.Y(d, q, M.lineAt(pts(d + q), t)) - y);
      let q = E.act, hit = dot(q); const still0 = d === "A" ? 0 : pts(d + q).length - 1, [t0, v0] = pts(d + q)[still0];
      if (!hit && !flat(q) && Math.hypot(g.X(t0) - x, g.Y(d, q, v0) - y) < 22) { E.sel = { k: d + q, i: still0 }; return show(); }
      if (!hit) { const near = Object.keys(LINE).filter(z => z === E.act || E.S.lines[d + z]).map(z => [z, far(z) - (z === E.act ? 16 : 0)]).sort((a, b) => a[1] - b[1])[0]; if (near[1] > 34) { E.sel = null; return show(); } if (near[0] !== q) { q = near[0]; hit = dot(q); } }
      if (flat(q)) { E.act = q; E.sel = null; return show(); }
      const key = d + q, was = clone(E.S); let i; if (!hit && pts(key).length >= 40) return R.toast("This line has as many dots as fit. Remove one first.");
      e.preventDefault(); pic.setPointerCapture(e.pointerId); E.act = q; const p = E.S.lines[key] = clone(pts(key));
      if (hit) i = hit.i; else { const s = Math.max(1, Math.min(n - 1, Math.round(t * n))) / n; i = p.findIndex(z => z[0] > t); if (i < 1) i = i === 0 ? 1 : p.length - 1; p.splice(i, 0, [Math.max(p[i - 1][0], Math.min(p[i][0], s)), Math.round(M.lineAt(p, t) * 100) / 100]); }
      // a sudden change is two dots a beat apart: they move sideways together, so the change moves
      const pal = hit && [i - 1, i + 1].find(j => j > 0 && j < p.length - 1 && i > 0 && i < p.length - 1 && Math.abs(p[j][0] - p[i][0]) * n < 1.01 && Math.abs(p[j][1] - p[i][1]) >= .5);
      E.sel = { k: key, i }; drag = { id: e.pointerId, was, key, i, pal: pal || null, gap: pal ? p[pal][0] - p[i][0] : 0, g, q, d, n, add: !hit, x, y, dx: g.X(p[i][0]) - x, dy: g.Y(d, q, p[i][1]) - y, moved: false }; show(); };
    pic.onpointermove = e => { if (!drag || e.pointerId !== drag.id) return; const [x, y] = spot(e), { g, i, pal, n } = drag, p = E.S.lines[drag.key]; if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 4) return; drag.moved = true;
      if (drag.fx) { const dx = x - drag.x - (drag.part === "z" ? drag.far : 0); E.S.at[drag.fx] = put(drag.fx, drag.w, drag.part, dx / (drag.g.r - drag.g.l)); return show(); }
      let v = Math.max(0, Math.min(1, g.V(drag.d, drag.q, y + drag.dy))), t = p[i][0]; if (v < .03) v = 0; if (v > .97) v = 1; v = Math.round(v * 100) / 100;
      if (i > 0 && i < p.length - 1) { t = Math.round(g.T(x + drag.dx) * n) / n; const lo = Math.min(i, pal ?? i), hi = Math.max(i, pal ?? i), a = pal != null && pal < i ? -drag.gap : 0, z = pal != null && pal > i ? drag.gap : 0; const gap = j => fixed(drag.key, j) ? 1 / n : 0;
        t = Math.max(p[lo - 1][0] + gap(lo - 1) + a, Math.min(p[hi + 1][0] - gap(hi + 1) - z, t)); }
      if (pal != null) p[pal] = [t + drag.gap, p[pal][1]]; p[i] = [t, v]; show(); };
    pic.onpointerup = pic.onpointercancel = e => { if (!drag || e.pointerId !== drag.id) return; const g = drag; drag = null; if (g.fx) { if (g.moved) change(() => did(g.was)); else show(); return; } if (!g.moved && !g.add) { E.S = g.was; if (!E.S.lines[g.key]) E.sel = null; return show(); } change(() => did(g.was)); };
    new ResizeObserver(() => { if (E && s.isConnected) show(); }).observe(pic);
  }

  /* ---------- saving: a built-in mix can only become a new one ---------- */
  const names = () => [...Object.values(R.MIXN), "Low-pass", "3-band", "High-pass", "Fade in, cut", "Quick cut"];
  const save1 = () => E.how === "one" ? saveOne() : saveSheet();
  function drawn(name) {
    const r4 = t => Math.round(t * 1e4) / 1e4, lines = {}, at = Object.entries(E.S.at).filter(([f]) => E.S.fx.includes(f)).map(([f, w]) => [f, w.map(r4)]); for (const q in E.S.lines) lines[q] = E.S.lines[q] && E.S.lines[q].map(([t, v]) => [r4(t), v]);
    return Object.assign({ id: "own_" + hex(8), name, lines, hp: E.hp, bands: E.bands, cut: E.cut, fx: E.S.fx.slice() }, E.S.fx.includes("reverb") && E.S.level !== 100 ? { reverb_level: E.S.level } : {}, at.length ? { at: Object.fromEntries(at) } : {});
  }
  function saveOne() {                                       // only this transition: nothing to name or choose
    const o = opt(), was = editOf(o); if (!was && state().mixes.length >= 60) { R.closeSheet(); return R.toast("Your PC keeps 60 mixes and edits of your own, and that's how many you have."); }
    const mix = drawn(editKey(o)); R.closeSheet(); add([Object.assign({ op: "save_mix", mix }, was ? { replaces: was.id } : {})]);
    shut(() => { R.setStyle(mix.id); ui.fx = ui.rv = null; });                                    // its tile lights up, and Use in set is there again: no message on top of them
  }
  function saveSheet() {
    const st = state(), used = [...names(), EDITED, ...st.tiles.map(m => m.name)].map(x => x.toLowerCase()), own = E.mine && st.tiles.find(m => m.id === E.id), fresh = E.how === "new";
    let nm = ("My " + E.name.replace(/^My /, "").replace(/ \d+$/, "").replace(/^./, c => c.toLowerCase())).slice(0, 22), k = 2; const first = nm; while (used.includes(nm.toLowerCase())) nm = first + " " + k++;
    const V = { over: !!own && !fresh, panel: true, name: nm }, face = `<span class="mx-tile">${icon(E.S.lines)}${badges(E.S.fx)}</span>`;
    const paint = () => { R.sheet(`<h2 class="h" id="shTitle">${fresh ? "Save tile" : "Save mix"}</h2>${own ? `<button type="button" class="mx-opt" role="radio" aria-checked="${V.over}" data-s="over"><span><b>Save over ${esc(own.name)}</b><small>Its button changes to this. Sets that already use it keep the old one.</small></span>${face}</button><button type="button" class="mx-opt" role="radio" aria-checked="${!V.over}" data-s="new"><span><b>Save as a new ${fresh ? "tile" : "mix"}</b><small>${esc(own.name)} stays as it is.</small></span>${face}</button>`
        : fresh ? `<p class="small muted">You can use it on any song.</p>` : `<div class="mx-lock">${ic("lock")}<span>${esc(E.name)} is built in, so it always stays as it is. This saves as a new mix.</span></div>`}
        ${V.over ? "" : `<label class="mx-nm" for="mxNam">Name<input id="mxNam" maxlength="24" autocomplete="off" value="${esc(V.name)}"></label><p class="mx-err" id="mxErr" role="alert"></p><button type="button" class="mx-sw" role="switch" aria-checked="${V.panel}" data-s="panel">${fresh ? "Show with my tiles" : "Show on my mix panel"}<i></i></button>`}
        <div class="mx-two"><button type="button" class="mx-key" data-close>Cancel</button><button type="button" class="mx-key go" data-s="ok">${V.over ? "Save over it" : fresh ? "Save new tile" : "Save new mix"}</button></div>`);
      if ($("mxNam")) $("mxNam").oninput = e => { V.name = e.target.value; $("mxErr").textContent = ""; };
      $("sheetRoot").querySelectorAll("[data-s]").forEach(b => b.onclick = () => ({ over() { V.over = true; paint(); }, new() { V.over = false; paint(); }, panel() { V.panel = !V.panel; b.setAttribute("aria-checked", String(V.panel)); }, ok: save })[b.dataset.s]()); };
    const save = () => {
      const name = V.over ? own.name : V.name.trim().replace(/\s+/g, " "), hit = st.tiles.find(m => m.name.toLowerCase() === name.toLowerCase());
      if (!V.over) { const bad = !name ? "Give it a name." : hit ? `You already have a mix called ${hit.name}.` : used.includes(name.toLowerCase()) ? `${name} is a built-in name. Pick another.` : st.mixes.length >= 60 ? "You have 60 mixes of your own, as many as fit." : ""; if (bad) return $("mxErr").textContent = bad; }
      const mix = drawn(name), id = mix.id;
      const ops = [Object.assign({ op: "save_mix", mix }, V.over ? { replaces: own.id } : {})], cur = (SHARED.panel || mine().some(e => e.payload.ops.some(x => x.op === "set_panel"))) ? st.panel : null;
      if (!V.over && (cur ? V.panel : !V.panel)) ops.push({ op: "set_panel", panel: V.panel ? [...st.panel, id] : st.panel });
      R.closeSheet(); add(ops); shut(() => { R.setStyle(id); ui.fx = ui.rv = null; });
      R.toast(V.over ? `Saved over ${name}.` : fresh && V.panel ? `${name} is with your tiles, for any song.` : V.panel ? `${name} is on your mix panel.` : `${name} is saved. Add it to your panel in Settings.`, 4000);
    };
    paint();
  }

  /* ---------- the mix panel, under Settings: which mixes show, favorite top left ---------- */
  let PN = null, H = null;
  const cell = (id, isOn) => { const m = get(id), nm = m ? m.name : R.MIXN[id]; return `<div class="cell" data-id="${esc(id)}"><${isOn ? 'div tabindex="0" role="group"' : `button type="button" data-add="${esc(id)}"`} class="mx-tile" aria-label="${esc(m ? said(m) : nm)}${isOn ? ", arrow keys move it" : ", add to panel"}">${m ? tile(m) : R.styleIcon(id) + `<span>${esc(nm)}</span>`}</${isOn ? "div" : "button"}>${m ? '<span class="own">Yours</span>' : ""}${isOn ? `<button type="button" class="pm" data-off="${esc(id)}" aria-label="Take ${esc(nm)} off the panel"><i>${ic("minus")}</i></button>` : `<span class="pm add"><i>${ic("plus")}</i></span>`}</div>`; };
  const pan = () => { const all = state().all; $("mxOn").innerHTML = PN.list.map(id => cell(id, true)).join(""); $("mxOff").innerHTML = all.filter(id => !PN.list.includes(id)).map(id => cell(id, false)).join("") || `<p style="grid-column:1/-1">Every mix is on your panel.</p>`; };
  function panel() {
    if ($("mxPan")) return; const s = document.createElement("section"); PN = { list: state().panel.slice(), was: state().panel.join() };
    s.id = "mxPan"; s.className = "mx-scr"; s.setAttribute("role", "dialog"); s.setAttribute("aria-modal", "true"); s.setAttribute("aria-label", "Mix panel");
    s.innerHTML = `<div class="mx-top"><h1>Mix panel</h1><button type="button" class="mx-key go" id="mxDone">Done</button></div><h2>On your panel</h2><p>Hold a mix and drag it. Your favorite goes top left.</p><div class="mx-grid" id="mxOn"></div><h2>Not on your panel</h2><p>Still saved. Tap one to put it back.</p><div class="mx-grid" id="mxOff"></div>`;
    document.body.append(s); document.body.classList.add("mx-open"); try { history.pushState({ mx: 1 }, ""); } catch (e) {} pan(); $("mxDone").onclick = panDone; const box = $("mxOn");
    s.onclick = e => { const off = e.target.closest("[data-off]"), plus = e.target.closest("[data-add]"); if (off) { if (PN.list.length === 1) return R.toast("Keep at least one mix on the panel."); PN.list = PN.list.filter(i => i !== off.dataset.off); pan(); } else if (plus) { PN.list.push(plus.dataset.add); pan(); } };
    box.onkeydown = e => { const c = e.target.closest(".cell"), d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]; if (!c || !d || e.target.closest(".pm")) return; const L = PN.list, i = L.indexOf(c.dataset.id), j = i + d; if (j < 0 || j >= L.length) return; e.preventDefault(); [L[i], L[j]] = [L[j], L[i]]; pan(); box.children[j].firstChild.focus(); };
    // hold, lift, follow the finger; the others make room
    const lift = () => { const c = H.c, b = c.getBoundingClientRect(); H.g = c.cloneNode(true); H.g.classList.add("lift"); Object.assign(H.g.style, { position: "fixed", left: b.x + "px", top: b.y + "px", width: b.width + "px" }); s.append(H.g); H.bx = b.x - H.x; H.by = b.y - H.y; H.up = true; c.classList.add("gap"); };
    const slide = mv => { const k = [...box.children], f = k.map(x => x.getBoundingClientRect()); mv(); if (still) return; k.forEach((x, i) => { const b = x.getBoundingClientRect(), dx = f[i].x - b.x, dy = f[i].y - b.y; if ((dx || dy) && x !== H.c) x.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: 150, easing: "ease-out" }); }); };
    box.onpointerdown = e => { const c = e.target.closest(".cell"); if (!c || H || e.button || e.target.closest(".pm")) return; H = { id: e.pointerId, c, x: e.clientX, y: e.clientY, up: false, at: 0 }; box.setPointerCapture(e.pointerId); if (e.pointerType !== "mouse") H.tm = setTimeout(lift, 170); };
    box.onpointermove = e => { if (!H || e.pointerId !== H.id) return; if (!H.up) { if (Math.hypot(e.clientX - H.x, e.clientY - H.y) < 7) return; if (e.pointerType === "mouse") lift(); else { clearTimeout(H.tm); H = null; return; } }
      H.g.style.left = e.clientX + H.bx + "px"; H.g.style.top = e.clientY + H.by + "px"; if (e.clientY < 60) s.scrollTop -= 8; if (e.clientY > innerHeight - 60) s.scrollTop += 8; if (e.timeStamp - H.at < 160) return;
      const o = [...box.children].find(x => { const b = x.getBoundingClientRect(); return e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom; }); if (o && o !== H.c) { const k = [...box.children], f = k.indexOf(H.c) < k.indexOf(o); slide(() => f ? o.after(H.c) : o.before(H.c)); H.at = e.timeStamp; } };
    box.onpointerup = box.onpointercancel = e => { if (!H || e.pointerId !== H.id) return; clearTimeout(H.tm); const up = H.up, g = H.g; H = null; if (up) { g.remove(); PN.list = [...box.children].map(c => c.dataset.id); pan(); } };
    box.addEventListener("touchmove", e => { if (H && H.up) e.preventDefault(); }, { passive: false }); box.oncontextmenu = e => e.preventDefault();
  }
  function panDone() {
    const el = $("mxPan"); if (!el) return; if (PN.list.join() !== PN.was) { add([{ op: "set_panel", panel: PN.list }]); top = 0; if (!PN.list.includes(ui.style) && ui.view === "one") { R.setStyle(PN.list[0]); ui.fx = ui.rv = null; shown = PN.list[0]; } }
    el.remove(); PN = H = null; document.body.classList.remove("mx-open"); back(); R.renderOne(); R.settings();
  }

  // seen(): what load() brought, to tell whether anything is new
  return { on, load, seen: () => [SHARED, GAPS, mine()], send, waiting: () => mine().filter(e => !e.id).length, inject, get, recipe, levelOf, nameOf, plain, isEdit, fits, editOf, tile, said, panelIds: o => on() ? withEdit(state().panel, o) : R.STYLES, all: o => on() ? withEdit(state().all, o) : R.STYLES, window9, roll,
    canDrag, card, bindRow, mineOK, own, gaps, none, tellWay, draftOf, open, controls, panel, count: () => { const s = state(); return [s.panel.length, s.all.length]; }, moveTo, editing: () => E, dragging: () => !!G };
};
