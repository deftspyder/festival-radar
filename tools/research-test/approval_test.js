// The Research activity screen (Tower Control v2; Bill 10 Dec 2026) on research-next.html: three activities
// (Complete a set, Improve a set, All mixes), the first two open their saved sets underneath, one at a time, All Sets
// first, a search box for many sets, the last activity and set remembered. Then the queues: Complete keeps the PC's
// order (only a 5 approves, a 4 stays to refine); Improve offers other mixes for joins, approved ones too. Ratings
// still go through the outbox (client_id, mix_fp). Also: research.html works as before, and a 4 no longer finishes a
// pair on either page.
// Run: node tools/research-test/approval_test.js      (SHOTS=<folder> also saves phone screenshots of the screen)
const H = require('./harness.js');
const path = require('path');
const APPROVAL = {
  v: 1, at: 1765000000,
  sets: [
    { id: 'fri', name: 'Friday warm-up', songs: 3, joins: 2, ready: 1, left: 1, needs: [{ id: 'o2>o3', kind: 'missing', joins: 1, state: 'listen' }],
      improve: [{ key: 'o1>o2', pair: 'AA2BB', a: 1, b: 2, cands: ['1-2-2-1'], approved: 1 }, { key: 'o2>o3', pair: 'BB2CC', a: 2, b: 3, cands: ['2-3-4-1'], approved: 0 }] },
    { id: 'sat', name: 'Saturday peak', songs: 6, joins: 5, ready: 1, left: 4, needs: [{ id: 'o1>o2', kind: 'missing', joins: 1, state: 'listen' },
      { id: 'o2>o3', kind: 'missing', joins: 1, state: 'listen' }, { id: 'o3', kind: 'conflict', joins: 1, state: 'covered' },
      { id: 'o4>o5', kind: 'missing', joins: 1, state: 'listen' }, { id: 'o5>o6', kind: 'missing', joins: 1, state: 'stuck' }],
      improve: [{ key: 'o1>o2', pair: 'CC2DD', a: 3, b: 4, cands: ['3-4-4-1'], approved: 0 }, { key: 'o3>o4', pair: 'DD2EE', a: 4, b: 5, cands: ['4-5-4-1'], approved: 1 }] },
    { id: 'old', name: 'Old set', unreadable: true, songs: 0, joins: 0, ready: 0, left: 0, needs: [], improve: [] },
  ],
  queue: [
    { pair: 'BB2CC', a: 2, b: 3, cands: ['2-3-4-1'], needs: ['fri|o2>o3'], sets: 1, completes: ['fri'] },
    { pair: 'CC2DD', a: 3, b: 4, cands: ['3-4-4-1'], needs: ['sat|o1>o2'], sets: 1, completes: [] },
    { pair: 'EE2AA', a: 5, b: 1, cands: ['5-1-4-1'], needs: ['sat|o2>o3'], sets: 1, completes: [] },
    { pair: 'AA2BB', a: 1, b: 2, cands: ['1-2-2-1', '1-2-4-1'], needs: ['sat|o4>o5'], sets: 1, completes: [] },
  ],
};
function db0(approval = true, { improve = true, many = 0 } = {}) {
  const db = H.baseDb(), codes = { 1: 'AA', 2: 'BB', 3: 'CC', 4: 'DD', 5: 'EE' };
  db.options.push(H.option('5-1-4-1', 5, 1, codes, 1, 60));          // scores under the threshold (70): only your sets bring it up
  if (approval) db.meta.approval = JSON.parse(JSON.stringify(APPROVAL));
  if (approval && !improve) db.meta.approval.sets.forEach(s => delete s.improve);       // an older PC: no Improve data
  for (let i = 1; i <= many; i++) {                                    // a DJ with many saved sets
    const n = String(i).padStart(2, '0');
    db.meta.approval.sets.push({ id: 'm' + n, name: 'Gig ' + n, songs: 8, joins: 7, ready: 7, left: 0, needs: [],
      improve: [{ key: 'o1>o2', pair: 'DD2EE', a: 4, b: 5, cands: ['4-5-4-1'], approved: 1 }] });
  }
  return db;
}
(async () => {
  const t = await H.start(), ok = t.ok;
  const until = async (fn, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await new Promise(r => setTimeout(r, 100)); } return false; };
  const acts = p => p.$$eval('.h-act', els => els.map(e => ({ id: e.id, t: e.querySelector('.tx b').textContent, d: e.querySelector('.tx span').textContent, x: e.getAttribute('aria-expanded') })));
  const rows = p => p.$$eval('.h-row', els => els.filter(e => !e.hidden).map(e => ({ name: e.querySelector('.nm span').textContent, set: e.dataset.set || null, act: e.dataset.act || null,
    ct: (e.querySelector('.ct') || {}).textContent || '', sub: e.querySelector('small').textContent, cur: e.getAttribute('aria-current') === 'true', off: e.disabled })));
  const shots = process.env.SHOTS, big = shots ? { dsf: 2 } : {};

  // ---- 1. the screen: Research, three activities, nothing open, no progress bars
  let db = db0(), p = await t.phone(db, big);
  await p.open('research-next.html');
  ok(!!(await p.$('.h-acts')) && !(await p.$('#oRates')), 'with sets from the PC the page opens on the Research activity screen');
  ok(/^Research$/.test(await p.textContent('.h-tt b')), 'the screen is called Research (not Approvals)');
  let A = await acts(p);
  ok(A.map(x => x.t).join('|') === 'Complete a set|Improve a set|All mixes', 'three activities: ' + A.map(x => x.t).join(', '));
  ok(A[0].d === 'Approve the mixes a set still needs' && A[1].d === 'Find more good mixes for a set'
    && A[2].d === 'Every pair of songs, no set to pick', 'each with its line');
  ok(A[0].x === 'false' && A[1].x === 'false' && A[2].x === null, 'Complete and Improve open lists (chevrons, closed at first); All mixes does not');
  ok(!(await p.$('.h-row')) && !(await p.$('.h-bar')) && !(await p.$('.h-chip')), 'no set list, no progress bars, no repeated counts at first');
  ok(await p.T(() => document.scrollingElement.scrollHeight <= innerHeight + 1), 'the closed screen fits the phone with no scrolling');
  const hgt = await p.T(() => [...document.querySelectorAll('.h-act')].map(e => e.getBoundingClientRect().height));
  ok(hgt.every(h => h >= 60), 'the activity buttons are big targets: ' + hgt.map(Math.round).join(', ') + ' px');
  if (shots) await p.screenshot({ path: path.join(shots, '1-research-activities.png') });

  // ---- 2. Complete a set: its sets underneath, All Sets first, joins still open and what you can hear now
  await p.click('#hAct-complete');
  A = await acts(p); let R = await rows(p);
  ok(A[0].x === 'true' && A[1].x === 'false', 'Complete a set opens');
  ok(R.map(x => x.name).join('|') === 'All Sets|Friday warm-up|Saturday peak|Old set', 'All Sets first, then each set in the PC\'s order: ' + R.map(x => x.name).join(', '));
  ok(R[1].ct === '1' && /1 mix to approve/.test(R[1].sub), 'Friday: 1 join open, 1 mix to approve: ' + R[1].ct + ' ' + R[1].sub);
  ok(R[2].ct === '4' && /3 mixes to approve/.test(R[2].sub) && /1 needs your PC/.test(R[2].sub), 'Saturday: 4 open, 3 mixes to approve, 1 needs the PC: ' + R[2].ct + ' ' + R[2].sub);
  ok(R[0].ct === '5' && /4 mixes to approve/.test(R[0].sub), 'All Sets: 5 open, 4 mixes to approve: ' + R[0].ct + ' ' + R[0].sub);
  ok(/couldn't read this set/.test(R[3].sub) && R[3].off, 'a set the PC could not read is shown, not selectable');
  ok(!(await p.$('#hFind')), 'three sets: no search box');
  const below = await p.T(() => { const b = document.querySelector('#hAct-complete').getBoundingClientRect(), l = document.querySelector('#hPanel').getBoundingClientRect(), i = document.querySelector('#hAct-improve').getBoundingClientRect(); return l.top >= b.bottom - 2 && i.top >= l.bottom - 2; });
  ok(below, 'the list opens directly under its button, above the next activity');
  if (shots) await p.screenshot({ path: path.join(shots, '2-complete-a-set-open.png') });

  // ---- 3. accordion: one open at a time
  await p.click('#hAct-improve');
  A = await acts(p); R = await rows(p);
  ok(A[0].x === 'false' && A[1].x === 'true' && (await p.$$('.h-panel')).length === 1, 'opening Improve closes Complete: one list open');
  ok(R[0].name === 'All Sets' && R.every(r => r.act === 'improve' || r.act === null), 'Improve\'s list starts with All Sets');
  ok(R[1].ct === '2' && /2 of 2 joins to explore/.test(R[1].sub) && R[2].ct === '2', 'Improve counts joins to explore: ' + R[1].sub);
  await p.click('#hAct-improve');
  ok(!(await p.$('.h-panel')) && (await acts(p))[1].x === 'false', 'tapping it again closes it');

  // ---- 4. Complete a set, Saturday: its pairs first; a 5 approves and moves on; a 4 stays; ratings sync as before
  await p.click('#hAct-complete');
  await p.click('.h-row[data-set="sat"]');
  ok(await until(() => p.T(() => TC_TEST.ui.aq === 'complete' && TC_TEST.ui.cp === 'CC2DD')), 'tapping Saturday starts it: its first pair (CC2DD) before Friday\'s (BB2CC)');
  ok(/Saturday peak/.test(await p.textContent('#oPl')), 'the top button names the set');
  ok(await p.T(() => localStorage.getItem('tcr-act') === 'complete' && localStorage.getItem('tcr-aset') === 'sat'), 'the activity and set are remembered on this phone');
  ok(await until(() => p.T(() => !TC_TEST.PL.paused && TC_TEST.PL.id === '3-4-4-1')), 'listening starts by itself');
  ok(await p.T(() => localStorage.getItem('tcr-auto') !== '1'), 'Auto next is off');
  await p.click('[data-or="5"]');
  ok(await until(() => db.ratings.some(r => r.option_id === '3-4-4-1' && r.rating === 5)), 'the 5 reaches the database');
  const r5 = db.ratings.find(r => r.option_id === '3-4-4-1');
  ok(!!r5.client_id && r5.mix_fp === 'fp-3-4-4-1', 'it carries its phone id and the version played (outbox unchanged)');
  ok(await until(() => p.T(() => TC_TEST.ui.cp === 'EE2AA')), 'after the approval the next pair the set waits on comes up by itself');
  ok(await p.T(() => TC_TEST.OPTS()['5-1-4-1'] && TC_TEST.ui.sel === '5-1-4-1'), 'a pair under the threshold is offered when a set waits on it');
  await p.click('[data-or="4"]');
  ok(await until(() => db.ratings.some(r => r.option_id === '5-1-4-1' && r.rating === 4)), 'the 4 reaches the database');
  await p.waitForTimeout(500);
  ok(await p.T(() => TC_TEST.ui.cp === 'EE2AA' && !TC_TEST.pairDone('EE2AA')), 'a 4 is not an approval: the pair stays on screen, not done');
  await p.click('#oSkip');
  ok(await until(() => p.T(() => TC_TEST.ui.cp === 'AA2BB')), 'Skip goes to the next pair in the queue');
  ok(await until(() => db.ratings.some(r => r.kind === 'skip')), 'Complete: the skip is sent as before');
  ok(await p.T(() => TC_TEST.ui.sel === '1-2-2-1'), 'the mix your PC ranks first for the set is played first (not just the best score)');

  // ---- 5. back to Research: Complete is still open, Saturday marked, counts follow what you did
  await p.click('#oPick');
  ok(await until(() => p.$('.h-acts').then(Boolean)), 'the top button takes you back to Research');
  R = await rows(p);
  ok((await acts(p))[0].x === 'true' && R.find(r => r.set === 'sat').cur, 'Complete is open with Saturday marked');
  ok(/1 mix to approve/.test(R.find(r => r.set === 'sat').sub), 'Saturday now has 1 mix to approve: ' + R.find(r => r.set === 'sat').sub);

  // ---- 6. after a reload: the last activity opens by itself with the set marked
  await p.reload(); await p.waitForFunction(() => document.querySelector('.h-acts'));
  A = await acts(p); R = await rows(p);
  ok(A[0].x === 'true' && A[1].x === 'false', 'after a reload Complete a set is open again');
  ok(R.filter(r => r.cur).map(r => r.set).join() === 'sat', 'and Saturday is marked to resume');
  ok(await p.T(() => document.querySelector('#hAct-complete').classList.contains('last')), 'the last activity is marked');

  // ---- 7. All mixes: straight into Research with no set; the rest of Research is still there
  await p.click('#hAct-all');
  ok(await until(() => p.T(() => !!document.querySelector('#oRates') && !TC_TEST.ui.aq)), 'All mixes opens the usual one-pair screen, no set');
  ok(/All playlists/.test(await p.textContent('#oPl')), 'with the playlist picker');
  ok(await p.T(() => localStorage.getItem('tcr-act') === 'all'), 'All mixes is remembered');
  await p.reload(); await p.waitForFunction(() => document.querySelector('.h-acts'));
  ok((await acts(p)).every(a => a.x !== 'true'), 'after All mixes, a reload opens no list');
  await p.click('#hAct-all');
  ok(await until(() => p.$('#oRates').then(Boolean)), 'All mixes again');
  await p.click('#oPick');
  ok(await until(() => p.$('#shHome').then(Boolean)), 'the playlist sheet has a way back to the activities');
  await p.click('#shHome');
  ok(await until(() => p.$('.h-acts').then(Boolean)), 'and it goes there');
  await p.click('#oGear');
  ok(await p.$('#sheetRoot #sThr') && !(await p.$('#sList')) && !(await p.$('#pairList')) && !/every pairing|open the list/i.test(await p.textContent('body')), 'the old list is gone (Bill, 28 Dec 2026)');
  await p.click('#sheetRoot [data-close]');

  // ---- 8. Improve a set: other mixes for joins, approved ones too; a 5 approves another way; Skip stays on the phone
  db = db0(); Object.assign(db.options.find(o => o.id === '1-2-4-1'), { rating: 5, status: 'arrange' });   // AA2BB already approved
  p = await t.phone(db);
  await p.open('research-next.html');
  await p.click('#hAct-improve');
  await p.click('.h-row[data-set="fri"]');
  ok(await until(() => p.T(() => TC_TEST.ui.aq === 'improve' && TC_TEST.ui.cp === 'AA2BB')), 'Improve Friday: its first join (AA2BB), already approved, comes up');
  ok(await p.T(() => TC_TEST.pairDone('AA2BB') && TC_TEST.ui.sel === '1-2-2-1'), 'the mix not approved yet is played first');
  ok(/Improve · Friday warm-up/.test(await p.textContent('#oPl')), 'the top button names the activity and set');
  await p.click('[data-or="5"]');
  ok(await until(() => db.ratings.some(r => r.option_id === '1-2-2-1' && r.rating === 5 && r.client_id)), 'the 5 (another approved way) reaches the database through the outbox');
  ok(await until(() => p.T(() => TC_TEST.ui.cp === 'BB2CC')), 'then the next join of the set comes up by itself');
  const nRows = db.ratings.length;
  await p.click('#oSkip');
  await p.waitForTimeout(600);
  ok(db.ratings.length === nRows && !db.ratings.some(r => r.kind === 'skip'), 'Improve: Skip is not sent to the PC');
  ok(await until(() => p.$('.h-acts').then(Boolean)), 'Friday has nothing more to explore: back to Research activities by itself (Bill, 16 Dec)');
  ok(/Nothing left to hear/.test(await p.textContent('body')), 'and it says why');
  R = await rows(p);
  ok((await acts(p))[1].x === 'true' && R.find(r => r.set === 'fri').cur && R.find(r => r.set === 'fri').ct === '✓', 'Improve is open, Friday marked and done for now');

  // ---- 9. an older PC: no Improve data. Improve says so; Complete still works
  db = db0(true, { improve: false }); p = await t.phone(db);
  await p.open('research-next.html');
  await p.click('#hAct-improve');
  ok(/Your PC needs its update/.test(await p.textContent('#hPanel')) && !(await p.$('.h-row')), 'Improve with an older PC: a short note, no sets');
  await p.click('#hAct-complete');
  await p.click('.h-row[data-set="fri"]');
  ok(await until(() => p.T(() => TC_TEST.ui.aq === 'complete' && TC_TEST.ui.cp === 'BB2CC')), 'Complete a set still works');

  // ---- 10. many saved sets: the list scrolls inside the panel and gets a search box
  db = db0(true, { many: 30 }); p = await t.phone(db, big);
  await p.open('research-next.html');
  await p.click('#hAct-improve');
  ok(!!(await p.$('#hFind')), '33 sets: a search box');
  ok(await p.T(() => { const l = document.querySelector('#hList'); return l.scrollHeight > l.clientHeight + 20 && getComputedStyle(l).overflowY === 'auto'; }), 'the long list scrolls inside the panel');
  ok(await p.T(() => document.querySelector('#hAct-all').getBoundingClientRect().bottom <= innerHeight + 1), 'All mixes stays on screen with the long list open');
  if (shots) {
    await p.fill('#hFind', 'gig 1');
    await p.screenshot({ path: path.join(shots, '3-improve-a-set-30-sets-search.png') });
  }
  await p.fill('#hFind', '17');
  R = await rows(p);
  ok(R.map(r => r.name).join('|') === 'All Sets|Gig 17', 'searching "17": All Sets and Gig 17: ' + R.map(r => r.name).join(', '));
  await p.fill('#hFind', '');
  ok((await rows(p)).length === 34, 'clearing the search shows them all again');
  await p.click('#hAct-complete');
  ok(!!(await p.$('#hFind')) && (await rows(p))[0].name === 'All Sets', 'Complete\'s list gets the search box too, All Sets first');

  // ---- 11. a rating your PC held back (made on an older version) says so
  db = db0(); db.options.find(o => o.id === '2-3-4-1').data.stale = { rating: 5, at: 1765000000 };
  p = await t.phone(db);
  await p.open('research-next.html');
  await p.click('#hAct-complete'); await p.click('.h-row[data-set="fri"]');
  ok(await until(() => p.T(() => TC_TEST.ui.cp === 'BB2CC')), 'Friday: its one pair');
  ok(/changed since you rated it: rate again/.test(await p.textContent('#oLine')), 'a held rating asks for a new listen');

  // ---- 12. without a queue from the PC, or for a guest, nothing changes
  db = db0(false); p = await t.phone(db);
  await p.open('research-next.html');
  ok(!!(await p.$('#oRates')) && !(await p.$('.h-acts')), 'no sets from the PC: the one-pair screen as before');
  db = db0(); p = await t.phone(db, { uid: H.GUEST });
  await p.open('research-next.html');
  ok(!!(await p.$('#oRates')) && !(await p.$('.h-acts')), 'a guest never sees the activity screen');

  // ---- 13. research.html: no activity screen yet, and a 4 no longer finishes a pair there either
  db = db0(); p = await t.phone(db);
  await p.open('research.html');
  ok(!!(await p.$('#oRates')) && !(await p.$('.h-sets')) && !(await p.$('.h-acts')), 'research.html opens as before');
  const cp = await p.T(() => TC_TEST.ui.cp);
  await p.click('[data-or="4"]');
  ok(await until(() => db.ratings.some(r => r.rating === 4)), 'research.html: the 4 is sent');
  await p.waitForTimeout(500);
  ok(await p.evaluate(c => TC_TEST.ui.cp === c, cp), 'research.html: after a 4 you stay on the pair to refine it (was: next pair)');
  await p.click('[data-or="5"]');
  ok(await until(() => p.evaluate(c => TC_TEST.ui.cp !== c, cp)), 'research.html: a 5 still moves on');
  // ---- 14. nothing left to hear: back to the Research activities by itself (Bill, 16 Dec)
  db = db0(); db.meta.approval.queue = db.meta.approval.queue.slice(0, 1); p = await t.phone(db);   // one pair, one mix in the whole queue
  await p.open('research-next.html');
  await p.click('#hAct-complete'); await p.click('.h-row[data-set="fri"]');
  ok(await until(() => p.T(() => TC_TEST.ui.cp === 'BB2CC')), 'Friday: its one pair, one mix');
  await p.click('[data-or="4"]');
  ok(await until(() => db.ratings.some(r => r.option_id === '2-3-4-1' && r.rating === 4)), 'the 4 is sent');
  ok(await until(() => p.$('.h-acts').then(Boolean)), 'its only mix rated: back on the Research activities');
  ok(/Nothing left to hear/.test(await p.textContent('body')), 'and it says why');

  await t.stop();
})();
