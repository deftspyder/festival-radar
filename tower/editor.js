/* The Transition Editor on the phone (Bill, 29 Dec 2026, from the set flow mockup): Research's one pair, laid out the new way when
   the phone app opened it. The parts, the player and the ratings stay Research's own; this places them and adds the row of
   transitions on top, the cards you swipe, "Use in set", Full or Tight, and Repeat. The page behind New and behind the pencil is tower/mixes.js. */
window.TcEditor = R => {
  "use strict";
  const { $, esc, ui, PL, SET, MX } = R, on = R.on, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const KEY = "56f1da01edca 7df2aa3cee81 aef58986f24f e8daa1dfca73 febfa7ffa07c fdafb7ff8894 fdaaccff81b4 f2abe4ee82d9 ddb4fdce8fff becdfd9fb6ff 8ee4f956d9f9 55f0f000ebeb".split(" ");
  const kb = k => { const m = /^(1[0-2]|[1-9])([AB])$/.exec(k || ""); return m ? `<i class="te-k" style="background:#${KEY[m[1] - 1].substr(m[2] === "B" ? 6 : 0, 6)}">${k}</i>` : ""; };
  const svg = (d, x = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${x}><path d="${d}"/></svg>`;
  const OK = "M5 12.5l4.5 4.5L19 7.5", RPT = "M7 7h10v3l4-4-4-4v3H5v6h2zM17 17H7v-3l-4 4 4 4v-3h12v-6h-2z";
  const PENCIL = "M4 20h4L19 9l-4-4L4 16zM13 7l4 4";
  const FULL = svg("M3 9.5v5M7.5 6.5v11M12 3.5v17M16.5 6.5v11M21 9.5v5"), TIGHT = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M3 9.5v5M21 9.5v5" opacity=".3"/><path d="M7.5 6.5v11M12 3.5v17M16.5 6.5v11"/></svg>`;
  const LEAD = 2;                                            // Tight plays this many bars before the second song comes in, and as many after the first one is gone (Bill, 29 Dec 2026)
  SET.tight = read("tcr-tight", 0) === 1; SET.all = read("tcr-all", 0) === 1;
  const row = () => $("oRow"), W = () => R.ways(), cur = () => R.opts()[ui.sel], one = () => !!(ui.dp && R.link.set);
  const name = o => { const a = (o.data.sa || {}).label, b = (o.data.sb || {}).label; return a && b ? `${a} → ${b}` : R.wayName(o)[0]; };

  /* ---------- which transition the set plays: the way (where) and the type (how) together ---------- */
  let DOC = null, P = null;                                  // the open set as your PC sent it; the choice still inside its Undo time
  const pair = o => [o.a, o.b], uses = () => { const a = read("tc-use", []); return Array.isArray(a) ? a : []; };
  async function load() {
    if (!on() || !R.link.set) return;
    try { const { data } = await R.sb.from("tc_sets").select("id,value").eq("id", R.link.set).maybeSingle(); if (data) { DOC = data.value; if (ui.view === "one") R.renderOne(); } } catch (e) {}
  }
  const spec = id => { const o = R.opts()[id], v = o && o.data.variant; return o ? v && v.mix && R.opts()[v.base] ? { way: v.base, style: v.mix } : { way: o.id, style: "tower" } : null; };
  const good = o => R.liveOK(o) ? MX.all(o).filter(s => R.triedIn(o, s) === 5) : R.rating(o.id) === 5 ? ["tower"] : [];
  function inSet() {
    const o = cur(); if (!o) return null; if (P) return P;
    const [a, b] = pair(o), u = uses().filter(x => x.a === a && x.b === b && (!R.link.set || x.set === R.link.set)).pop(); if (u) return u;
    if (DOC && DOC.items) { const at = Object.fromEntries(DOC.items.map(x => [x.occ, x.track])), j = (DOC.joins || []).find(x => at[x.from] === a && at[x.to] === b), s = j && j.mix_id && spec(j.mix_id); if (s) return s; }
    for (const w of W()) { const g = good(w); if (g.length) return { way: w.id, style: g[0] }; }          // nothing chosen yet: your PC takes the first approved one
    return null;
  }
  const changed = o => !!(ui.fx || ui.rv || (ui.bars && R.barsFor(o) !== R.tcmBars(o)));
  const now = o => { const s = inSet(); return !!(s && o && s.way === o.id && (!R.liveOK(o) || (s.style === R.styleOn() && (!changed(o) || s.as === R.rated(o))))); };
  function useSet() {
    const o = cur(); if (!o || now(o)) return; flush();
    const st = R.liveOK(o) ? R.styleOn() : "tower", as = R.liveOK(o) ? R.rated(o) : null, exact = !changed(o) && good(o).includes(st), nm = `${name(o)}${R.liveOK(o) ? ", " + short(R.styleName(st === "tower" ? R.ownStyle(o) : st)) : ""}`;
    const v = exact ? (st === "tower" ? o : Object.values(R.opts()).find(x => x.data.variant && x.data.variant.mix === st && x.data.variant.base === o.id && R.rating(x.id) === 5)) : null;
    const sets = R.link.set ? [R.link.set] : R.needs(), [a, b] = pair(o), had = Object.values(R.opts()).filter(x => x.a === a && x.b === b && R.rating(x.id) === 5).map(x => x.id);
    P = { way: o.id, style: st, as, done() {
      const u = { a, b, way: o.id, style: st, as, id: v ? v.id : null, had, at: Date.now() };
      write("tc-use", uses().filter(x => !(x.a === a && x.b === b && sets.includes(x.set))).concat(sets.map(set => Object.assign({ set }, u))));
      if (!exact) { R.send(Object.assign({ option_id: o.id, kind: "rate", rating: 5, note: null, symptoms: [], good: [], suggest: [] }, as ? { style: as } : {})); R.sayRated(5); } } };      // your own choice, so it is an approval
    P.t = setTimeout(() => { flush(); R.renderOne(); }, 5000);
    say(`${nm}, plays in the set now`, () => { clearTimeout(P.t); P = null; hush(); R.renderOne(); }); R.renderOne();
  }
  function flush() { if (!P) return; const p = P; clearTimeout(p.t); P = null; hush(); p.done(); }
  function say(t, undo) { hush(); const e = document.createElement("div"); e.id = "teSay"; e.setAttribute("role", "status"); e.innerHTML = `<span>${esc(t)}</span><button type="button">Undo</button>`; e.lastChild.onclick = undo; document.body.append(e); }
  const hush = () => { const e = $("teSay"); if (e) e.remove(); };

  /* ---------- the page ---------- */
  const short = s => String(s).replace(/ blend$/, "");
  function build() {
    document.body.classList.add("te");
    const h = document.createElement("h1"); h.className = "te-h"; h.textContent = "Transition Editor"; $("oBk").after(h);
    const d = document.createElement("div"); d.id = "teDots"; d.className = "te-d"; d.setAttribute("role", "group"); row().before(d); slider(d);
    const s = document.createElement("div"); s.id = "teEnds"; s.innerHTML = "<s></s><s></s>"; $("oWave").after(s);
    const b = document.createElement("div"); b.id = "teBars"; b.className = "te-b"; b.innerHTML = `<button type="button"><span><b></b></span></button>`; b.firstChild.onclick = e => { e.stopPropagation(); R.barsNext(); };
    $("oWaveBox").after(b);
    const e = document.createElement("button"); e.type = "button"; e.id = "teEd"; e.setAttribute("aria-label", "Edit this transition only"); e.innerHTML = `<span><i aria-hidden="true">Filter</i>${svg(PENCIL)}</span>`; e.onclick = q => { q.stopPropagation(); MX.open("one"); }; $("oKey").after(e);   // under Vol, Bass, Filter, its box as wide as "Filter" (Bill, 29 Dec 2026)
    const t = $("oPlay").parentNode;
    for (const [id, col] of [["teTi", 1], ["teBk", 2], ["teNx", 4], ["teRp", 5]]) { const c = document.createElement("div"); c.className = "te-c"; c.style.gridColumn = col; c.innerHTML = `<button type="button" id="${id}"></button><span></span>`; t.append(c); }
    $("teBk").innerHTML = svg("M18 5v14L8 12zM5 5h2.5v14H5z"); $("teBk").setAttribute("aria-label", "Back, to the start or the transition before");
    $("teNx").innerHTML = svg("M6 5v14l10-7zM16.5 5h2.5v14h-2.5z"); $("teNx").setAttribute("aria-label", "Next transition");
    $("teTi").onclick = () => { SET.tight = !SET.tight; write("tcr-tight", SET.tight ? 1 : 0); const g = gm(), o = cur(); if (g && PL.is(o) && !PL.paused && (PL.time < from(g) || PL.time >= to(g))) PL.start(o, from(g)); R.controls(); R.draw(true); };
    $("teRp").onclick = () => { const n = (rp() + 1) % 3; SET.all = n === 1; SET.loop = n === 2; write("tcr-all", SET.all ? 1 : 0); write("tcr-loop", SET.loop ? 1 : 0); R.controls(); };
    $("teNx").onclick = () => step(1);
    $("teBk").onclick = () => { const g = gm(), o = cur(); if (g && PL.is(o) && PL.time - from(g) > 2) return R.seek(from(g)); step(-1); };
    for (const n of ["pointerup", "pointercancel"]) row().addEventListener(n, () => setTimeout(() => { if (!touch) place(); }, 0));      // a block let go: its card, which may have moved along
    row().addEventListener("scroll", scrolled, { passive: true });
    // the end of a touch goes to what it started on, also when that was drawn again meanwhile and is no longer in the row
    row().addEventListener("touchstart", e => { touch = true; aim = 0; const t = e.target, end = () => { t.removeEventListener("touchend", end); t.removeEventListener("touchcancel", end); touch = false; scrolled(); }; t.addEventListener("touchend", end); t.addEventListener("touchcancel", end); }, { passive: true });
  }
  const rp = () => SET.loop ? 2 : SET.all ? 1 : 0;
  const gm = () => { const o = cur(); return o && R.geom(R.heard(o)); }, from = g => SET.tight && g ? Math.max(0, g.bIn - LEAD * 240 / (g.A.bpm || 120)) : 0, to = g => SET.tight ? Math.min(g.secs, g.aOut + LEAD * 240 / (g.B.bpm || 120)) : g.secs;
  function step(d, play) { const L = W(), i = L.findIndex(o => o.id === ui.sel); if (L.length) go(L[(i + d + L.length) % L.length].id, play); }
  // another transition: it opens in the type that is approved for it, and goes on playing if one was
  function go(id, play) {
    const o = R.opts()[id]; if (!o) return; if (ui.pend) R.undo();
    if (id === ui.sel) { if (play) R.loadPlay(o); return place(); }
    const run = play || !PL.paused, s = inSet(), g = R.liveOK(o) ? good(o) : [];
    PL.stop(); PL.paused = true; PL.pos = 0;
    if (g.length) { const st = s && s.way === id && g.includes(s.style) ? s.style : g.includes(R.styleOn()) && !changed(o) ? R.styleOn() : g[0]; R.setStyle(st); ui.fx = ui.rv = ui.bars = null; }
    R.select(id, run);
  }

  /* ---------- the cards: one per transition, the open one holds the waveform ---------- */
  let touch = false, idle = 0, was = "", aim = 0;         // aim: until when the row is on its way to the open card by itself
  function cards() {
    const r = row(), L = W(), box = $("oWaveBox"), bars = $("teBars"), key = L.map(o => o.id).join("|"), s = inSet();
    if (!L.length) { r.innerHTML = `<div class="te-w on lone"><p></p><div class="te-m"></div></div>`; r.firstChild.append(box, bars); r.dataset.k = ""; $("teDots").innerHTML = ""; $("teDots").dataset.k = ""; return; }
    if (r.dataset.k !== key) {
      const at = r.scrollLeft; r.innerHTML = L.map(() => `<div class="te-w"><p></p><div class="te-m"></div><div class="o-wave te-g"><canvas></canvas></div></div>`).join(""); r.dataset.k = key; r.scrollLeft = at;
    }
    L.forEach((o, i) => { const c = r.children[i], isOn = o.id === ui.sel, set = s && s.way === o.id && (!isOn || now(o));
      c.dataset.way = o.id; c.classList.toggle("on", isOn); c.classList.toggle("ins", !!set); c.setAttribute("aria-pressed", isOn); c.setAttribute("role", isOn ? "group" : "button"); if (isOn) c.removeAttribute("tabindex"); else c.tabIndex = 0;
      c.setAttribute("aria-label", name(o)); c.onclick = isOn ? null : () => go(o.id);
      const t = `<b>${esc(name(o))}</b><span> · ${MX.own(o) ? "Yours" : "Score " + Math.round(o.score)}</span>`; if (c.dataset.t !== t) { c.dataset.t = t; c.firstChild.innerHTML = t; }
      const m = (MX.canDrag(o) ? MX.card(o, isOn) : R.spotMap(o)).replace(/y2="\d"/, 'y2="100%"'); if (c.dataset.m !== m) { c.dataset.m = m; c.children[1].innerHTML = m; }
      if (isOn && box.parentNode !== c) c.append(box, bars); });
    const x = was !== ui.sel && was !== ""; was = ui.sel; place(!x || MX.dragging()); dots();
    requestAnimationFrame(near);
  }
  // the cards beside the open one show their own waveform, so a swipe has something to land on
  function near() {
    const L = W(), i = L.findIndex(o => o.id === ui.sel), r = row(); if (!r || i < 0 || ui.view !== "one") return;
    for (const k of [i - 1, i + 1]) { const o = L[k], c = r.children[k], cv = c && c.querySelector(".te-g canvas"); if (!o || !cv || !cv.clientWidth) continue; const h = R.heard(o), g = R.geom(h), wa = R.waveGet(o.a), wb = R.waveGet(o.b), key = [o.id, h.live, wa.state, wb.state, cv.clientWidth, SET.skin].join("|");
      if (cv.dataset.k === key) continue; cv.dataset.k = key; const q = R.canvasOf(cv); q.g.clearRect(0, 0, q.w, q.h); if (g) R.waveBody(q.g, q.w, q.h, h, g, wa, wb); }
  }
  const spots = r => { const m = r.children[0].offsetLeft, max = r.scrollWidth - r.clientWidth; return [...r.children].map(c => Math.min(max, c.offsetLeft - m)); };
  function place(calm) { const r = row(), i = W().findIndex(o => o.id === ui.sel); if (i < 0 || (touch && !MX.dragging())) return; const x = spots(r)[i]; if (Math.abs(r.scrollLeft - x) > 1) { aim = Date.now() + 1000; r.scrollTo({ left: x, behavior: calm || still ? "auto" : "smooth" }); } }
  function scrolled() { dots(); clearTimeout(idle); idle = setTimeout(settle, 130); }
  function settle() {
    const r = row(), L = W(); if (!r || touch || slide || MX.dragging() || ui.view !== "one" || !L.length) return;
    const p = spots(r), x = r.scrollLeft, i = L.findIndex(o => o.id === ui.sel), off = x - p[i]; let to = p.reduce((b, q, k) => Math.abs(q - x) < Math.abs(p[b] - x) ? k : b, 0);
    if (i >= 0 && Date.now() < aim) { if (Math.abs(off) > 1) { clearTimeout(idle); idle = setTimeout(settle, 130); } else aim = 0; return; }
    if (to === i && Math.abs(off) > 40) to = Math.max(0, Math.min(L.length - 1, to + Math.sign(off)));
    if (to !== i) go(L[to].id); else if (Math.abs(off) > 1) place();
  }

  /* ---------- the row on top: every transition as its two parts, the open one big with Use in set in it ---------- */
  const col = (t, i) => { const k = (R.song(t).sections || []).findIndex(s => s.i === i); return k < 0 ? "#5c5c60" : R.SECN[k % 8]; };
  function dots() {
    const r = row(), e = $("teDots"), L = W(); if (!r || !e || !L.length || r.children.length !== L.length) return;
    const n = L.length, ps = spots(r), x = r.scrollLeft, s = inSet(); let at = 0; while (at < n - 1 && ps[at + 1] <= x + .5) at++;
    const p = at >= n - 1 ? n - 1 : at + Math.max(0, (x - ps[at]) / Math.max(1, ps[at + 1] - ps[at])), nr = Math.round(p);
    const okd = L.map(o => good(o).length || (s && s.way === o.id)), key = L.map((o, i) => o.id + (okd[i] ? 1 : 0) + (s && s.way === o.id ? 1 : 0)).join("|");
    if (e.dataset.k !== key) { e.dataset.k = key;
      e.innerHTML = L.map((o, i) => { const q = s && s.way === o.id; return `<button type="button" class="${okd[i] ? "ok" : ""} ${q ? "in" : ""}" data-dot="${esc(o.id)}" aria-label="${esc(name(o))}${q ? ", in the set" : okd[i] ? ", approved" : ", not approved yet"}"><span><i style="background:${col(o.a, o.data.a_sec)}"></i><i style="background:${col(o.b, o.data.b_sec)}"></i>${q ? svg(OK) : ""}<em></em></span></button>`; }).join("");
      e.querySelectorAll("button").forEach((b, i) => b.onclick = () => { if (quiet > Date.now()) return; if (L[i].id === ui.sel) useSet(); else go(L[i].id); }); }
    const zs = L.map((_, i) => { const d = Math.abs(i - p); return d < 1 ? 1 - d / 3 : d < 2 ? 2 / 3 - (d - 1) / 6 : .5; }), T = 93.3 - n * 1.1, sum = zs.reduce((a, z) => a + z, 0); let w = Math.min(28, T / sum), xw = 0; if (w < 26 && n > 1) { w = (T - 26) / (sum - 1); xw = 26 - w; }
    e.style.setProperty("--w", w + "cqw"); const me = now(cur());
    [...e.children].forEach((b, i) => { b.style.setProperty("--z", zs[i].toFixed(3)); b.style.setProperty("--x", Math.max(0, 1 - Math.abs(i - p)) * xw + "cqw"); b.classList.toggle("on", i === nr); b.setAttribute("aria-pressed", i === nr);
      const m = L[i].id === ui.sel ? me : b.classList.contains("in"), t = m ? svg(OK) + "In the set" : "Use in set", em = b.querySelector("em"); b.classList.toggle("now", m); if (b.dataset.t !== t) { b.dataset.t = t; em.innerHTML = t; } });
  }
  let slide = null, quiet = 0;
  function slider(d) {                                       // a finger along the row runs through the cards
    d.onpointerdown = e => { if (!e.button) slide = { id: e.pointerId, x: e.clientX, go: false }; };
    addEventListener("pointermove", e => { if (!slide || slide.id !== e.pointerId) return; if (Math.abs(e.clientX - slide.x) > 6) slide.go = true; if (!slide.go) return;
      const c = [...d.children]; if (!c.length) return; const a = c[0].getBoundingClientRect().left, z = c[c.length - 1].getBoundingClientRect().right, i = Math.max(0, Math.min(c.length - 1, Math.floor((e.clientX - a) / (z - a) * c.length))), o = W()[i]; if (o && o.id !== ui.sel) go(o.id); });
    for (const n of ["pointerup", "pointercancel"]) addEventListener(n, e => { if (!slide || slide.id !== e.pointerId) return; if (slide.go) quiet = Date.now() + 80; slide = null; scrolled(); });
  }

  /* ---------- after Research drew its own parts ---------- */
  function after(o) {
    document.body.classList.toggle("te-rev", !one());
    $("oKey").innerHTML = $("oKey").innerHTML.replace("VOL", "Vol").replace("BASS", "Bass").replace("FILTER", "Filter");
    $("teEd").hidden = !(o && MX.on() && R.tcOK(o) && R.liveOK(o));
    if (!o) { $("teBars").hidden = true; return; }
    for (const [id, t] of [["oA", o.a], ["oB", o.b]]) { const s = R.song(t); $(id).innerHTML = `<span>${esc(s.title || R.shortT(s))}</span>${kb(s.cam)}<small>${Math.round(s.bpm)}</small>`; }
    const g = gm(), b = $("teBars"), n = R.liveOK(o) ? R.barsFor(o) : g && Math.round((g.aOut - g.bIn) * (g.A.bpm || 120) / 240), many = R.liveOK(o) && R.barsChoices(o).length > 1; b.hidden = !g; if (!g) return;
    const l = b.querySelector("span"); l.style.left = g.bIn / g.secs * 100 + "%"; l.style.right = 100 - g.aOut / g.secs * 100 + "%"; b.querySelector("b").textContent = `${n} bars`; b.firstChild.disabled = !many; b.firstChild.setAttribute("aria-label", `${n} bars${many ? ", tap for the next length" : ""}`);
    const [x, y] = $("teEnds").children; $("teEnds").hidden = !SET.tight; x.style.cssText = `left:0;width:${from(g) / g.secs * 100}%`; y.style.cssText = `right:0;width:${100 - to(g) / g.secs * 100}%`;
  }
  function words() {
    for (const e of document.querySelectorAll("#oEmpty b, #oEmpty span, #oNext .sub")) if (/\bmix(es)?\b/i.test(e.textContent)) e.textContent = e.textContent.replace(/\bmix\b/g, "transition").replace(/\bmixes\b/g, "transitions").replace(/\bMixes\b/g, "Transitions");      // his word for it (29 Dec)
  }
  function tiles(o) {
    const e = $("oTry"); if (!e.classList.contains("icons")) return;
    e.querySelectorAll(".o-types button > span").forEach(s => { if (/ blend$/.test(s.textContent)) s.textContent = short(s.textContent); });
    const b = document.createElement("button"); b.type = "button"; b.id = "teNew"; b.setAttribute("aria-label", "New tile: draw your own lines, for any song"); b.innerHTML = svg("M12 5v14M5 12h14") + "<span>New</span>"; b.disabled = !(MX.on() && R.tcOK(o) && R.liveOK(o)); b.onclick = () => MX.open("new"); e.append(b);
  }
  function controls() {
    if (!$("teTi")) return; const n = rp(), t = $("teTi"), r = $("teRp"), off = $("oPlay").disabled, few = W().length < 2;
    t.innerHTML = SET.tight ? TIGHT : FULL; t.classList.toggle("on", SET.tight); t.setAttribute("aria-pressed", SET.tight); t.setAttribute("aria-label", SET.tight ? "Tight, plays the transition with two bars before and after it" : "Full, plays before and after the transition too"); t.nextSibling.textContent = SET.tight ? "Tight" : "Full";
    r.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${RPT}${n === 2 ? "M13 15V9h-1l-2 1v1h1.5v4z" : ""}"/></svg>`; r.classList.toggle("on", n > 0); r.setAttribute("aria-label", ["Repeat off", "Repeat all, every transition in the top row", "Repeat one, this transition"][n]); r.nextSibling.textContent = ["Repeat off", "Repeat all", "Repeat one"][n];
    $("teNx").disabled = off || few; $("teBk").disabled = off; const g = gm(); $("teEnds").hidden = !SET.tight || !g; if (g) { $("teEnds").children[0].style.width = from(g) / g.secs * 100 + "%"; $("teEnds").children[1].style.width = 100 - to(g) / g.secs * 100 + "%"; }
  }
  // Tight ends two bars after the transition; Repeat all goes to the next one
  const tick = () => { if (!SET.tight || MX.editing() || PL.paused || !PL.is(cur())) return false; const g = gm(); if (!g || PL.time < to(g) || PL.time > to(g) + 1) return false; PL.stop(); PL.paused = true; PL.pos = 0; R.ended(); return true; };
  const ended = () => { if (SET.loop || !SET.all || MX.editing() || W().length < 2) return false; PL.paused = true; PL.pos = 0; step(1, true); return true; };
  return { on, load, build, cards, near, words, after, tiles, controls, tick, ended, flush, start: g => from(g), clock: (t, g) => Math.max(0, t - from(g)), useSet, go, tidy: () => { document.body.classList.remove("te", "te-rev"); hush(); } };
};
