// Find the ways to mix two songs in the page, with no trip to the PC.
//   TcMixfind.find(model, a, b)  ->  [{ id, a, b, a_sec, b_sec, score, kind, loop, b_entry_t, keylock, shift, both_bass, why, def }], best first
// model: the row `_model` your PC sends (tower/candidates.py phone_model), with at least these two songs in it. Whatever depends on
// the whole library is already worked out there. The rules here are the ones in tower/candidates.py and analysis/score.py; web/test_mixfind.py compares
// every pair of the library, so the two can't drift apart. Needs mixdef.js.
(function (root) {
  const M = typeof module !== "undefined" ? require("./mixdef.js") : root.TcMixdef;
  const clip = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mod = (x, n) => ((x % n) + n) % n;
  const even = (x) => { const f = Math.floor(x), d = x - f; return d < .5 || (d === .5 && mod(f, 2) === 0) ? f : f + 1; };   // as Python rounds
  const round = (x, n) => Number(x.toFixed(n));
  const norm = (a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0));
  const cos = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0) / (norm(a) * norm(b) + 1e-9);
  const camShift = ([n, l], s) => [mod(n - 1 + 7 * s, 12) + 1, l];
  function camRelation([na, la], [nb, lb]) {
    const up = mod(nb - na, 12);
    if (la === lb) return { 0: [1, "same key"], 1: [.9, "one step on the wheel"], 11: [.9, "one step on the wheel"], 2: [.55, "energy boost (+2)"], 10: [.45, "two steps down"], 7: [.3, "semitone up (+7)"] }[up] || [.12, "keys clash"];
    if (up === 0) return [.85, "relative major/minor"];
    if ((la === "A" && up === 11) || (la === "B" && up === 1)) return [.6, "diagonal move"];
    return up === 1 || up === 11 ? [.4, "off-diagonal"] : [.12, "keys clash"];
  }
  const chromaFit = (a, b, s) => clip((cos(a, b.map((_, i) => b[mod(i - s, 12)])) - .6) / .38);
  function tempoScore(pct) { const a = Math.abs(pct); return a <= 2 ? 1 : a <= 5 ? 1 - .4 * (a - 2) / 3 : a <= 8 ? .6 - .5 * (a - 5) / 3 : .05; }
  function tempo(A, B) {
    let best = null;
    for (const mult of [1, 2, .5]) { const ratio = A.bpm / (B.bpm * mult), pct = (ratio - 1) * 100; if (!best || Math.abs(pct) < Math.abs(best.pct)) best = { pct, ratio }; }
    best.split = Math.abs(best.pct) > 4;
    best.score = Math.max(tempoScore(best.pct), best.split ? .95 * tempoScore(best.pct / 2) : 0);
    return best;
  }
  function harmony(A, B, sa, sb, ratio) {
    const weight = Math.min(sa.tonal, sb.tonal); let best = null;
    const add = (raw, o) => { if (!best || raw > best.raw) best = Object.assign({ raw }, o); };
    for (const s of [0, 1, -1]) { const [rel, move] = camRelation(A.cam, camShift(B.cam, s)); add(.65 * rel + .35 * chromaFit(sa.chroma, sb.chroma, s) - .22 * Math.abs(s), { keylock: true, shift: s, move, detune: 0 }); }
    const off = 12 * Math.log2(ratio), k = even(off), d = Math.abs(off - k), [rel, move] = camRelation(A.cam, camShift(B.cam, k));
    add((.65 * rel + .35 * chromaFit(sa.chroma, sb.chroma, k)) * Math.max(.15, 1 - .85 * Math.pow(d / .5, 1.5)), { keylock: false, shift: k, move, detune: d });
    best.score = 1 - weight * (1 - Math.max(0, best.raw));
    return best;
  }
  // every part A can go out on, into every part B can come in on
  function options(m, A, B) {
    const t = tempo(A, B), step = Math.abs(B.level - A.level), level = step <= 1 ? 1 : step === 2 ? .6 : .25, W = m.weights, sum = Object.values(W).reduce((x, y) => x + y, 0), out = [];
    const vibe = clip((cos(A.sound, B.sound) - m.sound[0]) / (m.sound[1] - m.sound[0] + 1e-9));
    for (const sa of A.secs) {
      const heard = sa.t / A.dur, last = sa === A.secs[A.secs.length - 1];
      if (heard < .2 && !last) continue;                                         // leaving almost straight away
      B.secs.forEach((sb, j) => {
        const left = (B.dur - Math.max(0, sb.t)) / B.dur; if (left < .3) return;   // too little of B left to be worth it
        const next = B.secs[j + 1] || sb, h = harmony(A, B, sa, sb, t.ratio), voices = sa.vocal && sb.vocal, bass = sa.bass && sb.bass;
        const parts = { harmony: h.score, tempo: t.score, vibe, loudness: (sa.loud + sb.loud) / 2, clashes: (voices ? .4 : 1) * (bass ? .85 : 1),
          phrasing: .45 * (sa.loop ? clip((sa.loop[3] - .4) / .5) : .45) + .3 * ((sb.bars >= 8 ? 1 : .6) * (sb.phrase ? 1 : .75)) + .25 * (sa.out + sb.in) / 2,
          energy: .75 * level + .25 * clip(.6 + .4 * (next.energy - sa.energy)) };
        const chunk = .5 * clip((heard - .15) / .35) + .5 * clip((left - .3) / .4);
        const total = Object.keys(parts).reduce((x, k) => x + W[k] * parts[k], 0) * 100 / sum * (100 - m.chunk_w) / 100 + m.chunk_w * chunk;
        out.push({ sa, sb, h, t, total, voices, bass, kind: last && sb.bar <= 1 ? "end" : !bass && !voices && h.score >= .85 && (sa.vocal || sb.vocal) && t.score >= .9 ? "layer" : "section" });
      });
    }
    return out.sort((x, y) => y.total - x.total);
  }
  function why(A, B, c) {
    const cam = ([n, l]) => n + l, h = c.h, plus = (x) => (x < 0 ? "" : "+") + x;
    const tempo = (Math.abs(c.t.pct) < .05 ? "same tempo" : `B ${plus(c.t.pct.toFixed(1))}%`) + (c.t.split ? " (split across decks)" : "");
    return { key: `${cam(A.cam)} to ${cam(camShift(B.cam, h.shift))}: ${h.move}` + (h.keylock ? h.shift ? ` (shift B ${plus(h.shift)})` : "" : ` (keylock off, ${h.detune.toFixed(2)} st out)`), tempo, energy: `energy ${A.level} to ${B.level}`,
      clash: [c.voices && "two vocals: keep the overlap short", c.bass && "two basslines: swap the bass"].filter(Boolean).join("; ") || "no vocal or bass clash", short: `${h.move} · ${tempo} · energy ${A.level}→${B.level}` };
  }
  // two versions of one song never pair
  const same = (A, B) => A.name === B.name && (!A.who.length || !B.who.length || A.who.some((w) => B.who.includes(w)));
  function find(m, a, b) {
    const A = m.songs["t" + a], B = m.songs["t" + b]; if (!A || !B || +a === +b || same(A, B)) return [];
    const L = options(m, A, B), kept = [];
    for (const c of L) {                                                         // real alternatives: another way out and another way in
      if (kept.some((k) => k.sa === c.sa || k.sb === c.sb)) continue;
      kept.push(c); if (kept.length >= m.per_pair) break;
    }
    const end = L.find((c) => c.kind === "end"); if (end && !kept.includes(end)) kept.push(end);
    return kept.filter((c) => c.total >= m.min_score).map((c) => {
      const { sa, sb } = c, [bar, len, t] = sa.loop || [sa.bar, 4, Math.max(0, sa.t)];
      const o = { id: `${a}-${b}-${sa.i}-${sb.i}`, a: +a, b: +b, a_sec: sa.i, b_sec: sb.i, score: round(c.total, 1), kind: c.kind, loop: { bar, len, t }, b_entry_t: round(Math.max(0, sb.t), 2), keylock: c.h.keylock, shift: c.h.shift, both_bass: c.bass, why: why(A, B, c) };
      return Object.assign(o, { def: M.first(o, A, B, sb.bars) });
    }).sort((x, y) => y.score - x.score);
  }
  const api = { find };
  if (typeof module !== "undefined") module.exports = api; else root.TcMixfind = api;
})(typeof window === "undefined" ? globalThis : window);
