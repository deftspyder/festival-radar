// Change a mix definition in the page: another mix type, effects or length, heard at once with no trip to the PC.
//   TcMixdef.remix(definition, { mix: "climb", fx: ["echo"], overlap: 8 })  ->  a new definition
//   { fx: ["reverb"], reverb_level: 60 } = the reverb at 60% of its usual level (10 to 200), for this mix only
// The starting definition always comes from the PC (tower/mixdef.py), which knows the songs. The rules here are the
// ones in mixdef.py; web/test_mixdef.py compares every mix type, effect and length, so the two can't drift apart.
(function (root) {
  const STYLES = { glide: ["smooth", "center", null], cruise: ["overlap", "center", "lp_lp"], climb: ["overlap", "end", "lp_hp"], formation: ["overlap", "band3", null],
    descent: ["fifo", "center", "hp_hp"], handoff: ["center", null, null], merge: ["ficut", "end", "hp_half"], direct: ["hard", null, null], layer: ["overlap", "end", null] };
  const EXIT_FX = ["echo", "reverb", "brake", "loop_roll"], DURING_FX = ["flanger", "filter_sweep"], EXIT_FLOOR = 0.55, EXIT_HZ = 1000, LP_OPEN = 18000, HP_OPEN = 30;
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
  function remix(base, change = {}) {
    const md = JSON.parse(JSON.stringify(base)), was = base.recipe;
    const known = [...EXIT_FX, ...DURING_FX];
    let fx = (change.fx || was.fx).filter((f) => known.includes(f)).sort();
    let mix = "mix" in change ? change.mix : was.mix, swap = change.swap || (("mix" in change) ? 0.5 : was.swap);
    if (mix && !STYLES[mix]) throw new Error("Unknown mix type: " + mix);
    if (mix === "layer" && fx.length) mix = null;                          // Vocal over is a mix type of its own, without effects
    if (!mix && !fx.length && was.style !== "cut" && (md.compiled_from || {}).kind === "layer") mix = "layer";
    const [vol, eq, flt] = mix ? STYLES[mix] : [null, null, null], style = mix ? (vol === "hard" ? "cut" : "blend") : (was.mix ? "blend" : was.style);
    if (vol === "hard") fx = [];
    const level = levelOf({ fx, reverb_level: "reverb_level" in change ? change.reverb_level : was.reverb_level });
    if (eq === "end" && swap === 0.5) swap = 0.9;
    const cut = style === "cut", bars = change.overlap || was.overlap, n = bars * 4, t = md.tempo;
    t.overlap_beats = n;
    t.overlap_s = r4(cum(n, t));
    const h = cut ? n : Math.round(n * swap), last = (t.a_beat_s + (n - 1) * t.b_beat_s) / n, one = beatAt(t, last);
    const exit = fx.filter((f) => EXIT_FX.includes(f)), lanes = [], events = [], floor = exit.length ? EXIT_FLOOR : 0;
    const out = vol === "center" ? h : n, outS = out === n ? t.overlap_s : timeAt(t, out), outBeat = out === n ? last : outS - timeAt(t, out - 1);
    const back = (k) => beatAt(t, outS - k * outBeat), fade = (x0, x1) => [[x0, 1], [x1, floor], ...(floor ? [[x1, 0]] : [])];
    const lane = (deck, control, points, interp = "linear") => lanes.push({ deck, control, interp, points: points.map(([at, v]) => ({ at: r4(at), v: r4(v) })) });
    const both = (a, b, interp) => { lane("a", "volume", a, interp); lane("b", "volume", b, interp); };
    if (cut) both([[0, 1], [n, 1], [n, 0]], [[0, 0], [n, 0], [n, 1]]);
    else if (vol === "smooth") both(fade(0, n), [[0, 0], [n, 1]], "equal_power");
    else if (vol === "fifo") both(fade(0, n), [[0, 0], [n, 1]]);
    else if (vol === "center") both([[0, 1], [h, 1], [h, 0]], [[0, 0], [h, 0], [h, 1]]);
    else if (vol) both([[0, 1], [n, 1], [n, 0]], [[0, 0], [vol === "ficut" ? h : Math.min(n, one), 1]]);
    else both([[0, 1], ...fade(h, n)], [[0, 0], [h, 1]]);
    if (!cut) {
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
    if (fx.includes("flanger")) lane("a", "fx_flanger", [[0, 0], [h, 1]]);
    if (fx.includes("filter_sweep")) lane("a", "fx_filter_sweep", [[cut || out !== n ? 0 : h, HP_OPEN], [out, 2000]], "exp");
    const event = (name, at, len, params) => { if (exit.includes(name)) events.push({ deck: "a", fx: name, at: r4(at), len: len === null ? null : r4(len), params }); };
    event("brake", back(2), out - back(2), {});
    event("loop_roll", back(4), out - back(4), { slices: [2, 4, 8] });
    event("echo", out, null, { delay_beats: 1, feedback: 0.75, repeats: 10 });
    event("reverb", out, null, Object.assign({ rt60_s: 4, in_beats: 2 }, level && { level: level / 100 }));
    const d2 = t.b_beat_s, b = md.b;
    b.start_s = r4(b.entry_s - (cut ? n * d2 : 0));
    b.end_s = r4(b.start_s + n * d2);
    b.start_beat = r4(b.entry_beat - (cut ? n / (t.b_mult || 1) : 0));
    b.end_beat = r4(b.start_beat + n / (t.b_mult || 1));
    b.audible_from = cut ? n : vol === "center" ? h : 0;
    md.a.out_at = n;
    md.swap_at = h;
    Object.assign(md, { lanes, events, recipe: Object.assign({}, was, { style, mix: mix || null, fx, swap, overlap: bars }) });
    if (level) md.recipe.reverb_level = level; else delete md.recipe.reverb_level;
    delete md.fingerprint;                                                // this copy is for playing; the PC gives a kept mix its identity
    delete md.requires;
    return md;
  }
  const api = { STYLES, EXIT_FX, DURING_FX, levelOf, remix, timeAt, beatAt };
  if (typeof module !== "undefined") module.exports = api; else root.TcMixdef = api;
})(typeof window === "undefined" ? globalThis : window);
