// Snapshot the Festival Radar source sites so the refresh run can read them
// from the repo. Runs in GitHub Actions (see .github/workflows/source-snapshots.yml).
// Usage: node tools/snapshot_sources.js <out_dir>
// Writes <out_dir>/<name>.txt (visible text), <name>.links.json (links),
// followed event pages under <out_dir>/<name>/, and <out_dir>/status.json.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const SOURCES = [
  { name: 'framework', url: 'https://thisisframework.com/events/',
    follow: /thisisframework\.com\/event\/[^/?#]+\/?$/, max: 40 },
  { name: 'propernye', url: 'https://www.propernye.com/' },
  { name: 'reunite-posh', url: 'https://posh.vip/g/REUNITE',
    follow: /posh\.vip\/e\/[^/?#]+/, max: 25 },
  { name: 'reunite-ra', url: 'https://ra.co/promoters/100206' },
  { name: 'otbla-edm', url: 'https://otbla.com/events/edm/',
    follow: /otbla\.com\/events\/edm\/[^/?#]*(work|reform|re-form|6am|dvs1)[^/?#]*\/?$/i, max: 20 },
  { name: '6am-ra', url: 'https://ra.co/promoters/27171' },
  { name: 'electricforest', url: 'https://electricforest.com/pass-types' },
];

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function grab(ctx, url) {
  const page = await ctx.newPage();
  try {
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    try { await page.waitForLoadState('networkidle', { timeout: 15000 }); } catch (e) {}
    // Scroll to trigger lazy-loaded lists.
    for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 4000); await page.waitForTimeout(600); }
    const text = await page.evaluate(() => document.body ? document.body.innerText : '');
    const links = await page.evaluate(() => Array.from(document.querySelectorAll('a[href]'))
      .map(a => ({ href: a.href, text: (a.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 200) })));
    return { ok: true, status: resp ? resp.status() : 0, text, links };
  } catch (e) {
    return { ok: false, status: 0, error: String(e.message || e).split('\n')[0], text: '', links: [] };
  } finally {
    await page.close();
  }
}

function slug(u) { return u.replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 120); }

(async () => {
  const out = process.argv[2] || 'snapshots';
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ userAgent: UA, viewport: { width: 1366, height: 900 }, locale: 'en-US', timezoneId: 'America/Los_Angeles' });
  const status = { fetched_at: new Date().toISOString(), sources: {} };
  for (const s of SOURCES) {
    const r = await grab(ctx, s.url);
    const st = { url: s.url, ok: r.ok && r.status < 400 && r.text.trim().length > 200, http: r.status, chars: r.text.length, error: r.error || '' };
    fs.writeFileSync(path.join(out, s.name + '.txt'), r.text);
    fs.writeFileSync(path.join(out, s.name + '.links.json'), JSON.stringify(r.links, null, 1));
    if (s.follow && r.ok) {
      const dir = path.join(out, s.name);
      fs.mkdirSync(dir, { recursive: true });
      const seen = new Set();
      const targets = r.links.map(l => l.href.split('#')[0]).filter(h => s.follow.test(h) && !seen.has(h) && seen.add(h)).slice(0, s.max || 20);
      st.followed = [];
      for (const t of targets) {
        const e = await grab(ctx, t);
        const base = slug(t);
        fs.writeFileSync(path.join(dir, base + '.txt'), 'URL: ' + t + '\n\n' + e.text);
        // Keep only ticket-ish links from event pages.
        const tix = e.links.filter(l => /dice\.fm|link\.dice|posh\.vip|ra\.co\/events|tixr|ticketmaster|axs\.com|frontgate|eventbrite|seetickets|ticketweb|leapevents|wl\.eventim/i.test(l.href));
        fs.writeFileSync(path.join(dir, base + '.links.json'), JSON.stringify(tix, null, 1));
        st.followed.push({ url: t, ok: e.ok && e.text.trim().length > 100, http: e.status, error: e.error || '' });
      }
    }
    status.sources[s.name] = st;
    console.log(s.name, st.ok ? 'OK' : 'FAILED', st.http, st.chars, st.error, st.followed ? st.followed.length + ' pages followed' : '');
  }
  fs.writeFileSync(path.join(out, 'status.json'), JSON.stringify(status, null, 1));
  await browser.close();
})();
