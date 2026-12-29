// Opened from the Tower Control phone app (tower/; Bill, 24 Dec 2026): research-next.html?from=tower opens on the three
// choices, one list or one pair, and Back returns to the app (to the set when one is given). Without from=tower the
// page is unchanged.   Run: node tools/research-test/links_test.js      (SHOTS=<folder> also saves screenshots)
const H = require('./harness.js');
(async () => {
  const t = await H.start(), ok = t.ok, shots = process.env.SHOTS;
  const imp = (key, pair, a, b, cands, approved) => ({ key, pair, a, b, cands, approved });
  const db0 = (sets = true) => { const db = H.baseDb();
    if (sets) db.meta.approval = { v: 1, at: 1, sets: [
      { id: 'set_fri', name: 'Friday warm-up', songs: 3, joins: 2, ready: 1, left: 1, needs: [], improve: [imp('o1>o2', 'AA2BB', 1, 2, ['1-2-2-1'], 1)] },
      { id: 'set_sat', name: 'Saturday peak', songs: 3, joins: 2, ready: 0, left: 2, needs: [], improve: [imp('o1>o2', 'CC2DD', 3, 4, ['3-4-4-1'], 0)] }],
      queue: [{ pair: 'BB2CC', a: 2, b: 3, cands: ['2-3-4-1'], needs: ['set_fri|o2>o3'] }, { pair: 'CC2DD', a: 3, b: 4, cands: ['3-4-4-1'], needs: ['set_sat|o1>o2'] }] };
    return db; };
  const open = async (db, q, o) => { const p = await t.phone(db, o); await p.route(/\/tower\/([?#]|$)/, r => r.fulfill({ contentType: 'text/html', body: 'TOWER' })); await p.open('research-next.html', q); return p; };
  const at = async p => { await p.waitForURL(/\/tower\//, { timeout: 9000 }).catch(() => {}); const u = new URL(p.url()); return u.pathname + u.hash; };
  const pair = p => p.T(() => window.TC_TEST.ui.cp), sel = p => p.T(() => window.TC_TEST.ui.sel);

  let p = await open(db0(), '&from=tower');
  ok(!!(await p.$('.h-acts')) && await p.getAttribute('.h-top .o-bk', 'href') === 'tower/', 'from=tower: the three choices, Back goes to Tower Control');
  await p.click('.h-top .o-bk'); ok(await at(p) === '/tower/', 'and it does');

  p = await open(db0(), '&from=tower&act=complete&set=set_fri');
  ok(await pair(p) === 'BB2CC' && /Friday warm-up/.test(await p.textContent('#oPl')) && /1 to approve/.test(await p.textContent('#oCt')), 'a set to complete: its mix, its name, only its own count');
  ok(await p.T(() => window.TC_TEST.PL.paused !== false), 'nothing plays by itself');
  await p.click('#oBk'); ok(await at(p) === '/tower/#set=set_fri', 'Back returns to the set');
  let db = db0(); p = await open(db, '&from=tower&act=complete&set=set_fri');
  await p.click('[data-or="5"]'); ok(await at(p) === '/tower/#set=set_fri' && db.ratings.length === 1 && db.ratings[0].rating === 5, 'the last mix of the set approved: rating arrived, back at the set');

  // a set's mixes to approve ask for the ways of that set's pairs first; every other mix comes in behind (Bill, 28 Dec 2026: 8 to 9 seconds to open)
  db = db0(); db.asked = []; p = await open(db, '&from=tower&act=complete&set=set_fri');
  ok(db.asked[0] === 'in' && await pair(p) === 'BB2CC', 'a set to complete asks for its own pairs first: ' + db.asked.join(', '));
  ok(await p.T(() => new Promise(y => { const t0 = Date.now(), k = setInterval(() => { const n = Object.keys(window.TC_TEST.OPTS()).length; if (n >= 4 || Date.now() - t0 > 5000) { clearInterval(k); y(n); } }, 50); })) >= 4
    && db.asked.includes('all') && await pair(p) === 'BB2CC' && /1 to approve/.test(await p.textContent('#oCt')), 'the other mixes arrive behind it, and the mix on screen and the count stay');
  db = db0(); db.asked = []; p = await open(db, '&from=tower&act=improve&set=set_fri');
  ok(db.asked[0] === 'in' && await pair(p) === 'AA2BB', 'a set to improve does the same: ' + db.asked.join(', '));
  db = db0(); db.asked = []; p = await open(db, '&from=tower&act=complete&set=set_new');
  ok(db.asked[0] === 'all', 'a set the PC sent nothing for asks for the whole list');
  p = await open(db0(), '&from=tower&act=improve&set=all');
  ok(/^Improve · All Sets$/.test(await p.textContent('#oPl')), 'improve, all sets'); await p.click('#oBk'); ok(await at(p) === '/tower/', 'Back goes home');
  p = await open(db0(), '&from=tower&act=all');
  ok(!!(await p.$('#oRates')) && await p.textContent('#oPl') === 'All playlists', 'all mixes'); await p.click('#oBk'); ok(await at(p) === '/tower/', 'Back goes home');
  p = await open(db0(), '&from=tower&act=complete&set=set_new');
  ok(/Nothing to hear for This set/.test(await p.textContent('#oEmpty')), 'a set the PC has not published yet says so, and never shows another set'); await p.click('#oHome'); ok(await at(p) === '/tower/#set=set_new', 'with a way back to it');

  for (const [w, h] of [[360, 640], [390, 844], [412, 915]]) { p = await open(db0(), '&from=tower&pair=AA2BB&opt=1-2-2-1&set=set_fri', { w, h, dsf: 2 });
    ok(await pair(p) === 'AA2BB' && await sel(p) === '1-2-2-1' && await p.textContent('#oPl') === 'Friday warm-up', `${w}x${h}: one mix of a set, on the mix it uses`);
    ok(await p.T(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scrolling');
    if (shots) await p.screenshot({ path: `${shots}/research-pair-${w}x${h}.png` }); }
  // one mix opened from the app asks for its own ways first; every other mix comes in behind it (the whole list is 14 MB)
  ok(await p.T(() => new Promise(y => { const t0 = Date.now(), k = setInterval(() => { const n = Object.keys(window.TC_TEST.OPTS()).length; if (n >= 4 || Date.now() - t0 > 5000) { clearInterval(k); y(n); } }, 50); })) >= 4
    && await pair(p) === 'AA2BB' && await sel(p) === '1-2-2-1', 'the other mixes arrive behind it, and the one on screen stays');
  ok(!(await p.isVisible('#oRates')) && !(await p.isVisible('#oSkip')) && await p.textContent('.te-h') === 'Transition Editor', 'one spot of a set: the Transition Editor, without the ratings (Bill, 29 Dec 2026)');
  // Use in set: held for 5 s with Undo, then an approval, and the set gets it (tower/store.js takeUses reads tc-use)
  const use = '.te-d button.on', uses = () => p.T(() => JSON.parse(localStorage.getItem('tc-use') || '[]')), word = () => p.textContent(use + ' em');
  db = db0(); p = await open(db, '&from=tower&pair=AA2BB&set=set_fri'); await p.T(() => sessionStorage.setItem('tc-away', JSON.stringify({ set: 'set_fri', join: 'o1>o2' })));
  ok(await word() === 'Use in set', 'the open transition offers Use in set'); await p.click(use);
  ok(await word() === 'In the set' && /plays in the set now/.test(await p.textContent('#teSay')) && !db.ratings.length, 'a tap: it says so at once, nothing sent yet');
  await p.click('#teSay button'); ok(await word() === 'Use in set' && !(await p.$('#teSay')), 'Undo takes it back'); await p.waitForTimeout(5400); ok(!db.ratings.length && !(await uses()).length, 'and nothing is ever sent');
  await p.click(use); await p.waitForTimeout(5600); const u = (await uses())[0];
  ok(db.ratings.length === 1 && db.ratings[0].rating === 5 && u && u.set === 'set_fri' && u.a === 1 && u.b === 2 && u.way === await sel(p) && await word() === 'In the set', 'after that it is approved, and kept for the set ' + JSON.stringify(u));
  ok(/research-next/.test(p.url()) && await p.T(() => JSON.parse(sessionStorage.getItem('tc-away')).rated === 5), 'you stay on the page, and the app is told');
  await p.click('#oBk'); ok(await at(p) === '/tower/#set=set_fri', 'Back returns to the set');
  db = db0(); p = await open(db, '&from=tower&pair=AA2BB&set=set_fri'); await p.click('#oBk'); ok(await at(p) === '/tower/#set=set_fri' && !db.ratings.length, 'Back alone sends nothing');
  db = db0(); p = await open(db, '&from=tower&pair=AA2BB&set=set_fri'); await p.click(use); await p.click('#oBk'); ok(await at(p) === '/tower/#set=set_fri' && db.ratings.length === 1, 'leaving within the 5 s still counts');
  db = db0(); p = await open(db, '&from=tower&pair=AA2BB&set=set_fri'); db.down = true; await p.click(use); await p.click('#oBk');
  ok(await at(p) === '/tower/#set=set_fri' && await p.T(() => JSON.parse(localStorage.getItem('tcr-outbox')).length === 1), 'no signal: it is kept on the phone and you still get back');

  p = await open(db0(), '&from=tower&pair=CC2DD'); ok(await pair(p) === 'CC2DD', 'a pair without a set'); await p.click('#oAuto'); await p.click('[data-or="5"]'); await p.waitForTimeout(4200);
  ok(/research-next/.test(p.url()) && await pair(p) !== 'CC2DD', 'G6 goes on to the next pair, as always'); await p.click('#oBk'); ok(await at(p) === '/tower/', 'Back goes home');
  p = await open(db0(), '&from=tower&pair=EE2AA&set=set_fri'); ok(/Nothing to hear for these two songs yet/.test(await p.textContent('#oEmpty')), 'a pair with no mixes says so'); await p.click('#oHome'); ok(await at(p) === '/tower/#set=set_fri', 'and leads back');
  p = await open(db0(false), '&from=tower'); await p.click('#oBk'); ok(await at(p) === '/tower/', 'no sets yet: Back still goes home');
  p = await open(db0(false), '&from=tower&pair=AA2BB&opt=%22%3E%3Cimg&set=%22%3E%3Cb'); ok(!(await p.$('#oPl b, main img')), 'odd link text is never drawn as HTML');

  // the gear opens the app's one Settings page, and Back leads to the same mix; without the app this page's own Settings opens (Bill, 28 Dec 2026)
  p = await open(db0(), '&from=tower&act=improve&set=all'); await p.click('#oSkip'); await p.waitForTimeout(300); const was = [await pair(p), await sel(p)];
  await p.T(() => document.querySelector('#oGear').click()); ok(await at(p) === '/tower/#settings=research', 'the gear opens Settings in Tower Control at Research');
  await p.T(() => localStorage.setItem('tcr-n', '5')); await p.goBack(); await p.waitForFunction(() => window.TC_TEST && document.querySelector('#oRates'), null, { timeout: 8000 });
  ok(await pair(p) === was[0] && /^Improve/.test(await p.textContent('#oPl')), 'Back leads to the same mix: ' + was + ' ' + await pair(p)); await p.T(() => localStorage.removeItem('tcr-n'));
  p = await open(db0(), '&from=tower'); const url = p.url(), tower = url.replace(/research-next.*/, 'tower/'); await p.goto(tower); await p.goto(url + '#people'); await p.waitForSelector('#sheetRoot [data-close]');
  ok(/Who can open Research/.test(await p.textContent('#sheetRoot')), 'People opens on its own from the app'); await p.click('#sheetRoot [data-close]'); ok(await at(p) === '/tower/', 'and closing it goes back there');
  p = await open(db0(), '&act=complete&pair=AA2BB&set=set_fri');
  ok(!!(await p.$('.h-acts')) && await p.getAttribute('.h-top .o-bk', 'href') === './', 'without from=tower: as before');
  await t.stop();
})();
