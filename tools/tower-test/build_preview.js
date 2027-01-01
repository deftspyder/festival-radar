// Builds one self-contained page of the Tower Control phone app with made-up data (demo.js), to show before going live.
// It never connects to anything.   Run: node tools/tower-test/build_preview.js <out.html> [font.css]
const fs = require('fs'), path = require('path'), root = path.resolve(__dirname, '../..');
const rd = f => fs.readFileSync(path.join(root, f), 'utf8');
const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'tower/logo.png')).toString('base64');
const js = f => rd(f).replace(/sb_publishable_\w+/, '').replace(/https:\/\/\w+\.supabase\.co/, '').replace(/\blocalStorage\b/g, '__ls').replace(/\bsessionStorage\b/g, '__ss').replace(/\bhistory\./g, '__h.')
  .replace(/\blocation\.href = /g, '__go.to = ').replace('src="logo.png"', `src="${logo}"`).replace(/<\/script/g, '<\\/script');
// storage and history of its own, so it also works inside a frame; links to the other pages open a short note instead
const shim = `
var mem = () => { const m = {}; return { getItem: k => k in m ? m[k] : null, setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; }, __ls = mem(), __ss = mem();
var __h = { pushState() {}, replaceState() {}, back() { this.go(-1); }, go() { setTimeout(() => dispatchEvent(new PopStateEvent("popstate"))); } };
var __go = { set to(u) { leave(u); } };
function leave(u) {
  const q = new URLSearchParams(u.split("?")[1] || ""), res = /research/.test(u), set = q.get("set"), d = document.createElement("div"); d.className = "note";
  const open = () => { const s = set && TC.show(set); return s ? s.joins.filter(TC.isOpen).map(j => [j.from, j.to].map(o => s.items.find(x => x.occ === o))).map(([a, b]) => TC.D.songs[a.track].code + "2" + TC.D.songs[b.track].code) : []; };
  const L = q.get("pair") ? open().filter(x => x === q.get("pair")) : q.get("act") === "complete" ? open() : [];
  d.innerHTML = '<div class="ph"><h2></h2><p></p><div class="two"></div></div>'; d.querySelector("h2").textContent = res ? "Research opens here" : "Arrivals opens here";
  d.querySelector("p").textContent = res ? "The Research page you already use, on " + (q.get("pair") ? "this mix" : set ? "this set" : "its three choices") + ", with a Back to set button." : "The Arrivals page you already use, with Back leading here.";
  const b = (t, c, f) => { const e = document.createElement("button"); e.className = "key " + c; e.textContent = t; e.addEventListener("click", async () => { d.remove(); if (f) await f(); }); d.querySelector(".two").append(e); };
  b("Back", ""); if (L.length) b(L.length > 1 ? "Pretend all G6" : "Pretend G6", "pri", async () => { L.forEach(x => DEMO.approve(x)); await TC.load(); TC.ops(set, [{ op: "auto_select", keep_user: true }]); });
  document.body.append(d);
}
document.addEventListener("click", e => { const a = e.target.closest('a[href^="../"]'); if (a) { e.preventDefault(); leave(a.getAttribute("href")); } }, true);`;
// Play offline, acted out: a pretend Dropbox holds all songs but one, and copying only moves the bar; nothing is stored
const offline = `{
  const sbDemo = supabase.createClient(), FULL = [57, 64, 49, 71, 53, 60]; DEMO.DB.songs.forEach((s, i) => { s.size = FULL[i % 6] * 1e6; }); DEMO.DB.options.forEach(o => { o.data.live = { def: {} }; });
  const M = TCMusic, K = TCKeep, gone = DEMO.DB.songs[4], far = f => !gone || f !== (gone.file || gone.artist + " - " + gone.title + ".wav");
  M.S.dropbox.status = "on"; M.S.dropbox.folder = "MUSIC"; M.find = (name, near, size) => name && !near && far(name) ? { kind: "dropbox", name, size, folder: "MUSIC", blob: async () => new Blob([]) } : null;
  let tell = () => {}; const on = K.on; K.on = f => { tell = f; on(f); }; K.start = async () => {}; K.mix = () => null; K.wants = async f => { f(K.want); }; K.prune = async () => { const w = new Set([...Object.values(K.want.sets).flat(), ...(K.want.research || [])]); [...K.have.keys()].forEach(k => w.has(k) || K.have.delete(k)); tell(); };
  K.go = async jobs => {
    jobs = jobs.filter(j => !K.have.has(j.key)); if (K.run || !jobs.length) return; let stop = 0; const R = K.run = { n: jobs.length, i: 0, done: 0, now: 0, total: jobs.reduce((t, j) => t + j.size, 0), stop() { stop = 1; } };
    for (const j of jobs) { for (let k = 1; k < 4 && !stop; k++) { R.now = j.size * k / 4; tell(); await new Promise(r => setTimeout(r, 160)); } if (stop) break; K.have.set(j.key, { key: j.key, kind: j.kind, name: j.name, size: j.size }); R.i++; R.done += j.size; R.now = 0; }
    K.run = null; tell();
  };
  // scanning, acted out: a song every two seconds
  const N = TCScan; let hold = null, tl = () => {}; N.on = f => { tl = f; }; N.start = async () => {}; N.off = false;
  N.go = async (files, own) => { const L = N.left(files), R = N.run = { n: files.length, i: files.length - L.length, part: 0, state: "scan", left: null, secs: 14, own };
    for (const f of L) { R.song = f; for (let k = 0; k < 8 && !R.stop; k++) { if (R.state === "paused") await new Promise(r => { hold = r; }); if (R.stop) break; R.part = k / 8; R.left = (R.n - R.i) * 14; tl(); await new Promise(r => setTimeout(r, 250)); } if (R.stop) break; N.have.set(N.key(f), {}); R.i++; } N.run = null; tl(); };
  N.pause = () => { N.run.state = "paused"; tl(); }; N.resume = () => { N.run.state = "scan"; if (hold) hold(); hold = null; tl(); }; N.stop = () => { if (!N.run) return; N.run.stop = 1; if (hold) hold(); hold = null; };
  // the full set, acted out: a made-up beat, every song 12 seconds and every mix 6
  TCSet.can = () => true; TCSet.clean = () => {};
  TCSet.run = ({ items, joins, from, changed }) => { const R = { from, marks: [], heard: 0, end: 0, made: 1e9, kept: () => 0, stop() { R.dead = true; } }; items.forEach((x, i) => { if (i < from) return; R.marks.push({ at: R.end, i }); R.end += 12; if (joins[i]) { R.marks.push({ at: R.end, i, to: i + 1, beat: .47 }); R.end += 6; } });
    R.ready = new Promise(ok => setTimeout(async () => { window.__BEAT = R.end + 5; R.url = (await sbDemo.storage.from("x").createSignedUrls(["set"])).data[0].signedUrl; window.__BEAT = 0; ok(); }, 600)); return R; };
}`;
const pretend = `window.TCSpeakers = { list: [], on: null, busy: null, failed: null, looking: false, onchange() {},
  find(on = true) { if (!on || this.list.length) return; this.looking = true; const all = [["Downstairs",1],["Max speakers",1],["Upstairs",1],["Whole house",1],["Kitchen display"],["Bedroom"],["Garage"],["Living room"],["Office"],["Patio"]].map(([name, group], i) => ({ id: "s" + i, name, group: !!group }));
    all.forEach((x, i) => setTimeout(() => { this.list.push(x); if (i === all.length - 1) this.looking = false; this.onchange(); }, 500 + i * 120)); },
  async use(id) { if (this.busy != null) return false; this.failed = null; if (!id) { this.on = null; this.onchange(); return true; } this.busy = id; this.onchange(); await new Promise(r => setTimeout(r, 1400)); this.busy = null;
    const x = this.list.find(y => y.id === id); if (x.name === "Garage" && !this.tried) { this.tried = 1; this.failed = id; this.onchange(); return false; } this.on = x; this.onchange(); return true; } };`;
const css = (process.argv[3] ? fs.readFileSync(process.argv[3], 'utf8') : '') + rd('tower/app.css') + rd('tower/flow.css') + `
.note{position:fixed;inset:0;z-index:50;background:#000b;display:grid;place-items:center;padding:20px}.note .ph{height:auto;background:var(--panel);border:1px solid var(--line2);border-radius:14px;padding:18px;display:grid;gap:12px;max-width:420px}.note p{margin:0;color:var(--mut)}.ph .note{display:grid}`;
const out = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tower Control phone app preview</title><meta name="claude:search" content="Clickable preview of the Tower Control phone app for DJs: home with Arrivals, Flight Plan and Flight, sets, song order, new set, review and settings. All songs and sets are made up and nothing is saved."><style>${css}</style></head><body><div id="app"></div>
${[shim, pretend, js('tools/tower-test/demo.js'), js('arrivals/data.js'), js('player/mixdef.js'), js('player/player.js'), js('tower/mixfile.js'), js('tower/keep.js'), js('player/tags.js'), js('tower/scanner.js'), js('tower/nowplaying.js'), js('tower/music.js'), js('tower/setplay.js'), offline, js('tower/types.js'), js('tower/store.js'), js('tower/flow.js'), js('tower/wanted.js'), js('tower/app.js').replace(/\n  boot\(\);/, '\n  S.shell = true; boot();')].map(s => `<script>${s}</script>`).join('\n')}</body></html>`;
fs.writeFileSync(process.argv[2], out); console.log(Math.round(out.length / 1024) + ' KB');
