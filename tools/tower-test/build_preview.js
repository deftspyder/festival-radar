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
const css = (process.argv[3] ? fs.readFileSync(process.argv[3], 'utf8') : '') + rd('tower/app.css') + `
.note{position:fixed;inset:0;z-index:50;background:#000b;display:grid;place-items:center;padding:20px}.note .ph{height:auto;background:var(--panel);border:1px solid var(--line2);border-radius:14px;padding:18px;display:grid;gap:12px;max-width:420px}.note p{margin:0;color:var(--mut)}.ph .note{display:grid}`;
const out = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tower Control phone app preview</title><meta name="claude:search" content="Clickable preview of the Tower Control phone app for DJs: home with Arrivals, Flight Plan and Flight, sets, song order, new set, review and settings. All songs and sets are made up and nothing is saved."><style>${css}</style></head><body><div id="app"></div>
${[shim, js('tools/tower-test/demo.js'), js('arrivals/data.js'), js('tower/music.js'), js('tower/types.js'), js('tower/store.js'), js('tower/app.js')].map(s => `<script>${s}</script>`).join('\n')}</body></html>`;
fs.writeFileSync(process.argv[2], out); console.log(Math.round(out.length / 1024) + ' KB');
