/* The line of a type of set: its BPM over time, drawn from a few points (Bill, 24 Dec 2026). The tiles on New set and the
   editor draw the same line, on the same BPM scale and in the same proportions. The PC reads an own type's points the
   same way (Tower Control repo, tower/set_types.py). */
(function () {
  "use strict";
  const LOW = 60, HIGH = 200;                // the PC accepts no BPM outside these
  // a smooth line through the points [time 0 to 1, BPM] that never swings past them
  function fn(p) {
    const n = p.length, d = [], m = [];
    for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
    return x => { let i = 0; while (i < n - 2 && x > p[i + 1][0]) i++; const h = p[i + 1][0] - p[i][0], t = Math.min(1, Math.max(0, (x - p[i][0]) / h)), u = 1 - t;
      return u * u * (1 + 2 * t) * p[i][1] + u * u * t * h * m[i] + t * t * (3 - 2 * t) * p[i + 1][1] - t * t * u * h * m[i + 1]; };
  }
  const path = (p, X, Y, n = 80) => { const f = fn(p); return Array.from({ length: n + 1 }, (_, i) => (i ? "L" : "M") + X(i / n).toFixed(1) + " " + Y(f(i / n)).toFixed(1)).join(""); };
  const lo = p => Math.min(...p.map(x => x[1])), hi = p => Math.max(...p.map(x => x[1]));
  const scale = P => [Math.floor((Math.min(...P.map(lo)) - 1.5) / 2) * 2, Math.ceil((Math.max(...P.map(hi)) + 1.5) / 2) * 2];
  const knots = t => t.knots || t.points;
  const tile = (t, [a, b]) => { const d = path(knots(t), x => x * 150, y => (b - y) / (b - a) * 100); return `<svg viewBox="0 0 150 100" aria-hidden="true"><path class="ar" d="${d}V100H0Z"/><path class="ln" d="${d}"/></svg>`; };
  const copy = p => p.map(x => [...x]), half = y => Math.round(y * 2) / 2;
  const len = m => m >= 60 ? `${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, "0")}` : Math.round(m) + " min";

  /* ---------- the editor: E = { p: points, was: the line it started from, un: earlier lines for Undo, sel, mins } ---------- */
  const keep = E => { E.un.push(copy(E.p)); };
  const gap = E => { let j = -1, w = .08; for (let i = 1; i < E.p.length; i++) { const d = E.p[i][0] - E.p[i - 1][0]; if (d > w + 1e-6) { w = d; j = i; } } return j; };     // the widest gap; -1 = the points are too close together
  function put(E, x) { const y = fn(E.p)(x); keep(E); const j = E.p.findIndex(p => p[0] > x); E.p.splice(j, 0, [x, half(y)]); E.sel = j; }
  const add = E => { const j = gap(E); if (j > 0) put(E, (E.p[j - 1][0] + E.p[j][0]) / 2); };
  const remove = E => { if (!(E.sel > 0 && E.sel < E.p.length - 1)) return; keep(E); E.p.splice(E.sel, 1); E.sel = null; };
  const undo = E => { if (E.un.length) { E.p = E.un.pop(); E.sel = null; } };
  function range(E, k, d) {                  // the slowest or fastest BPM one up or down: the whole line stretches with it
    const a = lo(E.p), b = hi(E.p), na = k === "lo" ? a + d : a, nb = k === "hi" ? b + d : b;
    if (na < LOW || nb > HIGH || (b > a && nb <= na)) return;
    keep(E); E.p = E.p.map(([x, y]) => [x, b === a ? (k === "lo" ? (x === 0 ? na : y) : (x === 1 ? nb : y)) : na + (y - a) / (b - a) * (nb - na)]);
  }
  let G = null, D = null;
  function chart(E, s, all, text) {          // draws into the empty <svg> s; all = every type's points, for the scale
    const W = s.clientWidth, L = 40, R = 16, T = 30, B = 30, H = Math.round((W - L - R) * 2 / 3) + T + B; s.parentNode.style.height = H + 2 + "px";
    if (!E.drag) [E.a, E.b] = scale(all.concat([E.p]));
    const X = x => L + x * (W - L - R), Y = y => T + (E.b - y) / (E.b - E.a) * (H - T - B); G = { X, Y, L, W: W - L - R, H: H - T - B };
    const st = E.b - E.a > 40 ? 10 : E.b - E.a > 14 ? 4 : 2, ys = []; for (let y = Math.ceil(E.a / st) * st; y <= E.b; y += st) ys.push(y);
    const d = path(E.p, X, Y, 120), q = E.sel != null && E.p[E.sel];
    s.innerHTML = `<text x="8" y="19">BPM</text>` + ys.map(y => `<line class="g" x1="${L}" x2="${W - R}" y1="${Y(y)}" y2="${Y(y)}"/><text x="8" y="${Y(y) + 4}">${y}</text>`).join("")
      + [0, .25, .5, .75, 1].map(x => `<text x="${X(x)}" y="${H - 9}" text-anchor="${x === 1 ? "end" : x ? "middle" : "start"}">${len(E.mins * x)}</text>`).join("")
      + `<path class="ar2" d="${d}V${H - B}H${L}Z"/>` + (E.un.length ? `<path class="was" d="${path(E.was, X, Y)}"/>` : "") + `<path class="ln2" d="${d}"/>`
      + (q && E.drag ? `<line class="up" x1="${X(q[0])}" x2="${X(q[0])}" y1="${T}" y2="${H - B}"/>` : "")
      + E.p.map((p, i) => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="${i === E.sel ? 10 : 7}" class="${i === E.sel ? "on" : ""}"/>`).join("");
    text(q ? { bpm: half(q[1]), at: len(q[0] * E.mins) } : null, { rm: E.sel > 0 && E.sel < E.p.length - 1, add: gap(E) > 0, lo: half(lo(E.p)), hi: half(hi(E.p)) });
  }
  /* drag a point, or the line anywhere (that adds a point there); a tap on the line adds one too */
  function grab(root, on) {                  // on: { ed() the editor or null, live() while dragging, done() after }
    root.addEventListener("pointerdown", e => {
      const s = e.target.closest("#tych"), E = on.ed(); if (!s || !E || D) return;
      const r = s.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let i = -1, m = 30;
      E.p.forEach((p, j) => { const d = Math.hypot(G.X(p[0]) - x, G.Y(p[1]) - y); if (d < m) { m = d; i = j; } });
      D = { E, s, i, x, y, id: e.pointerId, go: 0, was: copy(E.p), at: Math.min(.98, Math.max(.02, (x - G.L) / G.W)) }; s.setPointerCapture(e.pointerId); E.hold = 1; E.sel = i < 0 ? null : i; on.live();
    });
    root.addEventListener("pointermove", e => {
      if (!D || e.pointerId !== D.id) return;
      const E = D.E, r = D.s.getBoundingClientRect(), dx = e.clientX - r.left - D.x, dy = e.clientY - r.top - D.y;
      if (!D.go) {
        if (Math.hypot(dx, dy) < 6) return;
        D.go = 1; E.un.push(D.was); E.drag = 1;
        if (D.i < 0) { const b = fn(E.p)(D.at); let j = E.p.findIndex(p => p[0] > D.at), n = [j - 1, j].find(k => Math.abs(E.p[k][0] - D.at) < .05); if (n == null) { E.p.splice(j, 0, [D.at, b]); n = j; } D.i = n; }
        D.o = [...E.p[D.i]]; E.sel = D.i;
      }
      const p = E.p[D.i], end = D.i === 0 || D.i === E.p.length - 1; p[1] = Math.min(HIGH, Math.max(LOW, half(Math.min(E.b, Math.max(E.a, D.o[1] - dy / G.H * (E.b - E.a))))));
      if (!end) p[0] = Math.min(E.p[D.i + 1][0] - .03, Math.max(E.p[D.i - 1][0] + .03, D.o[0] + dx / G.W));
      on.live();
    });
    for (const n of ["pointerup", "pointercancel"]) root.addEventListener(n, e => {
      if (!D || e.pointerId !== D.id) return;
      const { E, go, i, y, at } = D; D = null; E.drag = E.hold = 0;
      if (!go && i < 0 && n === "pointerup" && Math.abs(G.Y(fn(E.p)(at)) - y) < 24 && E.p.every(p => Math.abs(p[0] - at) > .04)) put(E, at);
      on.done();
    });
  }
  window.TCTypes = { fn, path, scale, knots, tile, copy, chart, grab, add, remove, undo, range, start: (t, mins) => ({ id: t.id, own: !!t.own, title: t.name, p: copy(knots(t)), was: copy(knots(t)), un: [], sel: null, mins, name: "", err: "" }) };
})();
