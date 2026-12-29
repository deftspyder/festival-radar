// Change a mix definition in the page: another mix type, effects or length, heard at once with no trip to the PC.
//   TcMixdef.remix(definition, { mix: "climb", fx: ["echo"], overlap: 8 })  ->  a new definition
//   { fx: ["reverb"], reverb_level: 60 } = the reverb at 60% of its usual level (10 to 200), for this mix only
//   { own: a drawn mix } = one of the person's own, from the mix editor (mixdef.py, own_problem, says what it holds)
//   TcMixdef.lines(definition)  ->  that mix as { lines, hp, bands, cut }, to start drawing from
//   TcMixdef.place(definition, A's part, B's part, id)  ->  TCM's plain blend of the same two songs at another out and in
//   TcMixdef.first(candidate, A, B, bars)  ->  the definition of a way that player/mixfind.js found
// Otherwise the starting definition comes from the PC (tower/mixdef.py). The rules here are the
// ones in mixdef.py; web/test_mixdef.py compares every mix type, effect and length, so the two can't drift apart.
(function (root) {
  const STYLES = { glide: ["smooth", "center", null], cruise: ["overlap", "center", "lp_lp"], climb: ["overlap", "end", "lp_hp"], formation: ["overlap", "band3", null],
    descent: ["fifo", "center", "hp_hp"], handoff: ["center", null, null], merge: ["ficut", "end", "hp_half"], direct: ["hard", null, null], layer: ["overlap", "end", null] };
  const EXIT_FX = ["echo", "reverb", "brake", "loop_roll"], DURING_FX = ["flanger", "filter_sweep"], EXIT_FLOOR = 0.55, EXIT_HZ = 1000, LP_OPEN = 18000, HP_OPEN = 30;
  const LP_SHUT = 250, HP_SHUT = 2000;                                         // a drawn filter at 1
  const levelOf = (r) => {                                                    // null = the usual level
    if (r.reverb_level == null || !(r.fx || []).includes("reverb")) return null;
    const l = Math.min(200, Math.max(10, Math.round(r.reverb_level)));
    return l === 100 ? null : l;
  };
  const r4 = (x) => Math.round(x * 1e4) / 1e4;
  const cum = (k, t) => k * t.a_beat_s + (t.b_beat_s - t.a_beat_s) * k * (k - 1) / (2 * t.overlap_beats);
  // seconds from the moment B comes in to mix beat m, and back
  function timeAt(t, m) {
    const n = t.overlap_beats, k = Math.floor(m);
    return m <= 0 ? m * t.a_beat_s : m >= n ? cum(n, t) + (m - n) * t.b_beat_s : cum(k, t) + (m - k) * ((n - k) * t.a_beat_s + k * t.b_beat_s) / n;
  }
  function beatAt(t, s) {
    const n = t.overlap_beats, end = cum(n, t);
    if (s <= 0) return s / t.a_beat_s;
    if (s >= end) return n + (s - end) / t.b_beat_s;
    let k = 0;
    while (k + 1 < n && cum(k + 1, t) <= s) k++;
    return k + (s - cum(k, t)) / (((n - k) * t.a_beat_s + k * t.b_beat_s) / n);
  }
  // ---- a drawn mix, as in mixdef.py: own_swap, own_heard, _own_lanes
  const lineAt = (P, t) => {
    let v = P[0][1];
    for (let i = 1; i < P.length; i++) { const [t0, v0] = P[i - 1], [t1, v1] = P[i]; if (t >= t1) v = v1; else if (t >= t0) return v0 + (v1 - v0) * (t - t0) / (t1 - t0); }
    return v;
  };
  function ownSwap(own, n) {
    const k = own.lines.Ab && own.lines.Bb ? "b" : "v", a = own.lines["A" + k], b = own.lines["B" + k];
    for (let m = 1; m < n; m++) if (lineAt(b, (m + .5) / n) >= lineAt(a, (m + .5) / n) - 1e-9) return m;
    return n - 1;
  }
  const ownHeard = (own, n) => { const v = own.lines.Bv, i = v.findIndex((p) => p[1] > 0); return r4(n * v[Math.max(0, i - 1)][0]); };
  // where A leaves, in mix beats
  function ownOut(own, n) {
    const av = own.lines.Av, last = av.reduce((k, p, i) => p[1] > 0 ? i : k, 0);
    return last === av.length - 1 ? n : Math.max(1, even(av[last + 1][0] * n));
  }
  // where the person put the effects, in whole mix beats: { effect: [start, end] or [start, end, caught] }
  function ownMoved(own, fx, n, out) {
    const got = {};
    for (const f in own.at || {}) if (fx.includes(f)) {
      const w = own.at[f].map((v) => even(v * n));
      if (f === "loop_roll") got[f] = [Math.max(0, Math.min(w[0], out - 2)), out];
      else if (f === "reverb") { const c = Math.max(1, w[2]); got[f] = [Math.min(w[0], c - 1), Math.max(w[1], c + 1), c]; }
      else { const s = Math.max(f === "echo" ? 1 : 0, Math.min(w[0], f === "echo" ? n : n - 1)); got[f] = [s, Math.max(w[1], s + 1)]; }
    }
    return got;
  }
  function ownLanes({ own, both_bass, exit, n, t, lane, out }) {                // draws the lanes; returns the beat where A leaves
    const L = {};
    for (const k in own.lines) L[k] = own.lines[k] && own.lines[k].map(([x, v]) => [x * n, v]);
    let av = L.Av;
    const last = av.reduce((k, p, i) => p[1] > 0 ? i : k, 0);
    if (exit) {                                                                // the last way down of A ends at the floor instead of at nothing
      const i = Math.min(last + 1, av.length - 1); let j = i;
      while (j && av[j - 1][1] >= av[j][1]) j--;
      const top = av[j][1], end = av[i][1], low = Math.max(end, Math.min(EXIT_FLOOR, top));
      av = av.slice(0, j).concat(av.slice(j, i + 1).map(([m, v]) => [m, top > end ? low + (v - end) * (top - low) / (top - end) : v]));
    }
    if (av[av.length - 1][1] > 0) av = av.concat([[Math.max(out, av[av.length - 1][0]), 0]]);
    lane("a", "volume", av); lane("b", "volume", L.Bv);
    if (own.bands) {
      const third = (k) => beatAt(t, k * t.overlap_s / 3);
      for (const [c, x0, x1] of [["eq_high", 0, third(1)], ["eq_mid", third(1), third(2)]]) { lane("a", c, [[x0, 1], [x1, exit ? EXIT_FLOOR : 0]]); lane("b", c, [[x0, 0], [x1, 1]]); }
    }
    if (both_bass || own.bands) for (const [d, k] of [["a", "Ab"], ["b", "Bb"]]) if (L[k]) lane(d, "eq_low", L[k]);
    for (const [d, k] of [["a", "Af"], ["b", "Bf"]]) if (L[k]) {
      const hp = own.hp[k[0]], open = hp ? HP_OPEN : LP_OPEN, shut = hp ? HP_SHUT : LP_SHUT;
      const hz = L[k].map(([m, v]) => { const f = open * Math.pow(shut / open, v); return [m, !exit || d === "b" ? f : hp ? Math.min(f, EXIT_HZ) : Math.max(f, EXIT_HZ)]; });
      lane(d, hp ? "filter_hp" : "filter_lp", hz, "exp");
    }
    return out;
  }
  const even = (x) => { const f = Math.floor(x), d = x - f; return d < .5 || (d === .5 && f % 2 === 0) ? f : f + 1; };   // as Python rounds
  // where the effects the person moved play in this definition, in mix beats
  const moved = (def) => { const { own, fx } = def.recipe, n = def.tempo.overlap_beats; return own ? ownMoved(own, fx, n, ownOut(own, n)) : {}; };
  // the lines of a mix, without its effects. The bass swap is there also where these two parts have no bass to swap
  function lines(def) {
    if (def.recipe.own) return JSON.parse(JSON.stringify((({ lines, hp, bands, cut, at }) => Object.assign({ lines, hp, bands, cut }, at && { at }))(def.recipe.own)));
    const plain = JSON.parse(JSON.stringify(def)); plain.recipe.both_bass = true;
    if (!def.recipe.mix) plain.compiled_from = {};                               // the type that plays, also where its effects are what made it one
    const md = remix(plain, { fx: [] }), n = md.tempo.overlap_beats, L = {}, hp = { A: true, B: false }, r2 = (v) => Math.round(v * 100) / 100;
    const get = (d, c) => md.lanes.find((l) => l.deck === d && l.control === c);
    const draw = (l, value) => {
      let P = l.points.map((p) => [Math.min(1, p.at / n), value(p.v)]);
      if (l.interp === "equal_power") { const [p, q] = P, up = q[1] > p[1]; P = [0, .25, .5, .75, 1].map((k) => [p[0] + (q[0] - p[0]) * k, r2(up ? p[1] + (q[1] - p[1]) * Math.sin(k * Math.PI / 2) : q[1] + (p[1] - q[1]) * Math.cos(k * Math.PI / 2))]); }
      if (P[0][0] > 0) P.unshift([0, P[0][1]]);
      if (P[P.length - 1][0] < 1) P.push([1, P[P.length - 1][1]]);
      if (l.deck === "a" && P.length > 2 && P[P.length - 2][0] === 1) P.pop();       // A is always out at the end
      return P;
    };
    for (const [D, d] of [["A", "a"], ["B", "b"]]) {
      L[D + "v"] = draw(get(d, "volume"), (v) => v);
      const e = get(d, "eq_low"), h = get(d, "filter_hp"), f = h || get(d, "filter_lp");
      L[D + "b"] = e ? draw(e, (v) => v) : null;
      if (f) hp[D] = !!h;
      const [open, shut] = h ? [HP_OPEN, HP_SHUT] : [LP_OPEN, LP_SHUT];
      L[D + "f"] = f ? draw(f, (v) => r2(Math.max(0, Math.min(1, Math.log(v / open) / Math.log(shut / open))))) : null;
    }
    return { lines: L, hp, bands: !!get("a", "eq_mid"), cut: md.recipe.style === "cut" };
  }
  // another out and in for two songs: A's part { i, bass, loop: [bar, bars, seconds] } and B's { i, bars, bass, t0 }, as the
  // PC sends them with each song. What tower/mixdef.py compiles once the PC has the same way (tower/custom.py)
  function place(base, A, B, id) {
    const md = JSON.parse(JSON.stringify(base)), beats = (g, s) => r4((s - g.bar0_s) / (g.bar_len_s / 4)), [bar, len, at] = A.loop, end = at + len * md.a.grid.bar_len_s;
    Object.assign(md, { id, compiled_from: { candidate: id, kind: "section", score: null } });
    Object.assign(md.a, { section: A.i, loop: { bar, len_bars: len, len_beats: len * 4, start_s: r4(at), start_beat: beats(md.a.grid, at) },
      claim_from_s: r4(at), claim_from_beat: beats(md.a.grid, at), consumed_to_s: r4(end), consumed_to_beat: beats(md.a.grid, end) });
    const t0 = Math.max(0, B.t0);
    Object.assign(md.b, { section: B.i, entry_s: r4(t0), entry_beat: beats(md.b.grid, t0) });
    md.recipe = { style: "blend", mix: null, fx: [], swap: 0.5, overlap: Math.min(16, Math.max(8, B.bars)), mode: base.recipe.mode, shift: base.recipe.shift, both_bass: !!(A.bass && B.bass) };
    return remix(md);
  }
  // the first definition of a way to mix two songs, made here (player/mixfind.js finds the way): what tower/mixdef.py compiles
  // for a candidate without a recipe. c: a candidate; A, B: { bpm, bar_len, grid } as tower/candidates.py phone_model sends them;
  // bars: how long the part is where B comes in
  function first(c, A, B, bars) {
    const mult = [1, 2, 0.5].reduce((m, x) => Math.abs(A.bpm / (B.bpm * x) - 1) < Math.abs(A.bpm / (B.bpm * m) - 1) ? x : m), r6 = (x) => Math.round(x * 1e6) / 1e6;
    const beats = (g, s) => r4((s - g.bar0_s) / (g.bar_len_s / 4)), { bar, len, t } = c.loop, end = t + len * A.bar_len, layer = c.kind === "layer";
    return remix({ mixdef_version: 1, id: c.id, source: "generated", compiled_from: { candidate: c.id, kind: c.kind, score: c.score }, declick_ms: 5,
      recipe: { style: "blend", mix: null, fx: [], swap: 0.5, overlap: layer ? Math.min(32, Math.max(16, bars)) : Math.min(16, Math.max(8, bars)), mode: c.keylock ? "keylock" : "keylock off", shift: c.keylock ? c.shift : 0, both_bass: c.both_bass },
      tempo: { overlap_beats: 0, a_beat_s: r6(A.bar_len / 4), b_beat_s: r6(60 / (B.bpm * mult)), b_mult: mult, glide: "linear_beat_length", keylock: c.keylock, b_shift_semitones: c.keylock ? c.shift : 0 },
      a: { track: c.a, section: c.a_sec, grid: A.grid, loop: { bar, len_bars: len, len_beats: len * 4, start_s: r4(t), start_beat: beats(A.grid, t) },
        claim_from_s: r4(t), claim_from_beat: beats(A.grid, t), consumed_to_s: r4(end), consumed_to_beat: beats(A.grid, end) },
      b: { track: c.b, section: c.b_sec, grid: B.grid, entry_s: r4(c.b_entry_t), entry_beat: beats(B.grid, c.b_entry_t) } });
  }
  function remix(base, change = {}) {
    const md = JSON.parse(JSON.stringify(base)), was = base.recipe;
    const known = [...EXIT_FX, ...DURING_FX];
    let fx = (change.fx || was.fx).filter((f) => known.includes(f)).sort();
    const own = "own" in change ? change.own : "mix" in change ? null : was.own;
    let mix = own ? null : "mix" in change ? change.mix : was.own ? null : was.mix, swap = change.swap || (("mix" in change) ? 0.5 : was.swap);
    if (mix && !STYLES[mix]) throw new Error("Unknown mix type: " + mix);
    if (mix === "layer" && fx.length) mix = null;                          // Vocal over is a mix type of its own, without effects
    if (!own && !mix && !fx.length && was.style !== "cut" && (md.compiled_from || {}).kind === "layer") mix = "layer";
    const [vol, eq, flt] = mix ? STYLES[mix] : [null, null, null], style = own ? (own.cut ? "cut" : "blend") : mix ? (vol === "hard" ? "cut" : "blend") : (was.mix ? "blend" : was.style);
    if (own) swap = 0.5;
    if (vol === "hard") fx = [];
    const level = levelOf({ fx, reverb_level: "reverb_level" in change ? change.reverb_level : was.reverb_level });
    if (eq === "end" && swap === 0.5) swap = 0.9;
    const cut = style === "cut", bars = change.overlap || was.overlap, n = bars * 4, t = md.tempo;
    t.overlap_beats = n;
    t.overlap_s = r4(cum(n, t));
    const h = cut ? n : own ? ownSwap(own, n) : Math.round(n * swap), last = (t.a_beat_s + (n - 1) * t.b_beat_s) / n, one = beatAt(t, last);
    const oOut = own && ownOut(own, n), moved = own ? ownMoved(own, fx, n, oOut) : {};
    const exit = fx.filter((f) => EXIT_FX.includes(f)), leaves = exit.filter((f) => !moved[f] || moved[f][f === "echo" ? 0 : moved[f].length - 1] >= oOut - 1), lanes = [], events = [], floor = exit.length ? EXIT_FLOOR : 0;
    const lane = (deck, control, points, interp = "linear") => lanes.push({ deck, control, interp, points: points.map(([at, v]) => ({ at: r4(at), v: r4(v) })) });
    const out = own ? ownLanes({ own, both_bass: was.both_bass, exit: leaves.length > 0, n, t, lane, out: oOut }) : vol === "center" ? h : n, outS = out === n ? t.overlap_s : timeAt(t, out), outBeat = out === n ? last : outS - timeAt(t, out - 1);
    const back = (k) => beatAt(t, outS - k * outBeat), fade = (x0, x1) => [[x0, 1], [x1, floor], ...(floor ? [[x1, 0]] : [])];
    const both = (a, b, interp) => { lane("a", "volume", a, interp); lane("b", "volume", b, interp); };
    if (own) { /* drawn above */ } else if (cut) both([[0, 1], [n, 1], [n, 0]], [[0, 0], [n, 0], [n, 1]]);
    else if (vol === "smooth") both(fade(0, n), [[0, 0], [n, 1]], "equal_power");
    else if (vol === "fifo") both(fade(0, n), [[0, 0], [n, 1]]);
    else if (vol === "center") both([[0, 1], [h, 1], [h, 0]], [[0, 0], [h, 0], [h, 1]]);
    else if (vol) both([[0, 1], [n, 1], [n, 0]], [[0, 0], [vol === "ficut" ? h : Math.min(n, one), 1]]);
    else both([[0, 1], ...fade(h, n)], [[0, 0], [h, 1]]);
    if (!cut && !own) {
      if (eq === "band3") {
        const t1 = beatAt(t, t.overlap_s / 3), t2 = beatAt(t, 2 * t.overlap_s / 3), t3 = beatAt(t, 2 * t.overlap_s / 3 + last);
        for (const [c, x0, x1] of [["eq_high", 0, t1], ["eq_mid", t1, t2], ["eq_low", t2, t3]]) { lane("a", c, [[x0, 1], [x1, c === "eq_low" ? 0 : floor]]); lane("b", c, [[x0, 0], [x1, 1]]); }
      } else if ((eq || !vol) && was.both_bass) { lane("a", "eq_low", [[h, 1], [h + 1, 0]]); lane("b", "eq_low", [[h, 0], [h + 1, 1]]); }
      if (flt === "lp_lp" || flt === "lp_hp") lane("b", "filter_lp", [[0, 250], [h, LP_OPEN]], "exp");
      if (flt === "hp_hp") lane("b", "filter_hp", [[0, 1200], [h, 20]], "exp");
      if (flt === "lp_lp") lane("a", "filter_lp", [[h, LP_OPEN], [n, floor ? EXIT_HZ : 250]], "exp");
      if (flt === "lp_hp" || flt === "hp_hp") lane("a", "filter_hp", [[h, HP_OPEN], [n, floor && flt === "hp_hp" ? EXIT_HZ : 2000]], "exp");
      if (flt === "hp_half") lane("a", "filter_hp", [[h, HP_OPEN], [n, 400]], "exp");
    }
    if (moved.flanger) { const [s, e] = moved.flanger; lane("a", "fx_flanger", [[s, 0], [(s + e) / 2, 1], [e, 1], ...(e < n ? [[e, 0]] : [])]); }
    else if (fx.includes("flanger")) lane("a", "fx_flanger", [[0, 0], [h, 1]]);
    if (moved.filter_sweep) { const [s, e] = moved.filter_sweep; lane("a", "fx_filter_sweep", [[s, HP_OPEN], [e, 2000], ...(e < n ? [[e, HP_OPEN]] : [])], "exp"); }
    else if (fx.includes("filter_sweep")) lane("a", "fx_filter_sweep", [[cut || out !== n ? 0 : h, HP_OPEN], [out, 2000]], "exp");
    const event = (name, at, len, params) => { if (exit.includes(name)) events.push({ deck: "a", fx: name, at: r4(at), len: len === null ? null : r4(len), params }); };
    const span = (f, k) => moved[f] || [back(k), out], [s1, e1] = span("brake", 2), [s2, e2] = span("loop_roll", 4), ec = moved.echo || [out], rv = moved.reverb || [out - 2, null, out];
    event("brake", s1, e1 - s1, {});
    event("loop_roll", s2, e2 - s2, { slices: [2, 4, 8] });
    event("echo", ec[0], null, { delay_beats: 1, feedback: moved.echo ? r4(Math.pow(0.75, 10 / (ec[1] - ec[0]))) : 0.75, repeats: 10 });
    event("reverb", rv[2], null, Object.assign({ rt60_s: moved.reverb ? r4(Math.min(8, Math.max(1, 1.5 * (timeAt(t, rv[1]) - timeAt(t, rv[2]))))) : 4, in_beats: rv[2] - rv[0] }, level && { level: level / 100 }));
    const d2 = t.b_beat_s, b = md.b;
    b.start_s = r4(b.entry_s - (cut ? n * d2 : 0));
    b.end_s = r4(b.start_s + n * d2);
    b.start_beat = r4(b.entry_beat - (cut ? n / (t.b_mult || 1) : 0));
    b.end_beat = r4(b.start_beat + n / (t.b_mult || 1));
    b.audible_from = cut ? n : vol === "center" ? h : 0;
    if (own) b.audible_from = ownHeard(own, n);
    md.a.out_at = n;
    md.swap_at = h;
    Object.assign(md, { lanes, events, recipe: Object.assign({}, was, { style, mix: own ? own.id : mix || null, fx, swap, overlap: bars }) });
    if (own) md.recipe.own = own; else delete md.recipe.own;
    if (level) md.recipe.reverb_level = level; else delete md.recipe.reverb_level;
    delete md.fingerprint;                                                // this copy is for playing; the PC gives a kept mix its identity
    delete md.requires;
    return md;
  }
  const api = { STYLES, EXIT_FX, DURING_FX, levelOf, remix, timeAt, beatAt, lines, moved, place, first, lineAt };
  if (typeof module !== "undefined") module.exports = api; else root.TcMixdef = api;
})(typeof window === "undefined" ? globalThis : window);
