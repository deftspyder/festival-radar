/* Reviewed music (Bill, 26 Dec 2026): every song you said Want to, in one list, grouped by the chart it came from or by
   the day you picked it. One "Send to" choice sets where every Send button goes: Mornye (through your linked Tower
   Control PC), a CSV file or a text file. Sent and used in a set are two separate things, both kept per song.
   index.html shows it at #reviewed: RM.html() draws it, RM.click() handles its buttons. */
(function () {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, TICK = svg("M4 12.5l5 5L20 6.5"), DOWN = svg("M6 9l6 6 6-6");
  const pl = n => n + (n === 1 ? " song" : " songs"), base = s => String(s || "").replace(/-hype$/, "");
  const WAYS = { csv: ["CSV", "CSV file"], text: ["Text", "Text file"], mornye: ["Mornye", "Mornye"] };
  // Camelot wheel colors, 1 to 12: A (inner ring) then B (outer ring)
  const KEY = "56f1da01edca 7df2aa3cee81 aef58986f24f e8daa1dfca73 febfa7ffa07c fdafb7ff8894 fdaaccff81b4 f2abe4ee82d9 ddb4fdce8fff becdfd9fb6ff 8ee4f956d9f9 55f0f000ebeb".split(" ");
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  let by = "chart", busy = false, ack = null, ackTimer = null;      // ack: the button that says Sent for a moment

  const pcOk = () => !!(AR.st.pc && AR.st.pc.pc_at && AR.st.pc.mode !== "csv");      // a linked PC that sends to Mornye
  const dest = () => { const d = ls.get("rm-dest"); return d === "csv" || d === "text" ? d : pcOk() ? "mornye" : "csv"; };
  // Mornye has it once you pressed Send or the PC passed it on. One that failed, or that
  // Mornye wasn't there to take ("held"), can be sent again.
  function mornye(r) {
    const asked = Date.parse((r.sent || {}).mornye) || 0, k = r.pc_status;
    if (k && !["waiting", "held", "failed", "cancelled"].includes(k)) return true;
    return asked > 0 && !(["held", "failed", "cancelled"].includes(k) && Date.parse(r.pc_status_at) >= asked);
  }
  const has = (r, way) => way === "mornye" ? mornye(r) : !!(r.sent || {})[way];
  const left = (l, way) => l.filter(r => way === "mornye" ? !mornye(r) && !r.acquired_at : true);         // a file can be made again
  const open = way => AR.wanted().filter(r => !r.acquired_at && (way === "mornye" ? !mornye(r) : !Object.keys(WAYS).some(w => has(r, w))));

  function groups() {
    const m = new Map(), rows = AR.wanted().sort((a, b) => String(b.decided_at).localeCompare(String(a.decided_at)));
    for (const r of rows) {
      const d = new Date(r.decided_at), k = by === "chart" ? base(r.chart) : new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      if (!m.has(k)) m.set(k, { id: String(k), name: by === "chart" ? (k ? AR.chartName(k) : "Other") : `${d.getMonth() + 1}/${d.getDate()}/${String(d.getFullYear()).slice(2)}`, l: [] });
      m.get(k).l.push(r);
    }
    const at = k => { const i = AR.st.charts.findIndex(c => c.slug === k); return i < 0 ? 1e6 : i; };
    return by === "chart" ? [...m.values()].sort((a, b) => at(a.id) - at(b.id)) : [...m.values()];
  }
  // In a set or not, as the PC reports it (ar_pc.used). Without a report nothing is claimed.
  function tag(r) {
    const u = (AR.st.pc || {}).used; if (!u || !u._at) return "";
    const x = u[r.track_id] || {}, say = (w, l) => `${w} ${l.length === 1 ? l[0].replace(/^\d{4}-\d\d-\d\d +(?=\S)/, "") : l.length + " sets"}`;
    return (x.in || []).length ? `<em>${esc(say("In", x.in))}</em>` : (x.was || []).length ? `<em>${esc(say("Was in", x.was))}</em>` : `<em class="new">Not used</em>`;
  }
  const energy = r => (((AR.st.pc || {}).used || {})[r.track_id] || {}).e;
  function song(r, withE) {
    const k = /^(1[0-2]|[1-9])([AB])$/.exec(r.camelot || ""), col = k && KEY[k[1] - 1].substr(k[2] === "B" ? 6 : 0, 6), e = energy(r);
    return `<li data-id="${r.track_id}"><div><b>${esc(r.title)}${r.mix ? ` (${esc(r.mix)})` : ""}</b>${tag(r)}</div><div><span>${esc(r.artists)}</span>
      <i class="bpm">${r.bpm ? Math.round(r.bpm) + " BPM" : ""}</i><i class="key"${col ? ` style="background:#${col}"` : ""}>${col ? k[0] : ""}</i>${withE ? `<i class="en">${e ? "Energy " + e : ""}</i>` : ""}
      <i class="age">${r.age === "" ? "" : `${r.age} ${r.age === 1 ? "day" : "days"} old`}</i></div></li>`;
  }
  const marks = (l, d) => Object.keys(WAYS).map(w => [w, l.filter(r => has(r, w)).length]).filter(x => x[1]).sort((a, b) => (b[0] === d) - (a[0] === d))
    .map(([w, n]) => `<span>${TICK}${WAYS[w][0]}${n === l.length ? "" : ` ${n}/${l.length}`}</span>`).join("");
  const go = (id, text, label) => ack === id ? `<button type="button" class="go2 ok" data-rm="send" data-g="${esc(id)}">${TICK}Sent</button>`
    : `<button type="button" class="go2" data-rm="send" data-g="${esc(id)}" aria-label="${esc(label)}">${text}</button>`;

  function html() {
    const d = dest(), all = AR.wanted();
    if (!all.length) return `<div class="empty">Songs you Want in Audition show up here.</div>`;
    const n = open(d).length, withE = all.some(energy), auto = d === "mornye";
    return `<section class="rm"><div class="rmtop${auto && n ? " need" : ""}"><button type="button" class="to" data-rm="to" aria-haspopup="dialog"><span>Send to <b>${WAYS[d][1]}</b></span>${DOWN}</button>
      ${auto ? `<button type="button" class="au" data-rm="auto" role="switch" aria-checked="${AR.autoOn()}" aria-label="Automatic: send each song as you save it">Automatic<i></i></button>` : ""}
      ${go("all", `Send ${n}`, `Send ${pl(n)} to ${WAYS[d][1]}`)}</div>
      <div class="by" role="group" aria-label="Group songs by"><button type="button" data-rm="by" data-by="date" aria-pressed="${by === "date"}">By date</button><button type="button" data-rm="by" data-by="chart" aria-pressed="${by === "chart"}">By chart</button></div>
      ${groups().map(g => { const t = auto ? "Send " + left(g.l, d).length : "Send"; return `<div class="day"><h2>${esc(g.name)}</h2><p><span>${pl(g.l.length)}</span>${marks(g.l, d)}</p>${go(g.id, t, `${t}, ${g.name}`)}</div><ul>${g.l.map(r => song(r, withE)).join("")}</ul>`; }).join("")}</section>`;
  }

  function sheet(redraw) {
    const d = dest(), s = document.createElement("div"), was = document.activeElement; s.className = "rmsheet"; s.setAttribute("role", "dialog"); s.setAttribute("aria-modal", "true"); s.setAttribute("aria-labelledby", "rmst");
    const why = !pcOk() ? (AR.st.pc && AR.st.pc.mode === "csv" ? "Your PC is set to save CSV files" : "Needs Tower Control on your PC") : "";
    const b = (k, t, note) => `<button type="button" data-to="${k}" aria-pressed="${k === d}"${note ? " disabled" : ""}>${t}${note ? `<small>${note}</small>` : ""}${k === d ? TICK : ""}</button>`;
    s.innerHTML = `<div><h2 id="rmst">Send songs to</h2>${b("csv", "CSV file")}${b("text", "Text file")}${b("mornye", "Mornye", why)}${b("beatport", "Beatport", "Not ready yet")}<button type="button" class="x">Cancel</button></div>`;
    const close = () => { s.remove(); document.removeEventListener("keydown", key); const t = document.querySelector('[data-rm="to"]') || was; if (t) t.focus({ preventScroll: true }); };
    const key = e => { if (e.key === "Escape") close(); if (e.key === "Tab") { const L = [...s.querySelectorAll("button:not(:disabled)")], i = L.indexOf(document.activeElement); e.preventDefault(); L[(i + (e.shiftKey ? -1 : 1) + L.length) % L.length].focus(); } };
    s.addEventListener("click", e => { const x = e.target.closest("button"); if (x && x.dataset.to) { ls.set("rm-dest", x.dataset.to); redraw(); } if (x || e.target === s) close(); });
    document.addEventListener("keydown", key); document.body.appendChild(s); s.querySelector("[aria-pressed=true]").focus();
  }

  async function send(id, redraw, toast) {
    const d = dest(), g = id === "all" ? null : groups().find(x => x.id === id), l = g ? left(g.l, d) : open(d);
    if (!l.length) return toast("Nothing left to send");
    await AR.markSent(l.map(r => r.track_id), d);                         // first the record, so a lost connection never says Sent
    if (d === "csv") AR.csv(l, "reviewed");
    else if (d === "text") AR.save(l.map(r => `${r.artists || ""} - ${r.title}${r.mix ? ` (${r.mix})` : ""}`).join("\r\n") + "\r\n", "text/plain", `arrivals-reviewed-${new Date().toISOString().slice(0, 10)}.txt`);
    toast(d === "mornye" ? `${pl(l.length)} sent to Mornye` : `${WAYS[d][1]} made, ${pl(l.length)}`);
    ack = id; clearTimeout(ackTimer); ackTimer = setTimeout(() => { ack = null; redraw(); }, 1500);
  }
  async function click(b, redraw, toast) {
    const a = b.dataset.rm;
    if (a === "to") return sheet(redraw);
    if (a === "by") { by = b.dataset.by; redraw(); return; }
    if (busy) return;                                                       // one press at a time: nothing goes twice
    busy = true;
    try {
      if (a === "auto") { const on = !AR.autoOn(); await AR.pcAsk({ want_auto: on }); toast(on ? "Automatic on: every saved song goes to Mornye." : "Automatic off: songs go when you press Send."); }
      else await send(b.dataset.g, redraw, toast);
    } catch (e) { toast(e.message || "Couldn't send. Check your connection."); }
    busy = false; redraw();
  }
  window.RM = { html, click };
})();
