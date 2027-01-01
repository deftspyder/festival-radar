/* Wanted (every song you ever picked from the charts, and exporting them) and Edit Charts (Bill, 29 Dec 2026, from the set flow
   mockup). The songs, charts and exports are the same records Arrivals uses (../arrivals/data.js). Looks: flow.css. */
window.TCWanted = function (X, FL) {
  "use strict";
  const { app, S, V, A, PL, P, ic, esc, pl, say, draw } = X, { act, sq, field, hp, kb, mdy, slide, jump } = FL, ls = TC.ls;
  const $ = q => app.querySelector(q), base = s => String(s || "").replace(/-hype$/, ""), calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
  const NAME = { mornye: "Mornye", csv: "CSV", text: "text" }, ready = () => !!(AR.st.gate && AR.st.gate.ok);

  /* ---------- exports ---------- */
  /* An export counts at once on screen and is written down when its Undo is over (5 seconds), or as soon as you leave the page: until then
     nothing went to Mornye. Kept on the phone meanwhile, in case the phone closes the app */
  const OK = "tc-export"; let out = ls.get(OK, null), ot = 0;                   // { way, ids, at }, { auto } or { forget }
  const later = o => { flush(); out = o; ls.set(OK, o); clearTimeout(ot); ot = setTimeout(flush, 5000); };
  async function flush() {
    const o = out; if (!o || !ready()) return; clearTimeout(ot); out = null;
    if (S.toast && S.toast.u === "unexp") S.toast = null;
    try { if ("auto" in o) await AR.pcAsk({ want_auto: o.auto }); else if (o.forget) await AR.setReview(o.forget, "pass", (AR.st.reviews.get(o.forget) || {}).chart); else await AR.markSent(o.ids.filter(i => !(Date.parse(((AR.st.reviews.get(i) || {}).sent || {})[o.way]) >= Date.parse(o.at))), o.way); } catch (e) { say("auto" in o ? e.message || "Couldn't reach your PC's settings." : o.forget ? "Couldn't take it off the list. Check your connection." : o.way === "mornye" ? "Couldn't export to Mornye. Check your connection." : "The file is made, but couldn't be noted here. Check your connection."); }
    // only now: if the phone closed the app meanwhile, the note is still there and it is written the next time (not twice, see above)
    try { if (localStorage.getItem(OK) === JSON.stringify(o)) localStorage.removeItem(OK); } catch (e) {}
    seen();
  }
  const auto = () => out && "auto" in out ? out.auto : AR.autoOn();
  const pcOk = () => !!(AR.st.pc && AR.st.pc.pc_at && AR.st.pc.mode !== "csv");
  // Mornye has it once you exported it or your PC passed it on. One that failed, or that Mornye wasn't there to take, can be exported again
  function mornye(r) {
    const at = Date.parse((r.sent || {}).mornye) || 0, k = r.pc_status;
    if (k && !["waiting", "held", "failed", "cancelled"].includes(k)) return (r.sent || {}).mornye || r.pc_status_at || r.decided_at;
    return at > 0 && !(["held", "failed", "cancelled"].includes(k) && Date.parse(r.pc_status_at) >= at) ? r.sent.mornye : null;
  }
  // where a song went, oldest first: [way, when]
  const sentOf = r => { const L = []; for (const w of ["csv", "text"]) if ((r.sent || {})[w]) L.push([w, r.sent[w]]); const m = mornye(r); if (m) L.push(["mornye", m]); else if (r.acquired_at && !L.length) L.push(["", r.acquired_at]);
    if (out && out.ids && out.ids.includes(r.track_id)) { const i = L.findIndex(q => q[0] === out.way); if (i >= 0) L.splice(i, 1); L.push([out.way, out.at]); } return L.sort((a, b) => Date.parse(a[1]) - Date.parse(b[1])); };
  // on its way: at Mornye, not here yet. It keeps its place in the upper list until it is downloaded (Bill, 29 Dec 2026)
  const flies = r => { const q = r.went[r.went.length - 1]; return !!q && q[0] === "mornye" && !r.acquired_at && r.pc_status !== "completed"; };
  const rows = () => ready() ? AR.wanted().filter(r => !out || out.forget !== r.track_id).map(r => { r.went = sentOf(r); r.up = !r.went.length || flies(r) || failed(r); return r; }).sort((a, b) => String(b.decided_at).localeCompare(String(a.decided_at))) : [];
  const count = () => rows().filter(r => !r.went.length).length, seen = () => { if (S.ar) S.ar.wanted = count(); draw(); };
  const how = q => (q[0] ? "Exported to " + NAME[q[0]] : "You have it") + ", " + mdy(q[1]), low = t => t[0].toLowerCase() + t.slice(1);
  // your PC gave up on it (while it still tries by itself the song says "waiting"), and you haven't exported it any other way since
  const failed = r => r.pc_status === "failed" && !r.went.some(q => Date.parse(q[1]) >= Date.parse(r.pc_status_at));
  const full = r => `${r.title || ""}${r.mix ? ` (${r.mix})` : ""}`;

  /* ---------- the list: two levels, the outer one a line of text, the inner one a thin line with its name in it ---------- */
  const last = r => r.up ? null : r.went[r.went.length - 1], dayOf = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() || 0; };
  const grp = (l, f) => { const m = new Map(); l.forEach(r => { const k = f(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }); return [...m]; };
  // a song stands once, at its newest export; an earlier one is noted on its row
  const byDay = l => grp(l, r => { const q = last(r); return q ? mdy(q[1]) + ", " + low(how(q).split(",")[0]) : mdy(r.decided_at); }).map(([k, m]) => [k, m, Math.max(...m.map(r => dayOf(last(r) ? last(r)[1] : r.decided_at))), Math.max(...m.map(r => Date.parse(last(r) ? last(r)[1] : r.decided_at)))]).sort((a, b) => b[2] - a[2] || b[3] - a[3]);
  const byCh = l => { const at = k => { const i = AR.st.charts.findIndex(c => c.slug === k); return i < 0 ? 1e6 : i; }; return grp(l, r => base(r.chart)).sort((a, b) => at(a[0]) - at(b[0])).map(([k, m]) => [k ? AR.chartName(k) : "Other", m]); };
  const by = () => ls.get("tc-wby", "date"), used = r => (((AR.st.pc || {}).used || {})[r.track_id] || {});
  // in a set or not, as your PC reports it. Without a report nothing is claimed
  function tag(r) { const u = (AR.st.pc || {}).used; if (!u || !u._at) return ""; const x = used(r), t = (w, l) => `<i class="f-stg">${esc(`${w} ${l.length === 1 ? l[0].replace(/^\d{4}-\d\d-\d\d +(?=\S)/, "") : l.length + " sets"}`)}</i>`; return (x.in || []).length ? t("In", x.in) : (x.was || []).length ? t("Was in", x.was) : '<i class="f-stg f-no">Not used</i>'; }
  // the part of the song the preview plays, from the chart's own waveform picture
  const art = r => { const [m, s] = String(r.length || "").split(":").map(Number), L = Number(r.length_ms) / 1000 || (m * 60 + s) || 0, a = r.preview_start_ms / 1000, b = r.preview_end_ms / 1000; if (!r.waveform_url) return ""; const w = L && b > a ? [L / (b - a) * 100, -a / (b - a) * 100] : [100, 0]; return `<img class="f-wv" src="${esc(r.waveform_url)}" alt="" referrerpolicy="no-referrer" style="position:absolute;top:0;height:100%;max-width:none;object-fit:fill;width:${w[0].toFixed(2)}%;left:${w[1].toFixed(2)}%">`; };
  const row = (r, all) => { const ref = "ar:" + r.track_id, on = PL.one === ref && PL.on, k = S.ss, t = esc(r.title), e = used(r).e, bad = failed(r), wt = r.up && !bad && (r.went.length > 0 || r.pc_status === "held" || (r.pc_status === "waiting" && auto())), cg = bad && !k && S.cg === r.track_id;
    const note = all ? (r.went.length ? r.went.map(how) : ["Not exported" + (wt ? ", waiting for Mornye" : "")]) : r.went.slice(0, r.up && !wt ? undefined : -1).filter(q => q[0]).map(q => "Also " + low(how(q)));
    return `<div class="f-song f-sv ${on ? "f-pl" : ""} ${k ? "f-sel" : ""}" data-r="${ref}"><div><p class="f-svl">${wt ? `<span class="f-st" role="img" aria-label="Waiting for Mornye">${ic("clock")}</span>` : ""}<b class="f-el">${t}${r.mix ? ` <span>(${esc(r.mix)})</span>` : ""}</b>${!bad ? tag(r) : k ? '<i class="f-stg f-bad">Couldn\'t get</i>' : act("wcg:" + r.track_id, `Couldn't get${ic("down")}`, "f-stg f-bad", `aria-expanded="${cg}" aria-label="Couldn't get ${t}: retry or forget"`)}</p><p class="f-dat"><span class="f-el">${esc(r.artists)}</span>${r.bpm ? `<span class="f-bp">${Math.round(r.bpm)}<s> BPM</s></span>` : ""}${kb(r.camelot)}${e ? `<span class="f-en">Energy ${e}</span>` : ""}${r.age === "" ? "" : `<span class="f-ag">${pl(r.age, "day")}</span>`}</p>${note.length ? `<p class="f-hw">${note.join("<br>")}</p>` : ""}</div>${FL.ear("whear:" + r.track_id, on, r.preview_url, r.title)}${k ? act("wck:" + r.track_id, `<i>${k.includes(r.track_id) ? ic("ok") : ""}</i>`, "f-ck", `role="checkbox" aria-checked="${k.includes(r.track_id)}" aria-label="${t}"`) : ""}${cg ? `<div class="f-cg"><div><span>Couldn't get it</span>${pcOk() ? act("wretry:" + r.track_id, "Retry", "f-key", `aria-label="Retry ${t}"`) : ""}${act("wforget:" + r.track_id, "Forget", "f-key", `aria-label="Forget ${t}"`)}</div></div>` : ""}${jump({ ref, title: r.title, art: art(r) })}</div>`; };
  const pickAll = (k, l) => { const n = l.map(r => r.track_id), on = n.every(i => S.ss.includes(i)); return act("wgr:" + n.join(), on ? "Clear" : "Select all", "f-sall", `aria-label="${on ? "Clear" : "Select all"}, ${esc(k)}"`); };
  const days = l => (by() === "chart" ? byCh(l) : byDay(l)).map(([k, m]) => `<div class="f-dy"><b>${esc(k)}</b>${S.ss ? pickAll(k, m) : ""}</div>${(by() === "chart" ? byDay(m) : byCh(m)).map(([q, n]) => `<p class="f-chl">${esc(q)}</p>${n.map(r => row(r)).join("")}`).join("")}`).join("");
  const finding = () => !!(S.vq || "").trim(), picked = L => S.ss ? L.filter(r => S.ss.includes(r.track_id)) : L.filter(r => !r.went.length);
  function menu(n) {
    if (!S.mn) return ""; const so = S.mn === "wsort", why = pcOk() ? "" : AR.st.pc && AR.st.pc.mode === "csv" ? "Your PC saves CSV files" : "Needs your PC";
    const l = so ? [["date", "By date"], ["chart", "By chart"]] : [["mornye", "Mornye", why], ["csv", "CSV file"], ["text", "Text file"], ["", "Beatport", "Not ready yet"]];
    return `<button class="f-mbk" data-a="mclose" aria-label="Close" tabindex="-1"></button><div class="f-mnu ${so ? "" : "f-mexp"}" role="group" aria-label="${so ? "Sort" : "Export songs to"}">${l.map(([k, t, no]) => { const b = act((so ? "wby:" : "wexp:") + k, `${t}${no ? `<span class="f-nf">${no}</span>` : ""}${so && k === by() ? ic("ok") : ""}`, "", so ? `aria-pressed="${k === by()}"` : no || !n ? "disabled" : ""); return so || S.ss || k !== "mornye" || no ? b : `<div class="f-mrw ${auto() ? "f-on" : ""}">${b}${act("wauto", "Auto<i></i>", "f-swt", `role="switch" aria-checked="${auto()}" aria-label="Export to Mornye automatically"`)}</div>`; }).join("")}</div>`;
  }
  // Mornye waits for you to verify: your PC stops trying until you have (Bill, 29 Dec 2026). One notice for all the songs it holds up
  // "I've verified" exports those songs again (sent.mornye), which tells the PC to go on; the notice stays away unless the PC reports it anew
  const held = L => L.filter(r => r.pc_status === "verification" && r.up && !(Date.parse((r.sent || {}).mornye) >= Date.parse(r.pc_status_at)));
  const verify = L => { const n = held(L).length; return n && pcOk() ? `<div class="f-vfy" role="status">${ic("tri").replace('"i"', '"i f-al"')}<div><b>Mornye needs you to verify</b><p>On your PC, ${pl(n, "song")} waiting</p></div>${act("wverified", "I've verified", "f-key")}</div>` : ""; };
  V.wanted = () => {
    const L = rows(), n = picked(L).length, f = finding(), un = L.filter(r => r.up), ex = L.filter(r => !r.up); let body;
    if (!ready()) body = `<div class="f-none">${S.ar && !S.ar.off && S.ar.total === 0 ? "<p>Arrivals isn't switched on for this account.</p>" : S.ar && S.ar.off ? "<p>Wanted needs a signal.</p>" : '<span class="spin"></span>'}</div>`;
    else if (!L.length) body = '<div class="f-none"><h2>No Songs Yet</h2><p>Songs you Want while listening to the charts show up here.</p></div>';
    else if (f) { const q = S.vq.toLowerCase().split(/\s+/).filter(Boolean), M = L.filter(r => q.every(w => `${full(r)} ${r.artists}`.toLowerCase().includes(w))); body = `<div class="f-sch"><div class="f-nt"><h3>Results</h3><span class="f-nf">${pl(M.length, "song")}</span></div></div><div class="f-svr">${M.slice(0, 100).map(r => row(r, 1)).join("") || '<p class="f-nos">No song in Wanted with that title or artist</p>'}</div>`; }
    else body = `<div class="f-sch"><div class="f-nt"><h3>On Deck</h3>${un.length && !auto() ? "" : `<span class="f-nf">${[un.length ? "" : "0 songs", auto() ? "automatic" : ""].filter(Boolean).join(", ")}</span>`}</div></div>${days(un)}<i data-sa></i><button class="f-sch f-snt" data-a="tosent"><div class="f-nt"><h3>Exported</h3><span class="f-nf">${pl(ex.length, "song")}</span></div>${ic("down")}</button>${days(ex)}`;
    return `<div class="f-top">${sq(S.ss ? "wsel" : "back", "back", S.ss ? "Stop selecting" : "Back")}<h2>Wanted</h2>${FL.spk()}${act("wex", `Export${n ? ` <span>${n}</span>` : ""}`, "f-key f-exb " + (n ? "f-pri" : ""), `aria-haspopup="true" aria-expanded="${S.mn === "wex"}" aria-label="Export ${pl(n, "song")}"${(S.ss && !n) || !L.length ? " disabled" : ""}${f && !S.ss ? ' style="visibility:hidden"' : ""}`)}</div><div class="f-wfr">${field("vq", S.vq || "", "Title or artist").replace("Title or artist\" auto", "Search Wanted\" auto")}${sq("wsel", "sel", "Select songs", `aria-pressed="${!!S.ss}" ${L.length ? "" : "disabled"}`, "f-sls2 " + (S.ss ? "f-on" : ""))}${f ? sq("vdone", "x", "Clear search") : sq("wsort", "sort", `Sort, now by ${by()}`, `aria-haspopup="true" aria-expanded="${S.mn === "wsort"}" ${L.length ? "" : "disabled"}`)}</div>${f || S.ss ? "" : verify(L)}<div class="f-body f-svb" data-sv data-keep="sv${f ? "q" : ""}">${body}</div>${menu(n)}`;
  };
  V.wanted.fl = true;
  const list = () => $("[data-sv]"), exAt = () => { const b = $(".f-snt"); return b ? $("[data-sa]").offsetTop + parseFloat(getComputedStyle(b).marginTop) : 1e9; };
  // the Exported heading waits at the bottom of the screen until you get there; a tap goes there, or back up
  const exLine = () => { const h = $(".f-snt"); if (!h) return; const on = list().scrollTop >= exAt() - 1; h.classList.toggle("f-ex", on); h.setAttribute("aria-label", on ? "Exported, back up to On Deck" : "Exported, go there"); };
  // a small menu opens right at the button that was tapped (Bill, 29 Dec)
  const putMenu = () => { const m = $(".f-mnu"), b = m && $(`[data-a="${S.mn}"]`); if (!b) return; const a = m.offsetParent.getBoundingClientRect(), q = b.getBoundingClientRect(), h = m.offsetHeight, y = q.bottom - a.top + 4; m.style.left = Math.max(12, q.right - a.left - m.offsetWidth) + "px"; m.style.top = (y + h > a.height - 8 ? q.top - a.top - h - 4 : y) + "px"; };
  app.addEventListener("scroll", e => { if (e.target.matches && e.target.matches("[data-sv]")) exLine(); }, true);
  Object.assign(A, {
    whear(i) { const r = AR.st.tracks.get(+i), ref = "ar:" + i; if (!r || !r.preview_url) { say("There's no preview of this song."); return; } slide(ref, () => { if (PL.one === ref && PL.on) return X.stop(); X.playOne(ref, { key: "p" + i, title: r.title, sub: r.artists || "", url: async () => r.preview_url }); }); return 1; },
    wex() { S.mn = S.mn === "wex" ? null : "wex"; }, wsort() { S.mn = S.mn === "wsort" ? null : "wsort"; }, mclose() { S.mn = null; }, wby(k) { ls.set("tc-wby", k); S.mn = null; },
    // on and off keep the song you were looking at where it was
    wsel() { const l = list(), top = l.getBoundingClientRect().top, e = l.scrollTop > 3 && [...app.querySelectorAll(".f-sv")].find(q => q.getBoundingClientRect().top >= top), ref = e && e.dataset.r, y = e && e.getBoundingClientRect().top; S.ss = S.ss ? null : []; S.mn = null; draw(); const n = ref && FL.rowOf(ref); if (n) list().scrollTop += n.getBoundingClientRect().top - y; exLine(); return 1; },
    wck(i) { i = +i; S.ss = S.ss.includes(i) ? S.ss.filter(y => y !== i) : S.ss.concat(i); }, wgr(l) { l = l.split(",").map(Number); S.ss = l.every(i => S.ss.includes(i)) ? S.ss.filter(i => !l.includes(i)) : [...new Set(S.ss.concat(l))]; },
    vdone() { S.vq = ""; draw(); list().scrollTop = 0; return 1; }, tosent() { list().scrollTo({ top: $(".f-snt").classList.contains("f-ex") ? 0 : exAt(), behavior: calm() ? "auto" : "smooth" }); return 1; },
    wexp(way) {
      const L = picked(rows()); S.mn = null; if (!L.length) return; if (X.noSignal()) return say("Exporting needs a signal."); const ids = L.map(r => r.track_id);
      if (way === "csv") AR.csv(L, "wanted"); else if (way === "text") AR.save(L.map(r => `${r.artists || ""} - ${full(r)}`).join("\r\n") + "\r\n", "text/plain", `arrivals-wanted-${new Date().toISOString().slice(0, 10)}.txt`);
      later({ way, ids, at: new Date().toISOString() }); S.ss = null; if (S.ar) S.ar.wanted = count(); say(`${pl(ids.length, "song")} exported to ${NAME[way]}`, 0, "unexp");
    },
    // a song Mornye couldn't get: Retry and Forget slide out under it (Bill, 29 Dec 2026). Retry is an export of that song again; Forget
    // takes it off Wanted, as if you had passed on it. Both can be undone, no file is touched
    wcg(i) { i = +i; S.cg = S.cg === i ? null : i; draw(); const e = $(".f-cg"); if (e && !calm()) e.animate([{ height: "0px" }, { height: e.offsetHeight + "px" }], FL.EASE); return 1; },
    wretry(i) { const r = rows().find(q => q.track_id === +i); if (!r) return; if (X.noSignal()) return say("Mornye needs a signal."); S.cg = null; later({ way: "mornye", ids: [+i], at: new Date().toISOString() }); if (S.ar) S.ar.wanted = count(); say(`Trying ${r.title} again`, 0, "unexp"); },
    wforget(i) { const r = rows().find(q => q.track_id === +i); if (!r) return; if (X.noSignal()) return say("That needs a signal."); S.cg = null; later({ forget: +i }); if (S.ar) S.ar.wanted = count(); say(`${r.title} is off the list`, 0, "unexp"); },
    async wverified() { const ids = held(rows()).map(r => r.track_id); if (!ids.length) return; if (X.noSignal()) return say("That needs a signal."); flush();
      try { await AR.markSent(ids, "mornye"); say(`Mornye goes on with ${pl(ids.length, "song")}`); } catch (e) { say("Couldn't reach your PC. Check your connection."); } },
    wauto() { const on = !auto(), n = count(); later({ auto: on }); say(on ? n ? `Automatic on, ${pl(n, "song")} ${n === 1 ? "goes" : "go"} to Mornye` : "Automatic on" : "Automatic off", 0, "unexp"); },
    unexp() { clearTimeout(ot); out = null; try { localStorage.removeItem(OK); } catch (e) {} S.toast = S.mn = null; if (S.ar) S.ar.wanted = count(); },
  });

  /* ---------- Edit Charts ---------- */
  const GROUPS = [["All Genres", /^top 100/], ["House", /^(house|deep house|tech house|afro house|organic house|progressive house|melodic house|bass house|funky house|jackin|nu disco|indie dance)/], ["Techno", /techno|minimal|indie tech/], ["Trance and Hard", /trance|hard dance|hardcore/], ["Bass and Breaks", /^electro\b|drum|dubstep|^140|breaks|garage|bass ?\/ ?club|trap/],
    ["Big Room and Pop", /mainstage|dance ?\/ ?pop/], ["Chill and Experimental", /electronica|downtempo|ambient/], ["Global Sounds", /amapiano|brazilian|latin electronic|african|caribbean|^latin$/], ["Open Format", /hip-hop|hip hop|r&b|^pop$|rock|country/], ["Tools", /dj tools|dj edits/]];      // the same as arrivals/index.html
  const group = n => (GROUPS.find(g => g[1].test(String(n || "").trim().toLowerCase())) || ["Other"])[0]; let folAt = null, busy = null;
  V.charts = () => {
    if (!ready()) return `<div class="f-top">${sq("back", "back", "Back")}<h2>Edit Charts</h2></div><div class="f-body"><div class="f-none">${S.ar && S.ar.off ? "<p>Charts need a signal.</p>" : S.ar && S.ar.total === 0 ? "<p>Arrivals isn't switched on for this account.</p>" : '<span class="spin"></span>'}</div></div>`;
    const subs = AR.st.subs, max = AR.st.me.max_charts, no = subs.length >= max, q = (S.cq || "").trim().toLowerCase(), all = AR.st.charts.filter(c => !/-hype$/.test(c.slug) && (!q || c.name.toLowerCase().includes(q))); folAt ||= [...new Set(subs.map(base))];
    const top = q ? [] : folAt, line = c => { const on = subs.includes(c.slug), hs = c.slug + "-hype", h = subs.includes(hs), w = AR.waiting(c.slug) || AR.waiting(hs), b = busy ? "disabled" : "";
      return `<div class="f-chr"><b>${esc(c.name)}${w ? ` <span class="spin" role="img" aria-label="Getting its songs"></span>` : ""}</b>${AR.st.charts.some(x => x.slug === hs) ? act("whype:" + c.slug, "+ Hype", "f-key " + (h ? "f-on" : ""), `aria-pressed="${h}" ${!h && no ? "disabled" : b} aria-label="Hype chart of ${esc(c.name)}"`) : ""}${act("wfol:" + c.slug, on ? ic("ok") + "Following" : "Follow", "f-key f-fl2 " + (on ? "f-on" : ""), `aria-pressed="${on}" ${!on && no ? "disabled" : b} aria-label="${on ? "Following" : "Follow"} ${esc(c.name)}"`)}</div>`; };
    const sec = (t, l) => l.length ? `<h3 class="f-chh">${t}</h3>${l.map(line).join("")}` : "", G = GROUPS.map(g => g[0]).concat("Other");
    return `<div class="f-top">${sq("back", "back", "Back")}<h2>Edit Charts</h2></div><div class="f-body" data-keep="charts"><p class="f-nf" style="margin-bottom:8px">Following ${subs.length} of ${max} (a Hype add-on counts as one)</p>${field("cq", S.cq || "", "Find a genre")}${(sec("Following", all.filter(c => top.includes(c.slug))) + G.map(g => sec(g, all.filter(c => group(c.name) === g && !top.includes(c.slug)))).join("")) || '<p class="f-nos">No genre matches</p>'}</div>`;
  };
  V.charts.fl = true;
  // + Hype is an add-on: it follows the genre too, and goes with it
  async function follow(slugs, on) { if (busy) return; if (X.noSignal()) return say("Charts need a signal."); busy = 1; draw(); try { for (const s of slugs) await AR.follow(s, on); AR.watchNew(() => X.loadArrivals()); } catch (e) { say(e.message || "Couldn't change it. Check your connection."); } busy = null; draw(); }
  const has = s => AR.st.subs.includes(s);
  Object.assign(A, { wfol(s) { if (has(s)) follow([s + "-hype", s].filter(has), false); else follow([s], true); }, whype(s) { const h = s + "-hype"; if (has(h)) follow([h], false); else follow([s, h].filter(x => !has(x)), true); } });

  let on = 0;
  return {
    count, flush,
    after() { if (S.view.n !== "charts") folAt = null; if (S.view.n === "wanted") { exLine(); putMenu(); if (!on && ready()) { on = 1; if (!ot) flush(); AR.watchMine(() => { if (S.ar) S.ar.wanted = count(); if (["home", "wanted"].includes(S.view.n)) draw(); }); } } },
    // the phone's Back closes an open menu first, then the checkboxes. True when it did
    up() { if (S.mn) S.mn = null; else if (S.ss) A.wsel(); else return false; return true; },
    leave() { S.ss = S.mn = S.cg = null; S.vq = S.cq = ""; flush(); },
  };
};
