/* Play offline (Bill, 26 Dec 2026): songs and mixes copied to this phone, so they play with no signal, from tower/ and from
   research-next.html (music.js asks here first). A copy is the exact file, byte for byte. It is only called ready after it
   was read back from the phone and the browser could open it. Copies stay on this phone; nothing is uploaded.
   In the Android app, songs go in Tower Control's own folder once the user has chosen where (TCLib, app-shell.js; Bill, 27 Dec
   2026): each song once, whatever sets it is in. Until then, in a browser, and always for mixes, they stay in the page's storage. */
(function () {
  "use strict";
  const fold = n => String(n).normalize("NFC").toLowerCase(), wait = ms => new Promise(r => setTimeout(r, ms));
  const K = { have: new Map(), want: { sets: {}, research: null }, run: null, error: "", tried: new Set() };
  // have: key -> { key, kind, name, size, at, bad, lib }   lib: the song's file name in the Tower Control folder
  // folder: { name } once chosen and there; lost: chosen before, but not there now (a drive that isn't plugged in)   want: the keys each set, and Research, needs
  let change = () => {}, byName = new Map();

  /* ---------- the store: what a copy is (info) apart from its bytes (blob), always written together ---------- */
  let dbp;
  const open = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open("tc-keep", 1); r.onupgradeneeded = () => ["info", "blob", "kv"].forEach(s => r.result.createObjectStore(s)); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = async (stores, mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(stores, mode), q = f(t); t.oncomplete = () => ok(q && q.result); t.onabort = t.onerror = () => no(t.error || new Error("not saved")); }); };
  const get = k => tx("kv", "readonly", t => t.objectStore("kv").get(k)).catch(() => undefined), put = (k, v) => tx("kv", "readwrite", t => t.objectStore("kv").put(v, k)), drop = k => tx("kv", "readwrite", t => t.objectStore("kv").delete(k)).catch(() => {});
  const blob = async key => { const x = K.have.get(key); if (x && x.lib) return TCLib.read("Songs", x.lib).catch(e => { folder(); throw e; });
    const b = await tx("blob", "readonly", t => t.objectStore("blob").get(key)); if (!b) throw new Error("not on this phone any more"); return b; };
  const index = () => { byName = new Map(); K.have.forEach(x => { if (x.kind === "song" && !x.bad) (byName.get(fold(x.name)) || byName.set(fold(x.name), []).get(fold(x.name))).push(x); }); };
  const load = async () => {
    try {
      const at = K.folder && await TCLib.list("Songs").then(L => new Map(L.map(f => [f.n, f.size])), () => { K.folder = null; return null; });
      const [info, keys] = await Promise.all([tx("info", "readonly", t => t.objectStore("info").getAll()), tx("blob", "readonly", t => t.objectStore("blob").getAllKeys())]), there = new Set(keys);
      K.have = new Map(info.filter(x => x.bad || there.has(x.key) || (x.lib && at && at.get(x.lib) === x.size)).map(x => [x.key, x])); K.want = Object.assign({ sets: {}, research: null }, await get("want"));
      // songs already in the folder, from before the app was installed again
      if (at) { info.forEach(x => at.delete(x.lib)); for (const [n, size] of at) if (/\.(mp3|m4a|aac|flac|wav|aiff?|ogg|opus)$/i.test(n) && size > 0 && !K.have.has(songKey(n, size))) { const x = { key: songKey(n, size), kind: "song", name: n, size, at: Date.now(), lib: n }; K.have.set(x.key, x); await tx("info", "readwrite", t => t.objectStore("info").put(x, x.key)); } }
      index();
      if (navigator.storage && navigator.storage.persisted) K.safe = await navigator.storage.persisted().catch(() => false);     // true: the browser promised not to clear the copies to make room
    } catch (e) { K.off = true; }             // no storage here (a private window): nothing can be kept
  };
  // is the folder there, and what is in it. Asked when the app opens, after choosing it, and when a song in it can't be read
  let asking = null;
  const folder = async chosen => { if (chosen && asking) await asking; return asking ||= (async () => {
    if (window.TCLib) { K.folder = await TCLib.where().catch(() => null); if (K.folder && chosen) { await put("folder", 1); await drop("setcopies"); K.error = ""; } }
    await load(); if (window.TCLib) { K.lost = !K.folder && !!await get("folder"); if (!K.lost && K.error === LOST) K.error = ""; }
  })().finally(() => { asking = null; if (started) change(); }); };
  let started;
  const start = () => started ||= Promise.race([folder(), wait(4000)]);

  const songKey = (name, size) => `s:${fold(name)}|${size || 0}`;
  const mixKey = o => `m:${o.id}|${((o.data || {}).live || {}).fp || (o.data || {}).fp || o.preview_path || ""}`;
  // the copy of a song, as music.js hands files out; a size means exactly that file
  function song(name, size) {
    const L = byName.get(fold(name)) || [], x = size ? L.find(y => y.size === size) : L.at(-1);
    return x ? { kind: "kept", name: x.name, size: x.size, folder: "", blob: () => blob(x.key) } : null;
  }
  const mix = o => { const x = K.have.get(mixKey(o)); return x && !x.bad ? () => blob(x.key) : null; };

  /* ---------- copying ---------- */
  // a file from the internet in pieces, so progress shows and a connection that dies is noticed
  async function pull(url, size, tell, signal) {
    const c = new AbortController(), stop = () => c.abort(); let t; signal.addEventListener("abort", stop);
    const alive = () => { clearTimeout(t); t = setTimeout(stop, 30000); };
    try {
      alive(); const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw Object.assign(new Error("HTTP " + r.status), { status: r.status });
      const rd = r.body.getReader(), L = []; let n = 0;
      for (;;) { alive(); const { done, value } = await rd.read(); if (done) break; L.push(value); n += value.length; tell(n); }
      const want = size || +r.headers.get("Content-Length") || 0; if (want && n !== want && !r.headers.get("Content-Encoding")) throw new Error("only part of it came");
      return new Blob(L, { type: r.headers.get("Content-Type") || "" });
    } finally { clearTimeout(t); signal.removeEventListener("abort", stop); }
  }
  const opens = b => new Promise(ok => { const a = new Audio(), u = URL.createObjectURL(b), end = v => { clearTimeout(t); a.removeAttribute("src"); URL.revokeObjectURL(u); ok(v); }, t = setTimeout(() => end(false), 20000);
    a.preload = "metadata"; a.addEventListener("loadedmetadata", () => end(a.duration > 0)); a.addEventListener("error", () => end(false)); a.src = u; });
  const LOST = "The Tower Control folder isn't there. Plug the drive in, or choose the folder again.";
  const full = e => /quota|ENOSPC|no space/i.test(`${(e || {}).name} ${(e || {}).message}`);
  const same = async (a, b) => { if (a.size !== b.size) return false; for (let i = 0; i < a.size; i += 4e6) { const [x, y] = await Promise.all([a, b].map(async f => new Uint8Array(await f.slice(i, i + 4e6).arrayBuffer()))); if (x.some((v, k) => v !== y[k])) return false; } return true; };
  // into the folder, and only called there once it was read back and is the same, byte for byte
  async function shelve(x, b) {
    try { const n = await TCLib.write("Songs", x.name, b); if (!await same(b, await TCLib.read("Songs", n))) throw new Error("not the same"); return n; }
    catch (e) { K.folder = await TCLib.where().catch(() => null); K.lost = !K.folder; if (K.lost) e.lost = 1; else if (!full(e)) { e.final = 1; e.shelf = `Some songs couldn't be saved in the Tower Control folder (${e.message}).`; } throw e; }
  }
  // songs copied before there was a folder move into it, one at a time, while nothing plays; the old copy goes last
  let moving = false;
  async function move(busy) {
    if (moving || K.run || !K.folder || K.error) return; moving = true; let n = 0;
    try {
      for (const x of [...K.have.values()].filter(x => x.kind === "song" && !x.bad && !x.lib)) {
        if (K.run || busy()) break; const lib = await shelve(x, await blob(x.key)), y = Object.assign({}, x, { lib });
        await tx(["info", "blob"], "readwrite", t => { t.objectStore("info").put(y, y.key); t.objectStore("blob").delete(y.key); }); K.have.set(y.key, y); n++;
      }
    } catch (e) { if (e.shelf && !K.error) { K.error = e.shelf; n++; } } finally { moving = false; index(); if (n) change(); }
  }
  async function save(job, b) {
    const x = { key: job.key, kind: job.kind, name: job.name, size: b.size, at: Date.now() };
    if (K.folder && job.kind === "song" && await opens(b)) {
      x.lib = await shelve(x, b); await tx(["info", "blob"], "readwrite", t => { t.objectStore("info").put(x, x.key); t.objectStore("blob").delete(x.key); }); K.have.set(x.key, x); index(); return;
    }
    await tx(["info", "blob"], "readwrite", t => { t.objectStore("info").put(x, x.key); t.objectStore("blob").put(b, x.key); });
    if (!await opens(await tx("blob", "readonly", t => t.objectStore("blob").get(x.key)))) {     // the phone can't play it: say so, and don't keep the space
      x.bad = /\.aiff?$/i.test(x.name) ? "This phone can't play AIFF files" : "This phone can't open this file";
      await tx(["info", "blob"], "readwrite", t => { t.objectStore("info").put(x, x.key); t.objectStore("blob").delete(x.key); });
    }
    K.have.set(x.key, x); index();
  }
  let lock = null; const awake = async on => { try { if (!on) { if (lock) await lock.release(); lock = null; } else if (!document.hidden && navigator.wakeLock) lock = await navigator.wakeLock.request("screen"); } catch (e) {} };
  document.addEventListener("visibilitychange", () => { if (K.run && !document.hidden) awake(true); });
  /* jobs: [{ key, kind, name, size, get(tell, signal) -> Blob }], one after another. What is copied stays when it stops half way,
     and the next go carries on from there. byHand: a tap, so what failed before is tried again. */
  async function go(jobs, byHand) {
    if (byHand) K.tried.clear();
    jobs = jobs.filter(j => !K.tried.has(j.key) && !(K.have.has(j.key) && !(byHand && K.have.get(j.key).bad)));
    if (K.run || K.off || !jobs.length) return;
    if (K.lost && jobs.some(j => j.kind === "song")) { if (K.error !== LOST) { K.error = LOST; change(); } return; }
    const c = new AbortController(), R = K.run = { n: jobs.length, i: 0, name: "", done: 0, now: 0, total: jobs.reduce((t, j) => t + (j.size || 0), 0), stop: () => c.abort() }; K.error = ""; change();
    let at = 0; const tell = n => { R.now = n; if (Date.now() - at > 500) { at = Date.now(); change(); } };
    awake(true);
    try {
      if (navigator.storage && navigator.storage.persist) K.safe = await navigator.storage.persist().catch(() => false);      // so the browser doesn't clear it to make room
      const e = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate().catch(() => null) : null;
      const here = K.folder ? jobs.reduce((t, j) => t + (j.kind === "song" ? 0 : j.size || 0), 0) : R.total;      // what goes in the page's own storage
      if (e && e.quota && e.quota - e.usage < here * 1.02) throw Object.assign(new Error("quota"), { left: e.quota - e.usage });
      for (const j of jobs) {
        R.name = j.name; R.now = 0; change();
        for (let k = 0; ; k++) {
          try { await save(j, await j.get(tell, c.signal)); break; }
          catch (x) {
            if (c.signal.aborted || full(x) || (x || {}).gone || (x || {}).lost) throw x;
            if (k < 2 && !x.final) { await wait(1500 * (k + 1)); if (c.signal.aborted) throw x; continue; }
            K.tried.add(j.key); if (x.shelf) K.error = x.shelf; if (!x.final && !x.status) throw Object.assign(x, { net: 1 }); break;       // this file can't be had: the others go on
          }
        }
        R.i++; R.done += j.size || 0;
      }
    } catch (x) {
      K.error = c.signal.aborted ? "" : full(x) ? "There isn't enough free space on this phone." : x.lost ? LOST : x.gone ? "Sign in to your music again, then continue." : "The connection was lost. What was copied is kept."; K.net = !!x.net;
    } finally { K.run = null; awake(false); change(); }
  }
  /* ---------- what is wanted, and clearing out what nobody wants ---------- */
  async function wants(f) { f(K.want); await put("want", K.want).catch(() => {}); }
  // songs are never cleared by themselves: a copy may be the only one left (Bill, 27 Dec 2026: "We can never delete files"), and
  // nothing in the app offers it. Only mixes nobody needs go, which the app made and can make again
  async function prune() {
    const keep = new Set([...Object.values(K.want.sets).flat(), ...(K.want.research || [])]), out = [...K.have].filter(([k, x]) => !keep.has(k) && x.kind !== "song").map(([k]) => k); if (!out.length) return;
    await tx(["info", "blob"], "readwrite", t => { for (const k of out) { t.objectStore("info").delete(k); t.objectStore("blob").delete(k); } });
    out.forEach(k => K.have.delete(k)); index(); change();
  }
  /* a copy of every set beside the songs; the account keeps the main one. A set keeps its first file name, so a new name for the
     set doesn't leave a second copy, and only sets that changed are written */
  let writing = false;
  async function sets(L) {
    if (!K.folder || writing) return; writing = true;
    try {
      const was = await get("setcopies") || {}, names = new Set(Object.values(was).map(x => x.n)); let n = 0;
      for (const { id, name, text } of L) {
        let h = 5381; for (let i = 0; i < text.length; i++) h = (h * 33 ^ text.charCodeAt(i)) >>> 0; h += "|" + text.length; if (was[id] && was[id].h === h) continue;
        let f = was[id] && was[id].n; if (!f) { const b = name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").trim().slice(0, 100) || "Set"; f = b + ".json"; for (let i = 2; names.has(f); i++) f = `${b} ${i}.json`; names.add(f); }
        await TCLib.put("Sets", f, text); was[id] = { n: f, h }; n++;
      }
      if (n) await put("setcopies", was);
    } catch (e) {} finally { writing = false; }
  }
  const used = () => { let n = 0, b = 0; K.have.forEach(x => { if (!x.bad) { b += x.size; if (x.kind === "song") n++; } }); return { songs: n, bytes: b }; };
  window.TCKeep = Object.assign(K, { start, song, mix, songKey, mixKey, go, pull, wants, prune, used, look: folder, move, sets, get, put, drop, on(f) { change = f; } });
})();
