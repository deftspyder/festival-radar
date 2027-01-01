# Festival Radar

Public GitHub Pages site (`index.html`, `festivals.json`, `f/`) plus the hosted **Arrivals beta** (`arrivals/`) and
Research page (`research.html`, `research-next.html`) for Tower Control, and the owner's **phone app** that joins them
(`tower/`: Home, Sets, Review). Owner: Bill. Data and sign-in: Supabase project `festival-radar`
(`supabase/`).

## Where the requirements live
Arrivals beta requirements, decisions and technical notes are kept in the Tower Control repo so there is one source:
- `deftspyder/tower-control` `docs/README.md` (index), `docs/requirements/beta.md` (beta rules and Supabase objects),
  `docs/decisions.md` (status of every decision), `docs/requirements/audition.md` (Audition behaviour the beta mirrors).
Bill's standing working rules are in Tower Control's `CLAUDE.md` and apply here too.

- Phone app (`tower/`): how it talks to the PC is `docs/contracts/phone-sets.md` there. Set logic stays on the PC. `player/` is a
  copy of Tower Control's `engine/web` (`tools/research-test/player_copy_test.js` checks it): change it there. Tests:
  `node tools/tower-test/app_test.js`; playing with no signal, with the screen off, and a whole set (`tower/setplay.js`, same rules as the set player on the PC): `node tools/tower-test/offline_test.js <dir>` (same folder as
  `tools/research-test/live_test.js`). A new file the phone app loads must be added to the list in `tower/sw.js`, or it won't open offline. Clickable preview with made-up data: `tools/tower-test/build_preview.js`.
- Pages of the phone app: `tower/flow.js` and `flow.css` (front page, a set, adding songs), `tower/wanted.js` (Wanted, Edit Charts), `tower/editor.js` and
  `editor.css` (the Transition Editor's layout on `research-next.html` when the phone app opens it). `tower/app.js` holds the rest together.
- Scanning songs on the phone (`tower/scanner.js`, `tower/scan/`): the steps are `player/scan.js` and `player/tags.js`, copies from Tower Control. Test:
  `node tools/tower-test/scan_test.js <onnxruntime-web 1.31.1 dist folder>`.
  Every scan goes to one place, `tc_scans` (`share` in `tower/scanner.js`; `docs/contracts/song-scans.md` there): the PC's scan first, a phone's second.
- Inside the Tower Control Android app the same pages run in a WebView. `tower/app-shell.js` is the only file that talks to
  the app (`window.TowerApp`; contract `docs/contracts/android-app.md` there) and does nothing in a browser.
  `tower/app-signin.html` hands a new session to the app. Test: `node tools/tower-test/app_shell_test.js`.
- Playing on Google Home speakers (`TCSpeakers` in `tower/app-shell.js`, the icon and the "Play On" list in `tower/flow.js`): only inside an app that can do it.
  Test: `node tools/tower-test/speaker_test.js`.
- A phone app left open must not keep old pages: `tower/sw.js` always checks its files with the site, and `tower/app.js` loads the page
  again when they changed, never while music plays (Bill, 27 Dec 2026). Test: `node tools/tower-test/fresh_test.js`.

## Running the tests
While working run only the affected tests: `node tools/run_tests.js changed`. Run everything once right before a change goes live:
`node tools/run_tests.js` (side by side, about 4.5 minutes, database tests included; what it needs is at the top of the file). Never go
live on the affected tests alone.

## Rules for this repo
- This repo is **public**: never commit keys, tokens, account IDs, email addresses or other private data. The PC's
  Supabase secret stays on the PC.
- Arrivals beta V1 is complete (6 Dec 2026). Port PC Audition / Arrivals changes Bill asks for by diffing Tower
  Control's `helper/ui/arrivals-audition.html` and patching `arrivals/audition.html`; no beta-only features.
- General external access stays off (`ar_config.sharing_on = false`) until Beatport gives written permission.
  Per-account Arrivals and Arrivals Live Testing switches live in Research's People list, enforced in the database.
- The PC only sends data out; the only inbound paths are the owner's own picks, the owner's Retry / Auto (`ar_pc`,
  Bill 9 Dec 2026), the owner's own Send in Reviewed music (`ar_reviews.sent.mornye`, Bill 26 Dec 2026), the owner's own chart follows (`ar_subs`, his account only, Bill 17 Dec 2026) and the owner's own
  set changes from the phone app (`tc_set_edits`, his account only, enforced in the database, Bill 24 Dec 2026). Never route other members' picks or requests to the PC.
- Supabase migrations: apply live first (with a rollback script saved), then merge the PR that needs them; keep the
  file name's version equal to the applied version. Tests: `supabase/tests/run_arrivals_tests.sh`.
- Pages deploy by merging to `main`. Mobile layout: Audition must fit one screen with no scrolling (360-430 px).
- When a beta decision is made, update Tower Control's `docs/decisions.md` and `docs/requirements/beta.md` in the same
  piece of work.
- No em dashes in anything written for Bill.
