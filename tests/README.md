# Tests

Browser tests drive the web build with Playwright (Chromium).

1. `npx expo export --platform web --output-dir /tmp/plumo-web`
   With a filled-in `.env`, put `EXPO_PUBLIC_SUPABASE_URL= EXPO_PUBLIC_SUPABASE_ANON_KEY=` in front (and add `--clear`),
   so the tests run in preview mode and never touch the real project.
2. `python3 -m http.server 8090 --directory /tmp/plumo-web`
3. `node tests/e2e/<name>.js /tmp/shots` (the argument is a folder for screenshots), or all of them:
   `tests/e2e/run-all.sh /tmp/shots` (prints pass/FAIL per test, logs in the same folder)

The base URL comes from `PLUMO_URL` (default `http://localhost:8090/`), e.g. `PLUMO_URL=http://localhost:8091/ tests/e2e/run-all.sh`.
Each test exits non-zero on a failed check or on any console error, and saves `<name>-fail.png` on failure.
`DEBUG=1` prints the stack. Lines starting with `KNOWN BUG` point at app bugs the test tolerates for now.

| Test | Covers |
| --- | --- |
| `acct.js` | Sign-up, validation, header Edit button, free limits (example goals don't count), paywall, preview purchase, Close goes back, account page, sign out → sign in view, delete account wipes settings and days |
| `welcome.js` | Welcome setup (word, life areas, habits, goals, Your Today page, done; no per-step Skip), Edit draft + Save, rerun setup → Cancel |
| `today.js` | Light Today page for new accounts, Today page setup step, section order, tick-only calm mind, no count on the first day, the one thing saved, no future days |
| `customise.js` | Customise Today: Close/Done, Save/“Today page updated”/Undo, Cancel → Discard, extras and daily-target switches and goals, Today reflects them, Life areas switch blocked when areas are off, Close back to Edit |
| `edit.js` | Edit your plan as a draft: Done, Save changes, Cancel → Keep editing / Discard, typed-but-not-added text is saved, example goals replaced, calm moments and people (every N days), Customise row keeps changes, Close goes back |
| `plan.js` | When a habit is planned: every day, some days, times a week, pause and start again; Today, the + sheet, Week (dots for days off, earlier weeks unchanged), the day after and the next Monday |
| `areas.js` | Life areas: rename, remove (+ footer Undo), add own, ideas, max 8, duplicates ignored; turned off → no dots, rating or visions; back on keeps the list; welcome “I’d rather not use life areas” |
| `remove.js` | Remove in Edit (draft, footer Undo, 6 s note, saved bar Undo), milestone/goal remove + Undo bar, no people add/remove on Today |
| `reading.js` | Reading target on only when a reading habit or goal is chosen; switched on in Customise Today |
| `interact2.js` | Old `{set,days}` data opens and is split into per-year keys; Today trackers/energy/areas/calm/people (+undo); Week → Edit → Customise; check-ins; Goals |
| `days.js` | Six weeks of daily use by tapping, then New Year: ticks, days logged, weeks, journal, a habit added later, midnight with the app open and the clock change, against a separate count (`node days.js <dir> America/New_York` for another time zone) |
| `safety.js` (`keys`, `phones`, `both`, `file`) | Uploads that fail before the app closes, new recovery codes, password reset, two phones on one day, Edit open on one phone while another saves, a new backup started elsewhere, no connection while bringing a backup back, a backup from a newer Plumo, a wrong clock, a full phone, restoring a file and undoing it, bringing the backup back after unreadable data |
| `corners.js` | The free limit through a second setup, started examples, a reached goal making room, Monday's check-in, half-typed things, a re-added habit, looking back at a past year |
| `storage.js` | Per-year days keys, unchanged years not rewritten, unreadable settings or year → error screen, Try again, never overwritten |
| `review.js` | December pop-up, snooze, year review, rollover to the next year (`node review.js <dir> free` for the free plan) |
| `year.js` | Year view (Week \| Year): ways in (Today Day N, Week link, Goals link), 12 Monday-first month blocks, colours vs legend swatches, every Colour by option (legend/summary), day panel (‹ ›, never past today, Fill it in / Open this day), weeks view (53 unique weeks, 28 Dec in Jan, future disabled, Open this week → check-in title), year nav and December plan year, goals card status, empty states, free month view + paywall, dark mode |
| `connected.js` | Bottom tab bar and + sheet (thought → journal, gratitude, habit tick, water); Reminders (switches, 15-minute steps, saved per phone); Apple Health preview (30 days filled, higher typed number kept, only targets that are on, Sleep, coaches off by default, top-up, Disconnect) |
| `lock.js` | App lock: switch and choices in Account, locked at start, cover while away, 3 minutes / 5 minutes / only when it starts, half-typed words kept, no lock right after signing in. Face ID itself is only on a phone or simulator |
| `logging.js` | Typeable tracker numbers (7342 → 7,342, paste, clear → 0, clamp 150,000), reading ±5, − disabled at 0, chips while focused, Was X · Undo, water glass taps, Energy Low/High, Week fixes, catch-up line variants and past-day footer chain, Goals number fields unchanged |

`tests/e2e/lib.js` holds the shared helpers (seed a signed-in preview account, read settings + all year keys, etc.).

Unit tests: `tests/unit.sh` (utils, merge, store prices, account deletion, the coach server, `lock.test.mjs`: when the lock asks again, `widget.test.mjs`: what the home screen widget shows and its ticks coming back, `widget-near.test.mjs`: the widget's quick ticks still fit expo-widgets, `reminders-local-time.test.mjs`: the reminder time-zone step still fits expo-notifications, and `connected.test.mjs`: Health maths, reminder planning, coach consent)

`live.js` tests live mode: sign-up and password-reset codes, offline start, backup on several phones, the coach and
account deletion, through the real coach server, with `mock-live.js` standing in for Supabase, RevenueCat and OpenAI.
It needs its own export; the command is at the top of the file. `run-all.sh` skips it unless `PLUMO_LIVE_DIR` is set.

Tips: type with click + `keyboard.type` (not `fill`), wait ~700 ms before reading storage (saves are delayed 400 ms),
use `page.clock.install` to test December. Days live in `plumo.days.<uid>.<year>`, not in `plumo.data.<uid>`.
On web the Undo bar lasts 20 s, not 6 s (React Native Web always reports a screen reader).

Other scripts: `scripts/build-preview.sh` (hosted preview build), `scripts/marketing-screenshots.js` (retakes the
marketing screenshots as PNG into `marketing/img/`; convert to WebP afterwards).

## Backup and sync

- `node tests/e2e/backup.js <shots>`: sign-up creates an encrypted backup (nothing readable uploaded),
  a "new phone" gets everything back after sign-in, recovery code after a password reset, turning
  backup on for an existing account, backup file save/restore with Undo, account deletion.
- `cp src/merge.js tests/merge-copy.mjs && node tests/merge.test.mjs`: merge rules (newest change wins
  per day and for the settings; days are never deleted).
