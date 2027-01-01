/* The front page, Needs You, a set, adding songs and New Set on the phone (Bill, 28 and 29 Dec 2026, from the set flow mockup).
   app.js keeps the data around it, playing, settings and moving between screens, and gives this file what it needs (X). Set logic stays
   on the PC: this draws, and sends the same edits as before. Looks: flow.css. */
window.TCFlow = function (X) {
  "use strict";
  const { app, S, V, H, A, PL, P, D, MU, KP, SC, ic, esc, pl, nav, say, draw } = X, ls = TC.ls;
  Object.assign(P, {
    down: "M6 9l6 6 6-6", brk: "M12.500 6.500l1.500-1.500a3.600 3.600 0 015 5l-1.500 1.500M11.500 17.500l-1.500 1.500a3.600 3.600 0 01-5-5l1.500-1.500M7.500 4.500l1.500 2.500M4 8.500l2.500 1M16.500 19.500l-1.500-2.500M20 15.500l-2.500-1",
    search: "M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l4.500 4.500", tri: "M21.730 18l-8-14a2 2 0 00-3.480 0l-8 14A2 2 0 004 21h16a2 2 0 001.730-3zM12 9v4M12 17h.01", vu: "M3 20h4M3 16h4M3 12h4M10 20h4M10 16h4M10 12h4M10 8h4M10 4h4M17 20h4M17 16h4",
    out: "M14 3.800A2 2 0 0012.200 2.500H5a2 2 0 00-2 2v15a2 2 0 002 2h2.500M13 7.500h6a2 2 0 012 2v10a2 2 0 01-2 2h-6a2 2 0 01-2-2v-10a2 2 0 012-2zM16 11h.01M16 14.200a1.900 1.900 0 100 3.800 1.900 1.900 0 000-3.800z", outon: "M14 3.800A2 2 0 0012.200 2.500H5a2 2 0 00-2 2v15a2 2 0 002 2h2.500M7.400 11.800a7 7 0 000 5.400M13 7.500h6a2 2 0 012 2v10a2 2 0 01-2 2h-6a2 2 0 01-2-2v-10a2 2 0 012-2zM16 11h.01M16 14.200a1.900 1.900 0 100 3.800 1.900 1.900 0 000-3.800z",
    spk: "M8 3h8a2 2 0 012 2v14a2 2 0 01-2 2H8a2 2 0 01-2-2V5a2 2 0 012-2zM12 11.500a3 3 0 100 6 3 3 0 000-6zM12 7h.01",
    spks: "M5 6h5a2 2 0 012 2v11a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2zM7.500 12.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5zM7.500 9.500h.01M15.500 21H19a2 2 0 002-2V5a2 2 0 00-2-2h-6a2 2 0 00-1.800 1.100M16.500 10.500a2.500 2.500 0 11-.6 4.920M16.500 7h.01",
    clock: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7.500v5l3.200 1.800", sort: "M4 7h16M4 12h11M4 17h6", sel: "M6 4h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2zM8 12.300l2.800 2.800L16 9.700",
  });
  const $ = (q, e = app) => e.querySelector(q), calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches, EASE = { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)" };
  const act = (a, h, c = "f-key", x = "") => `<button class="${c}" data-a="${esc(a)}" ${x}>${h}</button>`, sq = (a, i, l, x = "", c = "") => act(a, ic(i), "f-sq " + c, `aria-label="${l}" ${x}`);
  const tri = () => ic("tri").replace('"i"', '"i f-al"'), mmss = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  /* headphones with play or pause inside: the tap plays the song right there (Bill, 28 Dec) */
  const hp = on => `<svg class="i f-hp" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.200 14.500V11.800a9.800 9.800 0 0119.600 0v2.700M2.200 14.300h1.600a1 1 0 011 1v4.700a1 1 0 01-1 1h-.6a1 1 0 01-1-1zM21.800 14.300h-1.600a1 1 0 00-1 1v4.700a1 1 0 001 1h.6a1 1 0 001-1z"/><path class="f-f" d="${on ? "M8.300 9.500h2.500v9H8.300zM13.200 9.500h2.500v9h-2.500z" : "M9 9.200v9.600l7.600-4.800z"}"/></svg>`;
  /* the key in its little box, in the colors of the Camelot wheel, as in Arrivals */
  const KEY = "56f1da01edca 7df2aa3cee81 aef58986f24f e8daa1dfca73 febfa7ffa07c fdafb7ff8894 fdaaccff81b4 f2abe4ee82d9 ddb4fdce8fff becdfd9fb6ff 8ee4f956d9f9 55f0f000ebeb".split(" ");
  const kb = k => { const m = /^(1[0-2]|[1-9])([AB])$/.exec(k || ""); return m ? `<i class="f-kb" style="background:#${KEY[m[1] - 1].substr(m[2] === "B" ? 6 : 0, 6)}">${k}</i>` : ""; };
  const field = (i, v, t) => `<label class="f-fnd">${ic("search")}<input type="search" data-i="${i}" placeholder="${t}" aria-label="${t}" autocomplete="off" enterkeyhint="search" value="${esc(v)}"></label>`;
  const mdy = d => { d = new Date(d); return isNaN(d) ? "" : `${d.getMonth() + 1}/${d.getDate()}/${String(d.getFullYear()).slice(2)}`; };

  /* ---------- what a set says about itself ---------- */
  const left = X.left, mins = s => Math.round((s.duration_s || 0) / 60), target = s => Math.round(X.goal(s) / 60);
  // over: every transition is approved and it still runs past the time you gave it, or even the estimate is more than twice that (Bill, 29 Dec)
  const over = s => { const g = target(s), m = mins(s); return !!g && s.items.length > 0 && (left(s) ? m > 2 * g : m > g); };
  const bpm = s => { const b = s.items.map(x => Math.round(x.bpm)).filter(Boolean); if (!b.length) return ""; const [a, z] = [Math.min(...b), Math.max(...b)]; return (a === z ? a : a + "–" + z) + " BPM"; };
  const guess = s => s.items.length > 1 && (left(s) > 0 || !s.duration_confirmed);
  const info = s => s.unreadable ? "Your PC can't read this set" : [s.items.length ? (guess(s) ? "~" : "") + mins(s) + " min" : "", pl(s.items.length, "song"), bpm(s), mdy((s.saved_at || s.updated_at || s.created_at || 0) * 1000)].filter(Boolean).join(" · ");
  const typeOf = s => (TC.types().find(t => t.id === s.template) || {}).name || "";

  /* ---------- the front page ---------- */
  // songs of your sets that aren't on this phone yet, while Always sync is on and it isn't copying by itself. Counting takes a moment, so once in 3 seconds
  let syn = { at: 0, n: 0 };
  const unsynced = () => { if (Date.now() - syn.at > 3000) syn = { at: Date.now(), n: !KP.off && KP.want.always && !KP.run && !X.reading() && !X.soon() && D.lib.length ? X.canCopy().filter(q => q.song).length : 0 }; return syn.n; };
  const alerts = () => TC.list().filter(s => !s.unreadable && (left(s) || over(s)));
  const nAlerts = () => alerts().length + (unsynced() ? 1 : 0);
  const alertRows = () => alerts().map(s => { const n = left(s), o = over(s), m = mins(s) - target(s);
    return act(`fix:${o ? "set" : "mix"}:${s.id}`, `<b class="f-el">${X.sn(s)}</b><span class="f-tn">${n ? ic("brk") + n : ""}</span><span class="f-ov">${o ? (guess(s) ? "~" : "") + m + " min" : ""}</span>${ic("next")}`, "f-sr f-nrw", `aria-label="${X.sn(s)}: ${[n && pl(n, "transition") + " to approve", o && m + " min over the set time"].filter(Boolean).join(", ")}"`); }).join("")
    + (unsynced() ? act("fix:sync", `${ic("cloud")}<b class="f-el">${pl(unsynced(), "song")} not synced</b>${ic("next")}`, "f-sr f-nrw f-syn") : "");
  let blT = 0, blOn = false;                    // when the exclamation mark started to blink: a redraw goes on where it was
  const AUD = "../arrivals/audition.html?from=tower";
  // a chart's name in two or three short lines: "Techno (Peak Time / Driving)" is Peak Time Techno, "Melodic House & Techno" is Melodic House
  const short = t => { t = t.replace(/ \+ Hype$/, "").replace(/^(.+?) \((.+?)( \/.*)?\)$/, "$2 $1").split(" / ")[0]; return (t.length > 16 ? t.split(" & ")[0] : t).replace(" & ", "\u00a0& "); };
  // Every chart is a low button of half the width, in two columns (Bill, 30 Dec 2026). A long name gets smaller text, see fitCharts()
  const chips = () => { const R = S.ar; if (!R) return `<span class="f-none1" style="min-height:${ls.get("tc-chh", 48)}px"><span class="spin"></span></span>`; if (R.off) return `<span class="f-none1">New tracks need a signal</span>`; if (!R.total) return `<span class="f-none1">All caught up</span>`;
    const c = (h, n, t) => `<a class="f-chip" href="${esc(h)}" aria-label="${esc(t)}, ${n} new"><b>${n}</b><span>${esc(t)}</span></a>`; return c(AUD, R.total, "All Charts") + R.charts.map(x => c(`${AUD}&chart=${encodeURIComponent(x.slug)}`, x.n, x.name.replace(/ \+ Hype$/, ""))).join(""); };
  const setRows = () => { const q = (S.sq || "").trim().toLowerCase(), L = TC.list(), M = L.filter(s => !q || s.name.toLowerCase().includes(q));
    return D.noTable ? '<p class="f-nos">Sets appear here once your PC sends them.</p>' : M.map(s => act("open:" + s.id, `<span class="f-tx"><span class="f-r"><b class="f-el">${X.sn(s)}</b></span><span class="f-nf f-el">${info(s)}</span></span>${ic("next")}`, "f-sr", `aria-label="Open ${X.sn(s)}"`)).join("") || `<p class="f-nos">${L.length ? "No set with that name" : "No sets yet"}</p>`; };
  // The name on the front page is a drawing (Barlow Condensed Bold, 22 px), so it has the same size at every text size of the phone (Bill, 30 Dec 2026)
  const NAME = `<svg class="f-name" viewBox="0 0 6528 700" role="img" aria-label="Tower Control"><title>Tower Control</title><path d="M444 12V109Q444 114 440 118Q437 121 432 121H307Q302 121 302 126V688Q302 693 298 696Q295 700 290 700H173Q168 700 164 696Q161 693 161 688V126Q161 121 156 121H36Q31 121 28 118Q24 114 24 109V12Q24 7 28 4Q31 0 36 0H432Q437 0 440 4Q444 7 444 12ZM523 510V190Q523 100 578 46Q633 -8 725 -8Q817 -8 872 46Q928 100 928 190V510Q928 600 872 654Q817 708 725 708Q633 708 578 654Q523 600 523 510ZM787 516V184Q787 152 770 132Q753 113 725 113Q697 113 680 132Q664 152 664 184V516Q664 548 680 568Q697 587 725 587Q753 587 770 568Q787 548 787 516ZM1157 689 1022 13 1021 9Q1021 0 1032 0H1154Q1166 0 1167 11L1224 371Q1225 375 1227 375Q1229 375 1230 371L1284 11Q1285 0 1297 0H1398Q1410 0 1411 11L1470 371Q1471 375 1473 375Q1475 375 1476 371L1527 11Q1528 0 1540 0H1658Q1671 0 1669 13L1542 689Q1541 700 1529 700H1421Q1409 700 1408 689L1349 319Q1348 315 1346 315Q1344 315 1343 319L1290 689Q1289 700 1277 700H1170Q1159 700 1157 689ZM2129 121H1920Q1915 121 1915 126V284Q1915 289 1920 289H2040Q2045 289 2048 292Q2052 296 2052 301V398Q2052 403 2048 406Q2045 410 2040 410H1920Q1915 410 1915 415V574Q1915 579 1920 579H2129Q2134 579 2138 582Q2141 586 2141 591V688Q2141 693 2138 696Q2134 700 2129 700H1786Q1781 700 1778 696Q1774 693 1774 688V12Q1774 7 1778 4Q1781 0 1786 0H2129Q2134 0 2138 4Q2141 7 2141 12V109Q2141 114 2138 118Q2134 121 2129 121ZM2514 690 2437 414Q2435 410 2432 410H2398Q2393 410 2393 415V688Q2393 693 2390 696Q2386 700 2381 700H2264Q2259 700 2256 696Q2252 693 2252 688V12Q2252 7 2256 4Q2259 0 2264 0H2466Q2521 0 2564 26Q2607 53 2630 101Q2654 149 2654 211Q2654 270 2632 315Q2609 360 2569 385Q2567 386 2566 388Q2565 389 2566 391L2658 686L2659 690Q2659 700 2648 700H2528Q2517 700 2514 690ZM2393 126V297Q2393 302 2398 302H2443Q2474 302 2494 278Q2513 253 2513 212Q2513 170 2494 146Q2474 121 2443 121H2398Q2393 121 2393 126ZM2993 511V187Q2993 98 3048 45Q3102 -8 3192 -8Q3283 -8 3338 45Q3392 98 3392 187V198Q3392 203 3388 206Q3385 210 3380 210L3263 215Q3251 215 3251 204V178Q3251 149 3235 131Q3219 113 3192 113Q3166 113 3150 131Q3134 149 3134 178V523Q3134 552 3150 570Q3166 587 3192 587Q3219 587 3235 570Q3251 552 3251 523V496Q3251 491 3254 488Q3258 484 3263 484L3380 489Q3385 489 3388 492Q3392 496 3392 501V511Q3392 601 3337 654Q3282 708 3192 708Q3102 708 3048 654Q2993 601 2993 511ZM3497 510V190Q3497 100 3552 46Q3607 -8 3699 -8Q3791 -8 3846 46Q3902 100 3902 190V510Q3902 600 3846 654Q3791 708 3699 708Q3607 708 3552 654Q3497 600 3497 510ZM3761 516V184Q3761 152 3744 132Q3727 113 3699 113Q3671 113 3654 132Q3638 152 3638 184V516Q3638 548 3654 568Q3671 587 3699 587Q3727 587 3744 568Q3761 548 3761 516ZM4318 0H4434Q4439 0 4442 4Q4446 7 4446 12V688Q4446 693 4442 696Q4439 700 4434 700H4302Q4292 700 4289 690L4165 303Q4164 300 4162 300Q4159 301 4159 304L4160 688Q4160 693 4156 696Q4153 700 4148 700H4032Q4027 700 4024 696Q4020 693 4020 688V12Q4020 7 4024 4Q4027 0 4032 0H4163Q4173 0 4176 10L4301 397Q4302 400 4304 400Q4307 399 4307 396L4306 12Q4306 7 4310 4Q4313 0 4318 0ZM4974 12V109Q4974 114 4970 118Q4967 121 4962 121H4837Q4832 121 4832 126V688Q4832 693 4828 696Q4825 700 4820 700H4703Q4698 700 4694 696Q4691 693 4691 688V126Q4691 121 4686 121H4566Q4561 121 4558 118Q4554 114 4554 109V12Q4554 7 4558 4Q4561 0 4566 0H4962Q4967 0 4970 4Q4974 7 4974 12ZM5344 690 5267 414Q5265 410 5262 410H5228Q5223 410 5223 415V688Q5223 693 5220 696Q5216 700 5211 700H5094Q5089 700 5086 696Q5082 693 5082 688V12Q5082 7 5086 4Q5089 0 5094 0H5296Q5351 0 5394 26Q5437 53 5460 101Q5484 149 5484 211Q5484 270 5462 315Q5439 360 5399 385Q5397 386 5396 388Q5395 389 5396 391L5488 686L5489 690Q5489 700 5478 700H5358Q5347 700 5344 690ZM5223 126V297Q5223 302 5228 302H5273Q5304 302 5324 278Q5343 253 5343 212Q5343 170 5324 146Q5304 121 5273 121H5228Q5223 121 5223 126ZM5583 510V190Q5583 100 5638 46Q5693 -8 5785 -8Q5877 -8 5932 46Q5988 100 5988 190V510Q5988 600 5932 654Q5877 708 5785 708Q5693 708 5638 654Q5583 600 5583 510ZM5847 516V184Q5847 152 5830 132Q5813 113 5785 113Q5757 113 5740 132Q5724 152 5724 184V516Q5724 548 5740 568Q5757 587 5785 587Q5813 587 5830 568Q5847 548 5847 516ZM6106 688V12Q6106 7 6110 4Q6113 0 6118 0H6235Q6240 0 6244 4Q6247 7 6247 12V574Q6247 579 6252 579H6462Q6467 579 6470 582Q6474 586 6474 591V688Q6474 693 6470 696Q6467 700 6462 700H6118Q6113 700 6110 696Q6106 693 6106 688Z"/></svg>`;
  /* ---------- where the sound plays: this phone, a speaker or a group (Bill, 1 Jan 2027: an icon beside the gear, a list like Spotify's) ---------- */
  // every screen where something plays has it at the top right, just left of the last button there (Bill, 1 Jan 2027)
  let spkLook = false, spkY = null; const spkShut = () => { if (spkLook && (S.sheet || [])[0] !== "spk") { spkLook = false; SPK.find(false); for (const k in spkY) { const e = $(`.f-sheet [data-keep="${k}"]`); if (e) e.scrollTop = spkY[k]; } } };      // looking for speakers ends with the list
  const SPK = window.TCSpeakers, spkBtn = (c = "f-sbt") => !SPK ? "" : sq("spk", SPK.on ? "outon" : "out", SPK.on ? "Playing on " + esc(SPK.on.name) + ". Choose a speaker" : "Choose a speaker", 'aria-haspopup="dialog"', c + (SPK.on ? " f-son" : ""));
  const spkRow = (id, icon, name) => { const busy = SPK.busy === id, bad = SPK.failed === id;
    return act("spkuse:" + id, `${ic(icon)}<span class="f-tx"><b class="f-el">${esc(name)}</b>${bad ? "<small>Couldn't connect. Tap to try again.</small>" : ""}</span>${busy ? '<span class="spin"></span>' : ""}`, "f-sr f-spr"); };
  H.spk = () => { if (!SPK) return ""; const on = SPK.on, L = SPK.list.filter(x => !on || x.id !== on.id), g = L.filter(x => x.group), o = L.filter(x => !x.group), was = on && (SPK.list.find(x => x.id === on.id) || {}).group, part = (t, L, i) => L.length ? `<h3 class="f-sph">${t}</h3>` + L.map(x => spkRow(x.id, i, x.name)).join("") : "";
    return `<div class="f-sth"><h2>Play On</h2>${sq("close", "x", "Close")}</div><div class="f-in" data-keep="spk">${on ? `<div class="f-spc">${ic(was ? "spks" : "spk")}<span class="f-tx"><b class="f-el">${esc(on.name)}</b><small>Connected</small></span>${act("spkoff", "Disconnect", "f-key", `aria-label="Disconnect ${esc(on.name)}"`)}</div>` : ""}${part("Groups", g, "spks")}${part("Speakers", o, "spk")}${SPK.looking ? '<p class="f-spl"><span class="spin"></span>Looking for speakers</p>' : SPK.list.length ? "" : '<p class="f-spl">No speakers on this Wi-Fi</p>'}</div>`; };
  H.spk.fl = true; if (SPK) SPK.onchange = () => draw();
  Object.assign(A, { spk() { spkY = Object.fromEntries([...app.querySelectorAll(".f-sheet [data-keep]")].map(e => [e.dataset.keep, e.scrollTop])); S.under = S.sheet; S.sheet = ["spk"]; spkLook = true; SPK.find(); draw(); return 1; }, async spkoff() { await SPK.use(""); if ((S.sheet || [])[0] === "spk") { A.close(); draw(); } return 1; }, async spkuse(id) { const ok = await SPK.use(id); if (ok && S.sheet && S.sheet[0] === "spk") setTimeout(() => { if (S.sheet && S.sheet[0] === "spk") { A.close(); draw(); } }, 700); return 1; } });
  V.home = () => { const n = nAlerts(), w = (S.ar || {}).wanted || 0, open = S.sheet && S.sheet[0] === "needs"; if (n && !blOn) blT = performance.now(); blOn = n > 0;
    return `<div class="f-top f-hm"><img src="logo.png" alt=""><h2>${NAME}${window.TCApp && TCApp.app ? `<small class="f-ver">v${esc(TCApp.app)}</small>` : ""}</h2>${n ? act("needs", `<svg class="i f-al" viewBox="0 0 24 24" aria-hidden="true"><path d="M21.730 18l-8-14a2 2 0 00-3.480 0l-8 14A2 2 0 004 21h16a2 2 0 001.730-3z"/><path class="f-bl" style="animation-delay:${Math.round(blT - performance.now())}ms" d="M12 9v4M12 17h.01"/></svg>`, "f-sq", `aria-label="${pl(n, "thing")} to look at" aria-haspopup="dialog" aria-expanded="${!!open}"`) : ""}${spkBtn("")}${sq("go:settings", "gear", "Settings")}</div><div class="f-home">
<section class="f-tile"><div class="f-hd2"><span><small class="f-av">Arrivals</small>New Tracks</span>${sq("go:charts", "edit", "Edit charts", "", "f-nb f-pen")}${act("go:wanted", `${w ? `<b>${w}</b>` : ""}Wanted${ic("next")}`, "f-wnt", `aria-label="Wanted${w ? `, ${pl(w, "song")} not exported` : ""}"`)}</div><div class="f-qkw"><div class="f-qk${S.ar && S.ar.total > 99 ? " f-q3" : ""}" data-keep="qk" style="max-height:${chMax}">${chips()}</div></div></section>
<section class="f-tile f-sets"><div class="f-hd2">${S.sq == null ? `<span><small class="f-av">Flight Plan</small>Sets</span>${TC.list().length ? sq("find", "search", "Search sets") : ""}${D.noTable ? "" : sq("new", "plus", "New set")}` : field("sq", S.sq, "Search sets") + sq("unfind", "x", "Close search")}</div><div class="f-sl" data-keep="sl${S.sq ? "q" : ""}">${setRows()}</div></section></div>`; };
  H.needs = () => `<div class="f-sth"><h2 class="f-nh">${tri()}Needs You</h2></div><div class="f-in f-ndl" data-keep="needs"><div class="f-nhd f-av" aria-hidden="true"><span>Transitions</span><span class="f-ov">Over time</span></div>${alertRows()}</div>`;
  Object.assign(A, {
    find() { S.sq = ""; draw(); $('[data-i="sq"]').focus(); return 1; }, unfind() { S.sq = null; draw(); $(".f-sl").scrollTop = 0; return 1; },
    needs() { if (S.sheet) return A.close(); S.sheet = ["needs"]; draw(); const e = $(".f-dwn"); if (e && !calm()) e.animate([{ opacity: 0, transform: "translateY(-10px) scaleY(.92)" }, { opacity: 1, transform: "none" }], { duration: 140, easing: "ease-out" }); return 1; },
    // straight to where it is fixed. Back returns to Needs You while something is left
    fix(k, id) { if (k === "mix" && !X.noSignal()) { A.approve(id, 1); return; } S.sheet = null; if (k === "sync") { A.go("settings"); S.to = "set-sync"; return; } A.open(id); S.ret = 1; },
  });

  /* ---------- songs ---------- */
  const TY = { Fade: "FD", Groove: "GRV", "Bass out": "BSO", Peak: "PK", Breakdown: "BD", Break: "BD", Drop: "DRP", Intro: "INT", Outro: "OUT" };
  // the letters at a section's start, once for neighbours of one kind; what doesn't fit is left out, never cut off
  const names = x => { const s = D.songs[x.track], L = s && s.sections || [], d = s && s.duration || (L.at(-1) || {}).t1; if (!d) return ""; const o = []; L.forEach(q => { if (q.t1 == null) return; const l = o.at(-1); if (l && l.k === q.label) l.e = q.t1; else o.push({ s: q.t0, e: q.t1, k: q.label }); });
    return o.map(q => `<b style="left:${q.s / d * 100}%;width:${(q.e - q.s) / d * 100}%"><u></u><s>${esc(TY[q.k] || String(q.k || "").slice(0, 3).toUpperCase())}</s></b>`).join(""); };
  // open until you close it, also when the song is paused or another one plays. Wanted's previews only while they play
  const shown = r => /^ar:/.test(r) ? PL.one === r && PL.on : PL.open.has(r);
  const jump = x => { if (!shown(x.ref)) return ""; const [p, len] = PL.one === x.ref && !PL.busy ? X.place() : [PL.at.get(x.ref) || 0, 0], d = len || x.duration_s || 0, a = d ? Math.min(p, d) : 0;
    return `<div class="f-jmp"><div class="f-jw" data-jump="${esc(x.ref)}" ${/^ar:/.test(x.ref) ? "" : `data-wv="${esc(x.ref)}"`} role="slider" tabindex="0" aria-label="Where in ${esc(x.title)}" aria-valuemin="0" aria-valuemax="${Math.round(d)}" aria-valuenow="${Math.round(a)}" aria-valuetext="${mmss(a)}" style="--f:${d ? a / d : 0}"><div>${x.art || X.wide(x).replace("<svg", '<svg class="f-wv"')}</div><div class="f-nms" aria-hidden="true">${names(x)}</div><i></i><span class="ja">${mmss(a)}</span><span>${d ? mmss(d) : ""}</span></div>${/^ar:/.test(x.ref) ? "" : act("wv:" + x.ref, ic("down"), "f-shut", `data-wv="${esc(x.ref)}" aria-label="Close the waveform of ${esc(x.title)}"`)}</div>`; };
  const ear = (a, on, can, t) => act(a, on && PL.busy ? '<i class="spin"></i>' : hp(on), `f-th ${on ? "f-on" : ""} ${can ? "" : "f-no"}`, `aria-label="${on ? "Pause" : "Listen to"} ${esc(t)}"`);
  const hear = x => ear("fhear:" + x.ref, PL.one === x.ref && PL.on, TC.fileOf(x), x.title);
  // the small waveform opens and closes the wide one: swipe down or up on it, or tap. A small arrow under it shows that it opens; while it is
  // open the arrow stands under the wide one and points up (Bill, 1 Jan 2027)
  const wl = x => { const t = `${X.wave(x, "f-wv")}<b>${x.duration_s ? mmss(x.duration_s) : ""}${x.ref ? ic("down") : ""}</b>`, on = PL.open.has(x.ref); return x.ref ? act("wv:" + x.ref, t, "f-wl" + (on ? " f-wo" : ""), `data-wv="${esc(x.ref)}" aria-expanded="${on}" aria-label="Waveform of ${esc(x.title)}"`) : `<span class="f-wl">${t}</span>`; };
  const dat = x => `<p class="f-dat"><span class="f-el">${esc(x.artist || "")}</span>${x.bpm ? `<span class="f-bp">${Math.round(x.bpm)}<s> BPM</s></span>` : ""}${kb(x.cam)}</p>`;
  const grip = `<span class="f-grip" data-grip aria-hidden="true">${ic("grip")}</span>`;
  // New: in Standby since you added it on this phone, until it's placed (Bill, 28 Dec)
  const NEW = ls.get("tc-new", {}), news = s => (NEW[s.id] || []).filter(r => s.standby.some(x => x.ref === r)), setNew = (id, L) => { if (L.length) NEW[id] = L; else delete NEW[id]; ls.set("tc-new", NEW); };
  const standby = s => { const n = news(s), at = x => { const i = n.indexOf(x.ref); return i < 0 ? 1e6 : i; }; return s.standby.map((x, i) => [x, i]).sort((a, b) => at(a[0]) - at(b[0]) || a[1] - b[1]).map(a => a[0]); };
  const canPlace = x => !x.placing && !X.unscanned(x);
  // where: s the set, b Standby, p Standby pulled down
  const song = (s, x, w) => { const nw = w !== "s" && news(s).includes(x.ref), bad = /ambiguous|missing/.test(x.identity || ""), no = !bad && X.unscanned(x), why = bad ? "<b>Your PC can't find this file</b>" : x.placing ? "Your PC is placing it" : no;
    return `<div class="f-song ${nw ? "f-nw" : ""} ${PL.one === x.ref && PL.on ? "f-pl" : ""} ${(S.fresh || []).includes(x.ref) ? "f-fresh" : ""} ${no ? "f-uns" : ""}" data-x="${esc(x.occ)}" data-w="${w}" data-r="${esc(x.ref)}">${nw ? '<span class="f-tag">New</span>' : ""}${wl(x)}<div><h3 class="f-el">${esc(x.title)}</h3>${why ? `<p class="f-why f-el">${why}</p>` : dat(x)}</div>${w === "b" && S.sel ? act("ck:" + x.occ, `<i>${S.sel.includes(x.occ) ? ic("ok") : ""}</i>`, "f-ck", `role="checkbox" aria-checked="${S.sel.includes(x.occ)}" aria-label="${esc(x.title)}" ${canPlace(x) ? "" : 'disabled style="opacity:.35"'}`) : hear(x)}${grip}${jump(x)}</div>`; };
  const rowOf = r => [...app.querySelectorAll("[data-r]")].filter(e => e.dataset.r === r).pop();
  /* the waveform slides out under the row and in again; the tapped row keeps its place, unless its waveform would fall below the list (Bill, 28 Dec) */
  function slide(r, change) {
    const had = [...new Set([r, PL.one])].map(k => [k, k && rowOf(k)]).map(([k, e]) => [k, e && $(".f-jmp", e)]).filter(q => q[1]).map(([k, e]) => [k, e.cloneNode(true), e.offsetHeight + "px"]), y0 = (rowOf(r) || app).getBoundingClientRect().top; change(); draw();
    const row = rowOf(r); if (!row || calm()) return; const shut = { height: "0px", paddingTop: "0px" }, open = h => ({ height: h, paddingTop: "7px" }), now = $(".f-jmp", row); if (now && !had.some(q => q[0] === r)) now.animate([shut, open(now.offsetHeight + "px")], EASE);
    for (const [k, old, h] of had) { const e = rowOf(k); if (!e || $(".f-jmp", e)) continue; old.inert = true; old.firstChild.removeAttribute("data-jump"); e.append(old); old.animate([open(h), shut], Object.assign({ fill: "forwards" }, EASE)).onfinish = () => old.remove(); }
    hold0(() => rowOf(r), y0, q => shown(r) ? q.height : 0);
  }
  // keeps the row e() at y0 while things above and under it change height
  function hold0(e, y0, room) {
    let c = e(); while (c && c !== app && !/auto|scroll/.test(getComputedStyle(c).overflowY)) c = c.parentElement; if (!c || c === app) return; const k = c.dataset.keep, t0 = performance.now();
    const step = () => { const row = e(), b = k ? $(`[data-keep="${k}"]`) : c; if (!row || !b || dr || md) return; const q = row.getBoundingClientRect(), B = b.getBoundingClientRect(), h = room(q); b.scrollTop += q.top - (h ? Math.min(y0, Math.max(B.top, B.bottom - 6 - h)) : y0); if (performance.now() - t0 < 260) requestAnimationFrame(step); }; step();
  }
  const wv = r => slide(r, () => { if (!PL.open.delete(r)) PL.open.add(r); }); A.wv = (...r) => { wv(r.join(":")); return 1; };
  A.fhear = (...r) => { r = r.join(":"); slide(r, () => A.hsong(r)); return 1; };

  /* ---------- transitions: the approved ones of a spot, the one the set plays first ---------- */
  /* the set (on the PC) keeps one transition per spot. Which others stand under it, in what order, and which you took out of this set,
     is kept on this phone: { set: { "track>track": { o: [order], x: [taken out] } } } (Bill, 29 Dec) */
  const SPOT = ls.get("tc-spot", {}), spotOf = (id, a, b) => (SPOT[id] || {})[a + ">" + b] || { o: [], x: [] };
  const setSpot = (id, a, b, v) => { (SPOT[id] ||= {})[a + ">" + b] = v; ls.set("tc-spot", SPOT); };
  TC.skipped = (id, a, b) => spotOf(id, a, b).x;
  TC.unskip = (id, a, b, o) => { const q = spotOf(id, a, b); if (q.x.includes(o)) setSpot(id, a, b, { o: q.o, x: q.x.filter(y => y !== o) }); };
  TC.skips = () => Object.entries(SPOT).flatMap(([id, L]) => Object.entries(L).filter(([, q]) => q.x.length).map(([k, q]) => [id, ...k.split(">").map(Number), q.x]));
  const partsOf = o => { const d = o.data || {}, lab = (t, q, i) => (q || {}).label || (((D.songs[t] || {}).sections || []).find(y => y.i === i) || {}).label || ""; return [lab(o.a, d.sa, d.a_sec), lab(o.b, d.sb, d.b_sec)]; };
  const wayName = o => { const [a, b] = partsOf(o); return a && b ? `${esc(a)}<u> → </u>${esc(b)}` : "Transition"; };
  const styleName = o => X.styleOf(o) || (o.style && X.STYLE[o.style]) || "";
  function ways(s, j) {
    const [a, b] = X.ends(s, j), ok = !TC.isOpen(j), q = spotOf(s.id, a.track, b.track), at = o => { const i = q.o.indexOf(o.id); return i < 0 ? 1e6 : i; };
    const L = X.joinMixes(s, j).filter(o => ok && o.id === j.mix_id || !q.x.includes(o.id)).map((o, i) => [o, i]).sort((x, y) => at(x[0]) - at(y[0]) || x[1] - y[1]).map(x => x[0]);
    if (!ok) return L; const on = L.find(o => o.id === j.mix_id) || { id: j.mix_id, a: a.track, b: b.track, score: null, style: j.style, data: {}, frozen: 1 }; return [on].concat(L.filter(o => o !== on));
  }
  const mstrip = o => { const L = k => (D.songs[o[k]] || {}).sections || [], d = o.data || {}, A1 = L("a"), B1 = L("b"), i = (l, q, n) => l.findIndex(y => y.i === n || (q && y.bar === q.bar && y.label === q.label)), a = i(A1, d.sa, d.a_sec), b = i(B1, d.sb, d.b_sec); if (a < 0 || b < 0) return "";
    const c = (l, k) => { const T = l.at(-1).t1 || 1; return ((l[k].t0 + l[k].t1) / 2 / T * 100).toFixed(1) + "%"; }, s = (l, k) => `<span>${l.map((y, n) => `<i class="${n === k ? "f-hl" : ""}" style="flex:${(y.t1 - y.t0).toFixed(1)};background:${X.SEC[n % 8]}"></i>`).join("")}</span>`; return `<span class="f-ms" aria-hidden="true">${s(A1, a)}<svg><line x1="${c(A1, a)}" y1="0" x2="${c(B1, b)}" y2="100%"/></svg>${s(B1, b)}</span>`; };
  const mrow = (s, j, L, n) => { const o = L[n], on = PL.one === o.id && PL.on, go = `mixat:${s.id}:${j.key}:${o.id}`, st = styleName(o), say2 = wayName(o).replace(/<\/?u>/g, "") + (st ? ", " + st : "");
    return `<div class="f-mr ${n ? "" : "f-on f-act"}" data-m="${n}" data-a="${esc(go)}"><button class="f-mo" data-a="${esc(go)}" aria-label="Open ${say2}${n ? "" : ", plays in the set"}"><b class="f-el">${wayName(o)}</b><span class="f-el">${[esc(st), (o.data || {}).mine ? "Yours" : o.score == null ? "" : `<i>Score </i>${Math.round(o.score)}`].filter(Boolean).join(" · ")}</span></button><i class="f-mi">${ic("edit")}</i>${ear("mhear:" + o.id, on, !o.frozen && X.canHear(o), say2)}${L.length > 1 ? grip : '<span class="f-gx"></span>'}${mstrip(o)}</div>`; };
  const join = (s, i) => { const j = s.joins[i - 1]; if (!j) return ""; const ok = !TC.isOpen(j), w = `between ${esc(s.items[i - 1].title)} and ${esc(s.items[i].title)}`; if (S.tr === false) return `<div class="f-th1 ${ok ? "" : "f-no"}" role="img" aria-label="${ok ? "Transition approved" : "Transition to approve"}"></div>`;
    const L = ok ? ways(s, j) : [], op = ok && S.mx === j.key; return `<div class="f-mg" data-mg="${i}"><div class="f-jn" data-jn="${esc(j.key)}">${act((ok ? "mx:" : `join:${s.id}:`) + j.key, `<span><i>${ic(ok ? "ok" : "brk")}</i>${ic("down")}</span>`, "f-lk " + (ok ? op ? "f-up" : "" : "f-no"), ok ? `aria-expanded="${op}" aria-label="${pl(L.length, "approved transition")} ${w}"` : `aria-label="Transition to approve ${w}"`)}</div>${op ? `<div class="f-ml"><div>${L.map((_, n) => mrow(s, j, L, n)).join("")}</div></div>` : ""}</div>`; };
  Object.assign(A, {
    // the approved transitions slide out under their line; the line keeps its place unless the list would fall below the screen
    mx(...k) { k = k.join(":"); const e = () => [...app.querySelectorAll("[data-jn]")].find(q => q.dataset.jn === k), y0 = e().getBoundingClientRect().top, was = $(".f-ml"), wk = S.mx, old = was && was.cloneNode(true), oh = was && was.offsetHeight; if (PL.one && !PL.one.includes(":")) X.stop(); S.mx = S.mx === k ? null : k; draw(); if (calm()) return 1;
      const n = $(".f-ml"), h = n ? n.offsetHeight : 0; if (n) n.animate([{ height: "0px" }, { height: h + "px" }], EASE); const o = old && [...app.querySelectorAll("[data-jn]")].find(q => q.dataset.jn === wk); if (o) { old.inert = true; o.after(old); old.animate([{ height: oh + "px" }, { height: "0px" }], Object.assign({ fill: "forwards" }, EASE)).onfinish = () => old.remove(); }
      hold0(e, y0, q => h ? q.height + h : 0); return 1; },
    mhear(o) { if (PL.one === o && PL.on) return X.stop(); const w = X.option(o); if (!w || !X.canHear(w)) return say("This transition can't be played on this phone right now."); A.hear(o); },
    mixat(id, k, o) { const s = TC.show(id), j = s.joins.find(x => x.key === k); if (j) X.research(s, j, o); },
    join(id, k) { const s = TC.show(id), j = s.joins.find(x => x.key === k); if (!j) return; if (j.status === "ambiguous_recording") return say("Open this set on your PC to choose which file is meant."); X.research(s, j, j.mix_id); },
    unspot() { const b = S.sbk; S.sbk = S.toast = null; if (!b) return; setSpot(b.id, b.a, b.b, b.v); if (b.ops) TC.undo(b.id); },
    trs() { S.tr = S.tr === false; ls.set("tc-tr", S.tr); S.mx = null; },
  });
  S.tr = ls.get("tc-tr", true);

  /* ---------- a set ---------- */
  const bar = s => { const n = left(s), t = target(s), m = mins(s), k = s.items.length, g = guess(s), over1 = !n && k > 1 && t && m > t, ty = typeOf(s), ready = X.isOk(s), on = PL.set === s.id && PL.on;
    return `<div class="f-bar"><div class="f-b1">${sq("back", "back", "Back")}<div><button class="f-ttl" data-a="rename:${s.id}" aria-label="Rename ${X.sn(s)}"><h2 class="f-el">${X.sn(s)}</h2>${ic("edit")}</button><p class="f-el">${[esc(ty), k ? `${t ? t + "/" : ""}${g ? "about " : ""}${m} min` : t ? t + " min" : ""].filter(Boolean).join(", ")}${over1 ? ` <span class="f-ov">${m - t} over</span>` : ""}</p><p class="f-q f-el">${k ? [pl(k, "song"), bpm(s)].filter(Boolean).join(" · ") : "No songs yet"}</p></div>${spkBtn()}${sq("undo:" + s.id, "undo", "Undo", TC.canUndo(s) ? "" : "disabled", "f-bare")}</div>${k ? `<div class="f-b2">${k < 2 ? "" : act("approve:" + s.id, n ? `${tri()}<span><b>${pl(n, "transition")}</b>to approve</span>` : `${ic("mixes")}<span><b>Review</b>transitions</span>`, "f-lft" + (n ? "" : " f-ok"))}${act("flisten:" + s.id, hp(on) + (on ? "Pause" : "Listen"))}${act("perform:" + s.id, ic("vu") + "Perform", "f-key " + (ready ? "f-pri" : "f-off"), ready ? "" : 'data-hold aria-label="Perform. Transitions to approve first. Hold to open anyway."')}</div>` : ""}</div>`; };
  const stand = s => { const L = standby(s), n = (S.sel || []).length, can = L.filter(canPlace).length; return `<section class="f-sb"><div class="f-sbh"><h3>Standby <span class="f-nf">${L.length || ""}</span></h3>${S.sel ? act("all", n === can ? "None" : "All") + sq("selx", "x", "Cancel") : sq("add:" + s.id, "plus", "Add a song") + act("auto", "Auto arrange", "f-key", can ? "" : "disabled")}</div>${L.map(x => song(s, x, "b")).join("")}${S.sel ? act("place", n ? `Place ${pl(n, "song")} in the set` : "Choose songs", "f-key f-pri", `style="width:100%;margin-top:7px${n ? "" : ";opacity:.4"}" ${n ? "" : "disabled"}`) : ""}</section>`; };
  const nowBar = s => { if (PL.set !== s.id || !PL.now) return ""; const i = Math.max(0, PL.i); return `<div class="f-now"><button data-a="listen:${s.id}" aria-label="Open the player"><b class="f-el">${esc(PL.now.title)}</b><span class="f-nf">Song ${i + 1} of ${s.items.length}</span></button>${act("fstop", ic("stop"), "f-th f-on", 'aria-label="Stop"')}</div>`; };
  V.set = v => {
    const s = TC.show(v.s); if (!s) return `<div class="f-top">${sq("back", "back", "Back")}<h2>Set</h2></div><div class="f-body"><div class="f-none"><h2>This set isn't here any more</h2><p>It may have been deleted on your PC.</p>${act("home", "Home", "f-key f-pri")}</div></div>`;
    landed(s); const k = s.items.length, L = standby(s), pn = X.pcNote(s), wait = L.some(x => x.placing), ty = typeOf(s), t = target(s);
    return bar(s) + (k && !S.sel ? `<div class="f-pull ${S.pull ? "" : "f-up"} ${S.showTab || S.pull ? "" : "f-gone"}"><div class="f-in" data-keep="pull">${S.pull ? L.map(x => song(s, x, "p")).join("") : ""}</div><div class="f-pt">${L.length ? act("pull", `Standby <span class="f-nf">${L.length}</span>${ic("next")}`, "f-tab", "data-tab") : '<div class="f-tab">Standby</div>'}${sq(`add:${s.id}:tab`, "plus", "Add a song to Standby")}</div></div>` : "")
      + `<div class="f-body" data-list data-keep="list">${pn ? `<p class="f-note" role="status">${pn}</p>` : ""}${k || L.length ? stand(s) : ""}${k ? `<div class="f-sh f-dv"><h3>Set</h3>${act("trs", "Transitions<i></i>", "f-swt", `role="switch" aria-checked="${S.tr !== false}"`)}</div><div data-set>${s.items.map((x, i) => (i ? join(s, i) : "") + song(s, x, "s")).join("")}</div>` : wait ? `<div class="f-none"><span class="spin"></span><p>${TC.away() || D.offline ? "Your PC arranges these songs when it's on." : "Your PC is arranging the songs you added."}</p></div>` : L.length ? "" : `<div class="f-none"><h2>Add Your First Songs</h2><p>We arrange them for ${[esc(ty) || "this set", t && t + " min"].filter(Boolean).join(", ")}. You take it from there.</p>${act("add:" + s.id, ic("plus") + "Add songs", "f-key f-pri")}</div>`}</div>${nowBar(s)}`;
  };
  const cur = () => TC.show(S.view.s), glow = L => { S.fresh = L; clearTimeout(glow.t); glow.t = setTimeout(() => { S.fresh = []; }, 2700); };
  // songs your PC was placing are in the set now: they light up for a moment
  let wait = null; const landed = s => { if (!wait || wait.id !== s.id) return; const L = wait.L.filter(r => s.items.some(x => x.ref === r)); if (L.length) { glow(L); wait.L = wait.L.filter(r => !L.includes(r)); if (!wait.L.length) wait = null; } };
  Object.assign(A, {
    auto() { const s = cur(), n = news(s); S.sel = s.standby.filter(x => canPlace(x) && n.includes(x.ref)).map(x => x.occ); }, selx() { S.sel = null; }, ck(o) { S.sel = S.sel.includes(o) ? S.sel.filter(y => y !== o) : S.sel.concat(o); },
    all() { const L = cur().standby.filter(canPlace).map(x => x.occ); S.sel = S.sel.length === L.length ? [] : L; },
    // your PC finds the best place for each (as Added songs did before)
    place() { const s = cur(), O = s.standby.filter(x => S.sel.includes(x.occ)), n = O.length; S.sel = null; if (!n) return; if (!(D.shared || {}).place_added) TC.ops(s.id, [{ op: "plot", standby: true }]); else TC.ops(s.id, [{ op: "place_added", occs: O.map(x => x.occ) }]); wait = { id: s.id, L: O.map(x => x.ref) }; say(TC.away() || D.offline ? `Your PC places ${n === 1 ? "it" : "them"} when it's on` : `Your PC is placing ${pl(n, "song")}`, s.id); },
    pull() { S.pull = !S.pull; },
    flisten(id) { const s = TC.show(id); if (PL.set === id) return A.playset(id); if (!X.queue(s).some(Boolean)) return say(X.wired() ? "None of these songs are in the music this phone can reach." : "Connect your music in Settings to listen."); X.playFrom(id, 0); }, fstop() { X.stop(); },
    perform(id, go) { const s = TC.show(id), n = left(s); if (!go && !X.isOk(s)) return say(n ? `${pl(n, "transition")} to approve first. Hold to open anyway.` : "Add songs first. Hold to open anyway."); nav({ n: "perform", s: id }); },
  });
  V.set.fl = V.home.fl = true;

  /* ---------- adding songs: everything you tap here goes to your PC as one change when you close it ---------- */
  /* AD.in: added, newest first; AD.out: songs of the set you tapped out. A second tap takes the first one back exactly, so the song is where
     it was, with its transitions (Bill, 29 Dec). Kept on the phone while open, so nothing is lost if the phone closes the app */
  let AD = null; const DK = "tc-adding", kept = () => { if (AD) ls.set(DK, { id: AD.id, in: AD.in, out: AD.out }); };
  const same = (x, y) => y.ref === x.ref || (x.track && y.track === x.track), mine = x => { const s = AD.s; return s.items.concat(s.standby).find(y => same(x, y)); };
  const isIn = x => { const y = mine(x); return y ? !AD.out.includes(y.occ) : AD.in.includes(x.ref); }, pic = () => JSON.stringify([[...AD.in].sort(), [...AD.out].sort()]);
  const flip = x => { const y = mine(x), k = y ? "out" : "in", v = y ? y.occ : x.ref; AD[k] = AD[k].includes(v) ? AD[k].filter(z => z !== v) : [v].concat(AD[k]); };
  function commit() {
    const a = AD; if (!a) return 0; AD = null; S.under = null; try { localStorage.removeItem(DK); } catch (e) {} const s = TC.show(a.id); if (!s || !(a.in.length + a.out.length)) return 0;
    const ops = [], gone = a.out.filter(o => s.items.some(x => x.occ === o)); a.out.forEach(o => { if (gone.includes(o)) ops.push({ op: "remove_item", occ: o }); if (gone.includes(o) || s.standby.some(x => x.occ === o)) ops.push({ op: "remove_standby", occ: o }); });
    const add = [...a.in].reverse().map(ref => ({ op: "add_standby", ref, key: TC.key() })), first = !s.items.length && add.length; ops.push(...add);
    if (first) ops.push(s.standby.length && (D.shared || {}).place_added ? { op: "place_added", occs: add.map(o => o.key) } : { op: "plot", standby: true }); else setNew(a.id, a.in.concat(news(s)));
    if (gone.length && !first) TC.move(a.id, ops); else TC.ops(a.id, ops);
    if (first) { glow(a.in); say(TC.away() || D.offline ? "Added. Your PC arranges them when it's on" : `Arranging for ${typeOf(s) || "this set"}`, a.id); } else if (add.length) say(`${pl(add.length, "song")} added to Standby`, a.id); return add.length;
  }
  // what was still open when the phone closed the app
  const recover = () => { const k = ls.get(DK, null); if (!k || !TC.show(k.id)) return; AD = { id: k.id, s: TC.show(k.id), in: k.in || [], out: k.out || [], hist: [] }; const t = S.toast; commit(); S.toast = t; };
  const SRC = s => { const n = MU.kinds().filter(k => MU.S[k].status !== "off" && !(X.only(k) && !X.only(k).files.length)), P0 = X.prior(s), arr = X.arrivals();
    return [P0.length && ["pick:prev", "copy", "Previous Sets", pl(P0.length, "set")], ["songs:pc", "lib", "Music on Your PC", pl(X.library().length, "song")], D.playlists.length && ["pick:pls", "list", "Playlists", pl(D.playlists.length, "playlist")], arr.length && ["songs:arr", "new", "New from Arrivals", pl(arr.length, "song")], ...n.map(k => ["songs:src:" + k, X.cloud(k) ? "cloud" : k, MU.NAMES[k], X.srcAlso(k)])].filter(Boolean); };
  const ttl = t => S.um ? `<h2 class="f-unm" role="status"><span class="f-el">${esc(S.um[0])}</span><small>${S.um[1]}</small></h2>` : `<h2 class="f-el">${t}</h2>`;
  const head = (t, b) => { const n = AD ? AD.hist.length : 0; return `<div class="f-sth ${b ? "f-bk" : ""}">${b ? sq("shback", "back", "Back") : ""}${ttl(t)}${AD && (n || S.sheet[0] === "songs") ? sq("undoadd", "undo", "Undo", n ? "" : "disabled", "f-bare") : ""}${S.sheet[0] === "songs" ? spkBtn() : ""}${sq("close", "x", "Close")}</div>`; };
  const srow = (a, i, t, sub) => act(a, `${i ? ic(i) : ""}<span>${t}<small>${sub}</small></span>${ic("next")}`, "f-src");
  // [song or null, name, file] of one source, as the search leaves them
  function listOf([k, i]) {
    let L; if (k === "prev") L = X.usable(TC.show(i)); else if (k === "pls") L = (D.playlists.find(p => String(p.id) === i) || { tracks: [] }).tracks.filter(t => D.songs[t]).map(X.lib); else if (k === "arr") L = X.arrivals(); else if (k === "pc") L = X.library();
    const q = (S.aq || "").toLowerCase().split(/\s+/).filter(Boolean), hit = t => q.every(w => t.toLowerCase().includes(w)); if (L) return L.filter(x => hit(`${x.title} ${x.artist}`)).map(x => [x, x.title, [x]]);
    const out = [], had = new Set(); if (["on", "reading"].includes(MU.S[i].status)) MU.own(i).files.forEach(f => { const Y = TC.songsOfFile(f); (Y.length ? Y : [null]).forEach(x => { const id = x ? x.ref : f.name; if (had.has(id)) return; had.add(id); if (hit(`${f.name} ${f.folder} ${x ? x.title + " " + x.artist : ""}`)) out.push([x, (x || {}).title || f.name, [x, f]]); }); }); return out;
  }
  const addRow = ([x, f]) => { if (!x) return `<div class="f-song f-adr f-uns">${wl({})}<div><h3 class="f-el">${esc(f.name)}</h3><p class="f-why f-el">Not on your PC yet</p></div></div>`; const no = !isIn(x) && X.unscanned(x), on = isIn(x), r = esc(x.ref);
    return `<div class="f-song f-adr ${PL.one === x.ref && PL.on ? "f-pl" : ""} ${no ? "f-uns" : ""}" data-r="${r}">${wl(x)}<div><h3 class="f-el">${esc(x.title)}</h3>${no ? `<p class="f-why f-el">${no}</p>` : dat(x)}</div>${hear(x)}${act((no ? "noscan:" : "tog:") + x.ref, ic(on ? "ok" : "plus"), "f-th f-tgl " + (no ? "f-no" : ""), `aria-pressed="${on}" aria-label="${on ? "Take out" : "Add"} ${esc(x.title)}"`)}${jump(x)}</div>`; };
  const need = id => { if (!AD || AD.id !== id) { commit(); AD = { id, s: TC.show(id), in: [], out: [], hist: [] }; } else if (!AD.hist.length && !AD.in.length) AD.s = TC.show(id) || AD.s; };
  H.add = () => { const s = cur(); if (!s) return ""; need(s.id); return head("Add Songs From") + `<div class="f-in" data-keep="add">${SRC(s).map(([a, i, t, n]) => srow("sh:" + a, i, t, n)).join("")}</div>`; };
  H.pick = k => { const s = cur(); if (!s) return ""; need(s.id); return head(k === "prev" ? "Previous Sets" : "Playlists", 1) + `<div class="f-in" data-keep="pick${k}">${k === "prev" ? X.prior(s).map(f => srow("sh:songs:prev:" + f.id, "", X.sn(f), info(f))).join("") : D.playlists.map(p => srow("sh:songs:pls:" + p.id, "", esc(p.name), pl((p.tracks || []).length, "song"))).join("")}</div>`; };
  H.songs = (...k) => { const s = cur(); if (!s) return ""; need(s.id); const src = k[0] === "src", m = src && MU.S[k[1]], ask = src && (m.status === "off" || m.status === "ask" || m.status === "gone" || (m.status === "on" && !m.n)), t = k[0] === "prev" ? X.sn(TC.show(k[1])) : k[0] === "pls" ? esc((D.playlists.find(p => String(p.id) === k[1]) || {}).name) : src ? MU.NAMES[k[1]] : k[0] === "arr" ? "New from Arrivals" : "Music on Your PC";
    if (ask) return head(t, 1) + `<div class="f-in">${m.error ? `<p class="f-note">${esc(m.error)}</p>` : ""}${X.srcAsk(k[1])}</div>`;
    const L = listOf(k), R = X.byFit(s, L), can = L.filter(([x]) => x && !isIn(x) && !X.unscanned(x)).length, none = L.some(([x]) => x && TC.fileOf(x)), a = R.L.slice(0, Math.min(R.n, 100)), b = R.L.slice(R.n, Math.max(R.n, 100)), more = R.L.length - a.length - b.length;
    return head(t, 1) + `<div class="f-in f-adq">${field("aq", S.aq || "", "Title or artist")}${act("addall", "Add all", "f-key", can ? "" : "disabled")}</div><div class="f-in" data-keep="${esc(k.join())}" style="flex:1">${src && m.status === "reading" ? `<p class="f-note"><span class="spin"></span> Reading your folder, ${pl(m.n, "song")} so far</p>` : none || !L.length ? "" : X.reading() ? '<p class="f-note">Still looking through your music</p>' : `<div class="f-note">To listen here, connect your music.<br>${act("go:settings", "Connect your music", "f-key", 'style="margin-top:8px"')}</div>`}${a.length ? `<h3 class="f-gh">Best Fit for This Set</h3><p class="f-nf">By BPM and energy</p>${a.map(addRow).join("")}` : ""}${a.length && b.length ? '<h3 class="f-gh">Other Songs, A to Z</h3>' : ""}${b.map(addRow).join("")}${L.length ? "" : '<p class="f-none">No songs found.</p>'}${more > 0 ? `<p class="f-nf f-more1">Showing ${a.length + b.length} of ${R.L.length}. Search to see the rest.</p>` : ""}</div>`; };
  H.add.fl = H.pick.fl = H.songs.fl = H.needs.fl = true; H.songs.full = 1; H.needs.down = 1;
  Object.assign(A, {
    add(id) { S.pull = false; S.sel = null; S.um = null; S.fits = null; commit(); need(id); S.sheet = ["add"]; },
    sh(...a) { S.aq = ""; S.um = null; S.sheet = a; }, shback() { const [a, k, i] = S.sheet; if (PL.one) X.stop(); S.um = null; S.sheet = a === "songs" && (k === "prev" || k === "pls") ? ["pick", k] : ["add"]; },
    tog(...r) { const x = TC.songOf(r.join(":")), was = pic(), snap = JSON.stringify([AD.in, AD.out]), out = isIn(x); S.um = null; flip(x); const h = AD.hist.at(-1); if (h && h.pic === pic()) AD.hist.pop(); else AD.hist.push({ pic: was, snap, n: x.title, out }); kept(); },
    addall() { const was = pic(), snap = JSON.stringify([AD.in, AD.out]), L = listOf(S.sheet.slice(1)).map(e => e[0]).filter(x => x && !isIn(x) && !X.unscanned(x)); S.um = null; [...L].reverse().forEach(x => { if (!isIn(x)) flip(x); }); if (L.length) AD.hist.push({ pic: was, snap, n: pl(L.length, "song"), out: false }); kept(); },
    undoadd() { const h = AD && AD.hist.pop(); if (!h) return; [AD.in, AD.out] = JSON.parse(h.snap); kept(); S.um = [h.n, h.out ? "Put back" : "Taken out"]; clearTimeout(S.umt); S.umt = setTimeout(() => { S.um = null; if (S.sheet) draw(); }, 4000); },
  });

  /* ---------- a new set ---------- */
  const LEN = [30, 45, 60, 90, 120];
  H.newset = () => { const w = S.nw; if (!w) return ""; const T = TC.types(), t = T.find(x => x.id === w.tp) || {}, on = (a, l, k) => act(a, l, "f-key " + (k ? "f-on" : ""), `aria-pressed="${!!k}"`);
    return `<div class="f-sth"><h2>New Set</h2>${sq("close", "x", "Close")}</div><div class="f-in" data-keep="newset"><label class="f-fl" style="margin-top:0">Name<input type="text" data-i="name" maxlength="80" enterkeyhint="done" autocomplete="off" value="${esc(w.name)}" style="margin-top:7px;font-weight:400"></label><p class="f-err" role="alert">${esc(w.err || "")}</p>${T.length ? `<span class="f-fl" style="margin-top:4px">Type of set</span><div class="f-g3">${T.map(x => on("tpl:" + x.id, esc(x.name), w.tp === x.id)).join("")}</div>` : ""}<span class="f-fl">Longest it can be, in minutes</span><div class="f-g3 f-g5">${LEN.map(m => on("goal:" + m, m, !w.cu && w.goal === m)).join("")}</div>${w.cu ? `<div class="f-len">${sq("cust:-5", "minus", "5 minutes shorter")}<b role="status">${w.goal} min</b>${sq("cust:5", "plus", "5 minutes longer")}</div>` : ""}
<div class="f-lines">${w.cu ? "" : srow("cust", "clock", "Another length", "In steps of 5 minutes")}${t.knots ? srow("tedit", "edit", `Edit ${esc(t.name)}`, "The BPM line of this type of set") : ""}${TC.list().some(s => s.items.length) ? srow("dup", "copy", "Copy a set", "Its songs and transitions come along") : ""}</div></div><div class="f-foot">${act("create", "Create set", "f-key f-pri")}</div>`; };
  H.newset.fl = true;
  A.new = () => { const goal = ls.get("tc-goal", 60), T = TC.types(), def = (D.shared || {}).default_template || null; let tp = ls.get("tc-type", null) || def; if (!T.some(t => t.id === tp)) tp = def; S.nw = { name: X.free(X.today() + " Set"), goal, cu: LEN.includes(goal) ? 0 : 1, tp, sw: {}, rp: {}, k: "blank", err: "" }; S.sheet = ["newset"]; };

  /* ---------- Perform, for now what the phone checks before a set (Bill designs the player's screen himself) ---------- */
  V.perform = v => { const s = TC.show(v.s); if (!s) return V.set(v); return `<div class="f-top">${sq("back", "back", "Back")}<h2>Perform</h2></div><div class="f-old body">${X.performBody(s)}</div>`; }; V.perform.fl = true;

  /* ---------- holding a song, or an approved transition ---------- */
  let dr = null, md = null, hold = null, quiet = 0;
  const root = () => $(".fl"), hit = (e, x, y, m = 0) => { if (!e || e.hidden) return false; const r = e.getBoundingClientRect(); return x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m; }, buzz = () => { try { navigator.vibrate && navigator.vibrate(15); } catch (e) {} };
  const mk = (c, h) => { const e = document.createElement("div"); e.className = c; e.innerHTML = h || ""; return e; };
  // the pull-down tab shows once Standby itself is out of view
  const sbOut = () => { const z = $(".f-sb"), l = $("[data-list]"); return !z || z.getBoundingClientRect().bottom < l.getBoundingClientRect().top + 30; };
  const tabs = () => { const p = $(".f-pull"), b = $(".f-bar"); if (!p) return; p.style.top = b.offsetHeight + "px"; S.showTab = sbOut(); p.classList.toggle("f-gone", (!S.showTab && !S.pull) || !!dr); };
  const clearToast = () => { S.toast = null; const e = $(".f-toast"); if (e) e.remove(); };
  function lift(row, e) {
    const p = root(), r = row.getBoundingClientRect(), g = row.cloneNode(true); g.classList.add("f-ghost"); g.style.height = r.height + "px"; p.append(g); dr = { x: row.dataset.x, w: row.dataset.w, g, id: e.pointerId, dy: e.clientY - r.top, cx: e.clientX, cy: e.clientY, row, at: null, hot: null }; row.classList.add("f-lift"); clearToast();
    dr.st = mk("f-spot f-s", "Standby"); dr.st.style.top = $(".f-bar").offsetHeight + 10 + "px"; dr.rm = mk("f-spot f-r", ic("trash") + "Remove"); dr.ln = mk("f-ins"); p.append(dr.st, dr.rm); const pu = $(".f-pull"); if (pu) pu.classList.add("f-gone"); buzz(); dmove(); requestAnimationFrame(tick);
  }
  function dmove() {
    const p = root().getBoundingClientRect(), L = $("[data-list]").getBoundingClientRect(), z = $(".f-sb"); dr.g.style.top = dr.cy - dr.dy - p.top + "px"; dr.st.hidden = dr.w !== "s" || !sbOut();
    const s = hit(dr.st, dr.cx, dr.cy, 8), r = hit(dr.rm, dr.cx, dr.cy, 6), b = !s && !r && z && dr.cy >= L.top && hit(z, dr.cx, dr.cy); dr.hot = s || b ? "sb" : r ? "rm" : null; dr.g.classList.toggle("f-over", s || r); dr.st.classList.toggle("f-hot", s); dr.rm.classList.toggle("f-hot", r); if (z) z.classList.toggle("f-hot", !!b && dr.w === "s");
    if (dr.hot) { dr.ln.remove(); dr.at = null; return; } const rows = [...app.querySelectorAll("[data-w=s]")].filter(e => !e.classList.contains("f-ghost")); if (!rows.length) return; let i = rows.findIndex(e => { const q = e.getBoundingClientRect(); return dr.cy < q.top + q.height / 2; }); if (i < 0) i = rows.length; if (i === dr.at) return; dr.at = i; if (i < rows.length) rows[i].before(dr.ln); else rows.at(-1).after(dr.ln);
  }
  function tick() { if (!dr) return; const l = $("[data-list]"), L = l.getBoundingClientRect(); if (!dr.hot && dr.moved) { const u = L.top + 60 - dr.cy, d = dr.cy - (L.bottom - 60), v = u > 0 ? -Math.min(10, u / 5) : d > 0 ? Math.min(10, d / 5) : 0; if (v) { l.scrollTop += v; dmove(); } } requestAnimationFrame(tick); }
  function drop(ok) {
    const d = dr, s = cur(); dr = null; quiet = Date.now() + 80; S.pull = false; const inSet = s && s.items.findIndex(x => x.occ === d.x), x = s && (s.items[inSet] || s.standby.find(y => y.occ === d.x));
    if (ok && d.moved && x) {
      if (d.hot === "rm") { if (inSet >= 0) TC.move(s.id, [{ op: "remove_item", occ: d.x }, { op: "remove_standby", occ: d.x }]); else TC.ops(s.id, [{ op: "remove_standby", occ: d.x }]); say(`${x.title} removed`, s.id); }
      else if (d.hot === "sb") { if (inSet >= 0) { TC.move(s.id, [{ op: "remove_item", occ: d.x }]); say(`${x.title} in Standby`, s.id); } }
      else if (inSet < 0 && x.placing) say("Your PC is placing it");
      else if (d.at != null) { const i = inSet >= 0 && inSet < d.at ? d.at - 1 : d.at; if (inSet !== i) { TC.move(s.id, [{ op: inSet >= 0 ? "move_item" : "insert_item", occ: d.x, index: i }]); glow([x.ref]); if (inSet < 0) say("Song placed", s.id); } }
    }
    draw();
  }
  function mlift(row, e) { const p = root(), pr = p.getBoundingClientRect(), r = row.getBoundingClientRect(), g = row.cloneNode(true), rm = mk("f-spot f-r", ic("trash") + "Remove"); g.classList.add("f-ghost"); g.style.cssText = `left:${r.left - pr.left}px;width:${r.width}px;height:${r.height}px`; p.append(g, rm); md = { id: e.pointerId, i: +row.closest("[data-mg]").dataset.mg, j: +row.dataset.m, row, g, rm, ln: mk("f-ins"), dy: e.clientY - r.top, cx: e.clientX, cy: e.clientY }; row.classList.add("f-lift"); clearToast(); buzz(); mmove(); }
  function mmove() { const p = root().getBoundingClientRect(), d = md; d.g.style.top = d.cy - d.dy - p.top + "px"; d.hot = hit(d.rm, d.cx, d.cy, 6); d.g.classList.toggle("f-over", d.hot); d.rm.classList.toggle("f-hot", d.hot); if (d.hot) { d.ln.remove(); d.at = null; return; } const rows = [...d.row.closest("[data-mg]").querySelectorAll(".f-mr")]; let i = rows.findIndex(e => { const q = e.getBoundingClientRect(); return d.cy < q.top + q.height / 2; }); if (i < 0) i = rows.length; if (i === d.at) return; d.at = i; if (i === d.j || i === d.j + 1) d.ln.remove(); else if (i < rows.length) rows[i].before(d.ln); else rows.at(-1).after(d.ln); }
  // up or down changes the order, the top one plays in the set; the round spot takes it out of this set only
  function mdrop(ok) {
    const d = md, s = cur(); md = null; quiet = Date.now() + 80; const j = s && s.joins[d.i - 1], L = j && ways(s, j), o = L && L[d.j];
    if (ok && d.moved && o) { const [a, b] = X.ends(s, j).map(x => x.track), was = spotOf(s.id, a, b), put = (N, x) => setSpot(s.id, a, b, { o: N.map(y => y.id), x }), plays = N => { if (N[0] && N[0].id !== j.mix_id) { TC.ops(s.id, [{ op: "select_mix", join: j.key, mix_id: N[0].id }]); return 1; } return 0; };
      if (d.hot) { if (PL.one === o.id) X.stop(); const N = L.filter(y => y !== o); put(N, was.x.filter(y => y !== o.id).concat(o.id)); let sent = plays(N); if (!N.length) { TC.ops(s.id, [{ op: "clear_mix", join: j.key }]); sent = 1; S.mx = null; } S.sbk = { id: s.id, a, b, v: was, ops: sent }; say(`${wayName(o).replace(/<\/?u>/g, "").replace(/&#(\d+);/g, (m, c) => String.fromCharCode(c))} removed`, "", "unspot"); }
      else if (d.at != null) { const to = d.at > d.j ? d.at - 1 : d.at; if (to !== d.j) { const N = L.slice(); N.splice(to, 0, N.splice(d.j, 1)[0]); put(N, was.x); plays(N); } } }
    draw();
  }
  const grab = e => { try { app.setPointerCapture(e.pointerId); } catch (x) {} };
  app.addEventListener("pointerdown", e => {
    if (dr || md || e.button) return; const row = e.target.closest(".f-song[data-w]"), t = e.target.closest("[data-tab]"), pf = e.target.closest("[data-hold]"), mr = e.target.closest(".f-mr"), later = f => { hold = { id: e.pointerId, x: e.clientX, y: e.clientY, t: setTimeout(() => { hold = null; grab(e); f(); }, 380) }; };
    if (t) { hold = { tab: 1, y: e.clientY, id: e.pointerId }; return; }
    if (pf) { hold = { id: e.pointerId, x: e.clientX, y: e.clientY, t: setTimeout(() => { hold = null; quiet = Infinity; S.toast = null; A.perform(pf.dataset.a.split(":")[1], 1); draw(); }, 650) }; return; }
    if (mr) { if (e.target.closest(".f-th")) return; if (e.target.closest("[data-grip]")) { e.preventDefault(); grab(e); return mlift(mr, e); } return later(() => mr.isConnected && mlift(mr, e)); }
    if (!row || S.sel) return; if (e.target.closest("[data-grip]")) { e.preventDefault(); grab(e); return lift(row, e); } if (e.target.closest("button:not(.f-wl),[data-jump]")) return; later(() => row.isConnected && lift(row, e));
  });
  addEventListener("pointermove", e => {
    if (hold && hold.id === e.pointerId) { if (hold.tab) { if (Math.abs(e.clientY - hold.y) > 18) { const o = e.clientY > hold.y; hold = null; quiet = Date.now() + 400; if (!!S.pull !== o) { S.pull = o; draw(); } } return; } if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 9) { clearTimeout(hold.t); hold = null; } }
    if (dr && dr.id === e.pointerId) { dr.cx = e.clientX; dr.cy = e.clientY; dr.moved = 1; dmove(); } if (md && md.id === e.pointerId) { md.cx = e.clientX; md.cy = e.clientY; md.moved = 1; mmove(); }
  });
  for (const [n, ok] of [["pointerup", true], ["pointercancel", false]]) addEventListener(n, e => { if (quiet === Infinity) quiet = Date.now() + 80; if (hold) { clearTimeout(hold.t); hold = null; } if (dr && dr.id === e.pointerId) drop(ok); if (md && md.id === e.pointerId) mdrop(ok); });
  app.addEventListener("touchmove", e => { if (dr || md) e.preventDefault(); }, { passive: false });
  app.addEventListener("contextmenu", e => { if (e.target.closest(".f-song,.f-mr,[data-hold]")) e.preventDefault(); });
  const edge = () => { const q = $(".f-qk"); if (q) q.parentNode.classList.toggle("f-more", q.scrollHeight - q.clientHeight - q.scrollTop > 4); };
  // The names of the charts keep one size at every text size of the phone, like the name on top. One too long for its button gets smaller, down
  // to about 12 px; after that comes its short name, "Melodic House"
  const fitCharts = () => { const q = $(".f-qk"), b = q && q.querySelector("b"); if (!b) return; q.style.setProperty("--z", 1); const z = parseFloat(getComputedStyle(b).fontSize) / 15; if (z > 0) q.style.setProperty("--z", z);
    const g = document.createRange(), room = e => { e.style.removeProperty("--i"); g.selectNodeContents(e); return e.clientWidth / g.getBoundingClientRect().width; };
    for (const e of q.querySelectorAll("span")) { let r = room(e); if (r < .9) { e.textContent = short(e.textContent); r = room(e); } if (r < 1) e.style.setProperty("--i", Math.max(.9, Math.floor(r * 100) / 100)); } };
  // Charts and sets share the page (Bill, 30 Dec 2026): both long = half each, and each scrolls in its own place; one short = the other gets the
  // room it leaves. The last row of charts is cut in half, so you see there is more. Searching sets keeps the share it had
  let chMax = "none", setsH = 0;
  const share = () => { const h = $(".f-home"), q = $(".f-qk"), l = $(".f-sl"); if (!h || !q || !l) return; const T = h.children, s = getComputedStyle(h), px = parseFloat, H = h.clientHeight - px(s.paddingTop) - px(s.paddingBottom) - px(s.rowGap), top = q.scrollTop;
    const e = l.lastElementChild; q.style.maxHeight = "0"; if (S.sq == null || !setsH) setsH = T[1].offsetHeight - l.offsetHeight + (e ? e.getBoundingClientRect().bottom - l.getBoundingClientRect().top + l.scrollTop : 0) + 10; q.style.maxHeight = "none"; const all = q.offsetHeight;
    const max = Math.max(H / 2, H - setsH) - (T[0].offsetHeight - all); chMax = "none"; if (all > max + 1) { const c = q.children, row = c.length > 2 ? c[2].offsetTop - c[0].offsetTop : 34; chMax = Math.max(1.5, Math.floor(max / row - .5) + .5) * row + "px"; }
    q.style.maxHeight = chMax; q.scrollTop = top; if (S.ar && S.ar.total) ls.set("tc-chh", q.offsetHeight); };
  app.addEventListener("scroll", e => { const m = e.target; if (!m.matches) return; if (m.matches("[data-list]")) tabs(); if (m.matches(".f-qk")) edge(); }, true);
  app.addEventListener("click", e => { if (S.sheet && S.sheet[0] === "needs" && !e.target.closest(".f-dwn,[data-a]")) { A.close(); draw(); } });
  // The version stands beside the name at one size too: Android enlarges every text size by itself, so what it adds is taken off again (flow.css)
  const ver = () => { const e = $(".f-ver"); if (!e) return; e.style.setProperty("--z", 1); const z = parseFloat(getComputedStyle(e).fontSize) / 13; if (z > 0) e.style.setProperty("--z", z); };
  const fit = () => { ver(); fitCharts(); share(); edge(); };
  if (document.fonts) document.fonts.addEventListener("loadingdone", fit);
  addEventListener("resize", () => { tabs(); fit(); });
  addEventListener("keydown", e => { if (e.key !== "Escape") return; if (S.sheet) A.close(); else if (S.view.n === "home" && S.sq != null) A.unfind(); else return; draw(); });

  return {
    ic, act, sq, field, kb, hp, ear, mdy, slide, jump, rowOf, esc, EASE,
    busy: () => !!(dr || md), quiet: () => Date.now() < quiet, hush() { quiet = Date.now() + 400; clearTimeout((hold || {}).t); hold = null; }, wv, after() { tabs(); fit(); if (!SPK) return; if ((S.sheet || [])[0] === "spk" && !spkLook) { spkLook = true; SPK.find(); } spkShut(); }, spk: spkBtn, commit, recover, nAlerts,
    // the phone's Back inside the panels for adding songs: one panel back, as their own arrow. True when it did that
    up() { if (!S.sheet || !["songs", "pick"].includes(S.sheet[0])) return false; A.shback(); return true; },
    forget(id) { setNew(id, []); delete SPOT[id]; ls.set("tc-spot", SPOT); },
  };
};
