// The approval home and queue (Tower Control v2, 10 Dec 2026) on research-next.html: your sets and what they wait on,
// one set or All Sets first, the PC's queue order, only a 5 approves (a 4 stays to refine), and the rest of Research
// one tap away. Also: research.html keeps working as before, and a 4 no longer finishes a pair on either page.
// Run: node tools/research-test/approval_test.js      (SHOTS=<folder> also saves phone screenshots of the home)
const H = require('./harness.js');
const path = require('path');
const APPROVAL = {
  v: 1, at: 1765000000,
  sets: [
    { id: 'fri', name: 'Friday warm-up', songs: 3, joins: 2, ready: 1, left: 1, needs: [{ id: 'o2>o3', kind: 'missing', joins: 1, state: 'listen' }] },
    { id: 'sat', name: 'Saturday peak', songs: 6, joins: 5, ready: 1, left: 4, needs: [{ id: 'o1>o2', kind: 'missing', joins: 1, state: 'listen' },
      { id: 'o2>o3', kind: 'missing', joins: 1, state: 'listen' }, { id: 'o3', kind: 'conflict', joins: 1, state: 'covered' },
      { id: 'o4>o5', kind: 'missing', joins: 1, state: 'listen' }, { id: 'o5>o6', kind: 'missing', joins: 1, state: 'stuck' }] },
    { id: 'old', name: 'Old set', unreadable: true, songs: 0, joins: 0, ready: 0, left: 0, needs: [] },
  ],
  queue: [
    { pair: 'BB2CC', a: 2, b: 3, cands: ['2-3-4-1'], needs: ['fri|o2>o3'], sets: 1, completes: ['fri'] },
    { pair: 'CC2DD', a: 3, b: 4, cands: ['3-4-4-1'], needs: ['sat|o1>o2'], sets: 1, completes: [] },
    { pair: 'EE2AA', a: 5, b: 1, cands: ['5-1-4-1'], needs: ['sat|o2>o3'], sets: 1, completes: [] },
    { pair: 'AA2BB', a: 1, b: 2, cands: ['1-2-2-1', '1-2-4-1'], needs: ['sat|o4>o5'], sets: 1, completes: [] },
  ],
};
function db0(approval = true) {
  const db = H.baseDb(), codes = { 1: 'AA', 2: 'BB', 3: 'CC', 4: 'DD', 5: 'EE' };
  db.options.push(H.option('5-1-4-1', 5, 1, codes, 1, 60));          // scores under the threshold (70): only your sets bring it up
  if (approval) db.meta.approval = JSON.parse(JSON.stringify(APPROVAL));
  return db;
}
(async () => {
  const t = await H.start(), ok = t.ok;
  const until = async (fn, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await new Promise(r => setTimeout(r, 100)); } return false; };
  const cards = p => p.$$eval('.h-set', els => els.map(e => ({ name: e.querySelector('.nm').textContent, set: e.dataset.set || null, on: e.getAttribute('aria-pressed'), text: e.textContent.replace(/\s+/g, ' ').trim() })));
  const shots = process.env.SHOTS;

  // ---- 1. the home: opens first, every set with its progress, what to hear and what needs the PC
  let db = db0(), p = await t.phone(db, shots ? { dsf: 2 } : {});
  await p.open('research-next.html');
  ok(await p.$('.h-sets') && !(await p.$('#oRates')), 'with sets from the PC the page opens on the approval home');
  let c = await cards(p);
  ok(c.map(x => x.name).join('|') === 'All Sets|Friday warm-up|Saturday peak|Old set', 'All Sets, then each set in the PC\'s order: ' + c.map(x => x.name).join(', '));
  ok(c[0].on === 'true', 'All Sets is picked at first');
  ok(/1\/2/.test(c[1].text) && /1 to hear/.test(c[1].text) && /1 join to go/.test(c[1].text), 'Friday: 1 of 2 joins ready, 1 to hear: ' + c[1].text);
  ok(/3 to hear/.test(c[2].text) && /1 approved, place in Arrange/.test(c[2].text) && /1 need your PC/.test(c[2].text), 'Saturday: to hear, approved and needs the PC are counted apart: ' + c[2].text);
  ok(/couldn't read this set/.test(c[3].text) && c[3].set === null, 'a set the PC could not read is shown, not picked');
  ok(/^4/.test(await p.textContent('.h-sum')) && /completes a set/.test(await p.textContent('.h-sum')), 'the summary: 4 pairs to hear, the first completes a set');
  ok(/\(4\)/.test(await p.textContent('#hStart')), 'Start says how many: ' + await p.textContent('#hStart'));
  if (shots) await p.screenshot({ path: path.join(shots, '1-approval-home-all-sets.png') });

  // ---- 2. pick a set: its pairs come first
  await p.click('[data-set="sat"]');
  c = await cards(p);
  ok(c[2].on === 'true' && c[0].on === 'false', 'tapping a set picks it');
  ok(await p.T(() => localStorage.getItem('tcr-aset')) === 'sat', 'the pick is remembered on this phone');
  ok(/Saturday peak \(3\)/.test(await p.textContent('#hStart')), 'Start: Saturday peak (3)');
  if (shots) await p.screenshot({ path: path.join(shots, '2-approval-home-one-set.png') });
  await p.click('#hStart');
  ok(await until(() => p.T(() => TC_TEST.ui.aq && TC_TEST.ui.cp === 'CC2DD')), 'Saturday first: its first pair (CC2DD) comes before Friday\'s (BB2CC)');
  ok(/Saturday peak/.test(await p.textContent('#oPl')), 'the top button names the set');
  ok(await until(() => p.T(() => !TC_TEST.PL.paused && TC_TEST.PL.id === '3-4-4-1')), 'listening starts by itself');
  if (shots) { await p.waitForTimeout(3700); await p.screenshot({ path: path.join(shots, '3-approval-listening.png') }); }

  // ---- 3. a 5 approves and moves on by itself (Auto next is off); a 4 stays to refine
  ok(await p.T(() => localStorage.getItem('tcr-auto') !== '1'), 'Auto next is off');
  await p.click('[data-or="5"]');
  ok(await until(() => db.ratings.some(r => r.option_id === '3-4-4-1' && r.rating === 5)), 'the 5 reaches the database');
  ok(await until(() => p.T(() => TC_TEST.ui.cp === 'EE2AA')), 'after the approval the next pair the set waits on comes up by itself');
  ok(await p.T(() => TC_TEST.OPTS()['5-1-4-1'] && TC_TEST.ui.sel === '5-1-4-1'), 'a pair under the threshold is offered when a set waits on it');
  await p.click('[data-or="4"]');
  ok(await until(() => db.ratings.some(r => r.option_id === '5-1-4-1' && r.rating === 4)), 'the 4 reaches the database');
  await p.waitForTimeout(500);
  ok(await p.T(() => TC_TEST.ui.cp === 'EE2AA' && !TC_TEST.pairDone('EE2AA')), 'a 4 is not an approval: the pair stays on screen, not done');
  // Skip moves on in the queue
  await p.click('#oSkip');
  ok(await until(() => p.T(() => TC_TEST.ui.cp === 'AA2BB')), 'Skip goes to the next pair in the queue');
  ok(await p.T(() => TC_TEST.ui.sel === '1-2-2-1'), 'the mix your PC ranks first for the set is played first (not just the best score)');

  // ---- 4. back home: the counts follow what you did here
  await p.click('#oPick');
  ok(await until(() => p.$('.h-sets').then(Boolean)), 'the top button takes you back to your sets');
  c = await cards(p);
  ok(/1 to hear/.test(c[2].text), 'Saturday now has 1 to hear (the approved pair and the skipped one count at once): ' + c[2].text);
  ok(/^2/.test(await p.textContent('.h-sum')), 'and 2 in all');

  // ---- 5. the rest of Research is one tap away
  await p.click('#hResearch');
  ok(await until(() => p.T(() => !!document.querySelector('#oRates') && !TC_TEST.ui.aq)), 'Research: every pairing opens the usual one-pair screen');
  ok(/All playlists/.test(await p.textContent('#oPl')), 'with the playlist picker');
  await p.click('#oPick');
  ok(await until(() => p.$('#shHome').then(Boolean)), 'the playlist sheet has a way back to Approvals');
  await p.click('#shHome');
  ok(await until(() => p.$('.h-sets').then(Boolean)), 'and it goes there');
  await p.T(() => { document.querySelector('#oGear').click(); document.querySelector('#sList').click(); });
  ok(await until(() => p.$('#pairList').then(Boolean)), 'the full list view still opens from Settings');

  // ---- 6. a rating your PC held back (made on an older version) says so
  db = db0(); db.options.find(o => o.id === '2-3-4-1').data.stale = { rating: 5, at: 1765000000 };
  p = await t.phone(db);
  await p.open('research-next.html');
  await p.click('[data-set="fri"]'); await p.click('#hStart');
  ok(await until(() => p.T(() => TC_TEST.ui.cp === 'BB2CC')), 'Friday: its one pair');
  ok(/changed since you rated it: rate again/.test(await p.textContent('#oLine')), 'a held rating asks for a new listen');

  // ---- 7. without a queue from the PC, or for a guest, nothing changes
  db = db0(false); p = await t.phone(db);
  await p.open('research-next.html');
  ok(!!(await p.$('#oRates')) && !(await p.$('.h-sets')), 'no sets from the PC: the one-pair screen as before');
  db = db0(); p = await t.phone(db, { uid: H.GUEST });
  await p.open('research-next.html');
  ok(!!(await p.$('#oRates')) && !(await p.$('.h-sets')), 'a guest never sees the approval home');

  // ---- 8. research.html: no approval home yet, and a 4 no longer finishes a pair there either
  db = db0(); p = await t.phone(db);
  await p.open('research.html');
  ok(!!(await p.$('#oRates')) && !(await p.$('.h-sets')), 'research.html opens as before');
  const cp = await p.T(() => TC_TEST.ui.cp);
  await p.click('[data-or="4"]');
  ok(await until(() => db.ratings.some(r => r.rating === 4)), 'research.html: the 4 is sent');
  await p.waitForTimeout(500);
  ok(await p.evaluate(c => TC_TEST.ui.cp === c, cp), 'research.html: after a 4 you stay on the pair to refine it (was: next pair)');
  await p.click('[data-or="5"]');
  ok(await until(() => p.evaluate(c => TC_TEST.ui.cp !== c, cp)), 'research.html: a 5 still moves on');
  await t.stop();
})();
