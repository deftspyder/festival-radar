/* Scanning songs on this phone (Bill, 27 Dec 2026: "let's build it into the app"): BPM, beats and sections, the same as the PC's
   scan, for people without a PC. One song at a time, on the graphics chip when there is one, else on one processor core, so the
   phone stays usable. Each finished song is kept in this browser at once: stopping loses only the song it was on. No song file is
   changed or uploaded. The scans themselves go to one place in the cloud, the person's own account (share, below). What the page shows is up to app.js. */
(function () {
  "use strict";
  const VERSION = 1, LOW = .3, wait = ms => new Promise(r => setTimeout(r, ms));
  const S = { have: new Map(), run: null, error: "" };
  // have: key -> { key, name, size, at, v, title, artist, cam, bpm, unsure, ... } or { ..., error }
  // run: { n, i, song, part: 0 to 1, state: "start" | "scan" | "paused" | "low", how, secs: a song on average, left: seconds or null }
  let change = () => {}, dbp;
  const open = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open("tc-scan", 1); r.onupgradeneeded = () => ["info", "rec"].forEach(s => r.result.createObjectStore(s)); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = async (stores, mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(stores, mode), q = f(t); t.oncomplete = () => ok(q && q.result); t.onabort = t.onerror = () => no(t.error || new Error("not saved")); }); };
  let started; const start = () => started ||= tx("info", "readonly", t => t.objectStore("info").getAll()).then(L => { S.have = new Map(L.filter(x => x.v === VERSION).map(x => [x.key, x])); }).catch(() => { S.off = true; });
  const key = f => `${String(f.name).normalize("NFC").toLowerCase()}|${f.size || 0}`;
  const record = async f => {                // the full analysis, as analysis/lib on the PC; one from the cloud is fetched when it is needed, then kept
    const k = key(f), had = await tx("rec", "readonly", t => t.objectStore("rec").get(k)), i = S.have.get(k); if (had || !i || !i.of || !cloud) return had;
    const { data } = await cloud.sb.from("tc_scans").select("rec").eq("user_id", cloud.uid).eq("song", k).eq("made_by", i.by).maybeSingle(); if (data && data.rec) await tx("rec", "readwrite", t => t.objectStore("rec").put(data.rec, k)).catch(() => {}); return data ? data.rec : undefined;
  };
  const left = L => L.filter(f => !S.have.has(key(f)));

  /* ---------- one song ---------- */
  const length = b => new Promise(ok => { const a = new Audio(), u = URL.createObjectURL(b), end = v => { clearTimeout(t); a.removeAttribute("src"); URL.revokeObjectURL(u); ok(v); }, t = setTimeout(() => end(0), 20000); a.preload = "metadata"; a.onloadedmetadata = () => end(a.duration); a.onerror = () => end(0); a.src = u; });
  async function sound(b) {                  // mono at 22050 Hz, as the PC hears it
    const a = await new OfflineAudioContext(1, 1, 22050).decodeAudioData(await b.arrayBuffer()), n = a.numberOfChannels, y = new Float32Array(a.length);
    for (let c = 0; c < n; c++) { const x = a.getChannelData(c); for (let i = 0; i < y.length; i++) y[i] += x[i] / n; }
    return y;
  }
  let W = null, noChip = false, cut = null;            // cut: ends what the scanner is doing, for Pause and Exit
  const drop = () => { if (W) W.terminate(); W = null; };
  const ask = (w, msg, ms, tell) => new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error("no answer")), ms), end = (f, x) => { clearTimeout(t); cut = null; f(x); }; cut = () => end(no, new Error("stopped"));
    w.onmessage = ({ data: d }) => d.error ? end(no, new Error(d.error)) : d.ready || d.result ? end(ok, d.result) : tell && tell(d); w.onerror = e => end(no, new Error(e.message || "scanner")); w.postMessage(msg, msg.y ? [msg.y.buffer] : []);
  });
  async function scanner(R) {
    if (W) return;
    for (const gpu of navigator.gpu && !noChip ? [true, false] : [false]) {
      const w = W = new Worker("scan/worker.js"); try { await ask(w, { load: true, gpu }, 90000); R.how = gpu ? "chip" : "core"; return; } catch (e) { drop(); if (R.stop || R.state === "paused") throw e; if (!gpu) throw Object.assign(e, { net: 1 }); noChip = true; }
    }
  }
  // the answer for one song: { info, rec }. What is wrong with the file itself is an answer too, so it isn't tried forever
  async function one(f, R) {
    let b; try { b = await f.blob(); } catch (e) { throw Object.assign(new Error("not reached"), { net: 1 }); }
    const info = { key: key(f), name: f.name, size: f.size || b.size, at: Date.now(), v: VERSION }, tags = await TcTags.read(b).catch(() => ({})), [k, cam] = TcTags.keyOf(tags.key);
    Object.assign(info, { title: tags.title || "", artist: tags.artist || "", key_name: k, cam });
    const d = await length(b), no = d && (d < 60 ? "Under a minute, too short to mix" : d > 1200 ? "Over 20 minutes, too long to mix" : ""); if (no) return { info: Object.assign(info, { duration: d, error: no }) };
    let y; try { y = await sound(b); } catch (e) { return { info: Object.assign(info, { error: /\.aiff?$/i.test(f.name) ? "This phone can't play AIFF files" : "This phone can't open this file" }) }; }
    if (R.stop || R.state === "paused") throw new Error("stopped");
    await scanner(R); R.state = "scan";
    const r = await ask(W, { y, tag: tags.bpm }, 300000, m => { R.part = m.what === "beats" ? m.p * .6 : .6 + m.p * .4; change(); });
    if (r.error) return { info: Object.assign(info, { error: r.error }) };
    return { info: Object.assign(info, r.measured), rec: Object.assign({ title: tags.title || f.name, key: k }, r.rec) };
  }

  /* ---------- one place for every scan (Bill, 27 Dec 2026): Tower Control repo, docs/contracts/song-scans.md ----------
     The PC's scan of a song comes first: it takes the place of this phone's own, and such a song is never scanned or sent from here.
     This phone's scans go up as its own account's, second to the PC's; the database checks each one. An entry with `of` came down
     (`by`: "pc" or another "phone" of the account), one with `sent` went up. `checked`: the cloud was asked once, so the songs it knows are
     not counted as left. Without the table nothing happens. */
  let cloud = null, sharing = null, shared = 0, more = false;
  const share = (sb, uid) => { if (!S.asked) { S.asked = true; setTimeout(() => { S.checked = true; }, 15000); } if (sb && uid) cloud = { sb, uid }; more = true; return sharing ||= (async () => { try { await start(); while (more && cloud && !S.off) { more = false; await down(cloud); await up(cloud); } } catch (e) {} finally { shared = Date.now(); sharing = null; S.checked = true; } })(); };
  const must = ({ data, error }) => { if (error) throw Object.assign(new Error(error.message), { code: error.code }); return data; };
  async function down({ sb, uid }) {
    const other = [...S.have.values()].filter(x => x.of && x.of !== uid); if (other.length) { await tx(["info", "rec"], "readwrite", t => other.forEach(x => { t.objectStore("info").delete(x.key); t.objectStore("rec").delete(x.key); })); other.forEach(x => S.have.delete(x.key)); }
    let at = null; try { const k = JSON.parse(localStorage.getItem("tc-scans-at")); if (k && k.uid === uid && S.have.size) at = k.at; } catch (e) {}
    let last = at; const from = at && new Date(Date.parse(at) - 60000).toISOString();      // a minute again: rows can land out of order
    for (let i = 0; ; i += 1000) {
      let q = sb.from("tc_scans").select("song,made_by,info,updated_at").eq("user_id", uid).is("info->>error", null); if (from) q = q.gte("updated_at", from);
      const rows = must(await q.order("updated_at").order("song").order("made_by").range(i, i + 999)) || [], put = [];
      for (const r of rows) { const h = S.have.get(r.song); last = r.updated_at; if (h && !h.error && (r.made_by === "phone" ? !h.of || h.by === "pc" : h.by === "pc" && h.up === r.updated_at)) continue; const x = Object.assign({}, r.info, { key: r.song, v: VERSION, by: r.made_by, of: uid, up: r.updated_at }); S.have.set(x.key, x); put.push(x); }
      if (put.length) { await tx(["info", "rec"], "readwrite", t => put.forEach(x => { t.objectStore("info").put(x, x.key); t.objectStore("rec").delete(x.key); })); change(); }
      if (rows.length < 1000) break;
    }
    if (last) try { localStorage.setItem("tc-scans-at", JSON.stringify({ uid, at: last })); } catch (e) {}
  }
  async function up({ sb, uid }) {
    const L = [...S.have.values()].filter(x => !x.of && !x.error && x.sent !== uid);
    const send = async P => {
      const rows = []; for (const x of P) { const rec = await tx("rec", "readonly", t => t.objectStore("rec").get(x.key)), info = Object.assign({}, x); ["key", "at", "v", "sent", "refused"].forEach(k => delete info[k]); info.scanned_at = Math.round(x.at / 1000); rows.push({ song: x.key, made_by: "phone", v: x.v, info, rec }); }
      let no = false; try { must(await sb.from("tc_scans").upsert(rows, { onConflict: "user_id,song,made_by" })); } catch (e) { if (!/^2[23]/.test(e.code || "")) throw e; if (P.length > 1) { for (const x of P) await send([x]); return; } no = true; }      // one the database doesn't take is not tried again
      const done = P.filter(x => S.have.get(x.key) === x); done.forEach(x => { x.sent = uid; if (no) x.refused = true; }); await tx("info", "readwrite", t => done.forEach(x => t.objectStore("info").put(x, x.key)));
    };
    for (let i = 0; i < L.length; i += 10) await send(L.slice(i, i + 10));
  }

  /* ---------- many songs ---------- */
  let bat = null; const battery = async () => { try { bat ||= await navigator.getBattery(); return bat; } catch (e) { return null; } };
  let lock = null; const awake = async on => { try { if (!on || S.run && S.run.quiet) { if (lock) await lock.release(); lock = null; } else if (!document.hidden && navigator.wakeLock) lock = await navigator.wakeLock.request("screen"); } catch (e) {} };
  document.addEventListener("visibilitychange", () => { if (S.run && !document.hidden && S.run.state !== "paused") awake(true); });
  let wake = null; const held = R => new Promise(r => { wake = r; }).then(() => { wake = null; });
  /* files: [{ name, size, title, blob() }], as music.js hands them out. Songs already scanned are passed over, so it goes on
     where it stopped. own: the person started it, so the screen stays on. Resolves when it is done or stopped. */
  async function go(files, own) {
    await start(); if (S.run || S.off) return; const L = left(files), R = S.run = { n: files.length, i: files.length - L.length, song: null, part: 0, state: "start", how: "", left: null, own: !!own, quiet: !own }; S.error = ""; change(); awake(true);
    let took = [], failed = 0, ownWill = false;
    try {
      for (let j = 0; j < L.length && !R.stop;) {
        const q = await battery(); if (q && q.level < LOW && !q.charging && !ownWill && R.state !== "paused") { R.state = "low"; R.low = () => { if (q.charging || q.level >= LOW) resume(); }; q.addEventListener("chargingchange", R.low); }
        if (R.state === "paused" || R.state === "low") { const low = R.state === "low"; drop(); awake(false); change(); await held(R); if (R.low) q.removeEventListener("chargingchange", R.low); R.low = null; if (low && q.level < LOW && !q.charging) ownWill = true; if (R.stop) break; awake(true); }
        const f = L[j], t = Date.now(); R.song = f; R.part = 0; R.state = W ? "scan" : "start"; change();
        try {
          const a = await one(f, R); if (R.stop) break;
          await tx(["info", "rec"], "readwrite", t => { t.objectStore("info").put(a.info, a.info.key); if (a.rec) t.objectStore("rec").put(a.rec, a.info.key); });
          S.have.set(a.info.key, a.info); failed = 0; j++; R.i++; if (Date.now() - shared > 60000) share(); if (a.rec) { took = [...took.slice(-9), Date.now() - t]; R.secs = took.reduce((x, y) => x + y, 0) / took.length / 1000; } R.left = R.secs ? R.secs * (L.length - j) : null; if (R.state === "scan") R.part = 0; change();
        } catch (e) {
          if (R.stop) break; if (R.state === "paused") continue;
          drop(); if (/quota/i.test(`${e.name} ${e.message}`)) throw Object.assign(e, { full: 1 });
          if (++failed < 3) { if (R.how === "chip") noChip = true; await wait(1500 * failed); continue; }          // the chip gave up on it: one core from now on
          if (e.net) throw e; const info = { key: key(f), name: f.name, size: f.size || 0, at: Date.now(), v: VERSION, error: "This song couldn't be analyzed" }; S.have.set(info.key, info); failed = 0; j++; R.i++;      // not saved: tried again next time
        }
      }
    } catch (e) { S.error = e.full ? "There isn't enough free space on this phone." : "The connection was lost. Songs already analyzed are kept."; }
    finally { drop(); awake(false); S.run = null; change(); share(); }
  }
  function pause() { const R = S.run; if (!R || R.state === "paused" || R.state === "low") return; R.state = "paused"; R.part = 0; if (cut) cut(); drop(); change(); }
  function resume() { const R = S.run; if (!R || !wake && R.state !== "paused") return; R.state = "start"; if (wake) wake(); change(); }
  function quiet(on) { const R = S.run; if (R) { R.quiet = on; awake(!on && R.state !== "paused" && R.state !== "low"); } }
  function stop() { const R = S.run; if (!R) return; R.stop = true; if (cut) cut(); drop(); if (wake) wake(); }
  window.TCScan = Object.assign(S, { start, share, go, pause, resume, stop, quiet, left, key, record, on(f) { change = f; } });
})();
