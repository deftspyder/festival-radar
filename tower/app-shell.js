/* Inside the Tower Control Android app (Bill, 26 Dec 2026: "we will do them all"). In a browser this file does nothing.
   The pages and the player are the same as in the browser. The app gives them what a browser on Android can't:
   - sound that keeps playing with the screen off, and the lock screen's buttons (its media service);
   - a music folder or USB drive that is chosen once and remembered;
   - the account's session, after signing in in the phone's own browser (app-signin.html).
   What the app offers is window.TowerApp; the contract is docs/contracts/android-app.md in the Tower Control repo. */
(function () {
  "use strict";
  const A = window.TowerApp;
  /* Dropbox connected from inside the app: its sign-in runs in the phone's own browser (Dropbox's page, above all with
     Google, doesn't work inside an app), so Dropbox's answer arrives in this browser. An answer to something this tab
     never asked goes on to the page that hands it to the app. A browser's own connection (it asked, in this tab) is untouched. */
  if (!A) { try {
    const q = new URLSearchParams(location.search);
    if (/Android/.test(navigator.userAgent) && q.has("state") && (q.has("code") || q.has("error")) && !sessionStorage.getItem("tc-dbx-go")) {
      location.replace("app-signin.html?dropbox=1&" + new URLSearchParams([...q].filter(([k]) => k === "state" || k === "code" || k === "error")));
    }
  } catch (e) {} }
  if (!A || !A.call) return;

  /* ---------- the session from signing in: in place before the page asks who is signed in ---------- */
  try { const s = A.takeSession(); if (s) { const { k, v } = JSON.parse(s); if (/^sb-[a-z0-9]+-auth-token$/.test(k)) localStorage.setItem(k, v); } } catch (e) {}

  /* ---------- asking the app something ---------- */
  const waiting = new Map(); let n = 0;
  const ask = (name, args) => new Promise((yes, no) => { const id = "c" + (++n); waiting.set(id, { yes, no }); A.call(id, name, JSON.stringify(args || {})); });
  window.__tcAppReply = (id, value, error) => { const w = waiting.get(id); if (!w) return; waiting.delete(id); error ? w.no(Object.assign(new Error(error), { name: error === "gone" ? "NotFoundError" : "Error" })) : w.yes(value); };

  // the space free on this phone, in bytes, to show beside what copies songs here; an app from before 27 Dec 2026 refuses it
  window.TCFree = () => ask("storage.free");
  // and its whole storage, from app 1.7
  window.TCTotal = () => ask("storage.total");

  /* ---------- Tower Control's own folder on the phone: synced songs and copies of sets (Bill, 27 Dec 2026; keep.js uses it) ----------
     The user chooses where it goes, once. Nothing here can delete a file: the app has no call for it. */
  const PIECE = 512 * 1024, text64 = b => new Promise((yes, no) => { const r = new FileReader(); r.onload = () => yes(String(r.result).split(",")[1] || ""); r.onerror = () => no(r.error); r.readAsDataURL(b); });
  if (A.libUrl) window.TCLib = {
    where: () => ask("lib.where"), pick: () => ask("lib.pick", { fresh: true }), list: dir => ask("lib.list", { dir }), put: (dir, name, text) => ask("lib.put", { dir, name, text }),
    async read(dir, name) { const r = await fetch(A.libUrl(dir, name)); if (!r.ok) throw Object.assign(new Error("gone"), { name: "NotFoundError" }); return r.blob(); },
    // the name it ended up with: another file may have that name already, and is never replaced
    async write(dir, name, b) {
      // the app refuses slashes, a dot in front and very long names
      const end = (/\.\w{1,8}$/.exec(name) || [""])[0]; name = (name.slice(0, name.length - end.length).replace(/[\/\\]/g, "_").replace(/^\.+/, "").slice(0, 180) || "Song") + end;
      const { id, have, name: there } = await ask("lib.begin", { dir, name, size: b.size }); if (have) return there;      // that file is in the folder already
      try { for (let i = 0; i < b.size; i += PIECE) await ask("lib.append", { id, b64: await text64(b.slice(i, i + PIECE)) }); return (await ask("lib.finish", { id })).name; }
      catch (e) { ask("lib.cancel", { id }).catch(() => {}); throw e; }
    },
  };

  /* ---------- a folder the app remembers, shaped like the browser's own folder handles (music.js reads either) ---------- */
  // Only plain values are kept on a handle, so the page can store one and get it back with dir()
  class AppFile {
    constructor(key, d) { this.tcApp = 1; this.kind = "file"; this.key = key; this.name = d.n; this.doc = d.d; this.size = d.size; }
    async getFile() { const r = await fetch(A.fileUrl(this.key, this.doc)); if (!r.ok) throw Object.assign(new Error("gone"), { name: "NotFoundError" }); return new File([await r.blob()], this.name); }
  }
  class AppDir {
    constructor(key, name, doc) { this.tcApp = 1; this.kind = "directory"; this.key = key; this.name = name; this.doc = doc; }
    async *values() { for (const d of await ask("folder.list", { key: this.key, doc: this.doc })) yield d.dir ? new AppDir(this.key, d.n, d.d) : new AppFile(this.key, d); }
    async queryPermission() { return "granted"; }       // Android keeps the permission; a drive that isn't plugged in fails when read
    async requestPermission() { return "granted"; }
  }
  const asked = new Set();
  // the first ask for a kind of folder gives the remembered one without a chooser; asking again opens the chooser
  window.showDirectoryPicker = async opt => {
    const key = String((opt || {}).id || "tc-folder").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40) || "tc-folder", fresh = asked.has(key); asked.add(key);
    let f; try { f = await ask("folder.pick", { key, fresh }); } catch (e) { if (fresh || e.name !== "NotFoundError") throw e; f = await ask("folder.pick", { key, fresh: true }); }
    if (!f) throw Object.assign(new Error("No folder chosen"), { name: "AbortError" });
    return new AppDir(f.key, f.name, f.doc);
  };
  // a handle that came back from the page's own storage has lost its functions
  window.TCAppDir = d => d && d.tcApp && !d.values ? (asked.add(d.key), new AppDir(d.key, d.name, d.doc)) : d;

  /* ---------- what plays, for the lock screen and for staying alive with the screen off ---------- */
  const H = {}, media = new Set(), players = new Set(); let meta = null, state = "none", stopped = [];
  // the lock screen's buttons: the page registers them as in a browser (nowplaying.js)
  const real = navigator.mediaSession, set0 = real && real.setActionHandler ? real.setActionHandler.bind(real) : null;
  const session = {
    setActionHandler(a, f) { if (f) H[a] = f; else delete H[a]; if (set0) try { set0(a, f); } catch (e) {} },
    setPositionState(s) { if (real && real.setPositionState) try { real.setPositionState(s); } catch (e) {} },
    get metadata() { return meta; }, set metadata(m) { meta = m; if (real) try { real.metadata = m; } catch (e) {} },
    get playbackState() { return state; }, set playbackState(s) { state = s; if (real) try { real.playbackState = s; } catch (e) {} },
  };
  try { Object.defineProperty(navigator, "mediaSession", { configurable: true, get: () => session }); } catch (e) {}
  if (!window.MediaMetadata) window.MediaMetadata = class { constructor(m) { Object.assign(this, { title: "", artist: "", album: "", artwork: [] }, m); } };

  // every sound the page starts: its audio elements (also the ones never put on the page) and the live player
  const play0 = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { media.add(this); return play0.apply(this, arguments); };
  function watch(C) { if (!C || C.tcApp) return; C.tcApp = 1; const create = C.create; C.create = async function () { const p = await create.apply(this, arguments); players.add(p); return p; }; }
  if (window.TcPlayer) watch(window.TcPlayer);
  else { let v; try { Object.defineProperty(window, "TcPlayer", { configurable: true, get: () => v, set: c => { v = c; watch(c); } }); } catch (e) {} }

  const sounding = () => [...media].filter(m => !m.paused && !m.ended), mixing = () => [...players].filter(p => p.playing);
  let was = null, live = false;
  function tell() {
    for (const m of media) if (m.ended || (m.paused && !m.currentSrc)) media.delete(m);
    const on = live || sounding().length + mixing().length > 0, m = meta || {}, now = [on, m.title || document.title, m.artist || ""].join("\n");
    if (now !== was) { was = now; A.playing(on, m.title || document.title, m.artist || ""); }
  }
  setInterval(tell, 500);

  // from the app: a button on the lock screen, the notification or a headset, a call, headphones pulled out
  const NAME = { play: "play", pause: "pause", next: "nexttrack", previous: "previoustrack" };
  window.__tcAppEvent = what => {
    const h = H[NAME[what]];
    if (h) try { h({ action: NAME[what] }); } catch (e) {}
    else if (what === "pause") { stopped = [...sounding(), ...mixing()]; stopped.forEach(x => x.pause()); }
    else if (what === "play") { stopped.forEach(x => { const p = x.play(); if (p && p.catch) p.catch(() => {}); }); stopped = []; }
    setTimeout(tell, 50);
  };
  let lit = false;
  window.TCApp = { version: A.version(), app: A.appVersion ? String(A.appVersion()) : "", signIn: () => A.signIn(),
    awake: on => { on = !!on; if (A.awake && on !== lit) A.awake(lit = on); },
    // live (app 1.20 on): the live player plays, or a set's next stretch is being made, with no sound element. The app then counts it as
    // playing and holds the phone's audio focus itself, so a call pauses it (nowplaying.js; an older app gets the silent sound as before).
    live: A.live ? on => { on = !!on; if (on === live) return; A.live(live = on); tell(); } : null };      // awake: the screen stays on while Perform is open (app 1.8 on; an older app sleeps as before)      // app: the installed app's version number, shown beside the logo
})();
