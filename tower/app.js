/* Tower Control on the phone: Home, Sets, Inside a set, New set, Add new songs, Review, Settings (Bill, 24 Dec 2026,
   from the approved phone mockup). Data, edits and sync: store.js. Listening to new music is arrivals/, rating mixes is
   research-next.html: this page only leads there and back. */
(function () {
  "use strict";
  const { D, ls } = TC, MU = TCMusic, TY = TCTypes;
  const SEC = ["#4f9dff", "#36c9b4", "#9bd24a", "#f2c53d", "#ff9440", "#f2647c", "#c46cf0", "#7d84f5"];
  const P = {
    back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", ok: "M5 12.5l4.5 4.5L19 7.5", warn: "M12 5v8M12 18v.2", bad: "M12 12h.01", gd: "M12 12h.01",
    gear: "M12 9a3 3 0 100 6 3 3 0 000-6zM19.4 14a7.6 7.6 0 000-4l2-1.500-2-3.400-2.300 1a7.600 7.600 0 00-3.500-2L13.200 1.500h-2.500l-.4 2.600a7.600 7.600 0 00-3.500 2l-2.300-1-2 3.400L4.600 10a7.600 7.600 0 000 4l-2 1.500 2 3.400 2.300-1a7.600 7.600 0 003.500 2l.4 2.600h2.500l.4-2.600a7.600 7.600 0 003.500-2l2.300 1 2-3.400z",
    plus: "M12 5v14M5 12h14", grip: "M5 9h14M5 15h14", undo: "M8 5L4 9l4 4M4 9h10a5.500 5.500 0 010 11h-3", play: "M8 5v14l11-7z", pause: "M8 5v14M16 5v14", loop: "M4 11V9a3 3 0 013-3h12M16 3l3 3-3 3M20 13v2a3 3 0 01-3 3H5M8 21l-3-3 3-3",
    copy: "M9 9h11v11H9zM5 15H4V4h11v1", minus: "M5 12h14", ear: "M3 14v-2a9 9 0 0118 0v2M4 14h2a1 1 0 011 1v5a1 1 0 01-1 1H4a1 1 0 01-1-1v-5a1 1 0 011-1zM18 14h2a1 1 0 011 1v5a1 1 0 01-1 1h-2a1 1 0 01-1-1v-5a1 1 0 011-1z",
    eared: "M3 14v-2a9 9 0 0117.400-3.200M4 14h2a1 1 0 011 1v5a1 1 0 01-1 1H4a1 1 0 01-1-1v-5a1 1 0 011-1zM19.200 13.700a1.700 1.700 0 012.400 2.400L15 22.800l-3.300.900.900-3.300z",
    edit: "M11 4H5a1 1 0 00-1 1v14a1 1 0 001 1h14a1 1 0 001-1v-6M18.500 2.500a2.100 2.100 0 013 3L12 15l-4 1 1-4z", list: "M4 6h16M4 12h16M4 18h10", lib: "M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z", new: "M12 3v12m-5-5l5 5 5-5M5 21h14", cloud: "M7 18a4 4 0 010-8 5.500 5.500 0 0110.500-1A4.500 4.500 0 0117 18z", phone: "M8 3h8v18H8zM11 18h2", usb: "M9 3h6v5H9zM7 8h10v9a4 4 0 01-4 4h-2a4 4 0 01-4-4z", folder: "M3 6h6l2 2h10v11H3z", lock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3", open: "M6 11h12v9H6zM8.500 11V7a3.500 3.500 0 016.800-1",
  };
  const ic = n => `<svg class="i${n === "bad" ? " rd" : n === "gd" ? " rd gd" : ""}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
  const mmss = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const pl = (n, w) => n + " " + w + (n === 1 ? "" : w.endsWith("x") ? "es" : "s");
  const app = document.getElementById("app");
  /* names of the mix types as Research shows them (tc_meta "feedback", mix_<style>) */
  const STYLE = { glide: "Crossfade", cruise: "Low-pass blend", climb: "Filter build", formation: "3-band blend", descent: "High-pass blend", handoff: "Hard swap", merge: "Fade in, cut out", direct: "Drop swap", layer: "Bass swap", blend: "Blend", cut: "Quick cut" };

  const S = { view: { n: "load" }, stack: [], sheet: null, toast: null, q: "", lq: "", filter: "All", nw: null, plan: null, ed: null, cs: ls.get("tc-cs", 1), txt: ls.get("tc-txt", 1), gate: null, ar: null, fq: "", fits: null, dir: null };
  const stages = ls.get("tc-stage", {}), asked = ls.get("tc-asked", {});

  /* ---------- small pieces ---------- */
  const wave = (tid, cls = "wv") => {
    const e = tid && TC.wave(tid), s = D.songs[tid];
    if (!e) return `<svg class="${cls}" viewBox="0 0 64 20" preserveAspectRatio="none" aria-hidden="true"><path stroke="#4e4761" d="M0 10H64"/></svg>`;
    const secs = (s.sections || []).filter(x => x.t1 != null), by = {};
    for (let k = 0; k < 64; k++) { const t = (k + .5) / 64 * s.duration, c = Math.max(0, secs.findIndex(x => t < x.t1)) % 8, h = +e[k] / 9 * 19 + 1; (by[c] ||= []).push(`M${k + .5} ${10 - h / 2}v${h}`); }
    return `<svg class="${cls}" viewBox="0 0 64 20" preserveAspectRatio="none" aria-hidden="true">${Object.entries(by).map(([c, d]) => `<path stroke="${SEC[c]}" d="${d.join("")}"/>`).join("")}</svg>`;
  };
  const key = (act, html, c = "", x = "") => `<button class="key ${c}" data-a="${esc(act)}" ${x}>${html}</button>`;
  const top = (t, sub, r = "") => `<div class="top">${key("back", ic("back"), "sq", 'aria-label="Back"')}<div class="tt"><h2>${t}</h2>${sub ? `<small>${sub}</small>` : ""}</div>${r}</div>`;
  const openJ = s => s.joins.filter(TC.isOpen), good = s => s.joins.length - openJ(s).length;
  const isOk = s => s.items.length > 1 && !openJ(s).length;
  const left = s => openJ(s).length;
  const status = s => s.unreadable ? `<div class="st">${ic("bad")}Your PC can't read this set</div>` : isOk(s) ? `<div class="st ok">${ic("ok")}Every mix approved</div>` : s.items.length < 2 ? `<div class="st">${ic("bad")}Needs songs</div>` : `<div class="st">${ic("bad")}${pl(left(s), "mix")} to approve</div>`;
  const penb = `<span class="thumb pen">${ic("edit")}</span>`, phb = `<span class="thumb">${ic("ear")}</span>`, phe = `<span class="thumb ed">${ic("eared")}</span>`;
  const playable = s => mixesOf(s).some(Boolean);
  const goal = s => (s.target || {}).duration_s || 0;
  const nm = s => esc(s.name);
  /* where there is little room the date in front of the name is left out, unless two sets would then look the same */
  const bare = s => s.name.replace(/^\d{4}-\d\d-\d\d\s+(?=\S)/, "");
  const sn = s => { const b = bare(s); return esc(TC.list().some(x => x.id !== s.id && bare(x) === b) ? s.name : b); };
  const card = (s, p) => `<div class="srow sc ${isOk(s) ? "ok" : ""}"><button class="hit" data-a="${p ? "stage:" + s.id + ":perform" : "open:" + s.id}" aria-label="Open ${nm(s)}"></button><div class="wt"><h3>${nm(s)}</h3><p class="cap">${pl(s.items.length, "song")} · ${mmss(s.duration_s)}</p><div class="meter"><i style="width:${good(s) / Math.max(1, s.items.length - 1) * 100}%"></i></div>${status(s)}</div><button data-a="edit:${s.id}" aria-label="Edit ${nm(s)}">${penb}</button><button data-a="listen:${s.id}" aria-label="Review ${nm(s)}" ${playable(s) ? "" : "disabled"}>${phb}</button></div>`;
  const mini = (s, p) => { const k = isOk(s); return `<button class="sc mc ${k ? "ok" : ""}" data-a="${p ? "stage:" + s.id + ":perform" : "open:" + s.id}" aria-label="${nm(s)}, ${k ? "every mix approved" : "mixes to approve"}"><h3>${sn(s)}</h3><span class="ln"><span class="cap">${pl(s.items.length, "song")}</span><span class="st ${k ? "ok" : ""}">${ic(k ? "ok" : "bad")}</span></span></button>`; };
  const acard = (href, n, t, sub, c, icon) => `<a class="acard ${c}" href="${esc(href)}"><span class="an">${n}</span><span class="anm">${t}${sub ? `<small>${sub}</small>` : ""}</span>${icon}</a>`;
  const head = (a, t, act, r = "") => { const link = /\//.test(act); return `<${link ? "a" : "button"} class="hd2" ${link ? `href="${act}"` : `data-a="${act}"`}><span><span class="av">${a}</span><span class="lab">${t}</span></span><span class="sp"></span>${r}${ic("next")}</${link ? "a" : "button"}>`; };
  const bk = x => [x.bpm && Math.round(x.bpm * 10) / 10 + " BPM", x.cam, mmss(x.duration_s)].filter(Boolean).join(" · ");
  const songRow = (x, acts, sub) => `<div class="li">${wave(x.track)}<div><h3>${esc(x.title)}</h3><p>${sub || esc(x.artist || "")}</p><p>${bk(x)}</p></div>${acts}</div>`;
  const pcNote = s => D.offline ? "No connection. Your changes are kept on this phone and sent when you're back." : s && s.waiting && TC.away() ? "Your PC hasn't answered for a while. Your changes are kept and made when it's back." : "";
  const note = t => t ? `<p class="pcn" role="status">${t}</p>` : "";

  /* ---------- songs that could go into a set ---------- */
  const arrivals = () => ((D.shared || {}).arrivals || []);
  const has = (s, x) => s.items.concat(s.standby).some(y => (x.ref && y.ref === x.ref) || (x.track && y.track === x.track));
  const fresh = () => { const L = TC.list(); return arrivals().filter(x => !L.some(s => has(s, x))); };
  // songs of other sets that can go into this one: the file has to be on the PC, or the PC refuses the whole change
  const usable = f => { const seen = new Set(); return f.items.concat(f.standby).filter(x => x.ref && !/ambiguous|missing/.test(x.identity || "") && (!D.lib.length || D.ref.has(x.ref)) && !seen.has(x.ref) && seen.add(x.ref)); };
  const prior = s => TC.list().filter(f => f.id !== s.id && usable(f).length);
  const lib = id => TC.songOf("t:" + id);
  /* the songs that fit this set's BPM and energy best come first, in the order your PC worked out (fits), then the rest from A to Z.
     The order stays put while the list is open, so songs don't move under your finger as you add them. L: [song or null, name, entry] */
  function byFit(s, L) {
    if (!(S.fits || []).length) S.fits = s.fits;
    const at = new Map((S.fits || []).map((t, i) => [t, i])), rank = x => !x ? Infinity : at.has(x.track) ? at.get(x.track) : at.has(x.ref) ? at.get(x.ref) : Infinity;
    const A = L.map(([x, name, e]) => ({ r: rank(x), x, name: String(name), e })).sort((a, b) => (a.r === b.r ? 0 : a.r - b.r) || !a.x - !b.x || a.name.localeCompare(b.name)), n = A.filter(o => o.r < Infinity).length;
    return { L: A.map(o => o.e), n };
  }
  /* songs go to their best place in the set (your PC finds it); one it hasn't analyzed yet, or an older PC: to Standby.
     measured: Syndicate doesn't know the song, so your PC knows its BPM and energy but no mixes */
  function addTo(id, L) {
    const ops = L.map(x => ({ op: "add_standby", ref: x.ref, key: TC.key() })), occs = (D.shared || {}).place_added ? ops.filter((o, i) => L[i].analysed || L[i].measured).map(o => o.key) : [], n = occs.length, w = L.length - n;
    TC.ops(id, n ? ops.concat({ op: "place_added", occs }) : ops);
    say(!n ? (L.length === 1 ? "Added" : pl(w, "song") + " added") + " to Standby" : w ? `${pl(n, "song")} added. ${w} not analyzed yet, in Standby.` : n === 1 ? "Added. Your PC is placing it." : pl(n, "song") + " added. Your PC is placing them.", id);
  }
  const fitList = ({ L, n }, row) => { const a = L.slice(0, Math.min(n, 100)), b = L.slice(n, Math.max(n, 100)); return (n ? `<h3 class="h first">Best fit for this set</h3><p class="cap gap0">By BPM and energy</p>` : "") + a.map(row).join("") + (n && b.length ? `<h3 class="h">Other songs, A to Z</h3>` : "") + b.map(row).join(""); };
  const askKey = () => fresh().map(x => x.ref).sort().join(",");
  /* the mix chosen for each join, as something to play; null when there is none or its preview isn't up */
  function mixesOf(s) { const by = {}; D.five.forEach(l => l.forEach(o => { by[o.id] = o; })); return s.joins.map(j => { const o = !TC.isOpen(j) && by[j.mix_id]; return o && o.preview_path ? o : null; }); }
  const styleOf = o => { const pv = (o.data || {}).pv || {}, d = (((o.data || {}).live || {}).def || {}).recipe || {}; return (d.own || {}).name || STYLE[pv.mix] || STYLE[d.style] || STYLE[pv.style] || ""; };
  const joinName = (s, j) => { if (!TC.isOpen(j)) { const o = [...D.five.values()].flat().find(x => x.id === j.mix_id); return STYLE[j.style] || (o && styleOf(o)) || j.style || "Approved mix"; }
    return j.status === "missing" ? (joinMixes(s, j).length ? "Approved mix ready to use" : "No mix approved yet") : j.status === "ambiguous_recording" ? "Choose the song on your PC" : "Pick another mix"; };
  const ends = (s, j) => [s.items.find(x => x.occ === j.from), s.items.find(x => x.occ === j.to)];
  const joinMixes = (s, j) => TC.approved(...ends(s, j));
  const jn = (s, j) => { const ok = !TC.isOpen(j); return `<button class="jn ${ok ? "" : "bad"}" data-a="join:${s.id}:${j.key}"><span class="dot">${ic(ok ? "ok" : "warn")}</span><span class="nm">${joinName(s, j)}</span>${ic("next")}</button>`; };

  /* ---------- Research and Arrivals, and back ---------- */
  const RES = "../research-next.html?from=tower";
  const away = (s, j) => { try { sessionStorage.setItem("tc-away", JSON.stringify({ set: s, join: j })); } catch (e) {} };
  function research(s, j, opt) {
    const [a, b] = ends(s, j), A = D.songs[(a || {}).track], B = D.songs[(b || {}).track];
    const no = [a, b].find(x => x && x.measured); if (no) return say(`No mixes for ${no.title} yet. Add it to Syndicate on your PC to get them.`);
    if (!A || !B || !A.code || !B.code) return say("Your PC is still getting these songs ready. Try again in a moment.");
    away(s.id, j.key); location.href = `${RES}&pair=${encodeURIComponent(A.code + "2" + B.code)}${opt ? "&opt=" + encodeURIComponent(opt) : ""}&set=${encodeURIComponent(s.id)}`;
  }

  /* ---------- screens ---------- */
  const V = {
    load: () => `<div class="body"><p class="wait"><span class="spin"></span>Loading Tower Control</p></div>`,
    gate() { const G = { signin: ["Sign in first", "Tower Control uses your Festival Radar account.", "Go to Festival Radar"], invite: ["Not switched on for this account", "This part of Tower Control is private for now.", "Go to Festival Radar"], error: ["Couldn't connect", "Check your connection and try again.", ""] }[S.gate];
      return `<div class="body"><div class="done"><h2>${G[0]}</h2><p>${G[1]}</p>${G[2] ? `<a class="key pri" href="../">${G[2]}</a>` : key("reload", "Try again", "pri")}</div></div>`; },
    home() {
      const L = TC.list(), c = L.filter(isOk).length, n = L.length - c, q = L.reduce((t, s) => t + left(s), 0), A = S.ar;
      const aud = "../arrivals/audition.html?from=tower";
      return `<div class="top hm"><img src="logo.png" alt=""><h2>Tower Control</h2>${key("go:settings", ic("gear"), "sq", 'aria-label="Settings"')}</div><div class="body home">
<section class="tile">${head("Arrivals", "Discover", "../arrivals/?from=tower")}${A ? acard(aud, A.total, "All Charts", "", "all", phb) : `<div class="acard all"><span class="an"><span class="spin"></span></span><span class="anm">All Charts</span></div>`}<div class="hs">${A ? A.charts.map(x => `<a class="chip" href="${aud}&chart=${encodeURIComponent(x.slug)}"><b>${x.n}</b>${esc(x.name)}</a>`).join("") || '<span class="cap">All caught up</span>' : ""}</div></section>
<section class="tile">${head("Flight Plan", "Arrange", "go:sets", `<span class="cnt"><span>${ic("gd")}<b>${c}</b>complete</span><span>${ic("bad")}<b>${n}</b>not yet</span></span>`)}${D.noTable ? `<p class="cap">Sets appear here once your PC sends them.</p>` : `<div class="hs s${S.cs}"><button class="key nc" data-a="new:blank" aria-label="New set">${ic("plus")}<span>New<br>set</span></button>${L.map(s => mini(s)).join("")}${key("go:sets", "See all")}</div>`}${acard(RES, q, "Research", q ? "Mixes to approve" : L.length ? "Every mix approved" : "", "", phe)}</section>
<section class="tile">${head("Flight", "Perform", "sets:1", `<span class="cnt"><span>${ic("gd")}<b>${c}</b>ready</span></span>`)}<div class="hs s${S.cs}">${[...L].sort((a, b) => isOk(b) - isOk(a)).map(s => mini(s, 1)).join("") || '<span class="cap">No sets yet</span>'}${L.length ? key("sets:1", "See all") : ""}</div></section></div>`; },

    sets(v) {
      const all = TC.list(), L = all.filter(s => s.name.toLowerCase().includes(S.q.toLowerCase()) && (S.filter === "All" || (S.filter === "Complete") === isOk(s)));
      return top(v.p ? "Perform a set" : "Sets", pl(all.length, "set"), D.noTable ? "" : key("new:blank", ic("plus") + "New set", "pri")) + `<div class="body">${note(pcNote())}<input type="search" data-i="q" value="${esc(S.q)}" placeholder="Search sets" aria-label="Search sets"><div class="hs flt">${["All", "Needs approval", "Complete"].map(x => `<button class="chip ${S.filter === x ? "on" : ""}" data-a="filter:${x}" aria-pressed="${S.filter === x}">${x}</button>`).join("")}</div>
<div class="cards">${L.map(s => card(s, v.p)).join("") || `<p class="none">${all.length ? "No sets match. Clear the search or pick All." : "No sets yet."}</p>`}</div></div>`; },

    set(v) {
      const s = TC.show(v.s); if (!s) return top("Set", "") + `<div class="body"><div class="done"><h2>This set isn't here any more</h2><p>It may have been deleted on your PC.</p>${key("home", "Home", "pri")}</div></div>`;
      const st = v.st, n = s.items.length, L = s.duration_s || 0, g = goal(s), tol = (s.target || {}).tolerance_s || 0, over = g && L > g + tol, f = left(s), ok = isOk(s), pc = g ? Math.min(100, L / g * 100) : n ? 100 : 0;
      const stg = [["discover", "Discover", pl(n, "song"), 100], ["arrange", "Arrange", mmss(L), pc], ["research", "Research", `${good(s)} of ${s.joins.length}`, good(s) / Math.max(1, s.joins.length) * 100], ["perform", "Perform", ok ? "Ready" : n > 1 ? f + " to go" : "Needs songs", ok ? 100 : 0]];
      const hd = `<div class="top">${key("back", ic("back"), "sq", 'aria-label="Back"')}<div class="tt"><h2>${sn(s)}</h2><small>${mmss(L)}${s.duration_confirmed ? "" : " est."}${g ? ` / ${mmss(g)}${over ? ` · ${mmss(L - g)} over` : ""}` : ""}</small></div>${key("undo:" + s.id, ic("undo"), "sq", `aria-label="Undo" ${TC.canUndo(s) ? "" : "disabled"}`)}${key("save:" + s.id, "Save", s.dirty ? "pri" : "", s.dirty ? "" : "disabled")}</div>
<nav class="stage" aria-label="Set stages">${stg.map(x => `<button data-a="${x[0] === "research" ? "approve:" + s.id : "stage:" + s.id + ":" + x[0]}" ${x[0] === "research" && n < 2 ? "disabled" : ""} ${x[0] === st ? 'aria-current="page"' : ""} class="${x[0] === st ? "on" : ""} ${x[3] >= 99.9 && x[0] !== "discover" && x[0] !== "arrange" ? "full" : ""}"><b>${x[1]}</b><span>${x[2]}</span>${x[0] === "arrange" ? `<i class="len" style="--w:${x[3]}%;--g:${over ? g / L * 100 : 100}%"></i>` : `<i style="--w:${x[3]}%"></i>`}</button>`).join("")}</nav>`;
      const stand = key("sheet:stand:" + s.id, "Standby " + s.standby.length), pn = note(pcNote(s));
      if (st === "discover") {
        const P = prior(s), A = arrivals().filter(x => !has(s, x)), K = MU.kinds(), off = K.filter(k => MU.S[k].status === "off"), from = (a, i, t, sub) => `<button class="li" data-a="${a}">${ic(i)}<div><h3>${t}</h3><p>${sub}</p></div>${ic("next")}</button>`;
        return hd + `<div class="body">${pn}<h3 class="h first">${n || s.standby.length ? "Add more songs" : "Fill your set"}</h3><div>${P.length ? from("sheet:psets:" + s.id, "copy", "Previous sets", "Songs from " + pl(P.length, "other set")) : ""}${from("library:" + s.id, "lib", "Music on your PC", pl(D.lib.length || Object.keys(D.songs).length, "song"))}${K.filter(k => MU.S[k].status !== "off" && !(only(k) && !only(k).files.length)).map(k => from(`source:${s.id}:${k}`, cloud(k) ? "cloud" : k, MU.NAMES[k], srcAlso(k))).join("")}${D.playlists.length ? from("sheet:pls:" + s.id, "list", "Playlists", pl(D.playlists.length, "playlist") + " from Syndicate") : ""}${A.length ? from("sheet:arr:" + s.id, "new", "New from Arrivals", pl(A.length, "song") + " your PC already has") : ""}</div>${off.length ? `<h3 class="h">Connect more music</h3><div class="two">${off.map(k => key(`source:${s.id}:${k}`, MU.NAMES[k])).join("")}</div>` : ""}<p class="cap gap">${(D.shared || {}).place_added ? "Added songs go to their best place in the set. Songs your PC hasn't analyzed yet wait in Standby." : "Added songs wait in Standby until you place them."}</p></div><div class="foot">${stand}${key(`stage:${s.id}:arrange`, "Go to Arrange", "pri")}</div>`;
      }
      if (st === "perform") {
        const miss = s.joins.filter(j => TC.isOpen(j) && j.status === "missing").length, clash = f - miss, lost = s.items.filter(x => /ambiguous|missing/.test(x.identity || "")).length, res = s.joins.filter(j => j.readiness === "needs_resolution").length;
        const R = [[!lost, lost ? `${pl(lost, "song")} to find on your PC` : `${pl(n, "song")} on your PC`, lost ? "Open the set on your PC to choose the file" : "Files found", ""],
          [!miss && n > 1, miss ? `${pl(miss, "mix")} to approve` : "Every mix approved", miss ? "Have a listen before the set" : "You approved each one", "approve:" + s.id],
          [!clash, clash ? `${pl(clash, "mix point")} to give another mix` : "All mixes fit together", clash ? "Tap to see them in the set" : "Every way in and way out fits", `stage:${s.id}:arrange`]];
        if (res && ok) R.push([0, `${pl(res, "mix")} to look at on your PC`, "Your PC asks about them before it plays the set", ""]);
        return hd + `<div class="body">${pn}<div class="tile fly ${ok ? "ok" : ""}"><div class="lab">${ic(ok ? "gd" : "bad")}${ok ? "Ready to fly" : n < 2 ? "Needs songs" : pl(f, "mix") + " to go"}</div><div class="cap">${pl(n, "song")} · ${mmss(L)}</div></div>
${n > 1 ? R.map(r => { const b = !r[0] && r[3]; return `<${b ? "button" : "div"} class="li" ${b ? `data-a="${r[3]}"` : ""}><span class="st ${r[0] ? "ok" : ""}">${ic(r[0] ? "ok" : "bad")}</span><div><h3>${r[1]}</h3><p>${r[2]}</p></div>${b ? ic("next") : ""}</${b ? "button" : "div"}>`; }).join("") : ""}
${ok ? '<p class="cap gap">Start the set from Perform on your PC.</p>' : ""}</div>${ok ? "" : `<div class="foot">${n < 2 ? key(`stage:${s.id}:discover`, "Add songs", "pri") : miss ? key("approve:" + s.id, pl(miss, "mix") + " to approve first", "pri") : key(`stage:${s.id}:arrange`, "Go to Arrange", "pri")}</div>`}`;
      }
      const N = fresh(), ask = n && N.length && s.id === (TC.list().find(x => x.items.length) || {}).id && asked[s.id] !== askKey();
      return hd + `<div class="body">${pn}${ask ? `<div class="ask"><h3>Add your new songs?</h3><p>${pl(N.length, "download")} not in any set yet.</p><div class="row">${key("asked:" + s.id, "Not now")}${key("addnew:" + s.id, "Choose songs", "pri")}</div></div>` : ""}${n ? strip(s) : `<div class="done"><h2>No songs yet</h2><p>${s.standby.some(x => x.placing) ? "Your PC is placing the songs you added." : s.standby.length ? pl(s.standby.length, "song") + " waiting in Standby." : "Add songs from your sets or your music to start."}</p>${s.standby.some(x => x.placing) ? "" : s.standby.length ? key("placeall:" + s.id, "Place them for me", "pri big") + key("sheet:stand:" + s.id, "Place them myself", "big") : key(`stage:${s.id}:discover`, "Add songs", "pri big")}</div>`}${rows(s)}</div>
<div class="foot">${stand}${ok ? key(`stage:${s.id}:perform`, "Go to Perform", "pri") : f ? key("approve:" + s.id, `Approve ${pl(f, "mix")}`, "pri") : key(`stage:${s.id}:discover`, "Add songs", "pri")}</div>`; },

    library(v) {
      const s = TC.show(v.s), q = S.lq.toLowerCase().split(/\s+/).filter(Boolean), L = (D.lib.length ? D.lib : Object.values(D.songs).map(x => lib(x.id))).filter(x => q.every(w => `${x.title} ${x.artist}`.toLowerCase().includes(w))), R = byFit(s, L.map(x => [x, x.title, x]));
      return top("Music on your PC", nm(s)) + `<div class="body"><input type="search" data-i="lq" value="${esc(S.lq)}" placeholder="Search your songs" aria-label="Search your songs"><div class="list">${fitList(R, x => addRow(s, x)) || '<p class="none">No songs match.</p>'}</div>${L.length > 100 ? `<p class="cap gap">Showing 100 of ${L.length}. Search to see the rest.</p>` : ""}</div><div class="foot">${key("back", "Done", "pri")}</div>`; },

    source(v) {
      const s = TC.show(v.s), m = MU.S[v.k], q = S.fq.toLowerCase().split(/\s+/).filter(Boolean), hit = [], F = MU.own(v.k).files, had = new Set();
      if (m.status === "on" || m.status === "reading") F.forEach(f => { const X = TC.songsOfFile(f); (X.length ? X : [null]).forEach(x => { const id = x ? x.ref : f.name; if (had.has(id)) return; had.add(id); const t = `${f.name} ${f.folder} ${x ? x.title + " " + x.artist : ""}`.toLowerCase(); if (q.every(w => t.includes(w))) hit.push([f, x]); }); });
      const R = byFit(s, hit.map(h => [h[1], (h[1] || h[0]).title || h[0].name, h]));
      return top(MU.NAMES[v.k], nm(s), key("sheet:src:" + v.k, "Folders")) + `<div class="body">${m.error ? note(esc(m.error)) : ""}${m.status === "reading" ? `<p class="wait"><span class="spin"></span>Reading your folder, ${pl(m.n, "song")} so far</p>` : ""}${m.status === "off" || m.status === "ask" || m.status === "gone" || (m.status === "on" && !m.n) ? srcAsk(v.k) : `<input type="search" data-i="fq" value="${esc(S.fq)}" placeholder="Search ${pl(had.size, "song")}" aria-label="Search your songs"><div class="list">${fitList(R, ([f, x]) => x ? addRow(s, x) : `<div class="li">${wave(null)}<div><h3>${esc(f.name)}</h3><p>Not on your PC, so it can't go in a set yet</p></div></div>`) || (m.status === "reading" ? "" : '<p class="none">No songs match.</p>')}</div>${hit.length > 100 ? `<p class="cap gap">Showing 100 of ${hit.length}. Search to see the rest.</p>` : ""}`}</div><div class="foot">${key("back", "Done", "pri")}</div>`; },

    addnew() {
      const p = S.plan, s = TC.show(p.s), N = fresh().filter(x => p.sel[x.ref]), t = (s.duration_s || 0) + N.reduce((a, x) => a + (x.duration_s || 0), 0);
      return top("Add your new songs", nm(s)) + `<div class="body">${gauge(t, s, N.length ? "If you keep every song" : "Now")}<h3 class="h">Newest downloads, not in any set</h3>${fresh().map(x => `<button class="li" data-a="pickn:${x.ref}" aria-pressed="${!!p.sel[x.ref]}">${wave(x.track)}<div><h3>${esc(x.title)}</h3><p>${esc(x.artist)}</p><p>${bk(x)}${x.found ? " · " + ago(x.found) : ""}</p></div><span class="tick ${p.sel[x.ref] ? "on" : ""}">${p.sel[x.ref] ? ic("ok") : ""}</span></button>`).join("")}</div><div class="foot">${key("tostandby", "To Standby", "", N.length ? "" : "disabled")}${key("plot", N.length ? "Plot " + pl(N.length, "song") : "Plot", "pri", N.length ? "" : "disabled")}</div>`; },

    plot() {
      const p = S.plan, s = TC.show(p.s);
      if (!p.items) return top("Best places", nm(s)) + `<div class="body"><div class="done">${p.err ? `<h2>That didn't work</h2><p>${esc(p.err)}</p>${key("plot", "Plot again", "pri")}` : `<span class="spin big"></span><h2>Your PC is finding the best places</h2><p>${D.offline ? "No connection right now. It starts when you're back." : TC.away() ? "Your PC hasn't answered for a while. It has to be on for this." : "This can take up to a minute."}</p>`}</div></div>`;
      const E = p.items.filter(x => !p.rm[x.key]), outs = p.items.filter(x => p.rm[x.key]), J = planJ(E), bad = J.filter(j => !j).length, mark = marks(), n = mark.length, loose = E.some(x => x.new && !p.lock[x.key]);
      return top("Best places", nm(s), key("replot", ic("loop") + "Plot again", "", loose ? "" : "disabled")) + `<div class="body">${gauge(planLen(), s, "")}${goal(s) ? `<div class="need ${n ? "" : "ok"}" role="status">${ic(n ? "bad" : "gd")}<b class="dsp">${n ? `Take out about ${n} more` : "Everything fits"}</b>${n ? key("takeall", "Take out marked") : ""}</div>` : ""}<p class="cap gap">Drag to move. Lock a song to hold its place when you plot again. Songs are never cut short.</p>
${E.map((x, k) => { const L = p.lock[x.key], m = mark.includes(x.key); return `<div class="sg pr ${m ? "out" : x.new ? "fresh" : ""}" data-ix="${k}">${wave(x.track)}<div><h3>${esc(x.title)}</h3><p>${L ? "Locked" : m ? ic("bad") + "Take this one out?" : x.new ? "New song" : esc(x.artist)}</p><p>${bk(x)}</p></div><button class="key sq ${L ? "on" : ""}" data-a="lock:${x.key}" aria-label="${L ? "Unlock" : "Lock"} ${esc(x.title)}" aria-pressed="${!!L}">${ic(L ? "lock" : "open")}</button><button class="key sq" data-a="rm:${x.key}" aria-label="Take out ${esc(x.title)}">${ic("minus")}</button>${L ? "<span></span>" : `<span class="grip" data-g="plan:${k}">${ic("grip")}</span>`}</div>${k < E.length - 1 ? `<div class="jn ${J[k] ? "" : "bad"}"><span class="dot">${ic(J[k] ? "ok" : "warn")}</span><span class="nm">${J[k] ? "Approved mix" : "No mix approved yet"}</span></div>` : ""}`; }).join("")}
${outs.length ? `<h3 class="h">Taken out, goes to Standby</h3>${outs.map(x => songRow(x, key("rm:" + x.key, "Put back"))).join("")}` : ""}</div><div class="foot wrap"><div class="st ${bad ? "" : "ok"}">${ic(bad ? "bad" : "ok")}${bad ? `${pl(bad, "mix point")} to approve after this` : "Every mix approved"}</div>${key("back", "Back")}${key("useplan", "Use this plan", "pri", E.length ? "" : "disabled")}</div>`; },

    listen(v) {
      const s = TC.show(v.s), M = mixesOf(s), i = PL.set === s.id ? PL.i : -1, now = s.joins[i], [a, b] = now ? ends(s, now) : [];
      return top(sn(s), `<b class="rv">Review</b>${pl(s.items.length, "song")} · ${mmss(s.duration_s)}`, key("edit:" + s.id, ic("edit"), "sq", `aria-label="Edit ${nm(s)}"`)) + `<div class="body lsn"><p class="cap gap0">Plays your approved mixes one after another.</p>${strip(s, 1, M, i)}${rows(s, M, i)}</div>
<div class="foot lsf"><button class="op" data-a="playset:${s.id}" aria-label="${PL.on ? "Pause" : "Play"}" ${M.some(Boolean) ? "" : "disabled"}>${ic(PL.on ? "pause" : "play")}</button><div class="lp"><b>${a ? `${esc(a.title)} into ${esc(b.title)}` : pl(M.filter(Boolean).length, "mix") + " to hear"}</b><div class="bar"><i id="lpb"></i></div><p><span id="lpt">0:00</span><span id="lpd"></span></p></div></div>`; },

    new() {
      const n = S.nw, L = TC.list().filter(s => s.items.length), src = n.k === "dup" && TC.show(n.from), R = src ? reps() : {}, N = src ? newFor(src) : [], T = TC.types();
      return top("New set", "") + `<div class="body"><div class="fld"><label for="nsn"><span>Name</span></label><div class="nmr"><input type="text" id="nsn" data-i="name" data-focus enterkeyhint="done" maxlength="80" value="${esc(n.name)}" placeholder="Name this set" autocomplete="off">${key("nameok", ic("ok"), "sq", `aria-label="Keep this name" ${n.name.trim() ? "" : "hidden"}`)}</div><small class="cap">Saved as ${today()} <b data-nm>${esc(n.name.trim() || "Set")}</b></small></div>
${n.k === "dup" || !T.length ? "" : `<span class="h first">Type of set</span><div class="tps">${T.map(t => `<button class="tpt ${n.tp === t.id ? "on" : ""}" data-a="tpl:${esc(t.id)}" aria-pressed="${n.tp === t.id}">${TY.tile(t, TY.scale(T.map(TY.knots)))}<b>${esc(t.name)}</b><small>${esc(t.note)}</small></button>`).join("")}</div>${(T.find(t => t.id === n.tp) || {}).knots ? key("tedit", ic("edit") + "Edit " + esc(T.find(t => t.id === n.tp).name), "big edt") : ""}`}<span class="h ${n.k === "dup" ? "first" : ""}">Start with</span><div class="seg">${[["blank", "Blank", "plus"], L.length && ["dup", "Copy a set", "copy"]].filter(Boolean).map(o => `<button class="opt ${n.k === o[0] ? "on" : ""}" data-a="new:${o[0]}" aria-pressed="${n.k === o[0]}">${ic(o[2])}${o[1]}</button>`).join("")}</div>
${n.k === "dup" ? `<span class="h">Copy from</span><div class="hs">${L.map(s => `<button class="chip ${n.from === s.id ? "on" : ""}" data-a="new:dup:${s.id}">${nm(s)}</button>`).join("")}</div>${N.length ? `<span class="h">Newest songs to swap in</span>${N.map(x => { const on = n.sw[x.ref], o = src.items.find(y => y.occ === R[x.ref]); return `<div class="rpw">${songRow(x, key("swap:" + x.ref, on ? ic("ok") + "In" : "Swap in", on ? "on" : "", `aria-pressed="${!!on}"`))}<button class="rpl" data-a="sheet:rep:${x.ref}"><span>Replaces <b>${esc(o.title)}</b></span><em>Change</em></button></div>`; }).join("")}` : ""}<p class="cap gap">${pl(src.items.length, "song")} and the approved mixes come along.${Object.keys(n.sw).length ? " Swapped songs may get new mixes to approve." : ""}</p>`
        : `<span class="h">Target length</span><div class="tps">${[30, 45, 60, 90, 120].map(m => `<button class="opt ${!n.cu && n.goal === m ? "on" : ""}" data-a="goal:${m}" aria-pressed="${!n.cu && n.goal === m}">${m} min</button>`).join("")}<button class="opt ${n.cu ? "on" : ""}" data-a="cust" aria-pressed="${!!n.cu}">Custom</button></div>${n.cu ? `<div class="cst">${key("cust:-5", ic("minus"), "sq", 'aria-label="5 minutes shorter"')}<b role="status">${n.goal < 60 ? n.goal + " min" : Math.floor(n.goal / 60) + " hr" + (n.goal % 60 ? " " + n.goal % 60 + " min" : "")}</b>${key("cust:5", ic("plus"), "sq", 'aria-label="5 minutes longer"')}</div>` : ""}`}</div><div class="foot">${key("create", "Create set", "pri")}</div>`; },

    type() {                                 // the line of a type of set: drag it, add and remove points, save it as your own
      const E = S.ed, n = E.un.length, rg = (k, t) => `<div><span>${t}</span><div class="row">${key(`trange:${k}:-1`, ic("minus"), "sq", `aria-label="${t} one less"`)}<b data-r="${k}"></b>${key(`trange:${k}:1`, ic("plus"), "sq", `aria-label="${t} one more"`)}</div></div>`;
      return top(esc(E.title), "", key("tundo", ic("undo"), "sq", `aria-label="Undo" ${n ? "" : "disabled"}`) + key("tsave", "Save", n ? "pri" : "", n ? "" : "disabled")) + `<div class="body tye"><div class="cw"><svg id="tych" role="img" aria-label="BPM over the set. Drag the line to change it."></svg></div><div class="pt" id="typt"></div>
<div class="pts">${key("tadd", ic("plus") + "Add point")}${key("trm", ic("minus") + "Remove point")}</div><div class="rng">${rg("lo", "Slowest BPM")}${rg("hi", "Fastest BPM")}</div>${E.own ? key("sheet:tdel", "Delete this type", "big") : ""}</div>`; },

    settings() {
      const p = TC.pending(), at = Math.max(D.synced, (D.shared || {}).at || 0);
      return top("Settings", "") + `<div class="body">${MU.kinds().length ? `<h3 class="h first">Where your music is</h3>${MU.kinds().map(k => `<button class="li" data-a="sheet:src:${k}">${ic(cloud(k) ? "cloud" : k)}<div><h3>${MU.NAMES[k]}</h3><p>${srcAlso(k)}</p></div>${ic("next")}</button>`).join("")}<p class="cap gap">Tower Control only reads these folders. It never moves or changes your music.</p>` : ""}<h3 class="h ${MU.kinds().length ? "" : "first"}">Set cards on the home screen</h3><div class="seg">${[[1, "Expanded", "Name and song count"], [2, "Compact", "Names only, two rows"]].map(o => `<button class="opt ${S.cs === o[0] ? "on" : ""}" data-a="cs:${o[0]}" aria-pressed="${S.cs === o[0]}">${o[1]}<small class="cap">${o[2]}</small></button>`).join("")}</div>
<h3 class="h">Text size</h3><div class="seg">${[1, 1.125, 1.25].map((x, i) => `<button class="opt ${S.txt === x ? "on" : ""}" data-a="txt:${x}" aria-pressed="${S.txt === x}">${["Normal", "Large", "Largest"][i]}</button>`).join("")}</div>
<h3 class="h">Your PC</h3><div class="li"><span class="st ${TC.away() ? "" : "ok"}">${ic(TC.away() ? "bad" : "ok")}</span><div><h3>${at ? "Last heard from " + when(at) : "Not heard from yet"}</h3><p>${p ? pl(p, "change") + " waiting for your PC" : "Nothing waiting"}</p></div></div></div>`; },
  };

  /* where your music is (music.js) */
  const cloud = k => k === "dropbox" || k === "drive";
  const srcSay = k => { const m = MU.S[k], f = esc(m.folder); return m.status === "reading" ? `Reading, ${pl(m.n, "song")} so far` : m.status === "on" ? m.n ? `${pl(m.n, "song")}${f ? " in " + f : ""}` : cloud(k) ? "Connected. Choose your folders." : "No songs in that folder" : m.status === "ask" ? cloud(k) ? m.n ? `${pl(m.n, "song")}. Sign in again to play them` : "Sign in again" : `Tap to open ${f} again` : m.status === "gone" ? k === "usb" ? "Not plugged in" : "The folder isn't there" : cloud(k) ? "Not connected" : k === "usb" ? "Plug it in, then choose a folder" : "Choose a folder"; };
  // the same folder connected twice, as Dropbox and on this device: say so, and list each song once
  const only = k => { const o = MU.own(k); return o.twin ? o : null; };
  const srcAlso = k => { const o = only(k), t = o && MU.NAMES[o.twin]; return !o ? srcSay(k) : o.files.length ? `${pl(o.files.length, "more song")}. The rest are also under ${t}` : `Same songs as ${t}`; };
  const srcAsk = k => { const m = MU.S[k]; return cloud(k) ? m.status === "on" ? `<p class="cap gap">Choose the folders with your music.</p>${key(`dbdir:${k}:`, "Choose folders", "pri big")}` : `<p class="cap gap">You sign in with ${k === "drive" ? "Google" : "Dropbox"} itself. Tower Control can only read.${k === "drive" ? " Google signs you out after an hour, so it may open its window again when you play a song." : ""}</p>${key("dbin:" + k, m.status === "ask" ? "Sign in again" : "Connect " + MU.NAMES[k], "pri big")}`
    : `<p class="cap gap">${m.status === "ask" ? "Your phone asks before it opens the folder again." : m.status === "gone" ? k === "usb" ? "Plug the drive in, then open it again." : "It may have been moved or renamed." : k === "usb" ? "Plug the drive into your phone, then choose the folder your music is in." : "Choose the folder your music is in."}</p>${m.status === "ask" || m.status === "gone" ? key("srcopen:" + k, "Open " + esc(m.folder), "pri big") : ""}${key("srcpick:" + k, m.status === "off" ? "Choose a folder" : "Choose another folder", m.status === "off" ? "pri big" : "big")}`; };
  const strip = (s, big, M, now) => { const tl = s.items.reduce((t, x) => t + (x.duration_s || 1), 0); return `<div class="strip ${big ? "big" : ""}" ${big ? "" : 'aria-hidden="true"'}>${s.items.map((x, i) => { const j = s.joins[i], ok = j && !TC.isOpen(j), t = big ? "button" : "div"; return `<${t} style="flex:${(x.duration_s || 1) / tl}" ${big ? `data-a="jump:${s.id}:${i}" aria-label="Play from ${esc(x.title)}"` : ""} class="${big && (i === now || i === now + 1) && now >= 0 ? "now" : ""}">${wave(x.track)}${j ? `<em class="${ok ? "ok" : ""}">${ok ? "✓" : "!"}</em>` : ""}</${t}>`; }).join("")}</div>`; };
  const rows = (s, M, now) => s.items.map((x, i) => { const j = s.joins[i], w = /technical_conflict|exit_passed/.test(x.status || ""), here = M && now >= 0 && (i === now || i === now + 1), act = M ? `jump:${s.id}:${i}` : `sheet:song:${s.id}:${x.occ}`;
    return `<div class="sg ${w ? "warn" : ""} ${here ? "now" : ""}" data-ix="${i}"><button data-a="${act}" tabindex="-1" aria-hidden="true">${wave(x.track)}</button><button data-a="${act}" aria-label="${M ? "Play from " : ""}${esc(x.title)}${M ? "" : " options"}"><h3>${here ? ic("ear") : ""}${esc(x.title)}</h3><p>${esc(x.artist)}</p><p>${bk(x)}</p></button><span class="grip" data-g="${s.id}:${i}">${ic("grip")}</span></div>${j ? jn(s, j) : ""}`; }).join("");
  const addRow = (s, x) => songRow(x, has(s, x) ? `<span class="cap">${s.items.some(y => y.ref === x.ref || (x.track && y.track === x.track)) ? "In this set" : s.standby.some(y => y.placing && (y.ref === x.ref || (x.track && y.track === x.track))) ? "Being placed" : "In Standby"}</span>` : key(`add:${s.id}:${x.ref}`, "Add"));
  const gauge = (t, s, lab) => { const g = goal(s), tol = (s.target || {}).tolerance_s || 0; if (!g) return `<div class="gg"><div class="row"><b class="dsp">${mmss(t)}</b><span class="cap">no target length</span></div></div>`;
    const over = t - g - tol, mx = Math.max(t, g + tol) * 1.06; return `<div class="gg"><div class="row"><b class="dsp">${mmss(t)}</b><span class="cap">target ${mmss(g)}${tol ? ` (±${Math.round(tol / 60)})` : ""}</span><span class="sp"></span><span class="gv">${ic(over > 0 ? "bad" : "gd")} ${over > 0 ? mmss(over) + " over" : t < g - tol ? mmss(g - tol - t) + " to fill" : "Fits"}</span></div><div class="bar"><i style="width:${t / mx * 100}%;background:${over > 0 ? `linear-gradient(90deg,var(--st-ok) ${g / t * 100}%,var(--st-bad) 0)` : "var(--st-ok)"}"></i><u style="left:${(g - tol) / mx * 100}%;width:${Math.max(1, 2 * tol / mx * 100)}%"></u></div>${lab ? `<div class="cap">${lab}. The outlined part is your target.</div>` : ""}</div>`; };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const ago = d => { const n = Math.round((Date.parse(today()) - Date.parse(d)) / 864e5); return n <= 0 ? "Today" : n === 1 ? "Yesterday" : n + " days ago"; };
  const when = t => { const m = Math.round((Date.now() / 1000 - t) / 60); return m < 1 ? "just now" : m < 60 ? pl(m, "minute") + " ago" : m < 1440 ? pl(Math.round(m / 60), "hour") + " ago" : pl(Math.round(m / 1440), "day") + " ago"; };

  /* a plan: the PC orders the songs, this page only takes songs out, moves them and counts */
  const planJ = E => E.slice(1).map((b, i) => { const a = E[i], j = (S.plan.joins || []).find(x => x.from === a.key && x.to === b.key); return j ? j.ok : TC.approved(a, b).length > 0; });
  const planLen = () => S.plan.len - S.plan.items.filter(x => S.plan.rm[x.key]).reduce((t, x) => t + (x.duration_s || 0), 0);
  const marks = () => { const p = S.plan, o = []; if (p.limit == null) return o; let t = planLen(); for (const k of p.take) { if (t <= p.limit) break; const x = p.items.find(y => y.key === k); if (!x || p.rm[k] || p.lock[k]) continue; o.push(k); t -= x.duration_s || 0; } return o; };
  /* copying a set: which old song each new one replaces. The closest tempo is only a first guess; the DJ changes it */
  const newFor = s => arrivals().filter(x => !has(s, x)).slice(0, Math.min(4, s.items.length));
  const reps = () => { const n = S.nw, src = TC.show(n.from), out = {}, used = new Set(Object.values(n.rp)); for (const x of newFor(src)) { if (n.rp[x.ref]) { out[x.ref] = n.rp[x.ref]; continue; } const o = src.items.filter(y => !used.has(y.occ)).sort((a, b) => Math.abs(a.bpm - x.bpm) - Math.abs(b.bpm - x.bpm))[0]; used.add(o.occ); out[x.ref] = o.occ; } return out; };

  /* ---------- sheets ---------- */
  const H = {
    tname() { const E = S.ed; return `<h2>Save as a new type</h2>${E.own ? "" : `<p class="cap">${esc(E.title)} itself stays as it is.</p>`}<input type="text" data-i="tname" data-focus maxlength="18" enterkeyhint="done" autocomplete="off" value="${esc(E.name)}" placeholder="Name your type" aria-label="Name of your type"><p class="cap terr" role="alert">${esc(E.err)}</p>${key("tnew", "Save", "big pri")}`; },
    tsave: () => `<h2>Save your changes?</h2><p class="cap">Sets you already made keep their line.</p>${key("tover", "Save over " + esc(S.ed.title), "big pri")}${key("tname", "Save as a new type", "big")}`,
    tleave: () => `<h2>Leave without saving?</h2>${key("tsave", "Save", "big pri")}${key("tdrop", "Leave without saving", "big")}`,
    tdel: () => `<h2>Delete ${esc(S.ed.title)}?</h2><p class="cap">Sets you already made with it keep their line.</p>${key("tdelete", "Delete", "big pri")}${key("close", "Keep it", "big")}`,
    src(k) { const m = MU.S[k]; return `<h2>${MU.NAMES[k]}</h2>${m.error ? note(esc(m.error)) : ""}${m.status === "off" ? "" : `<p class="cap">${srcSay(k)}</p>`}${m.status === "on" || m.status === "reading" ? (cloud(k) ? key(`dbdir:${k}:`, "Choose folders", "big") : key("srcpick:" + k, "Choose another folder", "big")) + (m.once ? '<p class="cap gap">This browser asks for the folder each time you come back.</p>' : "") : srcAsk(k)}${m.status === "off" ? "" : key("srcoff:" + k, "Disconnect", "big")}`; },
    dbdir() { const d = S.dir; return `<div class="row">${d.path ? key(`dbdir:${d.k}:${d.up}`, ic("back"), "sq", 'aria-label="Back"') : ""}<h2 class="sp">${esc(d.path ? d.name : MU.NAMES[d.k])}</h2>${key("dbok", "Done", "pri")}</div><p class="cap">Tick the folders to read, with everything inside them.</p>${d.err ? note(esc(d.err)) : ""}<div class="list">${d.list ? d.list.map((f, i) => { const on = d.sel.some(x => x.path === f.path); return `<div class="li"><button class="tk" data-a="dbtick:${i}" aria-pressed="${on}" aria-label="Read ${esc(f.name)}"><span class="tick ${on ? "on" : ""}">${on ? ic("ok") : ""}</span></button><button class="fd" data-a="dbin2:${i}"><h3>${esc(f.name)}</h3>${ic("next")}</button></div>`; }).join("") || '<p class="none">No folders in here.</p>' : `<p class="wait"><span class="spin"></span>Looking in ${MU.NAMES[d.k]}</p>`}</div>`; },
    pls: id => `<h2>Which playlist?</h2><p class="cap">From Syndicate on your PC</p><div class="list">${D.playlists.map(p => `<button class="li" data-a="sheet:plist:${id}:${p.id}"><div><h3>${esc(p.name)}</h3><p>${pl((p.tracks || []).length, "song")}</p></div>${ic("next")}</button>`).join("")}</div>`,
    psets: id => `<h2>Which set?</h2><div class="list">${prior(TC.show(id)).map(f => `<button class="li" data-a="sheet:pset:${id}:${f.id}"><div><h3>${nm(f)}</h3><p>${pl(usable(f).length, "song")}</p></div>${ic("next")}</button>`).join("")}</div>`,
    pset(id, from) { const s = TC.show(id), f = TC.show(from), L = usable(f), N = L.filter(x => !has(s, x)); return `<div class="row">${key("sheet:psets:" + id, ic("back"), "sq", 'aria-label="Back to your sets"')}<h2 class="sp">${nm(f)}</h2>${N.length ? key(`addset:${id}:${from}`, `Add all ${N.length}`, "pri") : ""}</div><div class="list">${L.map(x => addRow(s, x)).join("")}</div>`; },
    arr(id) { const s = TC.show(id); return `<h2>New from Arrivals</h2><div class="list">${arrivals().map(x => addRow(s, x)).join("")}</div>`; },
    plist(id, pid) { const s = TC.show(id), p = D.playlists.find(x => String(x.id) === pid), L = p.tracks.filter(t => D.songs[t]).map(lib), N = L.filter(x => !has(s, x)); return `<div class="row">${key("sheet:pls:" + id, ic("back"), "sq", 'aria-label="Back to the playlists"')}<h2 class="sp">${esc(p.name)}</h2>${N.length ? key(`addall:${id}:${pid}`, `Add all ${N.length}`, "pri") : ""}</div><div class="list">${L.map(x => addRow(s, x)).join("")}</div>`; },
    song(id, occ) { const s = TC.show(id), x = s.items.find(y => y.occ === occ); return x ? `<h2>${esc(x.title)}</h2><p class="cap">${esc(x.artist)} · ${bk(x)}</p><div class="bw">${wave(x.track)}</div>${TC.fileOf(x) ? key("song:" + x.ref, ic(PL.one === x.ref && PL.on ? "pause" : "play") + (PL.one === x.ref && PL.on ? "Pause" : "Listen"), "big") : ""}${key(`tostand:${id}:${occ}`, "To Standby", "big")}` : ""; },
    stand(id) { const s = TC.show(id); return `<div class="row"><h2 class="sp">Standby</h2>${key(`stage:${id}:discover`, ic("plus") + "Add songs")}</div><p class="cap">Songs you are considering for ${nm(s)}</p><div class="list">${s.standby.map(x => songRow(x, x.placing ? '<span class="cap">Being placed</span>' : key(`unstand:${id}:${x.occ}`, ic("minus"), "sq", `aria-label="Take ${esc(x.title)} out of Standby"`) + key(`sheet:place:${id}:${x.occ}:0`, "Place", "pri"))).join("") || '<p class="none">Nothing in Standby.</p>'}</div>`; },
    place(id, occ, k) {
      const s = TC.show(id); occ = (s.keys || {})[occ] || occ; const x = s.standby.find(y => y.occ === occ); if (!x) return "";
      const hd = `<h2>Place ${esc(x.title)}</h2>`;
      if (!s.items.length) return hd + `<p class="cap">It opens the set.</p><div class="foot in">${key("close", "Cancel")}${key(`place:${id}:${occ}:0`, "Place", "pri")}</div>`;
      const O = s.waiting ? null : (s.places || {})[occ];
      if (!O || !O.length) return hd + (x.analysed === false || (!s.waiting && O) ? `<p class="wait">Your PC is still getting this song ready.</p>` : `<p class="wait"><span class="spin"></span>${TC.away() || D.offline ? "Waiting for your PC. It has to be on to find the best places." : "Your PC is finding the best places."}</p>`) + `<div class="foot in">${key("close", "Close")}</div>`;
      k = Math.min(+k, O.length - 1);
      return hd + `<p class="cap">Best fit first. Nothing changes until you place it.</p>${O.map((o, i) => { const a = s.items.find(y => y.occ === o.after); return `<button class="sol ${i === k ? "on" : ""}" data-a="sheet:place:${id}:${occ}:${i}" aria-pressed="${i === k}"><div class="row"><span class="n">${i + 1}</span><div class="sp"><h3>${a ? "After " + esc(a.title) : "Open the set"}</h3><p>Fit ${Math.round(o.fit)} of 100 · set ${mmss(o.duration_s)}</p><div class="st ${o.to_approve ? "" : "ok"}">${ic(o.to_approve ? "bad" : "ok")}${o.to_approve ? pl(o.to_approve, "mix") + " to approve" : "Every mix here approved"}</div></div></div></button>`; }).join("")}<div class="foot in">${key("close", "Cancel")}${key(`place:${id}:${occ}:${O[k].index}`, "Place", "pri")}</div>`;
    },
    mix(id, jk) { const s = TC.show(id), j = s.joins.find(x => x.key === jk); if (!j) return ""; const [a, b] = ends(s, j);
      return `<h2>${esc(a.title)}</h2><p class="cap">into ${esc(b.title)}</p><div class="list">${joinMixes(s, j).map(o => { const on = o.id === j.mix_id; return `<div class="li"><div><h3>${styleOf(o) || "Mix"}</h3><p>Score ${Math.round(o.score)}${on ? TC.isOpen(j) ? " · in this set now, doesn't fit here" : " · in this set" : ""}</p></div>${o.preview_path ? key("hear:" + o.id, ic(PL.one === o.id && PL.on ? "pause" : "play"), "sq", `aria-label="${PL.one === o.id && PL.on ? "Pause" : "Listen"}"`) : ""}${on ? ic("ok") : key(`use:${id}:${jk}:${o.id}`, "Use", "pri")}</div>`; }).join("")}</div>${key(`toresearch:${id}:${jk}`, "Open the mix editor", "big")}`; },
    rep(ref) { const n = S.nw, src = TC.show(n.from), R = reps(), x = arrivals().find(y => y.ref === ref), tk = Object.entries(n.rp).filter(e => e[0] !== ref && n.sw[e[0]]).map(e => e[1]); return `<h2>${esc(x.title)} replaces</h2><div class="list">${src.items.filter(y => !tk.includes(y.occ)).map(y => `<button class="li" data-a="rep:${ref}:${y.occ}">${wave(y.track)}<div><h3>${esc(y.title)}</h3><p>${esc(y.artist)}</p><p>${bk(y)}</p></div>${R[ref] === y.occ ? ic("ok") : ""}</button>`).join("")}</div>`; },
  };

  /* ---------- sound: the previews Research already has, one after another ---------- */
  const audio = new Audio(); audio.preload = "auto";
  const PL = { set: null, i: -1, on: false, one: null, n: 0 };
  function stop() { audio.pause(); Object.assign(PL, { on: false, set: null, i: -1, one: null, n: PL.n + 1 }); }
  async function start(o) {
    const n = ++PL.n; PL.on = true;
    try { const u = (await TC.urls([o.preview_path]))[o.preview_path]; if (n !== PL.n) return; if (!u) throw new Error(); audio.src = u; await audio.play(); }
    catch (e) { if (n === PL.n && (e || {}).name !== "AbortError") { PL.on = false; say("That preview couldn't be played."); draw(); } }
  }
  async function startFile(f) {                 // a whole song, from the phone, the drive or Dropbox
    const n = ++PL.n; PL.on = true;
    try { const u = await MU.src(f); if (n !== PL.n) return; if (blobUrl) URL.revokeObjectURL(blobUrl); blobUrl = u.startsWith("blob:") ? u : ""; audio.src = u; await audio.play(); }
    catch (e) { if (n === PL.n && (e || {}).name !== "AbortError") { Object.assign(PL, { on: false, one: null }); say(/\.aiff?$/i.test(f.name) ? "This phone can't play AIFF files." : "That song couldn't be played."); } }
  }
  let blobUrl = "";
  function playFrom(id, i) { const M = mixesOf(TC.show(id)); while (i < M.length && !M[i]) i++; if (i >= M.length) { stop(); return draw(); } Object.assign(PL, { set: id, i, one: null }); start(M[i]); draw(); }
  audio.addEventListener("ended", () => { if (PL.set) playFrom(PL.set, PL.i + 1); else { PL.on = false; draw(); } });
  audio.addEventListener("timeupdate", () => { const b = document.getElementById("lpb"), d = audio.duration || 0; if (!b || !PL.set) return; b.style.width = (d ? audio.currentTime / d * 100 : 0) + "%"; document.getElementById("lpt").textContent = mmss(audio.currentTime); document.getElementById("lpd").textContent = d ? mmss(d) : ""; });

  /* ---------- moving around: the phone's own Back button works too ---------- */
  let tm;
  const say = (t, u) => { S.toast = { t, u }; clearTimeout(tm); tm = setTimeout(() => { S.toast = null; const e = app.querySelector(".toast"); if (e) e.remove(); }, u ? 6000 : 4500); draw(); };
  const hash = v => v.n === "set" || v.n === "listen" ? "#set=" + v.s : v.n === "sets" ? "#sets" : " ";
  const url = v => { const h = hash(v); return location.pathname + location.search + (h === " " ? "" : h); };
  function nav(v) { S.stack.push(S.view); S.view = v; S.sheet = null; S.toast = null; if (v.n !== "listen") stop(); history.pushState({ d: S.stack.length }, "", url(v)); }
  function swap(v) { S.view = v; S.sheet = null; history.replaceState({ d: S.stack.length }, "", url(v)); }
  addEventListener("popstate", () => {
    if (S.sheet) { S.sheet = null; if (PL.one) stop(); history.pushState({ d: S.stack.length }, "", url(S.view)); return draw(); }
    if (S.view.n === "type" && S.ed.un.length) { S.sheet = ["tleave"]; history.pushState({ d: S.stack.length }, "", url(S.view)); return draw(); }
    if (S.view.n === "plot" || S.view.n === "addnew") TC.stopPlan();
    stop(); if (!S.keep) S.toast = null; S.keep = 0; S.view = S.stack.pop() || { n: "home" }; draw();
  });
  const home = () => { S.stack = []; stop(); swap({ n: "home" }); };
  const setStage = (id, st) => { stages[id] = st; ls.set("tc-stage", stages); };

  const A = {
    back() { if (S.stack.length) history.back(); else home(); }, home, close() { S.sheet = null; if (PL.one) stop(); }, reload() { location.reload(); },
    go(n) { nav({ n }); }, sets(p) { nav({ n: "sets", p }); }, filter(x) { S.filter = x; },
    open(id) { const s = TC.show(id); nav({ n: "set", s: id, st: stages[id] || (s && s.items.length ? "arrange" : "discover") }); },
    edit(id) { const s = TC.show(id), v = { n: "set", s: id, st: s.items.length ? "arrange" : "discover" }; if (S.view.n === "listen" && (S.stack.at(-1) || {}).n === "set") return A.back(); nav(v); },
    stage(id, st) { setStage(id, st); const v = { n: "set", s: id, st }; if (S.view.n === "set") swap(v); else nav(v); },
    listen(id) { nav({ n: "listen", s: id }); playFrom(id, 0); }, jump(id, i) { const M = mixesOf(TC.show(id)); if (!M.slice(+i).some(Boolean)) return say("No approved mixes after this song yet."); playFrom(id, +i); },
    playset(id) { if (PL.set !== id) return playFrom(id, 0); if (PL.on) { audio.pause(); PL.on = false; } else { PL.on = true; audio.play().catch(() => {}); } },
    hear(o) { if (PL.one === o && PL.on) { audio.pause(); PL.on = false; return; } Object.assign(PL, { set: null, one: o }); start([...D.five.values()].flat().find(x => x.id === o)); },
    song(...r) { const ref = r.join(":"); if (PL.one === ref) { if (PL.on) { audio.pause(); PL.on = false; } else { PL.on = true; audio.play().catch(() => {}); } return; } Object.assign(PL, { set: null, one: ref }); startFile(TC.fileOf({ ref })); },
    source(id, k) { S.fq = ""; S.fits = null; nav({ n: "source", s: id, k }); },
    srcpick(k) { S.sheet = null; MU.pick(k); }, srcopen(k) { S.sheet = null; MU.open(k); }, srcoff(k) { stop(); S.sheet = null; MU.forget(k).then(draw); say(MU.NAMES[k] + " disconnected"); },
    dbin(k) { const again = MU.S[k].status === "ask" && MU.S[k].n; MU.connect(k).then(() => { if (k !== "drive") return; if (again) { S.sheet = null; MU.readDrive(); draw(); } else A.dbdir(k, ""); }).catch(e => say(k === "drive" && e.message ? e.message : MU.NAMES[k] + " couldn't be opened.")); },
    async dbdir(k, path = "") { const o = S.dir && S.sheet && S.sheet[0] === "dbdir" && S.dir.k === k ? S.dir : null, d = S.dir = { k, path, up: path.slice(0, path.lastIndexOf("/")) || "", names: o ? o.names : {}, list: null, sel: (o && o.sel) || await MU.picked(k) }; d.name = d.names[path] || path.split("/").pop(); S.sheet = ["dbdir"]; draw(); try { d.list = await MU.folders(k, path); for (const f of d.list) d.names[f.path] = f.name; } catch (e) { d.list = []; d.err = MU.NAMES[k] + " couldn't be reached. Try again."; } if (S.dir === d) draw(); },
    dbin2(i) { A.dbdir(S.dir.k, S.dir.list[i].path); }, dbtick(i) { const d = S.dir, f = d.list[i]; if (d.sel.some(x => x.path === f.path)) d.sel = d.sel.filter(x => x.path !== f.path); else d.sel = d.sel.filter(x => !x.path.startsWith(f.path + "/") && !f.path.startsWith(x.path + "/")).concat(f); },
    dbok() { MU.choose(S.dir.k, S.dir.sel); S.dir = null; S.sheet = null; },
    approve(id) { const s = TC.show(id), J = openJ(s); if (!J.length) return void (location.href = `${RES}&act=improve&set=${encodeURIComponent(id)}`); const need = J.filter(j => j.status === "missing" && !joinMixes(s, j).length); if (!need.length || s.waiting) return A.join(id, (need[0] || J[0]).key); away(id, ""); location.href = `${RES}&act=complete&set=${encodeURIComponent(id)}`; },
    join(id, k) { const s = TC.show(id), j = s.joins.find(x => x.key === k), M = joinMixes(s, j); if (j.status === "ambiguous_recording") return say("Open this set on your PC to choose which file is meant."); if (M.length > (TC.isOpen(j) ? 0 : 1)) { S.sheet = ["mix", id, k]; return; } research(s, j, j.mix_id); },
    toresearch(id, k) { const s = TC.show(id), j = s.joins.find(x => x.key === k); research(s, j, j.mix_id); },
    use(id, k, o) { stop(); TC.ops(id, [{ op: "select_mix", join: k, mix_id: o }]); S.sheet = null; say("Mix changed for this set", id); },
    undo(id) { TC.undo(id); S.toast = null; }, save(id) { TC.save(id); say("Saved"); },
    move(id, i, to) { const s = TC.show(id); TC.move(id, [{ op: "move_item", occ: s.items[i].occ, index: to }]); say("Song moved", id); },
    tostand(id, occ) { TC.move(id, [{ op: "remove_item", occ }]); S.sheet = null; say("Moved to Standby", id); },
    unstand(id, occ) { TC.ops(id, [{ op: "remove_standby", occ }]); say("Taken out of Standby", id); },
    add(id, ...r) { addTo(id, [TC.songOf(r.join(":"))]); },
    addall(id, pid) { const s = TC.show(id), N = D.playlists.find(x => String(x.id) === pid).tracks.filter(t => D.songs[t]).map(lib).filter(x => !has(s, x)); addTo(id, N); },
    place(id, occ, at) { TC.move(id, [{ op: "insert_item", occ, index: +at }]); S.sheet = null; if (S.view.n === "set") S.view.st = "arrange"; say("Song placed", id); },
    addset(id, from) { const s = TC.show(id), N = usable(TC.show(from)).filter(x => !has(s, x)); addTo(id, N); },
    placeall(id) { TC.ops(id, [{ op: "plot", standby: true }]); },
    library(id) { S.lq = ""; S.fits = null; nav({ n: "library", s: id }); },
    asked(id) { asked[id] = askKey(); ls.set("tc-asked", asked); say("They stay under Discover in this set"); },
    addnew(id) { S.plan = { s: id, sel: {} }; nav({ n: "addnew" }); }, pickn(...r) { const k = r.join(":"); S.plan.sel[k] = !S.plan.sel[k]; },
    tostandby() { const p = S.plan, N = fresh().filter(x => p.sel[x.ref]); TC.ops(p.s, N.map(x => ({ op: "add_standby", ref: x.ref, key: TC.key() }))); S.keep = 1; history.back(); say("Added to Standby", p.s); },
    plot() { const p = S.plan; if (S.view.n !== "plot") p.songs = fresh().filter(x => p.sel[x.ref]).map(x => x.ref); if (S.view.n !== "plot") nav({ n: "plot" }); ask({ songs: p.songs, order: null, locked: [], out: [] }); },
    replot() { const p = S.plan, E = p.items.filter(x => !p.rm[x.key]); ask({ songs: p.songs, order: E.map(x => x.key), locked: E.filter(x => p.lock[x.key]).map(x => x.key), out: Object.keys(p.rm).filter(k => p.rm[k]) }); },
    lock(k) { S.plan.lock[k] = !S.plan.lock[k]; }, rm(k) { S.plan.rm[k] = !S.plan.rm[k]; }, takeall() { marks().forEach(k => { S.plan.rm[k] = 1; }); },
    useplan() { const p = S.plan, o = p.items.filter(x => p.rm[x.key]).length; TC.usePlan(p.s, p.songs, p.items.filter(x => !p.rm[x.key]).map(x => x.key)); setStage(p.s, "arrange"); S.stack.pop(); S.keep = 1; history.go(-2); say(`New songs are in.${o ? ` ${pl(o, "song")} moved to Standby.` : ""}`, p.s); },
    new(k, from) { const o = S.view.n === "new" && S.nw ? S.nw : { name: "", goal: 60, tp: ls.get("tc-type", null) || (D.shared || {}).default_template || null, sw: {}, rp: {} }; if (S.view.n !== "new" && ls.get("tc-goal", 0)) { o.goal = ls.get("tc-goal", 60); o.cu = ![30, 45, 60, 90, 120].includes(o.goal); }
      if (k === "dup") { o.from = from || o.from || TC.list().find(s => s.items.length).id; o.sw = {}; o.rp = {}; o.name = TC.show(o.from).name.replace(/^\d{4}-\d\d-\d\d\s*/, "").replace(/ v\d+$/, ""); } else if (o.k === "dup") o.name = ""; o.k = k; if (!TC.types().some(t => t.id === o.tp)) o.tp = (D.shared || {}).default_template || null; S.nw = o; if (S.view.n !== "new") nav({ n: "new" }); foc = 1; },
    goal(m) { S.nw.goal = +m; S.nw.cu = 0; }, cust(d) { const n = S.nw; n.cu = 1; n.goal = Math.max(5, Math.min(480, n.goal + (+d || 0))); }, tpl(t) { S.nw.tp = t; },
    tedit() { S.ed = TY.start(TC.types().find(t => t.id === S.nw.tp), S.nw.goal); nav({ n: "type" }); },
    tadd() { TY.add(S.ed); }, trm() { TY.remove(S.ed); }, tundo() { TY.undo(S.ed); }, trange(k, d) { TY.range(S.ed, k, +d); },
    tsave() { if (S.ed.own) S.sheet = ["tsave"]; else A.tname(); }, tname() { S.ed.err = ""; S.sheet = ["tname"]; foc = 1; },
    tdone(t) { S.sheet = null; S.ed.un = []; S.keep = 1; history.back(); say(t); }, tdrop() { S.sheet = null; S.ed.un = []; history.back(); },
    tover() { const E = S.ed; TC.saveType(E.id, E.title, E.p); A.tdone(E.title + " saved"); },
    tnew() { const E = S.ed, n = E.name.trim().replace(/\s+/g, " "); E.err = !n ? "Give it a name first." : TC.types().concat({ name: "Build" }).some(t => t.name.toLowerCase() === n.toLowerCase()) ? "You already have a type with that name." : ""; if (E.err) return; S.nw.tp = TC.saveType(null, n, E.p); A.tdone(n + " saved"); },
    tdelete() { const E = S.ed; TC.dropType(E.id); S.nw.tp = (D.shared || {}).default_template || null; A.tdone(E.title + " deleted"); },
    swap(...r) { const k = r.join(":"), n = S.nw; if (n.sw[k]) delete n.sw[k]; else { n.rp = Object.assign(reps(), n.rp); n.sw[k] = 1; } },
    rep(...r) { const occ = r.pop(), ref = r.join(":"); S.nw.rp[ref] = occ; S.sheet = null; },
    nameok() { const e = document.activeElement; if (e) e.blur(); },
    create() {
      const n = S.nw, name = n.name.trim() || "Set"; let id, st = "discover";
      if (n.k === "dup") { const R = Object.assign(reps(), n.rp), sw = {}; Object.keys(n.sw).forEach(k => { sw[k] = R[k]; }); id = TC.create({ name, copy_from: n.from, swap: sw, songs: [] }); st = "arrange"; }
      else {
        id = TC.create({ name, template: n.tp, duration_s: n.goal * 60, tolerance_s: 120, songs: [] }); ls.set("tc-type", n.tp); ls.set("tc-goal", n.goal);
      }
      setStage(id, st); swap({ n: "set", s: id, st }); S.nw = null; say(name + " created");
    },
    cs(n) { S.cs = +n; ls.set("tc-cs", S.cs); }, txt(x) { S.txt = +x; ls.set("tc-txt", S.txt); },
  };
  A.sheet = (...a) => { if (a[0] === "rep") a = ["rep", a.slice(1).join(":")]; S.sheet = a; };
  function ask(p) { const q = S.plan; Object.assign(q, { items: null, err: null }); TC.plan(q.s, p, (r, err) => { if (S.plan !== q) return; if (!r) q.err = err || "Your PC couldn't make a plan."; else Object.assign(q, { items: r.items, joins: r.joins, len: r.duration_s, limit: r.limit_s, take: r.take_out || [], rm: {}, lock: Object.fromEntries((p.locked || []).map(k => [k, 1])) }); draw(); }); }

  /* ---------- drawing ---------- */
  let foc = 0, last = "";
  const html = () => { const v = S.view; let sh = ""; if (S.sheet) { const h = H[S.sheet[0]](...S.sheet.slice(1)); if (h) sh = `<div class="scrim"><button class="x" data-a="close" aria-label="Close"></button><div class="sheet" role="dialog" aria-modal="true">${h}</div></div>`; else S.sheet = null; }
    return `<div class="ph" style="--t:${S.txt}">${V[v.n](v)}${sh}${S.toast ? `<div class="toast" role="status"><span>${esc(S.toast.t)}</span>${S.toast.u ? `<button data-a="undo:${S.toast.u}">Undo</button>` : ""}</div>` : ""}</div>`; };
  function draw() {
    if (dr || (S.ed && S.ed.hold)) return;
    const k = S.view.n + (S.view.s || "") + (S.view.st || ""), keep = k === last, y = keep && (app.querySelector(".body") || {}).scrollTop, sy = (app.querySelector(".sheet") || {}).scrollTop, hx = [...app.querySelectorAll(".body .hs")].map(e => e.scrollLeft);
    const f = document.activeElement, fi = f && f.dataset && (f.dataset.i ? `[data-i="${f.dataset.i}"]` : f.dataset.a ? `[data-a="${CSS.escape(f.dataset.a)}"]` : ""), at = f && f.dataset && f.dataset.i ? f.selectionStart : null;
    app.innerHTML = html();
    if (keep) { const b = app.querySelector(".body"); if (b) b.scrollTop = y; app.querySelectorAll(".body .hs").forEach((e, i) => { e.scrollLeft = hx[i] || 0; }); }
    if (sy) { const e = app.querySelector(".sheet"); if (e) e.scrollTop = sy; }
    last = k; if (S.view.n === "type") line();
    if (foc) { foc = 0; const e = app.querySelector("[data-focus]"); if (e && matchMedia("(hover:hover)").matches) e.focus({ preventScroll: true }); }
    else if (fi) { const e = app.querySelector(fi); if (e) { e.focus({ preventScroll: true }); if (at != null) e.setSelectionRange(at, at); } }
  }
  function line() {                          // the editor's graph and the numbers under it
    TY.chart(S.ed, document.getElementById("tych"), TC.types().map(TY.knots), (q, o) => {
      document.getElementById("typt").innerHTML = q ? `<p><b>${q.bpm} BPM</b><span class="cap">at ${q.at}</span></p>` : '<p class="cap">Drag a point to move it. Tap the line to add one there.</p>';
      app.querySelector('[data-a="trm"]').disabled = !o.rm; app.querySelector('[data-a="tadd"]').disabled = !o.add; for (const k of ["lo", "hi"]) app.querySelector(`[data-r="${k}"]`).textContent = o[k]; });
  }
  TY.grab(app, { ed: () => S.view.n === "type" && !S.sheet && S.ed, live: line, done: draw });
  addEventListener("resize", () => { if (S.view.n === "type") line(); });
  app.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (!b || b.disabled) return; const [f, ...a] = b.dataset.a.split(":"); A[f](...a); draw(); });
  app.addEventListener("input", e => { const i = e.target.dataset.i; if (i === "q" || i === "lq" || i === "fq") { S[i] = e.target.value; draw(); } if (i === "tname") S.ed.name = e.target.value; if (i === "name") { S.nw.name = e.target.value; app.querySelector("[data-nm]").textContent = e.target.value.trim() || "Set"; app.querySelector('[data-a="nameok"]').hidden = !e.target.value.trim(); } });
  app.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.dataset.i === "name") { e.preventDefault(); A.nameok(); } if (e.key === "Enter" && e.target.dataset.i === "tname") { e.preventDefault(); A.tnew(); draw(); } });      // the keyboard closes, the rest of the form is in view

  /* drag a song by its handle: it lifts and follows the finger, the others slide aside, the mix points change live, and it
     snaps into the open slot (Bill, 22 Dec 2026) */
  let dr = null;
  const dlink = () => { const d = dr, L = (d.s === "plan" ? S.plan.items.filter(x => !S.plan.rm[x.key]) : TC.show(d.s).items).slice(); L.splice(d.to, 0, L.splice(d.i, 1)[0]);
    const T = d.s === "plan" ? null : TC.show(d.s); let J; if (T) { T.items = L; TC.rejoin(T); TC.autoSelect(T); J = T.joins.map(j => !TC.isOpen(j)); } else J = planJ(L);
    d.J.forEach((e, k) => { e.classList.toggle("bad", !J[k]); e.querySelector(".dot").innerHTML = ic(J[k] ? "ok" : "warn"); e.querySelector(".nm").textContent = T ? joinName(T, T.joins[k]) : J[k] ? "Approved mix" : "No mix approved yet"; }); };
  const dmove = () => { const d = dr, q = d.b.getBoundingClientRect(), y = Math.max(q.top + 30, Math.min(q.bottom - 34, d.y)) - d.y0 + d.b.scrollTop - d.s0, dy = Math.max(d.T[0] - d.T[d.i] - 14, Math.min(d.T.at(-1) - d.T[d.i] + 14, y)), at = d.T[d.i] + dy;
    let to = 0; d.T.forEach((t, k) => { if (Math.abs(t - at) < Math.abs(d.T[to] - at)) to = k; }); d.to = to; d.L[d.i].style.transform = `translateY(${dy}px) scale(1.03)`;
    d.L.forEach((e, k) => { if (k === d.i) return; const n = d.i < k && k <= to ? k - 1 : to <= k && k < d.i ? k + 1 : k; e.style.transform = n === k ? "" : `translateY(${d.T[n] - d.T[k]}px)`; }); d.slot.style.top = d.T[to] + "px"; if (d.lk !== to) { d.lk = to; dlink(); } };
  const dtick = () => { if (!dr || dr.end) return; const r = dr.b.getBoundingClientRect(), u = r.top + 60 - dr.y, n = dr.y - (r.bottom - 60); if (u > 0 || n > 0) { dr.b.scrollTop += u > 0 ? -Math.min(14, u / 3) : Math.min(14, n / 3); dmove(); } requestAnimationFrame(dtick); };
  app.addEventListener("pointerdown", e => { const g = e.target.closest(".grip"); if (!g || dr) return; e.preventDefault(); const [s, i] = g.dataset.g.split(":"), b = app.querySelector(".body"), L = [...b.querySelectorAll(".sg[data-ix]")], bq = b.getBoundingClientRect(), T = L.map(x => x.getBoundingClientRect().top - bq.top + b.scrollTop - b.clientTop), slot = document.createElement("div");
    b.style.position = "relative"; slot.className = "slot"; slot.style.height = L[+i].offsetHeight + "px"; b.append(slot); dr = { s, i: +i, to: +i, b, L, T, slot, J: [...b.querySelectorAll(".jn")], y: e.clientY, y0: e.clientY, s0: b.scrollTop, id: e.pointerId }; L[+i].classList.add("lift"); b.classList.add("drg"); dmove(); requestAnimationFrame(dtick); });
  addEventListener("pointermove", e => { if (!dr || dr.end || e.pointerId !== dr.id) return; dr.y = e.clientY; dmove(); });
  for (const n of ["pointerup", "pointercancel"]) addEventListener(n, e => { if (!dr || dr.end || e.pointerId !== dr.id) return; const d = dr; d.end = 1; if (n === "pointercancel") d.to = d.i; const el = d.L[d.i]; el.classList.add("snap"); el.style.transform = `translateY(${d.T[d.to] - d.T[d.i]}px)`; if (d.to === d.i) d.L.forEach(x => { if (x !== el) x.style.transform = ""; });
    setTimeout(() => { dr = null; if (d.to !== d.i) { if (d.s === "plan") { const p = S.plan, E = p.items.filter(x => !p.rm[x.key]); E.splice(d.to, 0, E.splice(d.i, 1)[0]); p.items = E.concat(p.items.filter(x => p.rm[x.key])); } else A.move(d.s, d.i, d.to); } draw(); const q = d.to !== d.i && app.querySelector(`.sg[data-ix="${d.to}"]`); if (q) q.classList.add("landed"); }, 170); });

  /* ---------- start ---------- */
  /* back from the mix editor: a join with no mix gets the one you just approved (nothing that already has a mix changes) */
  function returned() {
    let w; try { w = JSON.parse(sessionStorage.getItem("tc-away") || "null"); sessionStorage.removeItem("tc-away"); } catch (e) {}
    const s = w && TC.show(w.set); if (!s) return; if (S.view.n === "set" && S.view.s === s.id) S.at = `join:${s.id}:${w.join}`;
    const J = s.joins.filter(j => j.status === "missing" && (!w.join || j.key === w.join) && joinMixes(s, j).length); if (!J.length) { const j = s.joins.find(x => x.key === w.join); if (w.rated === 4 && j && j.status === "missing") say("Smooth saved. This spot still needs a G6"); return; }
    TC.ops(s.id, [{ op: "auto_select", keep_user: true }]); const t = TC.show(s.id);
    say(isOk(t) ? "Approved. Every mix in this set is approved" : `Approved. ${good(t)} of ${t.joins.length} ready`, s.id);
  }
  async function loadArrivals() {
    try { const g = await AR.boot(); if (!g || !g.ok) { S.ar = { total: 0, charts: [] }; return; }
      const base = s => s.replace(/-hype$/, ""), q = AR.queue(), n = {}; q.forEach(r => { n[base(r.chart)] = (n[base(r.chart)] || 0) + 1; });
      S.ar = { total: q.length, charts: [...new Set(AR.st.subs.map(base))].filter(c => n[c]).map(c => ({ slug: AR.st.subs.includes(c) ? c : c + "-hype", n: n[c], name: AR.chartName(AR.st.subs.includes(c) ? c : c + "-hype") + (AR.st.subs.includes(c) && AR.st.subs.includes(c + "-hype") ? " + Hype" : "") })) }; }
    catch (e) { S.ar = S.ar || { total: 0, charts: [] }; }
    if (!S.sheet) draw();
  }
  let mt; MU.on(() => { clearTimeout(mt); mt = setTimeout(() => { if (D.ready && (["settings", "source", "set"].includes(S.view.n))) draw(); }, 60); });
  TC.on(() => { if (S.view.n !== "load" && S.view.n !== "gate") draw(); }, t => say(t));
  async function boot() {
    draw();
    try { S.gate = await TC.boot(); if (S.gate !== "ok") { S.view = { n: "gate" }; return draw(); } await TC.load(); }
    catch (e) { S.gate = "error"; S.view = { n: "gate" }; return draw(); }
    const m = /^#set=(.+)$/.exec(location.hash), sets = location.hash === "#sets", prefs = location.hash === "#settings";
    S.view = { n: "home" }; history.replaceState({ d: 0 }, "", location.pathname + location.search);
    if (sets) nav({ n: "sets" }); if (prefs) nav({ n: "settings" });
    if (m) { const id = decodeURIComponent(m[1]), s = TC.show(id); if (s) nav({ n: "set", s: id, st: stages[id] || (s.items.length ? "arrange" : "discover") }); }
    returned(); draw(); if (S.at) { const e = [...app.querySelectorAll("[data-a]")].find(x => x.dataset.a === S.at); S.at = null; if (e) e.scrollIntoView({ block: "center" }); } loadArrivals(); TC.poll();
    if (await MU.start()) { nav({ n: "settings" }); if (MU.S.dropbox.error) S.sheet = ["src", "dropbox"]; else A.dbdir("dropbox"); draw(); }
  }
  addEventListener("pageshow", e => { if (e.persisted) location.reload(); });      // back from another page: show what changed there
  document.addEventListener("visibilitychange", () => { if (!document.hidden && D.ready) { TC.poll(true); loadArrivals(); } });
  addEventListener("online", () => TC.poll());
  boot();
})();
