// Opens the Tower Control phone app with no signal. With a signal the pages always come fresh, as before: the copy is only
// used when the network fails or takes too long. Songs, mixes and sets are kept by keep.js and store.js, not here.
// Research and Arrivals are outside its folder and still need a signal.
const SHELL = "tc-shell-1", FONTS = "tc-fonts-1", LATE = 4000;
const FILES = ["./", "app.css", "app.js", "store.js", "types.js", "music.js", "keep.js", "mixfile.js", "nowplaying.js", "logo.png", "icon-512.png", "manifest.webmanifest",
  "../arrivals/data.js", "../player/player.js", "../player/mixdef.js", "../player/worklet.js", "../player/dist/tc_engine.wasm",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"].map(f => new URL(f, self.location).href);
const HOME = FILES[0], bare = u => u.split(/[?#]/)[0];

// all of the files or none, so the copy is never half of one version and half of another
async function keep() {
  const L = await Promise.all(FILES.map(async f => { const r = await fetch(f, { cache: "no-cache" }); if (!r.ok) throw new Error(f); return [f, r]; }));
  const c = await caches.open(SHELL); await Promise.all(L.map(([f, r]) => c.put(f, r)));
}
const copy = url => caches.open(SHELL).then(c => c.match(url));
const late = ms => new Promise((_, no) => setTimeout(() => no(new Error("late")), ms));
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(keep()); });
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("message", e => { if (e.data === "fresh") e.waitUntil(keep().catch(() => {})); });

const fromCopy = new Set();                  // pages opened from the copy take all their files from it
self.addEventListener("fetch", e => {
  const q = e.request; if (q.method !== "GET") return;
  const url = bare(q.url), page = q.mode === "navigate" && (url === HOME || url === HOME + "index.html");
  if (page) return e.respondWith((async () => {
    try { const r = await Promise.race([fetch(q), late(LATE)]); if (r.status < 500) return r; throw new Error("down"); }
    catch (x) { const c = await copy(HOME); if (!c) return fetch(q); fromCopy.add(e.resultingClientId); return c; }
  })());
  if (FILES.includes(url)) return e.respondWith((async () => {
    if (fromCopy.has(e.clientId)) { const c = await copy(url); if (c) return c; }
    try { const r = await Promise.race([fetch(q), late(LATE)]); if (r.ok || r.type === "opaque") return r; throw new Error("down"); }
    catch (x) { return await copy(url) || fetch(q); }
  })());
  if (/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(q.url)) e.respondWith(caches.open(FONTS).then(async c => {
    const h = await c.match(q.url); if (h) return h;
    try { const r = await Promise.race([fetch(q), late(LATE)]); if (r.ok || r.type === "opaque") c.put(q.url, r.clone()); return r; } catch (x) { return new Response("", { headers: { "content-type": "text/css" } }); }
  }));
});
