/* Where your music is (Bill, 24 Dec 2026): a folder on this phone, a USB drive, Dropbox, Google Drive. Used by tower/ and by
   research-next.html. Only reads: nothing here can write, move or upload a file, and what it knows stays in this browser.
   A song is found by its file name, which your PC sends in its song list (tc_sets row "_library").
   Phone and USB: Chrome can keep the folder, but may ask again on a later visit; a browser that can't keep it uses the
   folder for this visit only. Dropbox: sign-in on Dropbox's own page (OAuth code with PKCE, read-only permissions).
   Google Drive: Google's own sign-in window, read-only; it lasts an hour, then the next tap signs in again. */
(function () {
  "use strict";
  const DROPBOX_KEY = window.TC_DROPBOX_KEY || "pxjeoa4f8q5ysrg";   // the public App key of the Dropbox app (never the App secret); empty = Dropbox isn't offered
  const DRIVE_CLIENT = window.TC_DRIVE_CLIENT || "";      // the public client ID of the Google sign-in; empty = Google Drive isn't offered
  const AUDIO = /\.(mp3|flac|wav|aiff?|m4a|aac|ogg)$/i, fold = n => String(n).normalize("NFC").toLowerCase();
  const NAMES = { phone: "This phone", usb: "USB drive", dropbox: "Dropbox", drive: "Google Drive" }, CLOUD = { dropbox: !!DROPBOX_KEY, drive: !!DRIVE_CLIENT };
  const S = {}; for (const k of Object.keys(NAMES)) S[k] = { status: "off", folder: "", files: new Map(), n: 0, error: "" };
  // status: off, ask (known, one tap to open it again), reading, on, gone (known, but not there now)
  let change = () => {};

  /* ---------- a small store that can hold folder handles ---------- */
  let dbp;
  const idb = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open("tc-music", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const kv = async (mode, f) => { const d = await idb(); return new Promise((ok, no) => { const q = f(d.transaction("kv", mode).objectStore("kv")); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); };
  const get = k => kv("readonly", s => s.get(k)).catch(() => undefined), put = (k, v) => kv("readwrite", s => s.put(v, k)).catch(() => {}), del = k => kv("readwrite", s => s.delete(k)).catch(() => {});

  // files: Map of name -> file. Another file with the same name (another folder, maybe another version) is in `also`
  const put1 = (m, f) => { const k = fold(f.name), a = m.get(k); if (a) (a.also ||= []).push(f); else m.set(k, f); };
  const every = m => [...m.values()].flatMap(f => [f, ...(f.also || [])]), count = m => every(m).length;

  /* ---------- a folder on the phone or a drive ---------- */
  const mine = d => window.TCAppDir ? TCAppDir(d) : d;      // inside the Android app (app-shell.js) the folder is the app's
  const turn = {};
  async function read(kind, dir) {
    const s = S[kind], me = turn[kind] = (turn[kind] || 0) + 1, files = new Map(); let t = 0;
    Object.assign(s, { status: "reading", folder: dir.name, n: 0, error: "" }); change();
    async function walk(d, path) {
      for await (const h of d.values()) {
        if (turn[kind] !== me) return;
        if (h.kind === "directory") { if (!h.name.startsWith(".")) await walk(h, path ? path + "/" + h.name : h.name); }
        else if (AUDIO.test(h.name) && !h.name.startsWith("._")) { put1(files, { name: h.name, folder: path || dir.name, blob: () => h.getFile() }); s.n++; if (Date.now() - t > 400) { t = Date.now(); change(); } }
      }
    }
    try { await walk(dir, ""); if (turn[kind] === me) Object.assign(s, { status: "on", files }); }
    catch (e) { if (turn[kind] === me) Object.assign(s, { status: "gone", files: new Map() }); }
    change();
  }
  function fromInput(kind, list) {                       // a browser without folder handles: for this visit
    const files = new Map(); let top = "";
    for (const f of list) { if (!AUDIO.test(f.name) || f.name.startsWith("._")) continue; const p = (f.webkitRelativePath || f.name).split("/"); top ||= p.length > 1 ? p[0] : ""; put1(files, { name: f.name, size: f.size, folder: p.slice(1, -1).join("/") || top, blob: async () => f }); }
    turn[kind] = (turn[kind] || 0) + 1; Object.assign(S[kind], { status: "on", folder: top, files, n: count(files), once: true, error: "" }); change();
  }
  const CAN_KEEP = !!window.showDirectoryPicker, CAN_FOLDER = CAN_KEEP || "webkitdirectory" in document.createElement("input");
  let plain = false;
  async function pick(kind) {                            // from a tap
    if (CAN_KEEP && !plain) {
      try { const dir = await showDirectoryPicker({ id: "tc-" + kind, mode: "read" }); await put("dir-" + kind, dir); S[kind].once = false; read(kind, dir); }
      catch (e) { if ((e || {}).name !== "AbortError") { plain = "webkitdirectory" in document.createElement("input"); S[kind].error = plain ? "That didn't open. Tap Choose a folder once more." : "This browser can't open a folder."; change(); } }
      return;
    }
    const i = document.createElement("input"); i.type = "file"; i.multiple = true; i.webkitdirectory = true;
    i.addEventListener("change", () => { if (i.files.length) fromInput(kind, i.files); }); i.click();
  }
  async function open(kind) {                            // from a tap: a folder this browser remembers
    const dir = mine(await get("dir-" + kind)); if (!dir) return pick(kind);
    let p = "granted"; try { p = await dir.requestPermission({ mode: "read" }); } catch (e) { p = "denied"; }
    if (p === "granted") read(kind, dir); else { S[kind].status = "ask"; change(); }
  }
  async function forget(kind) {
    turn[kind] = (turn[kind] || 0) + 1; await del(kind === "dropbox" ? "dbx" : kind === "drive" ? "drv" : "dir-" + kind);
    if (kind === "dropbox") { try { localStorage.removeItem("tc-dbx"); } catch (e) {} access = null; await del("dbx-files"); }
    if (kind === "drive") { ticket(null); try { localStorage.removeItem("tc-drv-who"); } catch (e) {} await del("drv-files"); }
    S[kind] = { status: "off", folder: "", files: new Map(), n: 0, error: "" }; change();
  }

  /* ---------- Dropbox ---------- */
  const API = "https://api.dropboxapi.com", b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const back = () => location.origin + location.pathname;
  const tok = () => { try { return localStorage.getItem("tc-dbx"); } catch (e) { return null; } };
  let access = null, getting = null;
  async function signIn() {
    const v = b64(crypto.getRandomValues(new Uint8Array(48))), st = b64(crypto.getRandomValues(new Uint8Array(16)));
    sessionStorage.setItem("tc-dbx-go", JSON.stringify({ v, st }));
    location.href = "https://www.dropbox.com/oauth2/authorize?" + new URLSearchParams({ client_id: DROPBOX_KEY, response_type: "code", code_challenge: b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v))), code_challenge_method: "S256",
      token_access_type: "offline", scope: "files.metadata.read files.content.read", redirect_uri: back(), state: st });
  }
  async function token(body) {
    const r = await fetch(API + "/oauth2/token", { method: "POST", body: new URLSearchParams(Object.assign({ client_id: DROPBOX_KEY }, body)) }), j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error_description || "Dropbox said no"), { gone: r.status === 400 || r.status === 401 });
    access = { t: j.access_token, until: Date.now() + (j.expires_in - 120) * 1000 }; return j;
  }
  async function signedIn() {                            // back from Dropbox's page: true when it was this
    const q = new URLSearchParams(location.search); if (!q.has("state") || !(q.has("code") || q.has("error"))) return false;
    let go = null; try { go = JSON.parse(sessionStorage.getItem("tc-dbx-go")); sessionStorage.removeItem("tc-dbx-go"); } catch (e) {}
    history.replaceState(history.state, "", back() + location.hash);
    if (!go || go.st !== q.get("state")) return false;
    if (q.has("error")) { S.dropbox.error = "Dropbox wasn't connected."; return true; }
    try { const j = await token({ grant_type: "authorization_code", code: q.get("code"), code_verifier: go.v, redirect_uri: back() }); localStorage.setItem("tc-dbx", j.refresh_token); if (!(await get("dbx"))) await put("dbx", { folders: [] }); S.dropbox.status = "on"; }
    catch (e) { S.dropbox.error = "Dropbox wasn't connected. Try again."; }
    return true;
  }
  async function bearer() {
    if (access && Date.now() < access.until) return access.t;
    const r = tok(); if (!r) throw Object.assign(new Error("signed out"), { gone: 1 });
    await (getting ||= token({ grant_type: "refresh_token", refresh_token: r }).finally(() => { getting = null; })); return access.t;
  }
  async function dbx(path, body) {
    for (let i = 0; ; i++) {
      const r = await fetch(API + "/2/" + path, { method: "POST", headers: { Authorization: "Bearer " + await bearer(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (r.ok) return r.json();
      if (r.status === 429 && i < 4) { await new Promise(k => setTimeout(k, 1000 * (+r.headers.get("Retry-After") || 2 ** i))); continue; }
      if (r.status === 401 && i < 1) { access = null; continue; }
      const j = await r.json().catch(() => ({})); throw Object.assign(new Error(j.error_summary || "Dropbox " + r.status), { gone: r.status === 401, status: r.status });
    }
  }
  async function dbxFolders(path) {                      // the folders directly inside path ("" = top)
    let j = await dbx("files/list_folder", { path, recursive: false, limit: 2000 }); const out = [...j.entries];
    while (j.has_more) { j = await dbx("files/list_folder/continue", { cursor: j.cursor }); out.push(...j.entries); }
    return out.filter(e => e[".tag"] === "folder").map(e => ({ name: e.name, path: e.path_lower, show: e.path_display })).sort((a, b) => a.name.localeCompare(b.name));
  }
  const chosen = async () => ((await get("dbx")) || { folders: [] }).folders;
  const link = path => dbx("files/get_temporary_link", { path }).then(j => j.link);
  function mapOf(kept) {
    const m = new Map();
    for (const f of Object.values(kept)) for (const [path, [name, size]] of Object.entries(f.files)) put1(m, { name, size, folder: (f.show + path.slice(f.path.length)).split("/").slice(1, -1).join("/"), url: () => link(path), blob: async () => { const r = await fetch(await link(path)); if (!r.ok) throw new Error("Dropbox " + r.status); return r.blob(); } });
    return m;
  }
  async function readDropbox() {                         // the first time everything, later only what changed
    const s = S.dropbox, me = turn.dropbox = (turn.dropbox || 0) + 1, list = await chosen(), kept = (await get("dbx-files")) || {};
    for (const p of Object.keys(kept)) if (!list.some(f => f.path === p)) delete kept[p];
    const show = () => { s.files = mapOf(kept); s.n = count(s.files); s.folder = list.map(f => f.name).join(", "); s.count = list.length; };
    show(); s.status = "reading"; s.error = ""; change();
    try {
      for (const f of list) {
        const k = kept[f.path] ||= { path: f.path, show: f.show || f.path, files: {}, cursor: null }; let j, done = false;
        while (!done) {
          try { j = k.cursor ? await dbx("files/list_folder/continue", { cursor: k.cursor }) : await dbx("files/list_folder", { path: f.path, recursive: true, limit: 2000 }); }
          catch (e) { if (e.status === 409 && k.cursor) { k.cursor = null; k.files = {}; continue; } throw e; }        // Dropbox wants a fresh start
          if (turn.dropbox !== me) return;
          for (const e of j.entries) {
            if (e[".tag"] === "file") { if (AUDIO.test(e.name)) k.files[e.path_lower] = [e.name, e.size]; }
            else if (e[".tag"] === "deleted") { delete k.files[e.path_lower]; for (const p of Object.keys(k.files)) if (p.startsWith(e.path_lower + "/")) delete k.files[p]; }
          }
          k.cursor = j.cursor; done = !j.has_more; show(); change();
        }
      }
      s.status = "on"; await put("dbx-files", kept);
    } catch (e) { s.status = e.gone ? "ask" : "on"; s.error = e.gone ? "Sign in to Dropbox again." : "Dropbox couldn't be reached. Showing what was there last time."; }
    change();
  }

  /* ---------- Google Drive ---------- */
  // A folder's path here is the chain of its Drive ids, "/<id>/<id>", so a folder inside another starts with the outer one.
  const DAPI = "https://www.googleapis.com/drive/v3/", DIR = "application/vnd.google-apps.folder", idOf = path => path.split("/").pop() || "root";
  let gsi = null, asking = null;
  const ticket = t => { try { if (t === undefined) return JSON.parse(sessionStorage.getItem("tc-drv")); if (t) sessionStorage.setItem("tc-drv", JSON.stringify(t)); else sessionStorage.removeItem("tc-drv"); } catch (e) {} return t || null; };
  const google = () => gsi ||= new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.onload = () => ok(); s.onerror = () => { gsi = null; no(new Error("Google couldn't be reached")); }; document.head.append(s); });
  const who = () => { try { return localStorage.getItem("tc-drv-who") || ""; } catch (e) { return ""; } };
  const signInDrive = () => asking ||= google().then(() => new Promise((ok, no) => {      // from a tap: Google opens its own window
    const c = window.google.accounts.oauth2.initTokenClient({ client_id: DRIVE_CLIENT, scope: "https://www.googleapis.com/auth/drive.readonly", prompt: "", login_hint: who() || undefined,
      callback: r => r.access_token && /drive\.readonly/.test(r.scope || "") ? ok(ticket({ t: r.access_token, until: Date.now() + (r.expires_in - 120) * 1000 })) : no(new Error("Google Drive wasn't connected.")), error_callback: () => no(new Error("Google Drive wasn't connected.")) });
    c.requestAccessToken();
  })).finally(() => { asking = null; });
  const live = () => { const k = ticket(); return k && Date.now() < k.until ? k : null; };
  async function gd(path, raw) {
    for (let i = 0; ; i++) {
      let k = live(); if (!k) { if (!(navigator.userActivation || {}).isActive) throw Object.assign(new Error("signed out"), { gone: 1 }); k = await signInDrive(); if (S.drive.status === "ask") S.drive.status = "on"; change(); }
      const r = await fetch(DAPI + path, { headers: { Authorization: "Bearer " + k.t } });
      if (r.ok) return raw ? r.blob() : r.json();
      if (r.status === 401) { ticket(null); if (i < 1) continue; }
      const why = JSON.stringify(await r.json().catch(() => ({})));
      if ((r.status === 429 || (r.status === 403 && /rateLimit/i.test(why))) && i < 4) { await new Promise(w => setTimeout(w, 1000 * 2 ** i)); continue; }
      throw Object.assign(new Error("Google Drive " + r.status), { gone: r.status === 401, status: r.status });
    }
  }
  async function inside(ids, only) {                     // what is directly inside these folders
    const out = []; let page = "";
    do { const j = await gd("files?" + new URLSearchParams({ q: `(${ids.map(i => `'${i}' in parents`).join(" or ")}) and trashed = false${only ? ` and mimeType = '${DIR}'` : ""}`, fields: "nextPageToken,files(id,name,mimeType,size,parents)", pageSize: "1000", ...(page ? { pageToken: page } : {}) }));
      out.push(...j.files); page = j.nextPageToken; } while (page);
    return out;
  }
  async function connectDrive() {
    await signInDrive(); S.drive.status = "on"; S.drive.error = "";
    try { const u = (await gd("about?fields=user(emailAddress)")).user; localStorage.setItem("tc-drv-who", u.emailAddress || ""); } catch (e) {}      // so Google doesn't ask which account each hour; stays in this browser
    if (!(await get("drv"))) await put("drv", { folders: [] }); change();
  }
  const driveFolders = async path => (await inside([idOf(path)], true)).map(f => ({ name: f.name, path: path + "/" + f.id })).sort((a, b) => a.name.localeCompare(b.name));
  const driveChosen = async () => ((await get("drv")) || { folders: [] }).folders;
  const driveMap = kept => new Map(kept.map(([id, name, size, folder]) => [fold(name), { name, size: +size || 0, folder, blob: () => gd("files/" + encodeURIComponent(id) + "?alt=media", true) }]));
  async function readDrive() {                           // every folder again: Drive answers for 20 folders at a time
    const s = S.drive, me = turn.drive = (turn.drive || 0) + 1, list = await driveChosen(), was = driveMap((await get("drv-files")) || []);
    Object.assign(s, { files: was, n: was.size, folder: list.map(f => f.name).join(", "), count: list.length, status: "reading", error: "" });
    if (!live()) { s.status = "ask"; return change(); } change();       // signed out: last time's list, and a tap signs in
    try {
      const seen = new Set(), names = new Set(), kept = []; let q = list.map(f => [idOf(f.path), ""]);
      while (q.length) {
        const some = q.splice(0, 20).filter(([id]) => !seen.has(id) && seen.add(id)), at = new Map(some); if (!some.length) continue;
        for (const f of await inside(some.map(x => x[0]))) { const up = at.get((f.parents || []).find(x => at.has(x))) || "";
          if (f.mimeType === DIR) q.push([f.id, up ? up + "/" + f.name : f.name]); else if (AUDIO.test(f.name) && !names.has(fold(f.name))) { names.add(fold(f.name)); kept.push([f.id, f.name, f.size, up]); } }
        if (turn.drive !== me) return; if (kept.length > s.n) s.n = kept.length; change();
      }
      s.files = driveMap(kept); s.n = s.files.size; s.status = "on"; await put("drv-files", kept);
    } catch (e) { if (turn.drive !== me) return; s.n = s.files.size; s.status = e.gone ? "ask" : "on"; s.error = e.gone ? "" : "Google Drive couldn't be reached. Showing what was there last time."; }
    change();
  }

  /* ---------- what the pages ask for ---------- */
  const folders = (kind, path) => kind === "drive" ? driveFolders(path) : dbxFolders(path), picked = kind => kind === "drive" ? driveChosen() : chosen();
  async function choose(kind, list) { await put(kind === "drive" ? "drv" : "dbx", { folders: list }); await (kind === "drive" ? readDrive() : readDropbox()); }   // [{path, name}]
  const connect = kind => kind === "drive" ? connectDrive() : signIn();
  async function start() {
    let went = false;
    for (const kind of ["phone", "usb"]) { const dir = mine(await get("dir-" + kind)); if (!dir) continue; S[kind].folder = dir.name; let p = "prompt"; try { p = await dir.queryPermission({ mode: "read" }); } catch (e) {} if (p === "granted") read(kind, dir); else S[kind].status = "ask"; }
    if (DROPBOX_KEY) { went = await signedIn(); if (tok()) { const f = await chosen(); if (f.length) readDropbox(); else S.dropbox.status = "on"; } }
    if (DRIVE_CLIENT && (await get("drv"))) { const f = await driveChosen(); google().catch(() => {}); if (f.length) await readDrive(); else S.drive.status = live() ? "on" : "ask"; }
    change(); return went;
  }
  // the file of a song, from the nearest place: a drive or the phone first, then Dropbox, then Google Drive
  // size: what the PC says; it picks between files with one name
  // a copy kept for playing offline (keep.js) comes before all of them: it is that exact file, and needs no signal, drive or tap
  function find(name, near, size) {
    if (!name) return null; const k = fold(name), kept = window.TCKeep && TCKeep.song(name, size); if (kept) return kept;
    for (const kind of near ? ["usb", "phone"] : ["usb", "phone", "dropbox", "drive"]) {
      const f = S[kind].files.get(k); if (!f) continue; const L = [f, ...(f.also || [])], hit = size && L.find(x => x.size === size);
      if (hit || L.length === 1 || !size || L.every(x => x.size)) return Object.assign({ kind }, hit || f);
      return Object.assign({ kind }, f, { async blob() { let first; for (const x of L) { const b = await x.blob(); first ||= b; if (b.size === size) return b; } return first; } });      // a folder tells a file's size only once it is opened
    }
    return null;
  }
  /* One folder can be connected twice, as Dropbox and as the same folder on this device (Bill, 24 Dec 2026). A cloud song that
     is also here, same name in a folder of the same name, is the same song: it is listed once, under the folder on this device. */
  const last = f => fold((f.folder || "").split("/").pop());
  const known = {};
  function own(kind) {                       // worked out again only when a list of files changed
    const key = Object.keys(S).flatMap(k => [S[k].files, S[k].files.size, S[k].n]), c = known[kind];
    return c && c.key.every((x, i) => x === key[i]) ? c.got : (known[kind] = { key, got: alone(kind) }).got;
  }
  function alone(kind) {                     // { files: what only this source has, twin: the source that has the others }
    const all = every(S[kind].files); if (!(kind in CLOUD)) return { files: all, twin: "" };
    const here = new Map(); let twin = ""; for (const k of ["phone", "usb"]) for (const f of every(S[k].files)) here.set(fold(f.name) + "/" + last(f), k);
    return { files: all.filter(f => { const t = here.get(fold(f.name) + "/" + last(f)); twin ||= t || ""; return !t; }), twin };
  }
  window.TCMusic = { S, NAMES, fold, find, own, pick, open, forget, start, folders, choose, picked, connect, readDrive, CAN_FOLDER,
    kinds: () => Object.keys(NAMES).filter(k => k in CLOUD ? CLOUD[k] : CAN_FOLDER), on(f) { change = f; },
    src: async f => f.url ? f.url() : URL.createObjectURL(await f.blob()) };
})();
