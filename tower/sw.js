// Opens the Tower Control phone app with no signal. With a signal the pages always come fresh, as before: the copy is only
// used when the network fails or takes too long. Songs, mixes and sets are kept by keep.js and store.js, not here.
// Research and Arrivals are outside its folder and still need a signal.
const SHELL = "tc-shell-1", FONTS = "tc-fonts-1", LATE = 4000;
const FILES = ["./", "app.css", "flow.css", "app.js", "flow.js", "wanted.js", "store.js", "types.js", "music.js", "keep.js", "scanner.js", "mixfile.js", "nowplaying.js", "setplay.js", "app-shell.js", "logo.png", "icon-512.png", "manifest.webmanifest",
  "../arrivals/data.js", "../player/player.js", "../player/mixdef.js", "../player/tags.js", "../player/worklet.js", "../player/dist/tc_engine.wasm",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"].map(f => new URL(f, self.location).href);
const HOME = FILES[0], bare = u => u.split(/[?#]/)[0];

// all of the files or none, so the copy is never half of one version and half of another
async function keep() {
  const L = await Promise.all(FILES.map(async f => { const r = await fetch(f, { cache: "no-cache" }); if (!r.ok) throw new Error(f); return [f, r]; }));
  const c = await caches.open(SHELL), mark = r => r.headers.get("etag") || r.headers.get("last-modified") || r.headers.get("content-length");
  let newer = false; for (const [f, r] of L) { const o = await c.match(f); if (o && mark(o) !== mark(r)) newer = true; }
  await Promise.all(L.map(([f, r]) => c.put(f, r))); return newer;           // newer: the site changed since the copy was made
}
const copy = url => caches.open(SHELL).then(c => c.match(url));
const late = ms => new Promise((_, no) => setTimeout(() => no(new Error("late")), ms));
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(keep()); });
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
// "fresh": look for newer files. If there are any, the page is told ("newer") and loads itself again when no music plays,
// so an app that was left open for days doesn't keep showing old pages (Bill, 27 Dec 2026).
self.addEventListener("message", e => { if (e.data === "fresh") e.waitUntil(keep().then(newer => { if (newer && e.source) e.source.postMessage("newer"); }).catch(() => {})); });

/* A whole set as one long file (setplay.js), read from the pieces the page makes. A piece that isn't there yet is waited for.
   Each answer is one piece at most; the browser asks for the next one by itself. */
const PIECE = 10 * 48000 * 4;
const saved = key => new Promise((ok, no) => { const r = indexedDB.open("tc-setplay", 1); r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onerror = () => no(r.error);
  r.onsuccess = () => { const d = r.result, q = d.transaction("s").objectStore("s").get(key); q.onsuccess = () => { d.close(); ok(q.result); }; q.onerror = () => { d.close(); no(q.error); }; }; });
function wavHead(n) {
  const v = new DataView(new ArrayBuffer(44)), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt()));
  w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, 48000, true); v.setUint32(28, 192000, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n, true);
  return v.buffer;
}
async function setSound(q) {
  const u = new URL(q.url).searchParams, t = u.get("t"), n = +u.get("n"), total = n + 44, m = /bytes=(\d+)-(\d*)/.exec(q.headers.get("range") || ""), from = m ? +m[1] : 0, to = m && m[2] ? +m[2] : total - 1;
  if (from >= total) return new Response("", { status: 416, headers: { "content-range": `bytes */${total}` } });
  let body;
  if (from < 44) body = wavHead(n).slice(from, Math.min(44, to + 1));
  else {
    const k = Math.floor((from - 44) / PIECE), at = (from - 44) % PIECE; let p, end;
    for (let i = 0; !(p = await saved(`${t}:${k}`)) && !(end = await saved(t + ":end")); i++) { if (i > 240 || q.signal.aborted) return new Response("", { status: 503 }); await new Promise(r => setTimeout(r, 250)); }
    body = (p || new ArrayBuffer(PIECE)).slice(at, Math.min(PIECE, at + to - from + 1, at + total - from));
  }
  return new Response(body, { status: 206, headers: { "content-type": "audio/wav", "accept-ranges": "bytes", "content-length": body.byteLength, "content-range": `bytes ${from}-${from + body.byteLength - 1}/${total}`, "cache-control": "no-store" } });
}

// the app's own files are always checked with the site (a short "nothing changed" answer when they are the same), never taken
// from the browser's ten-minute memory: after a change goes live, the next load shows it
const net = q => q.url.startsWith(self.location.origin + "/") ? fetch(q.url, { cache: "no-cache" }) : fetch(q);
// what the page gets is marked "ask again next time", or a page loading itself again would reuse its old files from memory
const ask = r => { if (!r || !r.ok || r.type !== "basic" && r.type !== "default") return r; const h = new Headers(r.headers); h.set("cache-control", "no-cache"); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }); };
const fromCopy = new Set();                  // pages opened from the copy take all their files from it
self.addEventListener("fetch", e => {
  const q = e.request; if (q.method !== "GET") return;
  const url = bare(q.url); if (url === HOME + "set.wav") return e.respondWith(setSound(q));
  const page = q.mode === "navigate" && (url === HOME || url === HOME + "index.html");
  if (page) return e.respondWith((async () => {
    try { const r = await Promise.race([net(q), late(LATE)]); if (r.status < 500) return ask(r); throw new Error("down"); }
    catch (x) { const c = await copy(HOME); if (!c) return fetch(q); fromCopy.add(e.resultingClientId); return ask(c); }
  })());
  if (FILES.includes(url)) return e.respondWith((async () => {
    if (fromCopy.has(e.clientId)) { const c = await copy(url); if (c) return ask(c); }
    try { const r = await Promise.race([net(q), late(LATE)]); if (r.ok || r.type === "opaque") return ask(r); throw new Error("down"); }
    catch (x) { return ask(await copy(url)) || fetch(q); }
  })());
  if (/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(q.url)) e.respondWith(caches.open(FONTS).then(async c => {
    const h = await c.match(q.url); if (h) return h;
    try { const r = await Promise.race([fetch(q), late(LATE)]); if (r.ok || r.type === "opaque") c.put(q.url, r.clone()); return r; } catch (x) { return new Response("", { headers: { "content-type": "text/css" } }); }
  }));
});
