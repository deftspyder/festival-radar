/* Tower Control on the phone: playing, settings, connecting music and moving between screens (Bill, 24 Dec 2026). The front page, a set
   and adding songs: flow.js. Wanted and Edit Charts: wanted.js. Data, edits and sync: store.js. Listening to new music is arrivals/, rating mixes is
   research-next.html: this page only leads there and back. */
(function () {
  "use strict";
  const { D, ls } = TC, MU = TCMusic, TY = TCTypes, KP = TCKeep, SC = TCScan;
  const SEC = ["#4f9dff", "#36c9b4", "#9bd24a", "#f2c53d", "#ff9440", "#f2647c", "#c46cf0", "#7d84f5"];
  const P = {
    back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", ok: "M5 12.5l4.5 4.5L19 7.5", warn: "M12 5v8M12 18v.2", bad: "M12 12h.01", gd: "M12 12h.01",
    gear: "M12 9a3 3 0 100 6 3 3 0 000-6zM19.4 14a7.6 7.6 0 000-4l2-1.500-2-3.400-2.300 1a7.600 7.600 0 00-3.500-2L13.200 1.500h-2.500l-.4 2.600a7.600 7.600 0 00-3.500 2l-2.300-1-2 3.400L4.600 10a7.600 7.600 0 000 4l-2 1.500 2 3.400 2.300-1a7.600 7.600 0 003.500 2l.4 2.600h2.500l.4-2.600a7.600 7.600 0 003.500-2l2.300 1 2-3.400z",
    earplay: "M3 14v-2a9 9 0 0118 0v2M4 14h1.500a1 1 0 011 1v5a1 1 0 01-1 1H4a1 1 0 01-1-1v-5a1 1 0 011-1zM18.500 14H20a1 1 0 011 1v5a1 1 0 01-1 1h-1.500a1 1 0 01-1-1v-5a1 1 0 011-1zM10 11.200v7l5.500-3.500z", earstop: "M3 14v-2a9 9 0 0118 0v2M4 14h1.500a1 1 0 011 1v5a1 1 0 01-1 1H4a1 1 0 01-1-1v-5a1 1 0 011-1zM18.500 14H20a1 1 0 011 1v5a1 1 0 01-1 1h-1.500a1 1 0 01-1-1v-5a1 1 0 011-1zM9.500 12h5v5h-5z", plus: "M12 5v14M5 12h14", grip: "M5 9h14M5 15h14", undo: "M8 5L4 9l4 4M4 9h10a5.500 5.500 0 010 11h-3", play: "M8 5v14l11-7z", pause: "M8 5v14M16 5v14", loop: "M4 11V9a3 3 0 013-3h12M16 3l3 3-3 3M20 13v2a3 3 0 01-3 3H5M8 21l-3-3 3-3",
    copy: "M9 9h11v11H9zM5 15H4V4h11v1", minus: "M5 12h14", alert: "M12 4L2.500 20h19zM12 10v4.500M12 17.300v.200", ear: "M3 14v-2a9 9 0 0118 0v2M4 14h2a1 1 0 011 1v5a1 1 0 01-1 1H4a1 1 0 01-1-1v-5a1 1 0 011-1zM18 14h2a1 1 0 011 1v5a1 1 0 01-1 1h-2a1 1 0 01-1-1v-5a1 1 0 011-1z",
    eared: "M3 14v-2a9 9 0 0117.400-3.200M4 14h2a1 1 0 011 1v5a1 1 0 01-1 1H4a1 1 0 01-1-1v-5a1 1 0 011-1zM19.200 13.700a1.700 1.700 0 012.400 2.400L15 22.800l-3.300.900.900-3.300z",
    trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5", edit: "M11 4H5a1 1 0 00-1 1v14a1 1 0 001 1h14a1 1 0 001-1v-6M18.500 2.500a2.100 2.100 0 013 3L12 15l-4 1 1-4z", list: "M4 6h16M4 12h16M4 18h10", lib: "M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z", new: "M12 3v12m-5-5l5 5 5-5M5 21h14", cloud: "M7 18a4 4 0 010-8 5.500 5.500 0 0110.500-1A4.500 4.500 0 0117 18z", phone: "M8 3h8v18H8zM11 18h2", usb: "M9 3h6v5H9zM7 8h10v9a4 4 0 01-4 4h-2a4 4 0 01-4-4z", folder: "M3 6h6l2 2h10v11H3z", lock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3", open: "M6 11h12v9H6zM8.500 11V7a3.500 3.500 0 016.800-1",
  };
  P.mixes = "M2 3v8M6 3v8M10 4.500v5M14 6v2M10 16v2M14 14.500v5M18 13v8M22 13v8"; P.x = "M6 6l12 12M18 6L6 18"; P.stop = "M7 7h10v10H7z";
  const ic = n => `<svg class="i${n === "bad" ? " rd" : n === "gd" ? " rd gd" : ""}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
  const mmss = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const pl = (n, w) => n + " " + w + (n === 1 ? "" : w.endsWith("x") ? "es" : "s");
  const app = document.getElementById("app");
  /* names of the mix types as Research shows them (tc_meta "feedback", mix_<style>) */
  const STYLE = { glide: "Crossfade", cruise: "Low-pass", climb: "Filter build", formation: "3-band", descent: "High-pass", handoff: "Hard swap", merge: "Fade in, cut out", direct: "Drop swap", layer: "Bass swap", blend: "", cut: "Quick cut" };

  const S = { view: { n: "load" }, stack: [], sheet: null, toast: null, aq: "", sq: null, nw: null, ed: null, txt: ls.get("tc-txt", 1), gate: null, ar: null, fits: null, dir: null, lm: ls.get("tc-lm", 0), shell: false, res: null, first: false, out: false, free: 0 };

  /* ---------- small pieces ---------- */
  // a song's waveform in 64 heights or 160 (0 to 1), and where its sections end. Songs Syndicate knows: the file the PC sends. All
  // others: the one made when the song was analyzed, on the PC or here (320 heights of 0 to 63, as characters; Bill, 28 Dec 2026)
  const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const outline = (w, m) => { const g = w.length / m, v = Array.from({ length: m }, (_, k) => { let t = 0; for (let i = k * g; i < (k + 1) * g; i++) t += B64.indexOf(w[i]); return t; }), top = Math.max(1, ...v); return v.map(h => h / top); };
  const shape = (x, m) => {
    const s = x && D.songs[x.track], small = s && TC.wave(x.track), e = m > 64 && s && TC.fine(x.track) || small && [...small].map(v => v / 9);
    if (e) return { e, ends: (s.sections || []).filter(y => y.t1 != null).map(y => y.t1), len: s.duration };
    const l = x && !(s && s.wave_path) && (D.ref.get(x.ref) || x), h = l && l.file && SC.have.get(SC.key({ name: l.file, size: l.size }));
    return h && h.wave ? { e: outline(h.wave, m), ends: (h.cuts || []).slice(1).concat(h.duration), len: h.duration } : null;
  };
  const bars = ({ e, ends, len }, tall, most) => { const by = {}; e.forEach((v, k) => { const t = (k + .5) / e.length * len, c = Math.max(0, ends.findIndex(x => t < x)) % 8, h = v * most + 1; (by[c] ||= []).push(`M${k + .5} ${tall / 2 - h / 2}v${h}`); }); return Object.entries(by); };
  const wave = (x, cls = "wv") => {
    const w = shape(x, 64);
    return `<svg class="${cls}" viewBox="0 0 64 20" preserveAspectRatio="none" aria-hidden="true">${w ? bars(w, 20, 19).map(([c, d]) => `<path stroke="${SEC[c]}" d="${d.join("")}"/>`).join("") : '<path stroke="#4a4a4e" d="M0 10H64"/>'}</svg>`;
  };
  const key = (act, html, c = "", x = "") => `<button class="key ${c}" data-a="${esc(act)}" ${x}>${html}</button>`;
  const top = (t, sub, r = "") => `<div class="top">${key("back", ic("back"), "sq", 'aria-label="Back"')}<div class="tt"><h2>${t}</h2>${sub ? `<small>${sub}</small>` : ""}</div>${r}</div>`;
  const openJ = s => s.joins.filter(TC.isOpen), good = s => s.joins.length - openJ(s).length;
  const isOk = s => s.items.length > 1 && !openJ(s).length;
  const left = s => openJ(s).length;
  /* every set's songs and mixes always copied to this phone (Bill, 27 Dec 2026: "Always sync sets locally"): Play offline for all sets */
  const spv = (t, n, c, say) => `<span class="spv"><span>${S.total ? `<i class="sw ${c}"></i>` : ""}${t}</span><b>${say || (n ? size(n).replace(".0 ", " ") : "0 MB")}</b></span>`;
  // the phone's whole storage as one bar: everything else on it, the sets copied here, what the next sync adds, free (Bill, 27 Dec 2026; it took the place of a storage warning)
  const toCome = d => d ? "+" + size(d).replace(".0 ", " ") : "None";
  const stbar = (b, d) => { const u = Math.max(0, S.total - S.free - b), seg = (c, n) => n > 0 ? `<i class="${c}" style="width:${Math.min(100, n / S.total * 100).toFixed(2)}%"></i>` : ""; return `<div class="stb" role="img" aria-label="${size(u)} other phone files, music copied to this phone ${b ? size(b) : "0 MB"}, music to copy ${toCome(d)}, ${size(S.free)} free, of ${size(S.total)}">${seg("u", u)}${seg("s", b)}${seg("a", d)}</div><p class="spc">${spv("Other phone files", u, "u")}</p>`; };
  // no numbers while they still move, only that it is working: music being read, copied, or about to be (Bill, 28 Dec 2026)
  const upd = () => `<div class="upd" role="status"><span class="spin big"></span><b>Updating</b><small>${reading() ? "Looking through your music." : KP.run || soon() ? "Copying music to this phone. Keep the app open." : "Loading your sets."}</small></div>`;
  const soon = () => KP.want.always && onWifi() && !KP.want.paused && !KP.error && !D.old && !D.offline && !(SC.run && SC.run.own) && !unsaid() && everySet().some(q => q.st === "can");
  // Always sync is on in the app, and the user never said where copies go: nothing is copied before that. (A folder that isn't there now is keep.js's to report.)
  const unsaid = () => !!window.TCLib && KP.want.always && !KP.folder && !KP.lost;
  const freeRow = () => S.free ? spv("Free on this phone", S.free, "f") : "";
  const alwRow = () => { if (KP.off) return ""; const on = !!KP.want.always, wf = net().type !== undefined;
    return `<button class="li alw" data-a="alw" role="switch" aria-checked="${on}"><div><h3>Always sync sets locally</h3><p>Saves a copy so your sets play without internet. ${wf ? "Copies on Wi-Fi only." : "This browser can't tell Wi-Fi from mobile data."}</p></div><span class="tog ${on ? "on" : ""}"><i></i></span></button>`; };
  // how much room the sets take, from the real files, so only once music is connected (Bill, 27 Dec 2026: an MP3 is a tenth of a lossless file)
  const alwSize = () => { const p = t => `<p class="spc">${t}</p>`, fr = freeRow() ? p(freeRow()) : "", M = MU.kinds().map(k => MU.S[k]); if (!M.some(m => m.status === "reading" || m.n > 0) && !KP.have.size) return p("Connect your music to see how much space your sets will take.") + fr; if (reading() || KP.run || soon()) return upd(); if (!D.lib.length) return fr;
    const L = everySet(), here = L.filter(q => q.st !== "none"), sum = (w, f) => here.reduce((t, q) => t + ((q.st === "have") === w ? f(q) : 0), 0), b = sum(true, q => KP.have.get(q.job.key).size), d = sum(false, q => q.job.size);
    return (here.length ? (S.total && S.free ? stbar(b, d) : "") + p(spv("Music copied to this phone", b, "s")) + p(spv("Music to copy", d, "a", toCome(d))) : L.length ? "" : p("No songs in your sets yet")) + fr; };
  // the welcome screen: the same bar and rows, there before anything is connected, so they say what is missing
  const welSize = () => { if (window.TCLib && KP.want.always && !KP.folder) return `<div class="tfa"><p><b>Where copies are saved</b>${KP.lost ? "It isn't there. Plug the drive in, or choose again." : "Choose a folder on this phone."}</p>${key("tcf", "Choose", "pri")}</div>`;
    const M = MU.kinds().map(k => MU.S[k]), on = !S.out && M.some(m => m.n > 0), busy = M.some(m => m.status === "reading") || !!TC.list().length && !D.lib.length, L = on && !busy ? everySet().filter(q => q.st !== "none") : [], sum = (w, f) => L.reduce((t, q) => t + ((q.st === "have") === w ? f(q) : 0), 0), b = sum(true, q => KP.have.get(q.job.key).size), d = sum(false, q => q.job.size), p = x => x && `<p class="spc">${x}</p>`; if (!S.out && (busy || on && (KP.run || soon()))) return upd();
    const say = S.out ? "Sign in to see" : !on ? "Connect music to see" : TC.list().length ? "" : "No sets yet";
    return (S.total && S.free ? stbar(b, d) : "") + (b ? p(spv("Music copied to this phone", b, "s")) : "") + p(spv("Music to copy", d, "a", say ? `<span class="mu">${say}</span>` : toCome(d))) + p(freeRow()); };
  /* analyzing songs, called scanning in the code (Bill, 27 Dec 2026): nothing to set. The app decides where: the PC does the songs it
     has, this phone the rest, or everything when there is no PC. The phone only starts when you say so */
  const toScan = () => {
    const pc = D.lib.length > 0, here = new Map(), new1 = "Not analyzed yet"; let all = 0;
    MU.kinds().forEach(k => { if (MU.S[k].status === "on" || MU.S[k].status === "reading") MU.own(k).files.forEach(f => { const y = TC.songOfFile(f); if (y && (pc || unscanned(y) !== new1)) return; const id = SC.key(f); if (here.has(id)) return; here.set(id, { name: f.name, size: f.size, title: y && y.title, artist: y && y.artist, blob: f.blob, far: cloud(k) }); }); });
    const files = [...here.values()], left = SC.left(files); D.lib.forEach(y => { if (unscanned(y) === new1) all++; });
    return { files, left, pc: pc ? all : 0 };
  };
  // songs of a set, or one you tapped, that aren't scanned yet, and which of their files this phone can reach
  const notYet = L => L.filter(x => !/ambiguous|missing/.test(x.identity || "") && unscanned(x) === "Not analyzed yet" && !(scanFile(x) && SC.have.has(SC.key(scanFile(x)))));
  const scanFile = x => { const f = TC.fileOf(x); return f && { name: f.name, size: f.size, title: x.title, artist: x.artist, blob: f.blob, far: cloud(f.kind) }; };
  // who: "set:<id>" or the ref of a song. Scan all takes those along, also when they would wait for the PC
  const whoFiles = who => { const r = who.split(":"); return (r[0] === "set" ? notYet(TC.show(r[1]).items.concat(TC.show(r[1]).standby)) : [TC.songOf(who)]).map(scanFile).filter(Boolean); };
  const withThese = (files, who) => files.concat(who ? whoFiles(who).filter(f => !files.some(x => SC.key(x) === SC.key(f))) : []);
  // how long a song takes on this phone; before the first one, what Bill's Galaxy took: 14 s, or 24 s without its graphics chip
  const hm = s => { const m = Math.max(1, Math.round(s / 60)); return m < 10 ? pl(m, "minute") : m < 58 ? Math.round(m / 5) * 5 + " minutes" : pl(Math.floor((m + 2) / 60), "hour") + (Math.floor((m + 2) % 60 / 5) ? ` ${Math.floor((m + 2) % 60 / 5) * 5} min` : ""); };
  const scanSecs = n => { const s = ls.get("tc-scan-s", 0); return s ? "about " + hm(n * s) : hm(n * 14) === hm(n * 24) ? "about " + hm(n * 14) : `about ${hm(n * 14)} to ${hm(n * 24)}`.replace(/ minutes to (\d+ minutes)/, " to $1"); };
  /* once you leave its page it goes on while the app is open, and gives way to music, to copying sets and to the app being in the
     background. "held" is that wait: it ends by itself, unlike Pause. "own": its page is open, or you asked it to go on */
  const playing = () => PL.on || PL.busy, giveWay = () => playing() || document.hidden || !!KP.run;
  function yieldScan() {
    const R = SC.run; if (!R || R.own) return;
    if (giveWay()) { if (R.state === "start" || R.state === "scan") { R.held = true; SC.pause(); } } else if (R.held) { R.held = false; SC.resume(); }
  }
  async function runScan(files) {
    const E = S.scn = { files, n: files.length, i: 0 }; if (SC.run) { SC.stop(); while (SC.run) await new Promise(r => setTimeout(r, 30)); }
    await SC.go(files, true); if (S.scn !== E) return; E.i = files.length - SC.left(files).length; if (["scan", "settings"].includes(S.view.n)) draw();
  }
  /* music came in: a folder, a drive or Dropbox was connected. Asked once for each, not again after Skip, and never over something else */
  function askNew() {
    if (SC.off || SC.run || S.first || S.sheet || S.picking || document.hidden || !D.ready || playing() || !["home", "settings"].includes(S.view.n)) return;
    if (!D.old && !SC.checked) { if (!SC.asked) SC.share(TC.sb, D.me); return; }      // first which songs the cloud knows already
    const K = MU.kinds(), was = ls.get("tc-asked", {}), nu = K.filter(k => MU.S[k].status === "on" && MU.S[k].n && was[k] !== MU.S[k].folder); if (!nu.length || K.some(k => MU.S[k].status === "reading")) return;
    nu.forEach(k => { was[k] = MU.S[k].folder; }); ls.set("tc-asked", was); if (toScan().left.length) { S.sheet = ["ask"]; draw(); }
  }
  const scanNow = R => R.state === "low" ? "Paused, battery under 30%" : R.held ? playing() ? "Paused while music plays" : "Paused while songs are copied" : R.state === "paused" ? "Paused" : R.state === "start" ? "Getting ready" : "Analyzing now";
  const scanBox = () => {
    if (SC.off) return ""; const T = toScan(), n = T.left.length, rd = MU.kinds().some(k => MU.S[k].status === "reading"), R = SC.run, row = (x, k = "") => `<div class="anr"><p class="anl">${x}</p>${k}</div>`;
    return `<section class="box"><h3 class="h">Analyze songs</h3>${rd ? `<p class="wait"><span class="spin"></span>Still looking through your music</p>` : n ? row(`${pl(n, "song")} left to analyze${R ? "<br>" + scanNow(R) : ""}`, R ? key("scansee", "See progress") : key("scanyes", "Analyze", "pri")) : row(T.pc ? `${pl(T.pc, "song")} left to analyze. Your PC does ${T.pc === 1 ? "it" : "them"} when it's on.` : T.files.length || D.lib.length ? "Every song is analyzed" : "Connect your music above, so it can be analyzed")}</section>`; };
  const playable = s => mixesOf(s).some(Boolean) || s.items.some(TC.fileOf);
  const goal = s => (s.target || {}).duration_s || 0;
  const nm = s => esc(s.name);
  /* where there is little room the date in front of the name is left out, except for a set that was never named. What a set is
     called on screen depends on that set alone, never on the others (Bill, 27 Dec 2026) */
  const bare = s => s.name.replace(/^\d{4}-\d\d-\d\d\s+(?=\S)/, "");
  const called = s => { const b = bare(s); return /^(set)?( ?v\d+)?$/i.test(b) ? s.name : b; }, sn = s => esc(called(s));
  /* no two sets with one name, whatever date is in front (Bill, 27 Dec 2026) */
  const taken = (name, id) => TC.list().some(x => x.id !== id && called(x).toLowerCase() === called({ name }).toLowerCase());
  const free = name => { let n = name, i = 1; while (taken(n)) n = name + " v" + ++i; return n; };
  const bk = x => [x.bpm && Math.round(x.bpm * 10) / 10 + " BPM", x.cam, mmss(x.duration_s)].filter(Boolean).join(" · ");
  /* a song can be added once the PC has scanned it (Bill, 27 Dec 2026): until then the row is gray and says so, and a file the scan
     never takes says why. A minute and 20 minutes are the limits of tower/measured.py. "" = scanned */
  const unscanned = x => { const l = D.ref.get(x.ref) || x, d = l.duration_s || 0; return l.analysed || l.measured || D.songs[l.track] || (!l.state && l.analysed == null) ? "" : d && d < 60 ? "Under a minute, too short to mix" : d > 1200 ? "Over 20 minutes, too long to mix" : l.state === "failed" ? "Your PC couldn't analyze this file" : l.state === "online_only" ? "Online only in Dropbox, your PC can't analyze it" : "Not analyzed yet"; };
  /* the song you listen to in a list: a wide waveform under its name, tap or drag to where you want to hear (Bill, 28 Dec 2026) */
  const wide = x => {
    const w = shape(x, 160);
    if (!w) return '<svg viewBox="0 0 160 40" preserveAspectRatio="none" aria-hidden="true"><path stroke="#6b6380" stroke-width="3" d="M0 20H160"/></svg>';
    return `<svg viewBox="0 0 ${w.e.length} 40" preserveAspectRatio="none" aria-hidden="true">${bars(w, 40, 38).map(([c, d]) => `<path stroke="${SEC[c]}" stroke-width=".72" d="${d.join("")}"/>`).join("")}</svg>`;
  };
  const songRow = (x, acts) => `<div class="li">${wave(x)}<div><h3>${esc(x.title)}</h3><p>${esc(x.artist || "")}</p><p>${bk(x)}</p></div>${acts}</div>`;
  const pcNote = s => D.old ? "No connection. This is what your phone had last. Your changes are kept here and sent when you're back." : D.offline ? "No connection. Your changes are kept on this phone and sent when you're back." : s && s.waiting && TC.away() ? "Your PC hasn't answered for a while. Your changes are kept and made when it's back." : "";
  const note = t => t ? `<p class="pcn" role="status">${t}</p>` : "";

  /* ---------- songs that could go into a set ---------- */
  const arrivals = () => ((D.shared || {}).arrivals || []);
  const has = (s, x) => s.items.concat(s.standby).some(y => (x.ref && y.ref === x.ref) || (x.track && y.track === x.track));
  // songs of other sets that can go into this one: the file has to be on the PC, or the PC refuses the whole change
  const canAdd = (s, x) => !has(s, x) && !unscanned(x);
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
  /* the mix chosen for each join, as something to play; null when there is none or this phone can't get at it now */
  function mixesOf(s) { const by = {}; D.five.forEach(l => l.forEach(o => { by[o.id] = o; })); return s.joins.map(j => { const o = !TC.isOpen(j) && by[j.mix_id]; return canHear(o) ? o : null; }); }
  const said1 = n => /^\u270e/.test(n || "") ? "Edited" : n;                 // an edit of one transition is stored under that transition (tower/mixes.js editKey)
  const styleOf = o => { const pv = (o.data || {}).pv || {}, d = (((o.data || {}).live || {}).def || {}).recipe || {}; return said1((d.own || {}).name) || STYLE[pv.mix] || STYLE[d.style] || STYLE[pv.style] || ""; };
  const joinName = (s, j) => { if (!TC.isOpen(j)) { const o = [...D.five.values()].flat().find(x => x.id === j.mix_id); return STYLE[j.style] || (o && styleOf(o)) || said1(j.style) || "Approved transition"; }
    return j.status === "missing" ? (joinMixes(s, j).length ? "Approved transition ready to use" : "No transition approved yet") : j.status === "ambiguous_recording" ? "Choose the song on your PC" : "Pick another transition"; };
  const ends = (s, j) => [s.items.find(x => x.occ === j.from), s.items.find(x => x.occ === j.to)];
  const joinMixes = (s, j) => TC.approved(...ends(s, j));


  /* ---------- Research and Arrivals, and back ---------- */
  const RES = "../research-next.html?from=tower";
  const away = (s, j, needs) => { try { sessionStorage.setItem("tc-away", JSON.stringify({ set: s, join: j, needs: needs ? 1 : undefined })); } catch (e) {} };
  const noSignal = () => navigator.onLine === false || !!D.old, needsNet = () => say("That needs a signal. Your sets and what you copied to this phone still work.");
  function research(s, j, opt) {
    if (noSignal()) return needsNet();
    const [a, b] = ends(s, j), A = D.songs[(a || {}).track], B = D.songs[(b || {}).track];
    const no = [a, b].find(x => x && x.measured); if (no) return say(`No transitions for ${no.title} yet. ${(D.shared || {}).set_pairs ? "Your PC makes them in a moment, when it is on and nothing is playing." : "Add it to Syndicate on your PC to get them."}`);
    if (!A || !B || !A.code || !B.code) return say("Your PC is still getting these songs ready. Try again in a moment.");
    away(s.id, j.key); location.href = `${RES}&pair=${encodeURIComponent(A.code + "2" + B.code)}${opt ? "&opt=" + encodeURIComponent(opt) : ""}&set=${encodeURIComponent(s.id)}`;
  }

  /* ---------- screens ---------- */
  const V = {
    load: () => `<div class="body"><p class="wait"><span class="spin"></span>Loading Tower Control</p></div>`,
    gate() { const G = { signin: ["Sign in first", "Tower Control uses your Festival Radar account.", "Go to Festival Radar"], invite: ["Not switched on for this account", "This part of Tower Control is private for now.", "Go to Festival Radar"], error: ["Couldn't connect", "Check your connection and try again.", ""] }[S.gate];
      return `<div class="body"><div class="done"><h2>${G[0]}</h2><p>${G[1]}</p>${G[2] ? (window.TCApp && S.gate === "signin" ? `<button class="key pri" onclick="TCApp.signIn()">Sign in</button><a class="key" href="https://appassets.androidplatform.net/assets/home/index.html">App start page</a>` : `<a class="key pri" href="../">${G[2]}</a>`) : key("reload", "Try again", "pri")}</div></div>`; },
    /* the welcome screen, over Home: sign in, connect your music, set up sync (Bill, 27 Dec 2026: each step its own tile, all on one screen) */
    connect() {
      const K = MU.kinds(), got = k => MU.S[k].status === "reading" || (MU.S[k].status === "on" && MU.S[k].n > 0), any = K.some(got), on = !!KP.want.always, ok = `<span class="st ok">${ic("ok")}</span>`, wf = net().type !== undefined;
      const place = k => { const m = MU.S[k], off = m.status === "off", sub = m.error ? "Try again" : m.n > 0 ? pl(m.n, "song") : off ? "" : m.status === "reading" ? "Reading" : "Tap to finish";
        return `<button class="${got(k) ? "on" : ""}" data-a="${!off || m.error ? "sheet:src:" : cloud(k) ? "dbin:" : "srcpick:"}${k}">${m.status === "reading" ? '<span class="spin"></span>' : ic(cloud(k) ? "cloud" : k)}<span>${MU.NAMES[k]}</span>${sub ? `<small>${sub}</small>` : ""}</button>`; };
      return `<div class="wback" inert aria-hidden="true"><div class="fl">${V.home()}</div></div><div class="wsc"><div class="cnm" role="dialog" aria-modal="true" aria-label="Welcome to Tower Control"><img src="logo.png" alt=""><h1>Welcome to Tower Control</h1>
<section class="stp"><div class="sth"><b class="num">1</b><h2>${S.out ? "Sign in" : "Signed in"}</h2>${S.out ? key("signin", "Sign in", "pri") : ok}</div></section>
<section class="stp"><div class="sth"><b class="num">2</b><h2>Connect your music<small>Where your music is now</small></h2>${any ? ok : ""}</div><div class="wpl">${K.map(place).join("")}</div></section>
${KP.off ? "" : `<section class="stp"><div class="sth"><b class="num">3</b><h2>Set up sync</h2></div><button class="wtg" data-a="alw" role="switch" aria-checked="${on}"><span>Always sync sets locally<small>Plays offline. ${wf ? "Copies on Wi-Fi only." : "May use mobile data."}</small></span><span class="tog ${on ? "on" : ""}"><i></i></span></button>${welSize()}</section>`}
${S.out ? key("", "Sign in to continue", "big", "disabled") : any ? key("firstok", "Continue", "pri big") : key("firstok:skip", "Skip for now", "big")}</div></div>`; },
    listen(v) {
      const s = TC.show(v.s); if (!s) return `<div class="fl">${V.set(v)}</div>`; const m = mode(s), F = m > 1, M = queue(s), J = m === 3 ? joinsOf(s).filter(x => !x).length : 0, on = PL.set === s.id, now = on && PL.now, n = M.filter(Boolean).length;
      return top(sn(s), `<b class="rv">Listen</b>${pl(s.items.length, "song")} · ${mmss(s.duration_s)}`, FL.spk("sq spk")) + `<div class="body lsn">${offPanel(s, 1)}<div class="seg lm">${[canSet(s) && [3, "Full set"], [1, "Transitions"], [2, "Whole songs"]].filter(Boolean).map(o => `<button class="opt ${m === o[0] ? "on" : ""}" data-a="lm:${o[0]}:${s.id}" aria-pressed="${m === o[0]}">${o[1]}</button>`).join("")}</div><p class="cap gap0">${m === 3 ? "Plays the set from start to end, with your approved transitions between the songs." + (J ? ` ${J === s.joins.length ? "No transitions are approved yet, so each song follows when the one before it ends." : `At ${pl(J, "place")} without an approved transition, the next song follows when the one before it ends.`}` : "") : F ? "Plays every song in full, one after another, without mixing." : "Plays your approved transitions one after another."}</p>${strip(s)}${rows(s)}</div>
<div class="foot lsf"><button class="op" data-a="playset:${s.id}" aria-label="${on && PL.on ? "Pause" : "Play"}" ${n ? "" : "disabled"}>${ic(on && PL.on ? "pause" : "play")}</button><div class="lp"><b>${now ? esc(now.title) : F ? n < M.length ? `${n} of ${pl(M.length, "song")} within reach` : pl(n, "song") : pl(n, "transition") + " to hear"}</b><div class="bar" data-seek><i id="lpb" style="width:${now && place()[1] ? Math.min(100, place()[0] / place()[1] * 100) : 0}%"></i></div><p><span id="lpt">${now && PL.busy ? "Getting it ready" : now ? mmss(place()[0]) : "0:00"}</span><span id="lpd"></span></p></div>${key("step:-1", ic("back"), "sq", `aria-label="Previous" ${on ? "" : "disabled"}`)}${key("step:1", ic("next"), "sq", `aria-label="Next" ${on ? "" : "disabled"}`)}</div>`; },

    // a new set made from one you have: its songs and transitions come along, new downloads can be swapped in
    new() {
      const n = S.nw, L = TC.list().filter(s => s.items.length), src = TC.show(n.from), R = reps(), N = newFor(src);
      return top("Copy a Set", esc(n.name)) + `<div class="body"><span class="h first">Copy from</span><div class="hs">${L.map(s => `<button class="chip ${n.from === s.id ? "on" : ""}" data-a="dup:${s.id}">${nm(s)}</button>`).join("")}</div>${N.length ? `<span class="h">Newest songs to swap in</span>${N.map(x => { const on = n.sw[x.ref], o = src.items.find(y => y.occ === R[x.ref]); return `<div class="rpw">${songRow(x, key("swap:" + x.ref, on ? ic("ok") + "In" : "Swap in", on ? "on" : "", `aria-pressed="${!!on}"`))}<button class="rpl" data-a="sheet:rep:${x.ref}"><span>Replaces <b>${esc(o.title)}</b></span><em>Change</em></button></div>`; }).join("")}` : ""}<p class="cap gap">${pl(src.items.length, "song")} and the approved transitions come along.${Object.keys(n.sw).length ? " Swapped songs may get new transitions to approve." : ""}</p></div><div class="foot">${key("create", "Create set", "pri")}</div>`; },

    type() {                                 // the line of a type of set: drag it, add and remove points, save it as your own
      const E = S.ed, n = E.un.length, rg = (k, t) => `<div><span>${t}</span><div class="row">${key(`trange:${k}:-1`, ic("minus"), "sq", `aria-label="${t} one less"`)}<b data-r="${k}"></b>${key(`trange:${k}:1`, ic("plus"), "sq", `aria-label="${t} one more"`)}</div></div>`;
      return top(esc(E.title), "", key("tundo", ic("undo"), "sq", `aria-label="Undo" ${n ? "" : "disabled"}`) + key("tsave", "Save", n ? "pri" : "", n ? "" : "disabled")) + `<div class="body tye"><div class="cw"><svg id="tych" role="img" aria-label="BPM over the set. Drag the line to change it."></svg></div><div class="pt" id="typt"></div>
<div class="pts">${key("tadd", ic("plus") + "Add point")}${key("trm", ic("minus") + "Remove point")}</div><div class="rng">${rg("lo", "Slowest BPM")}${rg("hi", "Fastest BPM")}</div>${E.own ? key("sheet:tdel", "Delete this type", "big") : ""}</div>`; },

    scan() {
      const R = SC.run, E = S.scn || {}, n = R ? R.n : E.n || 0, i = R ? R.i : E.i || 0, f = R && R.song || {}, st = R && R.state, stopd = !R && SC.error, bad = E.files ? E.files.filter(x => (SC.have.get(SC.key(x)) || {}).error).length : 0, s = R && (R.left == null ? (n - i) * (ls.get("tc-scan-s", 0) || 20) : R.left);
      const pc = x => `<div class="bar"><i style="width:${Math.min(100, x * 100)}%"></i></div>`;
      return `<div class="top"><div class="tt"><h2>Analyze songs</h2></div></div><div class="body scn">
<section class="stp" role="status"><div class="sth"><h2>${R ? scanNow(R) : stopd ? "Analyzing stopped" : n === 1 ? "The song is analyzed" : `All ${n} songs are analyzed`}</h2>${R ? st === "scan" || st === "start" ? '<span class="spin"></span>' : "" : stopd ? ic("alert") : `<span class="st ok">${ic("ok")}</span>`}</div>
${R ? `<h1>${esc(f.title || String(f.name || "").replace(/\.\w+$/, ""))}</h1>${f.artist ? `<p>${esc(f.artist)}</p>` : ""}${pc(R.part)}` : stopd ? `<p>${esc(SC.error)}</p>` : bad ? `<p>${pl(bad, "file")} couldn't be analyzed</p>` : ""}</section>
<section class="stp"><div class="sth"><h2>${i} of ${pl(n, "song")}</h2><span class="cap">${R ? "About " + hm(s) + " left" : stopd ? "" : "Done"}</span></div>${pc((i + (R ? R.part : 0)) / Math.max(1, n))}
${R ? `<p>${st === "low" ? "It goes on by itself when you plug the phone in." : R.held ? "It goes on by itself." : st === "paused" ? "Songs already analyzed are kept." : "You can leave this page. Analyzing goes on while Tower Control is open."}</p>` : ""}</section></div>
<div class="foot">${R ? key("back", "Exit") + key("scanpause", st === "paused" || st === "low" ? "Resume" : "Pause", "pri") : stopd ? key("back", "Exit") + key("scanagain", "Try again", "pri") : key("back", "Done", "pri")}</div>`; },

    settings() {
      const U = KP.used(), RR = KP.want.research ? resRows() : null, rn = RR && RR.filter(y => songState(y)[0] === "have").length, p = TC.pending(), at = Math.max(D.synced, (D.shared || {}).at || 0);
      return top("Settings", "") + `<div class="body">${MU.kinds().length ? `<section class="box"><h3 class="h">Connected music</h3><div class="wpl">${MU.kinds().map(srcTile).join("")}</div><p class="cap gap">Tower Control only reads these folders. It never moves or changes your music.</p></section>` : ""}${scanBox()}${KP.off ? "" : `<section class="box" id="set-sync"><h3 class="h">Local file sync</h3><div class="spb">${alwSize()}</div>${alwRow()}${window.TCLib ? `<div class="li tcf"><span class="st ${KP.folder ? "ok" : KP.lost ? "bad" : ""}">${ic("phone")}</span><div><h3>Where copies are saved</h3><p>${KP.folder ? "Your synced songs and sets are in " + esc(KP.folder.name.replace(/\/?Tower Control$/, "") || "Tower Control") : KP.lost ? "It isn't there. Plug the drive in, or choose it again" : "Choose a folder on this phone"}</p></div>${KP.folder ? "" : key("tcf", "Choose", "pri")}</div>` : `<div class="li"><span class="st ${U.songs ? "ok" : ""}">${ic("phone")}</span><div><h3>${U.songs ? `${pl(U.songs, "song")}, ${size(U.bytes)}` : "Nothing copied yet"}</h3><p>${KP.want.always ? "Songs are copied when you add them to a set" : "Turn on Always sync sets locally and your sets are copied long before you play"}</p></div></div>`}${U.songs && !KP.folder && KP.safe === false ? `<p class="cap">Chrome may clear these if the phone runs low on space. Look here again before a party.</p>` : ""}${KP.run ? copying() : (KP.lost ? "" : (KP.error ? note(esc(KP.error)) : "") + alwLeft()) + (RR ? `<div class="li"><span class="st ${rn === RR.length ? "ok" : ""}">${ic(rn === RR.length ? "ok" : "bad")}</span><div><h3>Research songs</h3><p>${rn} of ${RR.length} here</p></div></div>${rn < RR.length ? key("resmore", "Continue", "big") : ""}` : key("res", "Keep every Research song here", "big gap1"))}</section>${S.inst ? key("install", "Add Tower Control to your home screen", "big") : ""}`}<section class="box"><h3 class="h">Style settings</h3><h4 class="h4">Text size</h4><div class="tps">${[.8, .9, 1, 1.125, 1.25].map((x, i) => `<button class="opt ${S.txt === x ? "on" : ""}" data-a="txt:${x}" style="font-size:${14 * x}px" aria-pressed="${S.txt === x}">${["Smallest", "Small", "Normal", "Large", "Largest"][i]}</button>`).join("")}</div></section>
${moreSet()}<section class="box"><h3 class="h">Your PC</h3><div class="li"><span class="st ${TC.away() ? "" : "ok"}">${ic(TC.away() ? "bad" : "ok")}</span><div><h3>${!at ? "No PC connected" : TC.away() ? "Not connected" : "Connected"}</h3><p>${p ? pl(p, "change") + " waiting for your PC" : TC.away() ? "Your PC analyzes songs and finds mixes for you" : "Everything is synced"}</p>${at ? `<p>Last heard from ${clock(at)}</p>` : ""}</div></div></section></div>`; },
  };

  /* what the phone checks before a set, and whether it plays without a signal. The player itself is on the PC for now */
  const performBody = s => {
    const n = s.items.length, f = left(s), ok = isOk(s), miss = s.joins.filter(j => TC.isOpen(j) && j.status === "missing").length, clash = f - miss, lost = s.items.filter(x => /ambiguous|missing/.test(x.identity || "")).length, res = s.joins.filter(j => j.readiness === "needs_resolution").length;
    const R = [[!lost, lost ? `${pl(lost, "song")} to find on your PC` : `${pl(n, "song")} on your PC`, lost ? "Open the set on your PC to choose the file" : "Files found", ""],
      [!miss && n > 1, miss ? `${pl(miss, "transition")} to approve` : "Every transition approved", miss ? "Have a listen before the set" : "You approved each one", "approve:" + s.id],
      [!clash, clash ? `${pl(clash, "spot")} to give another transition` : "All transitions fit together", clash ? "Tap to see them in the set" : "Every way in and way out fits", "back"]];
    if (res && ok) R.push([0, `${pl(res, "transition")} to look at on your PC`, "Your PC asks about them before it plays the set", ""]);
    return `${note(pcNote(s))}<div class="tile fly ${ok ? "ok" : ""}"><div class="lab">${ic(ok ? "gd" : "bad")}${ok ? "Ready to fly" : n < 2 ? "Needs songs" : pl(f, "transition") + " to approve"}</div><div class="cap">${sn(s)} · ${pl(n, "song")} · ${mmss(s.duration_s || 0)}</div></div>
${n > 1 ? R.map(r => { const b = !r[0] && r[3]; return `<${b ? "button" : "div"} class="li" ${b ? `data-a="${r[3]}"` : ""}><span class="st ${r[0] ? "ok" : ""}">${ic(r[0] ? "ok" : "bad")}</span><div><h3>${r[1]}</h3><p>${r[2]}</p></div>${b ? ic("next") : ""}</${b ? "button" : "div"}>`; }).join("") : ""}${ok ? '<p class="cap gap">Start the set from Perform on your PC.</p>' : ""}${offPanel(s)}`;
  };

  /* The settings of the other screens, in one place (Bill, 28 Dec 2026). They stay where Audition and Research read them:
     this phone's storage, under those pages' own names (arrivals/data.js "arr-dev-", research-next.html "tcr-"). */
  const PREF = { swipe: ["arr-dev-aud_swipe", "right-want"], vib: ["arr-dev-aud_vibrate", true], n: ["tcr-n", 3], thr: ["tcr-thr", 70], skin: ["tcr-skin", "sec"], pal: ["tcr-pal", "synth"] };
  const pref = k => { let v = null; try { v = localStorage.getItem(PREF[k][0]); if (v && k === "swipe" || k === "vib") v = JSON.parse(v); } catch (e) {} return v == null ? PREF[k][1] : v; };
  const prefSet = (k, v) => { try { localStorage.setItem(PREF[k][0], PREF[k][0].startsWith("arr-") ? JSON.stringify(v) : v); } catch (e) {} };
  const moreSet = () => { const opts = (k, L) => `<div class="tps s2">${L.map(([v, t]) => `<button class="opt ${pref(k) === v ? "on" : ""}" data-a="pref:${k}:${v}" aria-pressed="${pref(k) === v}">${t}</button>`).join("")}</div>`, vib = pref("vib") === true;
    const to = (h, t, p) => `<a class="li" href="${RES}#${h}" data-out><div><h3>${t}</h3><p>${p}</p></div>${ic("next")}</a>`;
    return `<section class="box" id="set-arrivals"><h3 class="h">Hear new music</h3><h4 class="h4">Swipe right means</h4>${opts("swipe", [["right-want", "Want"], ["right-pass", "Pass"]])}<button class="wtg" data-a="pref:vib:${!vib}" role="switch" aria-checked="${vib}"><span>Vibrate when you choose</span><span class="tog ${vib ? "on" : ""}"><i></i></span></button><h4 class="h4">Songs you want go to</h4><p class="cap">Your Tower Control PC. Change how on the PC's Arrivals page.</p></section>
<section class="box" id="set-research"><h3 class="h">Research</h3><div class="row stp2"><span class="sp">Versions to compare<small>Plays them by itself the first time you hear two songs together</small></span>${key("more:-1", ic("minus"), "sq", 'aria-label="Fewer"')}<b>${pref("n")}</b>${key("more:1", ic("plus"), "sq", 'aria-label="More"')}</div><h4 class="h4">Lowest score to show</h4><input type="range" min="40" max="95" value="${pref("thr")}" data-i="thr" aria-label="Lowest score to show"><p class="cap">Set to <span id="thrv">${pref("thr")}</span></p>${to("panel", "Mix panel", "Which mixes show, and their order")}${to("people", "People", "Who can open Research")}<h4 class="h4">Waveform colors</h4>${opts("skin", [["sec", "Song sections"], ["syn", "Syndicate"], ["ser", "Serato"], ["rek", "rekordbox"]])}<h4 class="h4">Volume, bass and filter lines</h4>${opts("pal", [["synth", "Synthwave"], ["neon", "Neon City"], ["outrun", "Outrun"]])}</section>`; };
  /* where your music is (music.js) */
  const cloud = k => k === "dropbox" || k === "drive";
  const srcSay = k => { const m = MU.S[k], f = esc(m.folder); return m.status === "reading" ? `Reading, ${pl(m.n, "song")} so far` : m.status === "on" ? m.n ? `${pl(m.n, "song")}${f ? " in " + f : ""}` : cloud(k) ? "Connected. Choose your folders." : "No songs in that folder" : m.status === "ask" ? cloud(k) ? m.n ? `${pl(m.n, "song")}. Sign in again to play them` : "Sign in again" : `Tap to open ${f} again` : m.status === "gone" ? k === "usb" ? "Not plugged in" : "The folder isn't there" : cloud(k) ? "Not connected" : k === "usb" ? "Plug it in, then choose a folder" : "Choose a folder"; };
  // the same folder connected twice, as Dropbox and on this device: say so, and list each song once
  const only = k => { const o = MU.own(k); return o.twin ? o : null; };
  const srcAlso = k => { const o = only(k), t = o && MU.NAMES[o.twin]; return !o ? srcSay(k) : o.files.length ? `${pl(o.files.length, "more song")}. The rest are also under ${t}` : `Same songs as ${t}`; };
  // Settings: the welcome screen's tiles (Bill, 27 Dec 2026). One that isn't connected goes straight to connecting; Google Drive first says what to expect
  const srcTile = k => { const m = MU.S[k], o = only(k), off = m.status === "off" && !m.error && k !== "drive", on = ["on", "reading"].includes(m.status) && m.n > 0;
    const t = m.error && m.status !== "ask" ? "Try again" : m.status === "off" ? "Connect" : m.status === "ask" ? cloud(k) ? "Sign in again" : "Open again" : m.status === "gone" ? k === "usb" ? "Not plugged in" : "Not there" : o && m.status === "on" ? o.files.length ? pl(o.files.length, "more song") : "Same songs" : m.n || m.status === "reading" ? pl(m.n, "song") : cloud(k) ? "Choose folders" : "No songs";
    return `<button class="${on ? "on" : ""}" data-a="${!off ? "sheet:src:" : cloud(k) ? "dbin:" : "srcpick:"}${k}">${m.status === "reading" ? '<span class="spin"></span>' : ic(cloud(k) ? "cloud" : k)}<span>${MU.NAMES[k]}</span><small>${t}</small></button>`; };
  const srcAsk = k => { const m = MU.S[k]; return cloud(k) ? m.status === "on" ? `<p class="cap gap">Choose the folders with your music.</p>${key(`dbdir:${k}:`, "Choose folders", "pri big")}` : `<p class="cap gap">You sign in with ${k === "drive" ? "Google" : "Dropbox"} itself. Tower Control can only read.${k === "drive" ? " Google signs you out after an hour, so it may open its window again when you play a song." : ""}</p>${key("dbin:" + k, m.status === "ask" ? "Sign in again" : "Connect " + MU.NAMES[k], "pri big")}`
    : `<p class="cap gap">${m.status === "ask" ? "Your phone asks before it opens the folder again." : m.status === "gone" ? k === "usb" ? "Plug the drive in, then open it again." : "It may have been moved or renamed." : k === "usb" ? "Plug the drive into your phone, then choose the folder your music is in." : "Choose the folder your music is in."}</p>${m.status === "ask" || m.status === "gone" ? key("srcopen:" + k, "Open " + esc(m.folder), "pri big") : ""}${key("srcpick:" + k, m.status === "off" ? "Choose a folder" : "Choose another folder", m.status === "off" ? "pri big" : "big")}`; };
  const strip = s => { const tl = s.items.reduce((t, x) => t + (x.duration_s || 1), 0); return `<div class="strip big">${s.items.map((x, i) => { const j = s.joins[i], ok = j && !TC.isOpen(j); return `<button style="flex:${(x.duration_s || 1) / tl}" data-a="jump:${s.id}:${i}" aria-label="Play from ${esc(x.title)}" class="${here(s, i) ? "now" : ""}">${wave(x)}${j ? `<em class="${ok ? "ok" : ""}">${ok ? "✓" : "!"}</em>` : ""}</button>`; }).join("")}</div>`; };
  const rows = s => s.items.map((x, i) => { const j = s.joins[i], lit = here(s, i), act = `jump:${s.id}:${i}`, ok = j && !TC.isOpen(j);
    return `<div class="sg ${lit ? "now" : ""}" data-ix="${i}"><button data-a="${act}" tabindex="-1" aria-hidden="true">${wave(x)}</button><button data-a="${act}" aria-label="Play from ${esc(x.title)}"><h3>${lit ? ic("ear") : ""}${esc(x.title)}</h3><p>${esc(x.artist)}</p><p>${bk(x)}</p></button></div>${j ? `<button class="jn ${ok ? "" : "bad"}" data-a="join:${s.id}:${j.key}"><span class="dot">${ic(ok ? "ok" : "warn")}</span><span class="nm">${joinName(s, j)}</span>${ic("next")}</button>` : ""}`; }).join("");
  /* the date goes in front of a name, as on the PC; a name that starts with a date stays as typed */
  const DAY = /^\d{4}-\d\d-\d\d(?=\s|$)/, dated = (name, day = today()) => { const n = name.trim().replace(/\s+/g, " "); return !n ? day : !day || DAY.test(n) ? n : day + " " + n; };
  const nameBox = (i, v, full) => `<input type="text" data-i="${i}" data-focus enterkeyhint="done" maxlength="80" value="${esc(v)}" placeholder="${today()}" aria-label="Name of the set" autocomplete="off"><p class="cap nmc">Saved as <b data-nm>${esc(full)}</b></p>`;
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

  const clock = t => { const d = new Date(t * 1000), o = { hour: "numeric", minute: "2-digit" }; return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString("en-US", o) : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + ", " + d.toLocaleTimeString("en-US", o); };

  /* copying a set: which old song each new one replaces. The closest tempo is only a first guess; the DJ changes it */
  const newFor = s => arrivals().filter(x => canAdd(s, x)).slice(0, Math.min(4, s.items.length));
  const reps = () => { const n = S.nw, src = TC.show(n.from), out = {}, used = new Set(Object.values(n.rp)); for (const x of newFor(src)) { if (n.rp[x.ref]) { out[x.ref] = n.rp[x.ref]; continue; } const o = src.items.filter(y => !used.has(y.occ)).sort((a, b) => Math.abs(a.bpm - x.bpm) - Math.abs(b.bpm - x.bpm))[0]; used.add(o.occ); out[x.ref] = o.occ; } return out; };

  /* ---------- sheets ---------- */
  const H = {
    // tapping Add on a song that isn't scanned, or opening a set that has some (Bill, 27 Dec 2026)
    unsc(...r) {
      const set = r[0] === "set" && TC.show(r[1]), L = set ? notYet(set.items.concat(set.standby)) : [TC.songOf(r.join(":"))], n = L.length, who = r.join(":"), F = whoFiles(who), all = withThese(toScan().left, who).length;
      return `<h2>${set ? pl(n, "song") + (n === 1 ? " in this set hasn't" : " in this set haven't") : "This song hasn't"} been analyzed yet</h2><section class="stp">${L.slice(0, 3).map(x => `<div class="sgn"><b>${esc(x.title)}</b>${x.artist ? `<span>${esc(x.artist)}</span>` : ""}</div>`).join("")}${n > 3 ? `<p class="cap">and ${n - 3} more</p>` : ""}
<div class="wrn">${ic("alert")}<p>${set ? "Finding mixes for " + (n === 1 ? "it" : "them") : "Finding mixes and adding to a set"} won't work until ${n === 1 ? "it's" : "they're"} analyzed. You can still listen.</p></div></section>${F.length ? key("scanthese:" + who, n === 1 ? "Analyze this song" : F.length < n ? `Analyze ${F.length} of these songs` : "Analyze these songs", "big pri") + (all > F.length ? key("scanyes:" + who, `Analyze all ${all} songs`, "big") : "") + key("sheet:skipped:" + who, "Skip", "big") : `<p class="cap">This phone can't reach the ${n === 1 ? "file" : "files"}. ${D.lib.length ? "Your PC analyzes " + (n === 1 ? "it" : "them") + " when it's on." : "Connect the music it's in."}</p>${key("close", "Close", "big")}`}`; },
    // Skip: says what it means, and Analyze is still there (Bill, 27 Dec 2026)
    skipped: (...r) => `<h2>Songs can't be used until they're analyzed</h2><p class="cap gap">You can do it later in Settings, under Analyze songs.</p>${key(r[0] ? "scanthese:" + r.join(":") : "scanyes", "Analyze", "big pri")}${key("close", "Close", "big")}`,
    ask() { const L = toScan().left, n = L.length, far = L.filter(f => f.far).length; return `<h2>Analyze ${n === 1 ? "this song" : `these ${n} songs`}?</h2><section class="stp"><p>Tower Control needs this to find mixes and build sets.</p><p class="cap">${scanSecs(n).replace(/^a/, "A")}. It goes on while Tower Control is open.${far ? ` ${far === n ? "Each song is" : pl(far, "song") + (far === 1 ? " is" : " are")} downloaded first.` : ""}</p>${far && mobile() ? note("You're on mobile data. Wi-Fi is better for this.") : ""}</section>${key("scanyes", "Analyze", "big pri")}${key("sheet:skipped", "Skip", "big")}`; },
    res() { const R = S.res, hd = "<h2>Keep every Research song here</h2>"; if (!R) return hd + '<p class="wait"><span class="spin"></span>Counting the songs</p>'; if (R === "no") return hd + `<p class="cap">Couldn't reach the list of mixes. Try again with a signal.</p>${key("close", "Close", "big")}`;
      const st = R.map(y => [y, songState(y)[0]]), can = st.filter(x => x[1] === "can" || x[1] === "fail"), none = st.filter(x => x[1] === "none").length, need = can.reduce((t, x) => t + (x[0].size || 0), 0);
      return hd + `<p class="cap">Every mix, type and effect then plays on the phone itself, without waiting for your PC.</p><p><b>${pl(can.length, "song")} to copy, ${can.length ? size(need) : "nothing to download"}</b></p>${mobile() ? note("You're on mobile data. Wi-Fi is better for this.") : ""}${none ? `<p class="cap">${pl(none, "more song")} can't be reached. Connect the music folder or Dropbox they are in.</p>` : ""}${can.length ? key("resgo", "Copy to this phone", "big pri") : ""}${key("close", "Not now", "big")}`; },
    rename(id) { const R = S.rn; return `<h2>Rename this set</h2>${nameBox("rname", R.name, dated(R.name, R.day))}<p class="cap terr" role="alert">${esc(R.err)}</p><div class="foot in">${key("close", "Cancel")}${key("renamed:" + id, "Save name", "pri")}</div>${(D.shared || {}).delete_set ? key("sheet:sdel:" + id, ic("trash") + "Delete this set", "big del apart") : ""}`; },
    sdel(id) { const s = TC.show(id), n = s.items.length + s.standby.length; return `<h2>Delete the set “${sn(s)}”?</h2><p class="cap">${n ? `${pl(n, "song")} ${n === 1 ? "leaves" : "leave"} with it, but only from this set. Your music, your approved mixes and your ratings stay.` : "It has no songs in it."}</p><div class="foot in">${key("close", "Keep it")}${key("sdelete:" + id, ic("trash") + "Delete set", "pri del")}</div>`; },
    tname() { const E = S.ed; return `<h2>Save as a new type</h2>${E.own ? "" : `<p class="cap">${esc(E.title)} itself stays as it is.</p>`}<input type="text" data-i="tname" data-focus maxlength="18" enterkeyhint="done" autocomplete="off" value="${esc(E.name)}" placeholder="Name your type" aria-label="Name of your type"><p class="cap terr" role="alert">${esc(E.err)}</p>${key("tnew", "Save", "big pri")}`; },
    tsave: () => `<h2>Save your changes?</h2><p class="cap">Sets you already made keep their line.</p>${key("tover", "Save over " + esc(S.ed.title), "big pri")}${key("tname", "Save as a new type", "big")}`,
    tleave: () => `<h2>Leave without saving?</h2>${key("tsave", "Save", "big pri")}${key("tdrop", "Leave without saving", "big")}`,
    tdel: () => `<h2>Delete ${esc(S.ed.title)}?</h2><p class="cap">Sets you already made with it keep their line.</p>${key("tdelete", "Delete", "big pri")}${key("close", "Keep it", "big")}`,
    src(k) { const m = MU.S[k]; return `<h2>${MU.NAMES[k]}</h2>${m.error ? note(esc(m.error)) : ""}${m.status === "off" ? "" : `<p class="cap">${srcSay(k)}</p>`}${m.status === "on" || m.status === "reading" ? (cloud(k) ? key(`dbdir:${k}:`, "Choose folders", "big") : key("srcpick:" + k, "Choose another folder", "big")) + (m.once ? '<p class="cap gap">This browser asks for the folder each time you come back.</p>' : "") : srcAsk(k)}${m.status === "off" ? "" : key("srcoff:" + k, "Disconnect", "big")}`; },
    dbdir() { const d = S.dir; return `<div class="row">${d.path ? key(`dbdir:${d.k}:${d.up}`, ic("back"), "sq", 'aria-label="Back"') : ""}<h2 class="sp">${esc(d.path ? d.name : MU.NAMES[d.k])}</h2></div><p class="cap">Where your music is now. Tick the folders to read. Nothing in them is changed.</p>${d.err ? note(esc(d.err)) : ""}<div class="list">${d.list ? d.list.map((f, i) => { const on = d.sel.some(x => x.path === f.path); return `<div class="li"><button class="tk" data-a="dbtick:${i}" aria-pressed="${on}" aria-label="Read ${esc(f.name)}"><span class="tick ${on ? "on" : ""}">${on ? ic("ok") : ""}</span></button><button class="fd" data-a="dbin2:${i}"><h3>${esc(f.name)}</h3>${ic("next")}</button></div>`; }).join("") || '<p class="none">No folders in here.</p>' : `<p class="wait"><span class="spin"></span>Looking in ${MU.NAMES[d.k]}</p>`}</div>${key("dbok", "Done", "pri big")}`; },
    rep(ref) { const n = S.nw, src = TC.show(n.from), R = reps(), x = arrivals().find(y => y.ref === ref), tk = Object.entries(n.rp).filter(e => e[0] !== ref && n.sw[e[0]]).map(e => e[1]); return `<h2>${esc(x.title)} replaces</h2><div class="list">${src.items.filter(y => !tk.includes(y.occ)).map(y => `<button class="li" data-a="rep:${ref}:${y.occ}">${wave(y)}<div><h3>${esc(y.title)}</h3><p>${esc(y.artist)}</p><p>${bk(y)}</p></div>${R[ref] === y.occ ? ic("ok") : ""}</button>`).join("")}</div>`; },
  };

  /* ---------- sound: approved mixes, or whole songs, one after another. It goes on with the screen off (nowplaying.js) ---------- */
  const audio = new Audio(); audio.preload = "auto";
  const PL = { set: null, i: -1, on: false, busy: false, one: null, n: 0, nx: null, now: null, at: new Map(), open: new Set() };
  /* a song played in a list keeps its place and its waveform stays open, until you close it (Bill, 1 Jan 2027). PL.at: song -> seconds, PL.open:
     the open waveforms. They live as long as the app is open, also over a visit to Arrivals or the Transition Editor */
  try { const k = JSON.parse(sessionStorage.getItem("tc-at")) || {}; PL.at = new Map(k.at); PL.open = new Set(k.open); } catch (e) {}
  addEventListener("pagehide", () => { try { sessionStorage.setItem("tc-at", JSON.stringify({ at: [...PL.at], open: [...PL.open] })); } catch (e) {} });
  const mark = () => { if (PL.one && PL.now && PL.now.ref === PL.one && !PL.busy) PL.at.set(PL.one, audio.currentTime); };
  const NEAR = { kept: 1, phone: 1, usb: 1 };
  function stop() { mark(); audio.pause(); if (PL.run) { PL.run.stop(); PL.run = null; TCSet.clean(); } TCNow.hold(false); if (PL.on || PL.now) { TCNow.show(); TCNow.state(false); } Object.assign(PL, { on: false, busy: false, set: null, i: -1, one: null, now: null, nx: null, n: PL.n + 1 }); }
  /* where a mix's two songs come from: a file near by, else the part your PC sent, else the cloud */
  function songSrc(o, k) {
    const lv = (o.data || {}).live || {}, y = D.ref.get("t:" + o[k]), f = y ? MU.find(y.file, false, y.size) : MU.find((lv.files || {})[k]), part = (lv.parts || {})[k];
    if (part && part.path && !(f && NEAR[f.kind])) return { part: async () => { const r = await fetch(await TC.partUrl(part.path)); if (!r.ok) throw new Error("the part didn't load"); return { part: await r.arrayBuffer(), from_s: part.from_s }; } };
    return f ? { near: !!NEAR[f.kind], file: async () => ({ file: await f.blob() }) } : null;
  }
  const canMake = o => !!(window.AudioWorkletNode && window.OfflineAudioContext && ((o.data || {}).live || {}).def && songSrc(o, "a") && songSrc(o, "b"));
  const canHear = o => !!(o && (KP.mix(o) || (!D.old && o.preview_path) || canMake(o)));
  const makeMix = o => TCMixFile.make(o, k => { const q = songSrc(o, k); if (!q) throw new Error("a song isn't here"); return (q.part || q.file)(); }, { a: (D.songs[o.a] || {}).duration, b: (D.songs[o.b] || {}).duration });
  const previewUrl = async o => { const u = (await TC.urls([o.preview_path]))[o.preview_path]; if (!u) throw new Error("no link"); return u; };
  const MADE = new Map();                    // the last few mixes made here
  async function mixUrl(o) {
    const k = KP.mix(o); if (k) return URL.createObjectURL(await k());
    if (canMake(o)) try { const key = KP.mixKey(o); if (!MADE.has(key)) { const p = makeMix(o); p.catch(() => MADE.delete(key)); MADE.set(key, p); while (MADE.size > 3) MADE.delete(MADE.keys().next().value); } return URL.createObjectURL(await MADE.get(key)); } catch (e) { if (!o.preview_path) throw e; }
    return previewUrl(o);
  }
  /* what plays: { key, title, sub, url() }. In a set: its approved mixes, or its songs in full; null where there is nothing to play */
  const asMix = o => ({ key: "m" + o.id, title: `${(D.songs[o.a] || {}).title || "Song"} into ${(D.songs[o.b] || {}).title || "song"}`, sub: styleOf(o) || "Transition", url: () => mixUrl(o) });
  const asSong = (x, f) => ({ key: "s" + (x.ref || x.track), title: x.title, sub: x.artist || "", aiff: /\.aiff?$/i.test(f.name), url: () => MU.src(f) });
  /* how a set plays. 3: the whole set, full songs with its approved mixes between them (setplay.js). 1: only its mixes. 2: only its songs */
  const canSet = s => TCSet.can() && s.items.some(TC.fileOf);
  const mode = s => { const m = S.lm === 3 && !canSet(s) ? 0 : S.lm; return m || (canSet(s) ? 3 : mixesOf(s).some(Boolean) || !s.items.some(TC.fileOf) ? 1 : 2); };
  const inFull = s => mode(s) > 1;           // its rows are songs
  const joinsOf = s => { const by = {}; D.five.forEach(l => l.forEach(o => { by[o.id] = o; })); return s.joins.map(j => { const o = !TC.isOpen(j) && by[j.mix_id]; return o && ((o.data || {}).live || {}).def || null; }); };
  const queue = s => mode(s) === 3 ? s.items.map((x, i) => { const f = TC.fileOf(x); return f && { key: `r${s.id}:${i}`, title: x.title, sub: x.artist || "", aiff: /\.aiff?$/i.test(f.name), url: () => setUrl(s, i) }; }) : inFull(s) ? s.items.map(x => { const f = TC.fileOf(x); return f && asSong(x, f); }) : mixesOf(s).map(o => o && asMix(o));
  const here = (s, i) => PL.set === s.id && (i === PL.i || (!inFull(s) && i === PL.i + 1));
  let lent = "";                             // the address of the file that plays, given back when the next one starts
  /* a run of the set from song i on. One that already holds the song is moved to it; else a new one starts there */
  async function setUrl(s, i) {
    if (!TCSet.can()) throw new Error("not ready"); if (PL.run) PL.run.stop();
    const R = PL.run = Object.assign(TCSet.run({ from: i, joins: joinsOf(s), changed: () => { if (PL.run === R) tick(); },
      problem: (x, e, mix) => { say(mix ? `The transition into ${x.title} couldn't be made here, so ${x.title} follows without it.` : `${x.title} couldn't be played, so the set goes on without it.`); },
      items: s.items.map(x => { const f = TC.fileOf(x); return { title: x.title, sub: x.artist || "", seconds: (D.songs[x.track] || {}).duration || 0, blob: async () => { if (!f) throw new Error("not in reach"); return f.blob(); } }; }) }), { set: s.id, items: s.items.map(x => [x.title, x.artist || "", x.occ]) });
    TCSet.clean(R.token); await R.ready; return R.url;
  }
  const inSet = () => PL.run && PL.set === PL.run.set && !PL.run.dead ? PL.run : null;
  // where the set is: the song or the mix that is heard, and its stretch of the run
  const spot = (R, at = audio.currentTime) => { let k = R.marks.length - 1; while (k > 0 && R.marks[k].at > at + .02) k--; const m = R.marks[k]; return m && { k, m, next: R.marks[k + 1], to: R.marks[k + 1] ? R.marks[k + 1].at : R.end }; };
  function tick() {
    const R = inSet(); if (!R || PL.busy) return; R.heard = audio.currentTime; if (R.error && audio.currentTime > R.made / 48000 - 1) { say(/quota/i.test(R.error.name) ? "There isn't enough free space on this phone to go on." : "The set couldn't go on."); stop(); return draw(); }
    if (R.end !== null && audio.currentTime >= R.end - .15) { stop(); return draw(); }
    const w = spot(R); if (!w) return; const key = w.m.i + ":" + (w.m.to ?? ""), len = w.to ? w.to - w.m.at : 0;
    if (R.at !== key || R.len !== len) {
      const it = R.items[w.m.i], to = R.items[w.m.to], was = R.at; R.at = key; R.len = len; const s = TC.show(R.set), i = s ? s.items.findIndex(x => x.occ === (to || it)[2]) : -1; if (i >= 0) PL.i = i;
      PL.now = { key: `r${R.set}:${PL.i}`, title: to ? `${it[0]} into ${to[0]}` : it[0], sub: to ? "Transition" : it[1] }; TCNow.show(PL.now.title, PL.now.sub, s ? s.name : ""); TCNow.state(PL.on, audio.currentTime - w.m.at, len); if (was !== key) draw();
    }
  }
  const load = (e, again) => { const w = PL.nx; if (!again && w && w.key === e.key) { PL.nx = null; return w.p; } return e.url(); };
  function ahead() {                         // the next one is got ready while this one plays: with the screen off there must be no gap
    const s = PL.set && TC.show(PL.set); if (!s || PL.run) return; const Q = queue(s); let i = PL.i + 1; while (i < Q.length && !Q[i]) i++; if (i >= Q.length || (PL.nx && PL.nx.key === Q[i].key)) return;
    const p = Q[i].url(); p.catch(() => {}); PL.nx = { key: Q[i].key, p };
  }
  async function start(e, bad = 0) {
    const n = ++PL.n; Object.assign(PL, { on: true, busy: true, redo: 0, now: e }); yieldScan(); audio.pause(); TCNow.hold(true); TCNow.show(e.title, e.sub, PL.set ? (TC.show(PL.set) || {}).name : ""); TCNow.state(true);
    try {
      for (let again = 0; ; again++) try {
        const u = await load(e, again); if (n !== PL.n) return;
        if (lent) URL.revokeObjectURL(lent); lent = u.startsWith("blob:") ? u : ""; audio.src = u; if (e.ref && PL.at.get(e.ref)) audio.currentTime = PL.at.get(e.ref); await audio.play(); break;
      } catch (x) { if (n !== PL.n) return; if (again || /NotAllowed|Abort/.test((x || {}).name)) throw x; }
      if (n !== PL.n) return; PL.busy = false; TCNow.hold(false); tick(); draw(); ahead();
    } catch (x) {
      if (n !== PL.n) return; PL.busy = false; const why = (x || {}).name === "NotAllowedError";
      if (PL.set && !why && bad < 30) { say(`${e.title} couldn't be played, so the next one plays.`); return playFrom(PL.set, PL.i + 1, bad + 1); }
      Object.assign(PL, { on: false, one: null }); TCNow.hold(false); TCNow.state(false); if (!why) say(e.aiff ? "This phone can't play AIFF files." : e.key[0] === "m" ? "That transition couldn't be played." : "That song couldn't be played."); draw();
    }
  }
  function playFrom(id, i, bad) { const s = TC.show(id), Q = s ? queue(s) : []; while (i < Q.length && !Q[i]) i++; if (i >= Q.length) { stop(); return draw(); } Object.assign(PL, { set: id, i, one: null }); start(Q[i], bad); draw(); }
  // what the lock screen and the page show of where we are: in a set, the song or mix that is heard
  const place = () => { const R = inSet(), w = R && !PL.busy && spot(R); return w ? [Math.max(0, audio.currentTime - w.m.at), w.to ? w.to - w.m.at : 0] : R || PL.busy ? [0, 0] : [audio.currentTime, audio.duration || 0]; };
  const told = () => { const [a, d] = place(); TCNow.state(PL.on, a, d); };
  const pause = () => { mark(); PL.off = Date.now(); PL.on = false; if (PL.busy) { PL.n++; PL.busy = false; PL.redo = 1; } audio.pause(); TCNow.hold(false); told(); };
  const resume = () => { if (!PL.now) return; if (PL.redo || !audio.src) { if (PL.set) return playFrom(PL.set, PL.i); return start(PL.now); } PL.on = true; audio.play().catch(() => { PL.on = false; draw(); }); };
  /* next: right before the coming mix, whole bars ahead so the beat goes on; in a mix, or without one, the next song.
     previous: the start of this song, or of the one before it */
  function stepSet(R, d) {
    const at = audio.currentTime, w = spot(R, at), go = t => { audio.currentTime = t; if (!PL.on) resume(); tick(); }; if (!w) return;
    if (d > 0) {
      const n = w.next; if (!n) { if (R.end !== null) return; return playFrom(PL.set, PL.i + 1); }
      if (w.m.to === undefined && n.to !== undefined) { const bar = 4 * n.beat, k = Math.floor((n.at - at) / bar); return go(k > 0 ? at + k * bar : n.at); }
      return go(n.at);
    }
    let k = w.k; if (at - w.m.at < 4) k--; while (k >= 0 && R.marks[k].to !== undefined) k--;
    if (k >= 0 && R.marks[k].at >= R.kept()) return go(R.marks[k].at); playFrom(PL.set, Math.max(0, k >= 0 ? R.marks[k].i : PL.i - (at - w.m.at < 4 ? 1 : 0)));
  }
  function step(d) {
    if (!PL.set) return; const R = !PL.busy && inSet(); if (R) return stepSet(R, d); if (d < 0 && audio.currentTime > 4) { audio.currentTime = 0; return; }
    const Q = queue(TC.show(PL.set)); let i = PL.i + d; while (Q[i] === null || Q[i] === undefined && i >= 0 && i < Q.length) i += d; if (Q[i]) playFrom(PL.set, i); else if (d < 0) audio.currentTime = 0;
  }
  TCNow.on({ play() { resume(); draw(); }, pause() { pause(); draw(); }, next: () => step(1), prev: () => step(-1), seek(t) { const R = inSet(), w = R && spot(R); audio.currentTime = w ? w.m.at + t : t; } });
  audio.addEventListener("ended", () => { if (PL.set) playFrom(PL.set, PL.i + 1); else { PL.on = false; if (PL.now && PL.now.ref) { PL.at.delete(PL.one); audio.currentTime = 0; } TCNow.state(false); draw(); } });
  // the phone paused it or started it again (a call, headphones pulled out, another app): the buttons follow
  audio.addEventListener("pause", () => { if (PL.on && !PL.busy && !audio.ended && audio.paused) { mark(); PL.off = Date.now(); PL.on = false; told(); draw(); } });
  audio.addEventListener("play", () => { told(); if (!PL.on && PL.now) { PL.on = true; draw(); } });
  audio.addEventListener("error", () => { if (PL.set && PL.on && !PL.busy) { say("The connection was lost, so the next one plays."); playFrom(PL.set, PL.i + 1, 1); } });
  for (const n of ["loadedmetadata", "seeked"]) audio.addEventListener(n, () => told());
  /* jump inside a song of a list: tap or drag on its wide waveform. While it's paused, or hasn't played yet, that sets where it will go on.
     The page isn't drawn anew while a finger is on it (draw()); a finger that scrolls the list leaves the song where it is */
  let jm = null, sw = null;
  // a song of the set can stand in the list over it too: the one on top counts
  const jumpEl = ref => [...app.querySelectorAll("[data-jump]")].filter(e => e.dataset.jump === ref).pop(), loaded = ref => PL.one === ref && !PL.busy && isFinite(audio.duration) && audio.duration > 0;
  const jumpTo = (ref, f, d) => { const e = jumpEl(ref); if (!e || !d) return; const t = f * d; e.style.setProperty("--f", f); e.setAttribute("aria-valuenow", Math.round(t)); e.setAttribute("aria-valuetext", mmss(t)); e.parentNode.querySelector(".ja").textContent = mmss(t); };
  const jumpNow = () => { const [a, d] = place(); if (PL.one && !jm && d) jumpTo(PL.one, a / d, d); };
  const jumpAt = (e, w) => { const q = w.getBoundingClientRect(); return Math.max(0, Math.min(.995, (e.clientX - q.left) / q.width)); };
  const jumpSet = (ref, t) => { if (loaded(ref)) audio.currentTime = t; PL.at.set(ref, t); };
  const jumpLen = w => loaded(w.dataset.jump) ? audio.duration : PL.one === w.dataset.jump && PL.busy ? 0 : +w.getAttribute("aria-valuemax");
  app.addEventListener("pointerdown", e => { const w = e.target.closest("[data-jump]"), d = w && jumpLen(w); if (!w || jm || e.button || !d) return; const ref = w.dataset.jump; jm = { id: e.pointerId, ref, w, d, was: w.style.getPropertyValue("--f"), f: jumpAt(e, w) }; try { w.setPointerCapture(e.pointerId); } catch (x) {} w.classList.add("held"); jumpTo(ref, jm.f, d); });
  addEventListener("pointermove", e => { if (jm && e.pointerId === jm.id) jumpTo(jm.ref, jm.f = jumpAt(e, jm.w), jm.d); });
  for (const n of ["pointerup", "pointercancel"]) addEventListener(n, e => {
    if (!jm || e.pointerId !== jm.id) return; const g = jm; jm = null; g.w.classList.remove("held");
    if (n === "pointerup") { jumpSet(g.ref, g.f * g.d); return draw(); }
    jumpTo(g.ref, +g.was, g.d); jumpNow(); if (g.late) setTimeout(draw, 600);      // drawing at once would stop the scroll that has just begun
  });
  /* a swipe that starts on a waveform opens (down) or closes (up) it; one that starts anywhere else on the row scrolls the list (Bill, 1 Jan 2027).
     flow.css leaves the other direction to the list, so a closed waveform never holds up scrolling down, nor an open one scrolling up */
  app.addEventListener("pointerdown", e => { const w = e.target.closest("[data-wv]"); sw = w && !e.button ? { id: e.pointerId, x: e.clientX, y: e.clientY, ref: w.dataset.wv } : null; });
  addEventListener("pointermove", e => {
    if (!sw || e.pointerId !== sw.id) return; const x = Math.abs(e.clientX - sw.x), y = e.clientY - sw.y, open = PL.open.has(sw.ref); if (x > 16 && x > Math.abs(y)) { sw = null; return; }
    if (FL.busy() || (open ? -y : y) < 14) return; const ref = sw.ref; sw = null; if (jm) { const g = jm; jm = null; jumpTo(g.ref, +g.was, g.d); } FL.hush(); FL.wv(ref);
  });
  for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => { sw = null; });
  app.addEventListener("keydown", e => { const w = e.target.closest("[data-jump]"), d = w && jumpLen(w); if (!d || !/^Arrow(Left|Right)$/.test(e.key)) return; const t = Math.max(0, Math.min(d - 1, +w.getAttribute("aria-valuenow") + (e.key === "ArrowRight" ? 10 : -10))); e.preventDefault(); jumpSet(w.dataset.jump, t); jumpTo(w.dataset.jump, t / d, d); });
  audio.addEventListener("seeking", () => jumpNow());
  audio.addEventListener("timeupdate", () => { tick(); mark(); jumpNow(); const b = document.getElementById("lpb"), [a, d] = place(); if (!b || !PL.set) return; b.style.width = (d ? Math.min(1, a / d) * 100 : 0) + "%"; document.getElementById("lpt").textContent = mmss(a); document.getElementById("lpd").textContent = d ? mmss(d) : ""; });

  /* ---------- play offline: a set's exact songs, and its mixes made from them, copied to this phone (keep.js) ---------- */
  const size = b => b >= 995e6 ? (b / 1e9).toFixed(1) + " GB" : Math.max(1, Math.round(b / 1e6)) + " MB", MIX_SIZE = 14e6;
  const net = () => navigator.connection || {}, mobile = () => net().type === "cellular" || net().saveData === true;
  // Always sync only copies by itself where it knows there is Wi-Fi, or where the browser can never tell and says so
  const onWifi = () => net().saveData !== true && [undefined, "wifi", "ethernet"].includes(net().type);
  const songJob = y => ({ key: KP.songKey(y.file, y.size), kind: "song", name: y.file, size: y.size || 0, async get(tell, signal) {
    const f = MU.find(y.file, false, y.size); if (!f) throw Object.assign(new Error("not here"), { final: 1 });
    let b; try { b = f.url ? await KP.pull(await f.url(), y.size, tell, signal) : await f.blob(); } catch (e) { if (!f.url && NEAR[f.kind]) e.final = 1; throw e; }
    if (y.size && b.size !== y.size) throw Object.assign(new Error("another version"), { final: 1 }); return b; } });
  const mixJob = o => ({ key: KP.mixKey(o), kind: "mix", name: asMix(o).title, size: MIX_SIZE, async get(tell, signal) {
    if (canMake(o)) try { return await makeMix(o); } catch (e) { if (!o.preview_path) { e.final = !/fetch|link|load/i.test(e.message || ""); throw e; } }
    return KP.pull(await previewUrl(o), 0, tell, signal); } });
  // one song: have, can (within reach), none (nowhere this phone can reach), bad (copied, but it won't open), fail
  function songState(y) {
    const k = y && KP.songKey(y.file, y.size), h = k && KP.have.get(k); if (h) return h.bad ? ["bad", h.bad] : ["have"]; if (!y) return ["none", "Your PC doesn't have this file"];
    const f = MU.find(y.file, false, y.size); if (!f) return ["none", "Not in the music this phone can reach"]; if (y.size && f.size && f.size !== y.size) return ["none", "The copy found isn't the same file as on your PC"];
    return KP.tried.has(k) ? ["fail", "Couldn't be copied"] : ["can"];
  }
  function pack(s) {
    const L = [], seen = new Set();
    s.items.forEach(x => { const y = TC.rowOf(x), k = y ? y.ref : x.occ; if (seen.has(k)) return; seen.add(k); const [st, why] = songState(y); L.push({ t: x.title, song: 1, st, why, job: y && songJob(y), y }); });
    const by = {}; D.five.forEach(l => l.forEach(o => { by[o.id] = o; }));
    s.joins.forEach(j => { const o = !TC.isOpen(j) && by[j.mix_id]; if (!o) return; const job = mixJob(o), h = KP.have.get(job.key), ok = o.preview_path || (((o.data || {}).live || {}).def && ["a", "b"].every(k => songSrc(o, k) || L.some(q => q.y && q.y.track === o[k] && q.st === "can")));
      L.push({ t: job.name, st: h ? h.bad ? "bad" : "have" : KP.tried.has(job.key) ? "fail" : ok ? "can" : "none", why: h && h.bad || (KP.tried.has(job.key) ? "Couldn't be made" : "Its songs aren't here"), job }); });
    if (!L.some(q => q.song && q.st !== "none")) L.forEach(q => { if (q.st === "can") { q.st = "none"; q.why = "Its songs aren't here"; } });       // no song in reach: mixes alone are no use, connecting the music comes first
    const n = f => [L.filter(q => q.song && f(q)).length, L.filter(q => !q.song && f(q)).length], can = L.filter(q => q.st === "can");
    return { L, can, keys: L.map(q => q.job && q.job.key).filter(Boolean), all: n(() => 1), has: n(q => q.st === "have"), miss: L.filter(q => q.st !== "have"), need: can.reduce((t, q) => t + q.job.size, 0), bytes: L.reduce((t, q) => t + (q.st === "have" ? KP.have.get(q.job.key).size : 0), 0) };
  }
  // what all sets need, each song and mix once
  const everySet = () => { const m = new Map(); if (D.lib.length) TC.list().filter(s => !s.unreadable).forEach(s => pack(TC.show(s.id)).L.forEach(q => q.job && m.set(q.job.key, q))); return [...m.values()]; };
  const canCopy = () => everySet().filter(q => q.st !== "none" && q.st !== "have");
  const alwLeft = () => { const L = KP.want.always ? canCopy() : []; return L.length ? `<p class="cap gap">${pl(L.length, "file")} still to copy, ${size(L.reduce((t, q) => t + q.job.size, 0))}. ${unsaid() ? "Choose where copies are saved first." : onWifi() ? "" : net().type === "unknown" ? "Your phone doesn't say if it's on Wi-Fi." : "Waiting for Wi-Fi."}</p>${unsaid() ? "" : key("alwgo", onWifi() ? "Copy now" : "Copy now anyway", "big")}` : ""; };
  const said = ([a, b]) => pl(a, "song") + (b ? " and " + pl(b, "transition") : "");
  const ready = s => { if (!KP.want.sets[s.id] || !S.shell || !s.items.length) return false; return !pack(s).miss.length; };
  const wired = () => MU.kinds().some(k => MU.S[k].status !== "off"), reading = () => MU.kinds().some(k => MU.S[k].status === "reading");
  const copying = () => { const R = KP.run, b = R.done + R.now; return `<div class="ofp" role="status"><h3>Copying to this phone</h3><p>${R.i + 1} of ${R.n} · ${size(b)} of ${size(R.total)}</p><div class="bar"><i style="width:${Math.min(100, b / Math.max(1, R.total) * 100)}%"></i></div><p>Keep the app open until it's done.</p>${key("offstop", "Stop", "big")}</div>`; };
  function offPanel(s, small) {
    if (KP.off || !s.items.length) return ""; const on = !!KP.want.sets[s.id]; if (on && KP.run) return copying();
    if (!D.lib.length) return small ? "" : `<div class="ofp"><h3>Songs on this phone</h3><p>Waiting for the song list from your PC.</p></div>`;
    const p = pack(s), box = (c, i, h, t, b = "") => c === "bad" ? `<div class="ofl1 ${S.ofo ? "up" : ""}"><button data-a="ofo" aria-expanded="${!!S.ofo}">${ic("bad")}<span>${h}</span>${ic("next")}</button>${S.ofo ? `<div>${t.filter(Boolean).map(x => `<p>${x}</p>`).join("")}${b.replace("key big pri", "key big")}</div>` : ""}</div>` : `<div class="ofp ${c}"><h3>${i ? ic(i) : ""}${h}</h3>${t.filter(Boolean).map(x => `<p>${x}</p>`).join("")}${b}</div>`;
    if (small && ready(s)) return `<p class="ofl gap0">${ic("phone")}Ready to play with no signal</p>`;
    if (on && !p.miss.length) return S.shell ? box("ok", "gd", "Ready to play with no signal", [`${said(p.has)} on this phone · ${size(p.bytes)}`]) : box("", "", "Songs are on this phone", ["The app itself is still being saved. Open this page once more with a signal."]);
    /* Settings decides whether sets are copied, and a song is copied when it is added; here is only the warning (Bill, 27 Dec 2026) */
    const far = p.L.filter(q => q.song && q.st !== "have" && !(q.y && (MU.find(q.y.file, false, q.y.size) || {}).kind === "phone")), lost = far.filter(q => q.st !== "can"), all = p.all[0], n = far.length, set = c => key("go:settings", "Open Settings", c);
    if (!n && !KP.want.always) return small ? "" : box("ok", "gd", "Every song is on this phone", []);
    const names = lost.length ? `<ul>${lost.slice(0, 4).map(q => `<li>${esc(q.t)}<small>${q.why}</small></li>`).join("")}${lost.length > 4 ? `<li>and ${lost.length - 4} more</li>` : ""}</ul>` : "", look = lost.length && reading() ? `<p class="wait"><span class="spin"></span>Still looking through your music</p>` : "";
    if (!wired()) return box("bad", "bad", "Your music isn't connected", ["Connect it in Settings, or this phone can't play the songs in this set."], set("big pri"));
    const h = n === all ? "These songs aren't on this phone" : `${n} of ${pl(all, "song")} ${n === 1 ? "isn't" : "aren't"} on this phone`, can = n - lost.length;
    if (!KP.want.always) return box("bad", "bad", h, [can ? `${can === all ? "They" : pl(can, "song")} will stream, so you need a signal the whole set.` : "", can ? "To keep copies here, turn on Always sync sets locally." : "", lost.length ? `${pl(lost.length, "song")} can't be played:` : ""], names + look + set("big pri"));
    return box("bad", "bad", n ? h + " yet" : "The transitions aren't on this phone yet", [esc(KP.error), p.can.length ? KP.error || KP.want.paused ? "Tap Copy now in Settings to go on." : onWifi() ? "Copying starts by itself." : net().type === "unknown" ? "Your phone doesn't say if it's on Wi-Fi, so copying waits." : "Copying waits for Wi-Fi." : "", lost.length ? `${pl(lost.length, "song")} can't be copied:` : ""], names + look + set("big"));
  }
  const resRows = () => (KP.want.refs || []).map(r => D.ref.get(r)).filter(Boolean);
  // what is wanted here follows the sets: a new song or mix is copied by itself (not on mobile data), one nobody needs is cleared
  let byHand = false;                       // a copy you started goes on when Wi-Fi drops; one Always sync started waits
  if (net().addEventListener) net().addEventListener("change", () => { if (KP.want.always && !byHand && KP.run && !onWifi()) KP.run.stop(); else tend(); if (D.ready) draw(); });
  const getFree = async () => { if (window.TCFree) try { S.free = +await window.TCFree() || 0; if (window.TCTotal) S.total = +await window.TCTotal().catch(() => 0) || 0; if (D.ready || S.out) draw(); } catch (e) {} };
  let tendT = 0; const tend = () => { clearTimeout(tendT); tendT = setTimeout(tending, 700); };
  async function tending() {
    if (D.early) return;      // until the database answers, nothing is copied or cleared from an older list
    if (KP.folder && D.ready && !D.old) { if (!PL.on) KP.move(() => PL.on); KP.sets([...D.sets].filter(([, s]) => s && s.name).map(([id, s]) => ({ id, name: s.name, text: JSON.stringify(s, null, 1) }))); }
    if (!D.ready || D.old || D.offline || KP.off || KP.run || SC.run && SC.run.own || !D.lib.length) return; const jobs = []; let moved = false;
    if (KP.want.always) { const N = TC.list().filter(s => !KP.want.sets[s.id]); if (N.length) await KP.wants(w => { w.auto ||= {}; N.forEach(s => { w.sets[s.id] = []; w.auto[s.id] = 1; }); }); }
    for (const id of Object.keys(KP.want.sets)) { const s = TC.show(id); if (!s) { await KP.wants(w => { delete w.sets[id]; }); moved = true; continue; } if (s.unreadable) continue; const p = pack(s); jobs.push(...p.can.map(q => q.job)); if (p.keys.join() !== KP.want.sets[id].join()) { await KP.wants(w => { w.sets[id] = p.keys; }); moved = true; } }
    if (KP.want.research) { const k = resRows().map(y => KP.songKey(y.file, y.size)); if (k.length && k.join() !== KP.want.research.join()) { await KP.wants(w => { w.research = k; }); moved = true; } }
    if (KP.want.research) jobs.push(...resRows().filter(y => songState(y)[0] === "can").map(songJob));
    if (moved) await KP.prune(); if (jobs.length && !KP.want.paused && !KP.error && !unsaid() && (KP.want.always ? onWifi() : !mobile())) { byHand = false; KP.go(jobs.filter((j, i) => jobs.findIndex(x => x.key === j.key) === i)); }
  }

  /* ---------- moving around: the phone's own Back button works too ---------- */
  let tm;
  const say = (t, u, a) => { S.toast = { t, u: a || (u ? "undo:" + u : "") }; clearTimeout(tm); tm = setTimeout(() => { S.toast = null; const e = app.querySelector(".toast,.f-toast"); if (e) e.remove(); }, u || a ? 5000 : 4500); draw(); };
  const hash = v => v.s ? "#set=" + v.s : " ";
  const url = v => { const h = hash(v); return location.pathname + location.search + (h === " " ? "" : h); };
  /* a set saves itself when you leave it (there is no Save button), and what you tapped in the panels for adding songs goes along */
  function leave() { FL.commit(); if (S.view.n === "wanted" || S.view.n === "charts") { const c = S.view.n === "charts"; WN.leave(); if (c) loadArrivals(); } const v = S.view, s = v.n === "set" && TC.show(v.s); if (s && s.dirty) TC.save(v.s); S.sel = null; S.pull = false; S.um = null; }
  function nav(v) { leave(); S.stack.push(S.view); S.view = v; S.sheet = null; S.toast = null; if (v.n !== "listen") stop(); history.pushState({ d: S.stack.length }, "", url(v)); }
  function swap(v) { leave(); S.view = v; S.sheet = null; history.replaceState({ d: S.stack.length }, "", url(v)); }
  // Back only closed a panel: step forward again onto the screen's own entry. Not a new entry: Chrome's Back button skips
  // the screen before one that was added without a tap, so the next Back left the app instead of going Home (28 Dec 2026)
  let unT = 0;
  function stay() { S.unpop = 1; clearTimeout(unT); unT = setTimeout(() => { S.unpop = 0; }, 800); history.forward(); }
  // The front page has nothing before it to step back to, so a panel (or the search field) there gets an entry of its own while it is open
  // (d above 0: the Android app shows its own page on Back where d is 0)
  const open0 = () => S.view.n === "home" && !S.first && !!(S.sheet || S.sq != null);
  function entry() {
    const p = (history.state || {}).p; if (S.unpop || S.view.n !== "home" || S.first || !!p === open0()) return;
    if (!p) return history.pushState({ d: 1, p: 1 }, "", location.href);
    S.unpop = 1; clearTimeout(unT); unT = setTimeout(() => { S.unpop = 0; }, 800); history.back();
  }
  addEventListener("popstate", () => {
    if (S.unpop) { S.unpop = 0; return entry(); }
    if (open0() && !(history.state || {}).p) { if (!S.sheet) A.unfind(); else if (!FL.up()) A.close(); if (open0()) stay(); return draw(); }
    if (S.view.n === "wanted" && !S.sheet && WN.up()) { stay(); return draw(); }
    if (S.first && !S.sheet) { S.stack = []; S.view = { n: "home" }; return history.back(); }      // Back on the first screen leaves, as on Home
    if (S.sheet) { if (!FL.up()) A.close(); stay(); return draw(); }
    if (S.view.n === "type" && S.ed.un.length) { S.sheet = ["tleave"]; stay(); return draw(); }
    if (S.view.n === "scan" && SC.run) { SC.run.own = false; SC.quiet(true); } const was = S.view, to = S.stack.pop() || { n: "home" }; leave(); if (!(was.n === "listen" && to.n === "set")) stop(); yieldScan(); if (!S.keep) S.toast = null; S.keep = 0; S.view = to; S.again = 1;
    if (to.n === "home" && (was.n === "type" || was.n === "new") && S.nw) S.sheet = ["newset"];      // back to the form it was opened from
    if (to.n === "home" && S.ret) { S.ret = 0; if (FL.nAlerts()) S.sheet = ["needs"]; } draw();
  });
  const home = () => { S.ext = false; S.stack = []; stop(); swap({ n: "home" }); };

  const A = {
    back() { if (S.stack.length || S.ext && history.length > 1) history.back(); else home(); }, home, close() { if (S.sheet && S.sheet[0] === "spk") { S.sheet = S.under; S.under = null; return; } if (PL.one) stop(); S.um = null; if (S.under) { S.sheet = S.under; S.under = null; return; } S.sheet = null; FL.commit(); }, reload() { location.reload(); },
    // Google only signs people in in a real browser: the Android app opens one, a browser goes to Festival Radar
    signin() { if (window.TCApp) TCApp.signIn(); else location.href = "../"; },
    firstok(x) { S.first = false; ls.set("tc-music-asked", 1); ls.set("tc-setup", 0); if ((history.state || {}).first) { S.unpop = 1; history.back(); } if (x === "skip") say("You can connect music later in Settings."); },
    alw() { if (KP.want.always) { A.alwoff(); return; } KP.error = ""; KP.wants(w => { w.always = true; w.paused = false; }); getFree(); if (window.TCLib && !KP.folder) A.tcf(); else tend(); },
    // where the Tower Control folder goes, on Android's own screen
    tcf() { S.picking = true; TCLib.pick().then(async f => { if (f) await KP.look(true); getFree(); tend(); draw(); }).catch(() => say("That folder couldn't be used. Choose another one.")).finally(() => { S.picking = false; }); },
    alwoff() { if (KP.have.size) say("Syncing is off. What was copied stays on this phone."); if (KP.run) KP.run.stop(); KP.wants(w => { w.always = false; w.sets = {}; w.auto = {}; }); },
    scansee() { if (!SC.run) return; SC.quiet(false); if (!SC.run.held) SC.run.own = true; nav({ n: "scan" }); },
    scanpause() { const R = SC.run; if (!R) return; if (R.state !== "paused" && R.state !== "low") return SC.pause(); if (R.held) { R.held = false; R.own = true; } SC.resume(); },
    scanyes(...r) { A.scanrun(withThese(toScan().files, r.join(":"))); }, scanagain() { A.scanrun(S.scn.files); }, scanthese(...r) { A.scanrun(whoFiles(r.join(":"))); },
    scanrun(files) { if (KP.run) KP.run.stop(); runScan(files); S.sheet = null; if (S.view.n !== "scan") nav({ n: "scan" }); else draw(); },
    alwgo() { const L = canCopy().map(q => q.job); KP.error = ""; KP.wants(w => { w.paused = false; }); byHand = true; KP.go(L, true); },
    go(n) { nav({ n }); if (n === "settings") { getFree(); if (KP.lost) KP.look(); } },
    open(id) { const s = TC.show(id); S.ret = 0; S.mx = null; nav({ n: "set", s: id }); if (s && !s.unreadable && !SC.off && !(S.told ||= {})[id] && notYet(s.items.concat(s.standby)).length) { S.told[id] = 1; S.sheet = ["unsc", "set", id]; } },
    listen(id) { nav({ n: "listen", s: id }); if (PL.set !== id) playFrom(id, 0); }, jump(id, i) { const s = TC.show(id); if (!queue(s).slice(+i).some(Boolean)) return say(inFull(s) ? "That song isn't in the music this phone can reach." : "No approved transitions after this song yet."); playFrom(id, +i); },
    playset(id) { if (PL.set !== id) return playFrom(id, 0); if (PL.on) pause(); else if (audio.ended || !audio.src || (PL.run && PL.run.dead)) playFrom(id, PL.i); else resume(); }, step(d) { step(+d); },
    lm(m, id) { const go = PL.on && PL.set === id, i = PL.i; S.lm = +m; ls.set("tc-lm", S.lm); stop(); if (go) playFrom(id, Math.max(0, i)); },
    hear(o) { if (PL.one === o && PL.on) return pause(); Object.assign(PL, { set: null, one: o }); start(asMix([...D.five.values()].flat().find(x => x.id === o))); },
    noscan(...r) { const no = unscanned(TC.songOf(r.join(":"))); if (no === "Not analyzed yet") { S.under = S.sheet; S.sheet = ["unsc", ...r]; } else say(no ? no + ", so it can't go in a set." : "This song is analyzed now. Tap plus again."); },
    hsong(...r) { const ref = r.join(":"); if (PL.one === ref && PL.on) return pause();
      // a link from the cloud runs out after some hours, so after a long pause the song is fetched anew, at the same spot
      if (PL.one === ref && !audio.error && Date.now() - PL.off < 18e5) { PL.open.add(ref); return resume(); } mark(); const x = Object.assign({}, TC.songOf(ref), { ref }), f = TC.fileOf(x); if (!f) return say(wired() ? "This song isn't in the music your phone can reach." : "Connect your music in Settings to listen."); PL.open.add(ref); Object.assign(PL, { set: null, one: ref }); start(Object.assign(asSong(x, f), { ref })); },
    song(...r) { const ref = r.join(":"); if (PL.one === ref) { if (PL.on) pause(); else resume(); return; } const x = TC.songOf(ref); Object.assign(PL, { set: null, one: ref }); start(asSong(Object.assign({}, x, { ref }), TC.fileOf({ ref }))); },
    offstop() { KP.wants(w => { w.paused = true; }); if (KP.run) KP.run.stop(); },
    async res() { S.res = null; S.sheet = ["res"]; try { S.res = await TC.researchSongs(); } catch (e) { S.res = "no"; } draw(); },
    resgo() { const R = S.res; S.sheet = null; KP.error = ""; KP.wants(w => { w.research = R.map(y => KP.songKey(y.file, y.size)); w.refs = R.map(y => y.ref); w.paused = false; }); byHand = true; KP.go(R.filter(y => songState(y)[0] !== "have" && songState(y)[0] !== "none").map(songJob), true); },
    resmore() { KP.error = ""; KP.wants(w => { w.paused = false; }); byHand = true; KP.go(resRows().filter(y => songState(y)[0] !== "have" && songState(y)[0] !== "none").map(songJob), true); },
    install() { const e = S.inst; S.inst = null; if (e) e.prompt(); },
    srcpick(k) { S.sheet = null; MU.pick(k); }, srcopen(k) { S.sheet = null; MU.open(k); }, srcoff(k) { stop(); S.sheet = null; MU.forget(k).then(draw); say(MU.NAMES[k] + " disconnected"); },
    dbin(k) { const again = MU.S[k].status === "ask" && MU.S[k].n; MU.connect(k).then(() => { if (k !== "drive") return; if (again) { S.sheet = null; MU.readDrive(); draw(); } else A.dbdir(k, ""); }).catch(e => say(k === "drive" && e.message ? e.message : MU.NAMES[k] + " couldn't be opened.")); },
    async dbdir(k, path = "") { const o = S.dir && S.sheet && S.sheet[0] === "dbdir" && S.dir.k === k ? S.dir : null, d = S.dir = { k, path, up: path.slice(0, path.lastIndexOf("/")) || "", names: o ? o.names : {}, list: null, sel: (o && o.sel) || await MU.picked(k) }; d.name = d.names[path] || path.split("/").pop(); S.sheet = ["dbdir"]; draw(); try { d.list = await MU.folders(k, path); for (const f of d.list) d.names[f.path] = f.name; } catch (e) { d.list = []; d.err = MU.NAMES[k] + " couldn't be reached. Try again."; } if (S.dir === d) draw(); },
    dbin2(i) { A.dbdir(S.dir.k, S.dir.list[i].path); }, dbtick(i) { const d = S.dir, f = d.list[i]; if (d.sel.some(x => x.path === f.path)) d.sel = d.sel.filter(x => x.path !== f.path); else d.sel = d.sel.filter(x => !x.path.startsWith(f.path + "/") && !f.path.startsWith(x.path + "/")).concat(f); },
    dbok() { MU.choose(S.dir.k, S.dir.sel); S.dir = null; S.sheet = null; },
    approve(id, needs) { if (noSignal()) return needsNet(); const s = TC.show(id), J = openJ(s); if (!J.length) return void (location.href = `${RES}&act=improve&set=${encodeURIComponent(id)}`); const need = J.filter(j => j.status === "missing" && !joinMixes(s, j).length); if (!need.length || s.waiting) { A.join(id, (need[0] || J[0]).key); if (needs) away(id, (need[0] || J[0]).key, 1); return; } away(id, "", needs); location.href = `${RES}&act=complete&set=${encodeURIComponent(id)}`; },
    undo(id) { TC.undo(id); S.toast = null; },
    // the name comes along from New Set
    dup(from) { const n = S.nw; if (!A.nameOk()) return; n.k = "dup"; n.from = from || n.from || TC.list().find(s => s.items.length).id; n.sw = {}; n.rp = {}; if (S.view.n !== "new") nav({ n: "new" }); },
    nameOk() { const n = S.nw; if (!n.name.trim()) n.name = free(today() + " Set"); n.err = taken(dated(n.name)) ? "You already have a set with that name." : ""; return !n.err; },
    goal(m) { S.nw.goal = +m; S.nw.cu = 0; }, cust(d) { const n = S.nw; n.cu = 1; n.goal = Math.max(5, Math.min(480, n.goal + (+d || 0))); }, tpl(t) { S.nw.tp = t; },
    tedit() { if (!S.nw) return; S.ed = TY.start(TC.types().find(t => t.id === S.nw.tp), S.nw.goal); nav({ n: "type" }); },
    tadd() { TY.add(S.ed); }, trm() { TY.remove(S.ed); }, tundo() { TY.undo(S.ed); }, trange(k, d) { TY.range(S.ed, k, +d); },
    tsave() { if (S.ed.own) S.sheet = ["tsave"]; else A.tname(); }, tname() { S.ed.err = ""; S.sheet = ["tname"]; foc = 1; },
    tdone(t) { S.sheet = null; S.ed.un = []; S.keep = 1; history.back(); say(t); }, tdrop() { S.sheet = null; S.ed.un = []; history.back(); },
    tover() { const E = S.ed; TC.saveType(E.id, E.title, E.p); A.tdone(E.title + " saved"); },
    tnew() { const E = S.ed, n = E.name.trim().replace(/\s+/g, " "); E.err = !n ? "Give it a name first." : TC.types().concat({ name: "Build" }).some(t => t.name.toLowerCase() === n.toLowerCase()) ? "You already have a type with that name." : ""; if (E.err) return; S.nw.tp = TC.saveType(null, n, E.p); A.tdone(n + " saved"); },
    tdelete() { const E = S.ed; TC.dropType(E.id); S.nw.tp = (D.shared || {}).default_template || null; A.tdone(E.title + " deleted"); },
    swap(...r) { const k = r.join(":"), n = S.nw; if (n.sw[k]) delete n.sw[k]; else { n.rp = Object.assign(reps(), n.rp); n.sw[k] = 1; } },
    rep(...r) { const occ = r.pop(), ref = r.join(":"); S.nw.rp[ref] = occ; S.sheet = null; },
    rename(id) { const s = TC.show(id), d = DAY.exec(s.name); S.rn = { name: bare(s), day: d ? d[0] : "", err: "" }; S.sheet = ["rename", id]; foc = 2; },
    sdelete(id) { const t = called(TC.show(id)); S.stack = S.stack.filter(v => v.s !== id); S.view = { n: "home" }; swap(S.stack.pop() || { n: "home" }); TC.remove(id); FL.forget(id); say(t + " deleted"); },
    renamed(id) {
      const R = S.rn, s = TC.show(id), name = R.name.trim() && dated(R.name, R.day), dirty = s.dirty;
      R.err = !name ? "Give it a name first." : taken(name, id) ? "You already have a set with that name." : ""; if (R.err) return;
      S.sheet = null; if (name === s.name) return;
      TC.ops(id, [{ op: "rename", name }]); if (!dirty) TC.save(id);      // nothing else was waiting for Save, so the new name doesn't either
      say("Renamed", id);
    },
    create() {
      const n = S.nw; if (!A.nameOk()) { if (S.view.n === "new") history.back(); return; } const name = dated(n.name); let id;
      if (n.k === "dup" && S.view.n === "new") { const R = Object.assign(reps(), n.rp), sw = {}; Object.keys(n.sw).forEach(k => { sw[k] = R[k]; }); id = TC.create({ name, copy_from: n.from, swap: sw, songs: [] }); }
      else { id = TC.create({ name, template: n.tp, duration_s: n.goal * 60, tolerance_s: 0, songs: [] }); ls.set("tc-type", n.tp); ls.set("tc-goal", n.goal); }      // the longest it can be: nothing on top
      const v = { n: "set", s: id }; S.nw = null; S.mx = null; if (S.view.n === "new") swap(v); else nav(v);
    },
    txt(x) { S.txt = +x; ls.set("tc-txt", S.txt); },
  };
  A.ofo = () => { S.ofo = !S.ofo; };
  A.pref = (k, v) => prefSet(k, k === "vib" ? v === "true" : v); A.more = d => prefSet("n", Math.max(2, Math.min(5, +pref("n") + +d)));
  A.sheet = (...a) => { if (a[0] === "rep") a = ["rep", a.slice(1).join(":")]; S.sheet = a; if (PL.one) stop(); };

  /* ---------- drawing ---------- */
  let foc = 0, last = "";
  // the new screens (flow.js, wanted.js) say so with .fl; they and the ones from before each keep their own looks
  const html = () => {
    const v = S.first ? { n: "connect" } : S.view, W = V[v.n], page = W(v); let sh = "";
    if (S.sheet) { const F = H[S.sheet[0]], h = F && F(...S.sheet.slice(1)); if (!h) S.sheet = null; else sh = F.fl ? `<div class="fl f-ov"><div class="f-scr ${F.down ? "f-scdn" : ""}"><button class="f-x" data-a="close" aria-label="Close" tabindex="-1"></button><div class="f-sheet ${F.full ? "f-full" : F.down ? "f-dwn" : ""}" role="dialog" aria-modal="true">${h}</div></div></div>`
      : `<div class="scrim"><button class="x" data-a="close" aria-label="Close"></button><div class="sheet" role="dialog" aria-modal="true"><button class="key sq xx" data-a="close" aria-label="Close">${ic("x")}</button>${h.replace(/<button class="key big" data-a="close"[^>]*>Close<\/button>/, "")}</div></div>`; }
    const T = S.toast, un = T && T.u ? `<button data-a="${esc(T.u)}">Undo</button>` : "", toast = !T ? "" : W.fl ? `<div class="fl f-ov f-ovt"><div class="f-toast ${/class="f-now"/.test(page) ? "" : "f-lo"}" role="status"><span>${esc(T.t)}</span>${un}</div></div>` : `<div class="toast" role="status"><span>${esc(T.t)}</span>${un}</div>`;
    return `<div class="ph" style="--t:${S.txt}">${W.fl ? `<div class="fl">${page}</div>` : page}${sh}${toast}</div>`; };
  const SCR = {}, spots = () => Object.fromEntries([...app.querySelectorAll("[data-keep]")].map(e => [e.dataset.keep, [e.scrollTop, e.scrollLeft]]));
  // A redraw that comes by itself (news from your PC, a copy that finished) waits while a finger is on the screen: it replaces what is under
  // the finger, so a scroll stopped short and a tap was lost now and then (29 Dec 2026)
  let finger = 0, late = 0;
  addEventListener("touchstart", e => { finger = e.touches.length; const up = q => { finger = q.touches.length; if (!finger && late) setTimeout(() => { if (late && !finger) draw(); }, 60); }; for (const n of ["touchend", "touchcancel"]) e.target.addEventListener(n, up, { once: true, passive: true }); }, { passive: true, capture: true });
  function draw() {
    if (jm) jm.late = true;
    if (FL.busy() || jm || (S.ed && S.ed.hold)) return;
    if (finger && !window.event && !FL.quiet()) { late = 1; return; } late = 0;
    const k = (S.first ? "first" : "") + S.view.n + (S.view.s || ""), keep = k === last, at0 = spots(), back = S.again && SCR[k]; if (!keep) SCR[last] = at0; S.again = 0; const y = keep && (app.querySelector(".body") || {}).scrollTop, sy = (app.querySelector(".sheet") || {}).scrollTop, wy = keep && (app.querySelector(".wsc") || {}).scrollTop, hx = [...app.querySelectorAll(".body .hs")].map(e => e.scrollLeft);
    const f = document.activeElement, fi = f && f.dataset && (f.dataset.i ? `[data-i="${f.dataset.i}"]` : f.dataset.a ? `[data-a="${CSS.escape(f.dataset.a)}"]` : ""), at = f && f.dataset && f.dataset.i ? f.selectionStart : null;
    app.innerHTML = html(); const pos = keep ? at0 : back || {}; app.querySelectorAll("[data-keep]").forEach(e => { const p = pos[e.dataset.keep]; if (p) { e.scrollTop = p[0]; e.scrollLeft = p[1]; } });
    if (keep) { const b = app.querySelector(".body"); if (b) b.scrollTop = y; app.querySelectorAll(".body .hs").forEach((e, i) => { e.scrollLeft = hx[i] || 0; }); }
    if (wy) { const e = app.querySelector(".wsc"); if (e) e.scrollTop = wy; }
    if (sy) { const e = app.querySelector(".sheet"); if (e) e.scrollTop = sy; }
    last = k; entry(); FL.after(); WN.after(); if (S.to) { const e = document.getElementById(S.to); S.to = 0; if (e) e.scrollIntoView(); } if (S.view.n === "type") line();
    if (window.TCApp && TCApp.awake) TCApp.awake(!S.first && S.view.n === "perform");      // inside the Android app the screen stays on while Perform is open
    if (foc) { const all = foc === 2; foc = 0; const e = app.querySelector("[data-focus]"); if (e && (all || matchMedia("(hover:hover)").matches)) { e.focus({ preventScroll: true }); if (all) e.select(); } }
    else if (fi) { const e = app.querySelector(fi); if (e) { e.focus({ preventScroll: true }); if (at != null) e.setSelectionRange(at, at); } }
  }
  function line() {                          // the editor's graph and the numbers under it
    TY.chart(S.ed, document.getElementById("tych"), TC.types().map(TY.knots), (q, o) => {
      document.getElementById("typt").innerHTML = q ? `<p><b>${q.bpm} BPM</b><span class="cap">at ${q.at}</span></p>` : '<p class="cap">Drag a point to move it. Tap the line to add one there.</p>';
      app.querySelector('[data-a="trm"]').disabled = !o.rm; app.querySelector('[data-a="tadd"]').disabled = !o.add; for (const k of ["lo", "hi"]) app.querySelector(`[data-r="${k}"]`).textContent = o[k]; });
  }
  TY.grab(app, { ed: () => S.view.n === "type" && !S.sheet && S.ed, live: line, done: draw });
  addEventListener("resize", () => { if (S.view.n === "type") line(); });
  app.addEventListener("click", e => { if (FL.quiet()) { e.preventDefault(); return; } const out = e.target.closest('a[href^="../"]'); if (out && noSignal()) { e.preventDefault(); return needsNet(); } const bar = e.target.closest("[data-seek]"); if (bar && audio.duration && PL.set) { const q = bar.getBoundingClientRect(); const R = inSet(), w = R && spot(R), f = (e.clientX - q.left) / q.width; if (w) { if (w.to) audio.currentTime = w.m.at + f * (w.to - w.m.at); } else audio.currentTime = f * audio.duration; return; } const b = e.target.closest("[data-a]"); if (!b || b.disabled) return; const [f, ...a] = b.dataset.a.split(":"); if (A[f](...a) !== 1) draw(); });
  // the mix panel and People open on Research's page: Back from there lands on this part of Settings again
  app.addEventListener("click", e => { if (e.target.closest("[data-out]")) history.replaceState(history.state, "", "#settings=research"); });
  app.addEventListener("input", e => { const i = e.target.dataset.i; if (["sq", "aq", "vq", "cq"].includes(i)) { S[i] = e.target.value; draw(); const l = app.querySelector(".f-body[data-keep],.f-sl,.f-sheet .f-in:last-child"); if (l) l.scrollTop = 0; } if (i === "thr") { prefSet("thr", e.target.value); document.getElementById("thrv").textContent = e.target.value; } if (i === "tname") S.ed.name = e.target.value; if (i === "name" || i === "rname") { const o = i === "name" ? S.nw : S.rn; o.name = e.target.value; const b = app.querySelector("[data-nm]"); if (b) b.textContent = dated(o.name, o.day); } });
  app.addEventListener("keydown", e => { if (e.key === "Enter" && ["name", "sq", "aq", "vq", "cq"].includes(e.target.dataset.i)) { e.preventDefault(); e.target.blur(); } if (e.key === "Enter" && e.target.dataset.i === "rname") { e.preventDefault(); A.renamed(S.sheet[1]); draw(); } if (e.key === "Enter" && e.target.dataset.i === "tname") { e.preventDefault(); A.tnew(); draw(); } });      // the keyboard closes, the rest of the form is in view

  /* ---------- start ---------- */
  /* back from the mix editor: a join with no mix gets the one you just approved (nothing that already has a mix changes) */
  function returned() {
    let w; try { w = JSON.parse(sessionStorage.getItem("tc-away") || "null"); sessionStorage.removeItem("tc-away"); } catch (e) {}
    const s = w && TC.show(w.set); if (!s) return; if (S.view.n === "set" && S.view.s === s.id) S.at = w.join;
    const J = s.joins.filter(j => j.status === "missing" && (!w.join || j.key === w.join) && joinMixes(s, j).length); if (!J.length) { const j = s.joins.find(x => x.key === w.join); if (w.rated === 4 && j && j.status === "missing") say("Smooth saved. This spot still needs a G6"); return needs(w); }
    TC.move(s.id, []); const t = TC.show(s.id);
    say(isOk(t) ? "Approved. Every transition in this set is approved" : `Approved. ${good(t)} of ${t.joins.length} ready`, s.id); needs(w);
  }
  // it was opened from Needs You: back there while something is left
  function needs(w) { if (!w.needs || !FL.nAlerts()) return; leave(); S.stack = []; S.view = { n: "home" }; history.replaceState({ d: 0 }, "", url(S.view)); S.sheet = ["needs"]; }
  async function loadArrivals() {
    if (noSignal()) { S.ar = { total: "", charts: [], off: 1, wanted: WN.count() }; if (S.view.n === "home") draw(); return; }
    try { const g = await AR.boot(); if (!g || !g.ok) { S.ar = { total: 0, charts: [] }; return; }
      const base = s => s.replace(/-hype$/, ""), q = AR.queue(), n = {}; q.forEach(r => { n[base(r.chart)] = (n[base(r.chart)] || 0) + 1; });
      S.ar = { total: q.length, wanted: 0, charts: [...new Set(AR.st.subs.map(base))].filter(c => n[c]).map(c => ({ slug: AR.st.subs.includes(c) ? c : c + "-hype", n: n[c], name: AR.chartName(AR.st.subs.includes(c) ? c : c + "-hype") + (AR.st.subs.includes(c) && AR.st.subs.includes(c + "-hype") ? " + Hype" : "") })) }; }
    catch (e) { S.ar = S.ar || { total: 0, charts: [] }; }
    S.ar.wanted = WN.count(); if (S.view.n !== "wanted") WN.flush(); if (!S.sheet) draw();
  }
  let mt; MU.on(() => { clearTimeout(mt); mt = setTimeout(() => { if ((D.ready || S.out) && (S.first || ["settings", "set", "listen", "perform"].includes(S.view.n))) draw(); }, 60); tend(); });
  KP.on(() => { if (D.ready && (S.first || ["home", "settings", "set", "listen", "perform"].includes(S.view.n))) draw(); if (!KP.run) tend(); yieldScan(); });
  setInterval(() => { yieldScan(); askNew(); }, 1000); document.addEventListener("visibilitychange", yieldScan);
  // the scanning page moves twice a second at most
  let scT = 0, scL = 0; SC.on(() => { const R = SC.run; if (R && R.secs) ls.set("tc-scan-s", R.secs); if (S.view.n === "settings" ? (R ? R.state + R.i : "") === scL : S.view.n !== "scan") return; clearTimeout(scT); const st = R ? R.state + R.i : ""; if (st !== scL || !R) { scL = st; draw(); } else scT = setTimeout(draw, 500); });
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); S.inst = e; if (S.view.n === "settings") draw(); });
  const changed = () => { tend(); if (S.ar && S.ar.off && !noSignal()) { S.ar = null; loadArrivals(); } if (S.view.n !== "load" && S.view.n !== "gate") draw(); };
  TC.on(changed, t => say(t));
  // signed out: the welcome screen, where signing in is the first step. Music connected before signing in stays connected
  async function welcome() {
    S.out = S.first = true; if (!ls.get("tc-music-asked", 0)) ls.set("tc-setup", 1);
    S.view = { n: "home" }; history.replaceState({ d: 0 }, "", location.pathname + location.search + location.hash); history.pushState({ d: 0, first: true }, "", location.href);
    const music = MU.start(); getFree(); draw(); shell(); if (await music) { if (MU.S.dropbox.error) S.sheet = ["src", "dropbox"]; else A.dbdir("dropbox"); } draw();
  }
  /* Where you were, kept on the phone whenever the app leaves the front, so a restart (the phone closed the app, the app loaded
     newer pages, an update) opens on the same set, page, open list and place in it (Bill, 28 Dec 2026). Only screens that
     hold nothing half done, and only for four hours: after that the app opens on Home as before. */
  const PLACE = "tc-place", STAY = ["set", "settings", "wanted", "charts", "perform"], PANELS = ["add", "pick", "songs"], LISTB = ".f-body,.f-sl,.body", SHEETB = ".sheet,.f-sheet .f-in:last-child";
  function keepPlace() {
    if (!D.ready || S.first || S.out) return;
    const B = app.querySelector(LISTB), H = app.querySelector(SHEETB);
    ls.set(PLACE, { t: Date.now(), me: D.me, views: S.stack.concat([S.view]), sheet: S.sheet, aq: S.aq, y: B ? B.scrollTop : 0, sy: H ? H.scrollTop : 0 });
  }
  addEventListener("pagehide", () => { keepPlace(); if (D.ready) WN.flush(); if (D.ready && S.view.n === "set") { const s = TC.show(S.view.s); if (s && s.dirty) TC.save(s.id); } }); document.addEventListener("visibilitychange", () => { if (document.hidden) keepPlace(); else try { localStorage.removeItem(PLACE); } catch (e) {} });      // back at the front: that note is old the moment you move on
  // asked: the set the address names, "-" for another screen it names, "" for none. A place in another set than the address asks for is not used.
  function wasAt(asked) {
    const p = ls.get(PLACE, null); ls.set(PLACE, null);
    if (!p || p.me !== D.me || !Array.isArray(p.views) || !(Date.now() - p.t < 4 * 3600e3) || asked === "-") return null;
    const V = []; for (const v of p.views) { if (!v || v.n === "home") continue; if (!STAY.includes(v.n) || v.s && !TC.show(v.s)) break; V.push(v); }
    const set = (V.find(v => v.s) || {}).s || "";
    if (!V.length || asked && asked !== set) return null;
    const whole = V.length === p.views.filter(v => v && v.n !== "home").length, sh = whole && Array.isArray(p.sheet) && PANELS.includes(p.sheet[0]) ? p.sheet : null;
    return { views: V, sheet: sh, aq: sh && p.aq || "", y: whole ? p.y : 0, sy: sh ? p.sy : 0 };
  }
  async function boot() {
    // the phone closed the app while a mix or Arrivals was open in the background: back there (those pages note it)
    try { const u = JSON.parse(localStorage.getItem("tc-place-url") || "null"); localStorage.removeItem("tc-place-url");
      if (u && navigator.onLine !== false && Date.now() - u.t < 4 * 3600e3 && !location.hash && !location.search && /^(festival-radar\/|[^/]*\/)?(research-next\.html|arrivals\/(audition\.html)?)\?[^#]*from=tower/.test(u.u)) {
        // as its own step after this page has loaded, so the phone's Back leads here again: to the set the mix belongs to, else Home
        const to = "../" + u.u.replace(/^.*?(research-next\.html|arrivals\/)/, "$1"), set = (/[?&]set=([\w~.:-]+)/.exec(to) || [])[1];
        if (set) history.replaceState(history.state, "", "#set=" + set);
        if (document.readyState !== "complete") await new Promise(r => addEventListener("load", r, { once: true }));
        setTimeout(() => { location.href = to; }, 0); return; } } catch (e) {}
    draw();
    const here = Promise.all([KP.start(), SC.start()]);
    // with no signal, or one too weak to answer, it opens from what the phone kept
    const online = (async () => { const g = await TC.boot(); if (g === "ok") await TC.load(); return g; })().catch(() => "error"), slow = new Promise(r => setTimeout(r, 6000, "slow"));
    await here;
    /* What the phone kept shows at once, and the answer replaces it when it comes: a slow phone showed nothing for up to 6 seconds here.
       Not when coming back from a mix, or to a set this phone's copy doesn't hold: those need the answer first. */
    const to = /^#set=(.+)$/.exec(location.hash), away = sessionStorage.getItem("tc-away"), was = ls.get(PLACE, null), need = new Set(to ? [decodeURIComponent(to[1])] : []);
    if (was && Date.now() - was.t < 4 * 3600e3 && Array.isArray(was.views)) for (const v of was.views) if (v && v.s) need.add(v.s);      // where you were (wasAt)
    const knows = s => [...need].every(x => s.sets.some(([id]) => id === x));
    const soon = navigator.onLine !== false && !away && await Promise.race([online.then(() => false), new Promise(r => setTimeout(r, 300, true))]) && await TC.recall(knows) && !!D.early;
    if (soon) {
      const lost = async () => { stop(); if (!await KP.get("snap")) return location.reload(); S.view = { n: "gate" }; draw(); };      // signed out, or no longer invited
      Promise.race([online, slow]).then(x => { if ((x === "slow" || x === "error") && D.early) { D.old = D.early; D.early = false; D.offline = true; changed(); TC.poll(); } });
      online.then(x => { if (x === "ok") changed(); else if (x === "signin" || x === "invite") { S.gate = x; lost(); } });
    }
    let g = soon ? "ok" : navigator.onLine === false && await TC.recall() ? "kept" : await Promise.race([online, slow]);
    if (g === "slow" || g === "error") g = await TC.recall() ? D.old ? "kept" : "ok" : g === "slow" ? await online : g;
    if (g === "kept") online.then(x => { if (x === "ok") changed();      // the late answer shows the moment it arrives, not at the next 30 second check
      else if (x === "signin" || x === "invite") { S.gate = x; stop(); S.view = { n: "gate" }; draw(); } });
    else if (g === "signin" && MU.kinds().length) return welcome();
    else if (g !== "ok") { S.gate = g; S.view = { n: "gate" }; return draw(); }
    const m = /^#set=(.+)$/.exec(location.hash), prefs = location.hash === "#settings", part = (/^#settings=(arrivals|research)$/.exec(location.hash) || [])[1];
    // asked once on each phone, before anything else; not with no signal, and not where music is connected already
    const music = MU.start(); let went = null;
    if (!D.old && !ls.get("tc-music-asked", 0) && MU.kinds().length) { went = await music; if (went || !wired() || ls.get("tc-setup", 0)) S.first = true; else ls.set("tc-music-asked", 1); }
    // opened from the gear of Audition or a mix: Settings, at their part. Back, the button or the phone's own, returns there
    S.ext = !!part && !S.first; S.view = { n: S.ext ? "settings" : "home" }; history.replaceState({ d: 0 }, "", location.pathname + location.search + (S.ext ? location.hash : ""));
    const P = !S.first && wasAt(m ? decodeURIComponent(m[1]) : prefs || part ? "-" : "");
    if (P) { P.views.forEach(nav); S.sheet = P.sheet; S.aq = P.aq; }
    else { if (prefs) nav({ n: "settings" });
      if (m) { const id = decodeURIComponent(m[1]), s = TC.show(id); if (s) nav({ n: "set", s: id }); } }
    if (S.first) history.pushState({ d: S.stack.length, first: true }, "", url(S.view));      // so Back closes a panel here instead of leaving
    FL.recover(); if (!D.old && !S.ext) returned(); getFree();
    try { draw(); } catch (e) { if (!P) throw e; S.stack = []; S.sheet = null; S.view = { n: "home" }; draw(); }      // a place that can't be drawn any more: Home
    if (S.ext) document.getElementById("set-" + part).scrollIntoView();
    if (P) { const B = app.querySelector(LISTB), H = app.querySelector(SHEETB); if (B && P.y) B.scrollTop = P.y; if (H && P.sy) H.scrollTop = P.sy; }
    shell(); if (S.at) { const e = [...app.querySelectorAll("[data-jn]")].find(x => x.dataset.jn === S.at); S.at = null; if (e) e.scrollIntoView({ block: "center" }); } loadArrivals(); TC.poll(); if (!D.old) SC.share(TC.sb, D.me);
    if (went || await music) { if (!S.first) nav({ n: "settings" }); if (MU.S.dropbox.error) S.sheet = ["src", "dropbox"]; else A.dbdir("dropbox"); draw(); }
  }
  addEventListener("pageshow", e => { if (e.persisted) location.reload(); });      // back from another page: show what changed there
  document.addEventListener("visibilitychange", () => { if (!document.hidden && D.ready) { if (KP.net) KP.error = ""; TC.poll(true); SC.share(TC.sb, D.me); loadArrivals(); tend(); } });
  addEventListener("online", () => { if (KP.net) KP.error = ""; TC.poll(); SC.share(TC.sb, D.me); tend(); });
  // the app's own files, kept on the phone by sw.js; asked to look for newer ones each time it opens with a signal
  async function shell() {
    try {
      const has = async () => { S.shell = !!(await caches.match(new URL("./", location.href.split(/[?#]/)[0]).href)); draw(); };
      if (navigator.serviceWorker) { const had = navigator.serviceWorker.controller; await navigator.serviceWorker.register("sw.js"); const r = await navigator.serviceWorker.ready; await has(); if (had && !D.old) r.active.postMessage("fresh");
        // left open, the app would show old pages for days: each time it comes back to the front it looks again, and loads the newer pages when no music plays
        let newer = false, asked = Date.now();
        // Only on the home screen with nothing open: in a set or any other screen it would throw away the place you were at
        // (Bill, 28 Dec 2026: back from another app in the middle of picking songs, the whole thing started over)
        const again = () => { if (!newer || document.hidden || S.view.n !== "home" || S.sheet || (navigator.mediaSession || {}).playbackState === "playing" || SC.run && SC.run.state !== "paused" || Date.now() - (+sessionStorage.getItem("tc-again") || 0) < 60000) return; sessionStorage.setItem("tc-again", Date.now()); location.reload(); };
        navigator.serviceWorker.addEventListener("message", e => { if (e.data === "newer") { newer = true; again(); } });
        document.addEventListener("visibilitychange", () => { if (document.hidden || D.old) return; again(); if (Date.now() - asked > 60000 && navigator.serviceWorker.controller) { asked = Date.now(); navigator.serviceWorker.controller.postMessage("fresh"); } }); }
    } catch (e) {}
  }
  const X = { app, S, V, H, A, PL, P, D, MU, KP, SC, SEC, STYLE, ic, esc, pl, nav, say, draw, stop, place, wide, wave, left, isOk, goal, sn, free, today, prior, usable, lib, byFit, unscanned, canHear, styleOf, ends, joinMixes, research, noSignal, reading, soon, wired, canCopy, queue, playFrom, pcNote, performBody, playOne(ref, e) { Object.assign(PL, { set: null, one: ref }); start(e); }, only, srcAlso, srcAsk, cloud, loadArrivals,
    arrivals, library: () => D.lib.length ? D.lib : Object.values(D.songs).map(x => lib(x.id)), option: id => [...D.five.values()].flat().find(o => o.id === id) };
  const FL = TCFlow(X), WN = TCWanted(X, FL);
  boot();
})();
