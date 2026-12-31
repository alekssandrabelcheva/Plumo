# Tests

Browser tests drive the web build with Playwright (Chromium).

1. `npx expo export --platform web --output-dir /tmp/plumo-web`
2. `python3 -m http.server 8090 --directory /tmp/plumo-web` (the tests expect port 8090)
3. `node tests/e2e/<name>.js /tmp/shots` (the argument is a folder for screenshots)

| Test | Covers |
| --- | --- |
| `acct.js` | Sign-up, validation, free limits, paywall, preview purchase, account page, sign out/in, delete account |
| `welcome.js` | Welcome setup, Edit page, rerun setup |
| `interact2.js` | Today, Week, Goals interactions on a Premium preview account |
| `review.js` | December pop-up, snooze, year review, rollover to the next year (`node review.js <dir> free` for the free plan) |
| `remove.js` | One-tap remove and Undo |
| `today.js` | Light Today page for new accounts, section switches in setup and Edit, the one thing saved |
| `reading.js` | Reading target shown only when a reading habit or goal is chosen; on/off switch in Edit |

Unit tests: `cp src/utils.js tests/utils-copy.mjs && TZ=Europe/Athens node tests/utils.test.mjs`

`tests/e2e/mock-all.js` stands in for Supabase, RevenueCat and Anthropic on port 8799 to test the server without real keys.

Tips: type with click + `keyboard.type` (not `fill`), wait ~600 ms before reading storage (saves are delayed 400 ms),
use `page.clock.install` to test December.

Other scripts: `scripts/build-preview.sh` (hosted preview build), `scripts/marketing-screenshots.js` (retakes the
marketing screenshots as PNG into `marketing/img/`; convert to WebP afterwards).
