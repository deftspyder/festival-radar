// Nothing rated on the phone is lost: the outbox survives a reload and no connection, a failed send is retried,
// a repeat is one row, Skip keeps a rating that was still counting down, and the version heard goes with a rating.
// Both pages (the live one and the next one).  Run: node tools/research-test/outbox_test.js
const H = require('./harness.js');
(async () => {
  const t = await H.start(), ok = t.ok;
  const until = async (fn, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await new Promise(r => setTimeout(r, 100)); } return false; };
  const rates = db => db.ratings.filter(r => r.kind === 'rate');
  for (const page of ['research.html', 'research-next.html']) {
    const tag = page.replace('.html', '') + ': ';
    const next = page.includes('next');

    // ---- 1. a rating with a connection: one row, with the phone's id and the version heard
    let db = H.baseDb(), p = await t.phone(db);
    await p.open(page);
    await p.click('[data-or="4"]');
    ok(await p.T(() => TC_TEST.ui.pend && TC_TEST.ui.pend.r === 4), tag + 'a tapped rating counts down before it is saved');
    ok(await until(() => rates(db).length === 1), tag + 'the rating reaches the database');
    const r1 = rates(db)[0];
    ok(/^[0-9a-f-]{36}$/.test(r1.client_id) && r1.rating === 4 && r1.option_id === '1-2-4-1', tag + 'it carries an id made on the phone: ' + r1.client_id);
    ok(r1.mix_fp === 'fp-1-2-4-1', tag + 'it carries the version of the mix: ' + r1.mix_fp);
    ok(await p.T(() => TC_TEST.outbox().length === 0), tag + 'the outbox is empty once it is sent');
    ok(await until(() => p.T(() => { const e = document.querySelector('#oOut'); return e && !e.hidden && /Sent/.test(e.textContent); })), tag + 'the screen says Sent');

    // ---- 2. no connection: saved on the phone, shown as rated, nothing lost; survives a reload; sent when back
    db = H.baseDb(); p = await t.phone(db);
    await p.open(page);
    db.down = true;
    await p.click('[data-or="2"]'); await p.click('[data-why="moment"]');
    ok(await until(() => p.T(() => TC_TEST.outbox().length === 1), 9000), tag + 'no connection: the rating is saved on the phone');
    ok(db.ratings.length === 0, tag + 'no connection: nothing reached the database');
    ok(await p.T(() => TC_TEST.rating('1-2-4-1') === 2 && TC_TEST.pending('1-2-4-1')), tag + 'the page shows the rating as given (not lost, not "could not send")');
    ok(await p.T(() => { const e = document.querySelector('#oOut'); return !e.hidden && e.textContent === '1 saved on phone'; }), tag + 'the screen says 1 saved on phone');
    ok(await p.T(() => !/Couldn't send/.test(document.querySelector('#toast').textContent)), tag + 'no "Couldn\'t send" message');
    const saved = await p.T(() => JSON.parse(localStorage.getItem('tcr-outbox')));
    ok(saved.length === 1 && saved[0].row.rating === 2 && saved[0].row.symptoms.includes('moment') && saved[0].cid, tag + 'it is in the phone\'s storage with what was heard wrong');
    // reload while there is still no connection: the page cannot load its data, the rating stays stored
    await p.open(page).catch(() => {});
    ok((await p.T(() => JSON.parse(localStorage.getItem('tcr-outbox') || '[]').length)) === 1 && db.ratings.length === 0, tag + 'a reload with no connection keeps it');
    db.down = false;
    await p.open(page);
    ok(await until(() => rates(db).length === 1 && rates(db)[0].client_id === saved[0].cid), tag + 'back online after a reload: it is sent, with the same id');
    ok(await until(() => p.T(() => TC_TEST.outbox().length === 0 && localStorage.getItem('tcr-outbox') === '[]')), tag + 'and leaves the outbox');
    ok(rates(db)[0].rating === 2 && rates(db)[0].symptoms.includes('moment'), tag + 'with its rating and reasons intact');

    // ---- 3. a failed send is retried by itself (no reload, no tap), with a growing wait
    db = H.baseDb(); p = await t.phone(db);
    await p.open(page);
    db.down = true;
    await p.T(() => { TC_TEST.send({ option_id: '2-3-4-1', kind: 'rate', rating: 5, note: null, symptoms: [], good: [], suggest: [] }); });
    await p.waitForTimeout(700);
    const e1 = (await p.T(() => TC_TEST.outbox()))[0];
    ok(e1.tries >= 1 && e1.next > Date.now(), tag + 'a failed send is kept with a time to try again');
    db.down = false;
    ok(await until(() => rates(db).length === 1, 8000), tag + 'the retry gets through by itself');
    ok(await p.T(() => TC_TEST.outbox().length === 0), tag + 'and the outbox empties');
    db.down = true;
    await p.T(() => { TC_TEST.send({ option_id: '3-4-4-1', kind: 'rate', rating: 4, note: null, symptoms: [], good: [], suggest: [] }); });
    await p.waitForTimeout(5200);
    const e2 = (await p.T(() => TC_TEST.outbox()))[0];
    ok(e2.tries >= 2 && e2.tries <= 3, tag + 'waits grow between tries (2 s, 4 s, ...): ' + e2.tries + ' tries in 5 s');
    db.down = false;
    await p.T(() => window.dispatchEvent(new Event('online')));
    ok(await until(() => rates(db).length === 2, 3000), tag + 'coming back online sends at once');

    // ---- 4. the rating arrived but its answer was lost: the retry does not make a second row
    db = H.baseDb(); p = await t.phone(db);
    await p.open(page);
    db.loseAnswer = 1;
    await p.T(() => { TC_TEST.send({ option_id: '2-3-4-1', kind: 'rate', rating: 5, note: null, symptoms: [], good: [], suggest: [] }); });
    ok(await until(() => p.T(() => TC_TEST.outbox().length === 0), 8000), tag + 'lost answer: the retry finds its own row and stops');
    ok(rates(db).length === 1, tag + 'lost answer: one rating, one row');
    ok(await p.T(() => TC_TEST.rat().filter(r => r.option_id === '2-3-4-1').length === 1 && typeof TC_TEST.rat().find(r => r.option_id === '2-3-4-1').id === 'number'), tag + 'the page holds the real row once, not a copy');

    // ---- 5. Skip during the countdown keeps the rating
    db = H.baseDb(); p = await t.phone(db);
    await p.open(page);
    await p.click('[data-or="5"]');
    await p.click('#oSkip');
    ok(await until(() => rates(db).length === 1 && rates(db)[0].rating === 5), tag + 'Skip during the countdown: the rating is saved, not thrown away');
    await p.waitForTimeout(300);
    ok(!db.ratings.some(r => r.kind === 'skip'), tag + 'a pair finished by that rating is not also skipped');
    ok(await p.T(() => TC_TEST.ui.cp !== 'AA2BB' && !TC_TEST.ui.pend), tag + 'and the next pair is on screen');
    await p.click('[data-or="2"]');
    await p.click('#oSkip');
    ok(await until(() => db.ratings.length === 3), tag + 'a low rating then Skip: both are kept');
    ok(db.ratings[1].kind === 'rate' && db.ratings[1].rating === 2 && db.ratings[2].kind === 'skip' && db.ratings[1].id < db.ratings[2].id, tag + 'the rating first, then the skip');
    // and with no connection: Skip still keeps both
    db.down = true;
    await p.click('[data-or="3"]');
    await p.click('#oSkip');
    ok(await until(() => p.T(() => TC_TEST.outbox().length === 2)), tag + 'no connection: the rating and the skip are both saved on the phone');
    ok(await p.T(() => TC_TEST.outbox()[0].row.kind === 'rate' && TC_TEST.outbox()[0].row.rating === 3 && TC_TEST.outbox()[1].row.kind === 'skip'), tag + 'in order');
    db.down = false;
    await p.T(() => window.dispatchEvent(new Event('online')));
    ok(await until(() => db.ratings.length === 5 && db.ratings[3].rating === 3 && db.ratings[4].kind === 'skip'), tag + 'and they arrive in that order');

    // ---- 6. the screen locks or the page closes during the countdown
    db = H.baseDb(); p = await t.phone(db);
    await p.open(page);
    await p.click('[data-or="4"]');
    await p.T(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    ok(await until(() => rates(db).length === 1, 1500), tag + 'screen locked during the countdown: the rating is saved at once');
    await p.T(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.waitForTimeout(300);
    ok(await p.T(() => !TC_TEST.ui.pend), tag + 'and it is not counting down any more');
    db = H.baseDb(); p = await t.phone(db);
    await p.open(page);
    db.down = true;                                    // worst case: closing with no connection
    await p.click('[data-or="5"]');
    await p.reload().catch(() => {});
    await p.waitForTimeout(400);
    ok((await p.T(() => JSON.parse(localStorage.getItem('tcr-outbox') || '[]'))).some(e => e.row.rating === 5), tag + 'page closed during the countdown with no connection: the rating is in storage');
    db.down = false;
    await p.open(page);
    ok(await until(() => rates(db).length === 1 && rates(db)[0].rating === 5), tag + 'and is sent the next time the page opens');

    // ---- 7. the version heard: a mix that changes after you started it is reported as the old version
    db = H.baseDb(); p = await t.phone(db);
    await p.open(page);
    await p.click('#oPlay'); await p.waitForTimeout(400);
    ok(await p.T(() => TC_TEST.HEARD['1-2-4-1'] === 'fp-1-2-4-1'), tag + 'starting a mix notes its version');
    await p.T(() => { const o = TC_TEST.OPTS()['1-2-4-1']; o.data = Object.assign({}, o.data, { fp: 'fp-newer' }); });   // the PC published a new version meanwhile
    await p.click('[data-or="5"]'); await p.click('#oSkip');
    ok(await until(() => rates(db).length === 1), tag + 'rated after the change');
    ok(rates(db)[0].mix_fp === 'fp-1-2-4-1', tag + 'the rating says which version was heard (the PC then holds it back): ' + rates(db)[0].mix_fp);
    await p.T(() => { TC_TEST.ui.cp = 'AA2BB'; TC_TEST.ui.sel = '1-2-4-1'; });
    ok(await p.T(() => !TC_TEST.PL.is(TC_TEST.OPTS()['1-2-4-1'])), tag + 'the old audio is not taken for the new version: it is loaded again');

    // ---- 8. the database before the update (migration not applied): everything still works, as before
    db = H.baseDb(); db.v2 = false; p = await t.phone(db);
    await p.open(page);
    ok(await p.T(() => TC_TEST.v2() === false && !!document.querySelector('#oRates')), tag + 'database not updated yet: the page loads');
    await p.click('[data-or="5"]'); await p.click('#oSkip');
    ok(await until(() => rates(db).length === 1 && !('client_id' in rates(db)[0]) && !('mix_fp' in rates(db)[0])), tag + 'database not updated yet: the rating is sent the old way');
    ok(await p.T(() => TC_TEST.outbox().length === 0), tag + 'and leaves the outbox');
    // the rollback runs while the page is open: the next rating is refused for its new column, then sent the old way
    db = H.baseDb(); p = await t.phone(db);
    await p.open(page);
    db.v2 = false;
    await p.T(() => { TC_TEST.send({ option_id: '2-3-4-1', kind: 'rate', rating: 5 }); });
    ok(await until(() => rates(db).length === 1 && !('client_id' in rates(db)[0])) && await p.T(() => TC_TEST.v2() === false && TC_TEST.outbox().length === 0),
      tag + 'rolled back while the page is open: the rating still arrives, the old way');

    // ---- 9. a rating the database refuses stays on the phone and does not hold up the others; other accounts' ratings are left alone
    db = H.baseDb(); db.refuse = '2-3-4-1'; p = await t.phone(db);
    await p.addInitScript(() => { if (!localStorage.getItem('tcr-outbox')) localStorage.setItem('tcr-outbox', JSON.stringify([{ cid: 'someone-else', uid: 'user-other', at: '2026-12-09T00:00:00Z', tries: 0, next: 0, row: { option_id: '1-2-4-1', kind: 'rate', rating: 1 } }])); });
    await p.open(page);
    await p.T(() => { TC_TEST.send({ option_id: '2-3-4-1', kind: 'rate', rating: 5 }); TC_TEST.send({ option_id: '3-4-4-1', kind: 'rate', rating: 4 }); });
    ok(await until(() => rates(db).length === 1 && rates(db)[0].option_id === '3-4-4-1'), tag + 'a refused rating does not block the next one');
    const ob = await p.T(() => TC_TEST.outbox());
    ok(ob.length === 2 && ob.some(e => e.uid === 'user-other') && ob.some(e => e.err && e.row.option_id === '2-3-4-1'), tag + 'the refused one and another account\'s stay stored, untouched');
    ok(await p.T(() => { const e = document.querySelector('#oOut'); return !e.hidden && e.textContent === '1 saved on phone' && e.classList.contains('bad'); }), tag + 'and the screen shows it');
    db.refuse = null;
    await p.click('#oOut');
    ok(await until(() => rates(db).length === 2), tag + 'tapping the notice tries again');

    // ---- 10. the list view says where a rating is
    db = H.baseDb(); p = await t.phone(db);
    await p.open(page);
    await p.T(() => { document.querySelector('#oGear').click(); document.querySelector('#sList').click(); });
    await p.waitForSelector('#pairList');
    db.down = true;
    await p.T(() => { TC_TEST.send({ option_id: '1-2-4-1', kind: 'rate', rating: 4 }); });
    await p.waitForTimeout(500);
    ok(/1 saved on this phone/.test(await p.textContent('#syncLine')), tag + 'list view: the line under the title says 1 saved on this phone');
    db.down = false; await p.T(() => window.dispatchEvent(new Event('online')));
    ok(await until(async () => /1 sent, waiting for your PC/.test(await p.textContent('#syncLine'))), tag + 'then: 1 sent, waiting for your PC');

    // ---- 11. two tabs of the page in one browser, no connection: a rating in one tab is not wiped by the other
    db = H.baseDb(); p = await t.phone(db);
    await p.open(page);
    const p2 = await p.context().newPage(); p2.open = p.open; p2.T = fn => p2.evaluate(fn);
    await p2.goto(p.url()); await p2.waitForFunction(() => window.TC_TEST && document.querySelector('#oRates, #pairList, .h-sets, #hStart'), null, { timeout: 8000 });
    db.down = true;
    await p.T(() => { TC_TEST.send({ option_id: '1-2-4-1', kind: 'rate', rating: 5 }); });
    await p.waitForTimeout(300);
    await p2.T(() => { TC_TEST.send({ option_id: '2-3-4-1', kind: 'rate', rating: 3 }); });
    await p2.waitForTimeout(300);
    const both = await p2.T(() => JSON.parse(localStorage.getItem('tcr-outbox') || '[]').map(e => e.row.option_id).sort().join(','));
    ok(both === '1-2-4-1,2-3-4-1', tag + 'two tabs: both ratings are in the phone\'s storage: ' + both);
    await p.close();
    db.down = false;
    await p2.reload(); await p2.waitForFunction(() => window.TC_TEST, null, { timeout: 8000 });
    ok(await until(() => rates(db).length === 2), tag + 'two tabs: after the first tab is closed, both ratings arrive');
    ok(await until(() => p2.T(() => localStorage.getItem('tcr-outbox') === '[]')), tag + 'two tabs: and the outbox empties');
    // both tabs open and online: each sends what it has, a rating that both tabs hold still arrives once
    db = H.baseDb(); p = await t.phone(db);
    await p.open(page);
    const p3 = await p.context().newPage(); p3.T = fn => p3.evaluate(fn);
    await p3.goto(p.url()); await p3.waitForFunction(() => window.TC_TEST && document.querySelector('#oRates, #pairList, .h-sets, #hStart'), null, { timeout: 8000 });
    db.down = true;
    await p.T(() => { TC_TEST.send({ option_id: '1-2-4-1', kind: 'rate', rating: 5 }); });
    await p.waitForTimeout(300);
    await p3.T(() => { TC_TEST.send({ option_id: '2-3-4-1', kind: 'rate', rating: 3 }); });
    await p3.waitForTimeout(300);
    db.down = false;
    await p.T(() => window.dispatchEvent(new Event('online'))); await p3.T(() => window.dispatchEvent(new Event('online')));
    ok(await until(() => rates(db).length === 2) && (await new Promise(r => setTimeout(r, 1500)), rates(db).length === 2), tag + 'two open tabs: each rating arrives once (' + rates(db).length + ' rows)');
    ok(await until(() => p.T(() => TC_TEST.outbox().length === 0)) && await until(() => p3.T(() => TC_TEST.outbox().length === 0)), tag + 'two open tabs: both outboxes empty');
  }
  await t.stop();
})();
