# Plumo: handoff notes for the next session

Full handoff doc: https://claude.ai/artifact/JkXjFjNM4VYnt3tLEXwHa4 (copy in docs/project-handoff.md)
Code: https://github.com/alekssandrabelcheva/Plumo (branch main)

## Start
1. Clone the repo (or start a session with it selected), then `npm install` in this folder (cloud sessions: prefix Expo commands with `EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 CI=1`).
2. `npx expo start` and open in Expo Go (Apple Health needs a development build, see README). Build check: `npx expo export --platform web` (also android, ios).
3. Tests: `tests/unit.sh`, then serve a web export and run `PLUMO_URL=http://localhost:8090/ tests/e2e/run-all.sh` (see tests/README.md).
4. Setup for Supabase, RevenueCat, the stores and the coach server: see README.md.

## Live pages (owner's claude.ai account)
- App preview: https://claude.ai/artifact/NsRoojSwvyV5ZwvnkVMjTk (slug b11a6361-f9d4-401e-8f16-0e55d40a7477)
- Marketing page: https://claude.ai/artifact/5pXx3Ry6PUk3kK9qWnDyUz (slug 270795b7-4758-4d0b-aeee-5c20421f1f07)

## Decisions
- Name Plumo, tagline "A quiet place for a big year." Very minimalist look; Cormorant Garamond + DM Sans; #fbf8f5 / #2d2420 / rose #c4826f / deep #7c4434; dark mode.
- Tabs at the bottom: Today, Week, + (quick add), Goals, Journal. Header: Edit, Coach, account initial.
- Account required (Supabase). Premium €3.99/month or €29.99/year with 7-day trial (RevenueCat).
- Free: Today, journal, word and vision, simple week view, 3 habits (`FREE` in src/config.js; user first suggested 2), 2 goals, year-review numbers and questions.
- Premium: unlimited habits/goals, week insights, medals and charts, year in weeks, full year review, AI coaches.
- The plan year is stored (`set.year`); marketing never names a fixed year ("your next year").
- December: pop-up invites a year review; then "Plan next year" reruns setup, keeping habits and carrying over unfinished goals.
- One tap removes, with a 5-second Undo bar. Only Delete account keeps two taps.
- Marketing: "Coming soon to iPhone and Android"; no fake testimonials or store badges.

## Rules
- Never send journal, gratitude or year-review answers to the coach server. No analytics.
- Secret keys only on the server. Any change to stored data needs a step in `migrate()` (src/utils.js).
- No `toISOString()` for dates. Minimal dependencies. Ask before optional extras (date picker, custom trackers, saving coach chats, export/import, haptics, widgets).

## Before launch
Supabase project; store subscriptions; RevenueCat; real Terms and Privacy links (placeholders now); host the coach server; change bundle id `com.yourname.plumo`; EAS build and test on real phones (Health and reminders not yet tried on a real phone); privacy policy must mention health data; Google Play Health Connect declaration. Not built: Sign in with Apple/Google, widgets, custom trackers.

## Review and redesign (31 December 2026)

A five-person review (QA, design, accessibility/mobile, product, security) was run and its findings fixed.
Reports: kept in the session scratchpad only; the handoff doc summarises them.

- **Edit your plan** (header "Edit") and **Customise Today** (button at the end of Today) work on a
  draft: nothing changes until "Save changes"; Cancel asks before discarding; a "Saved · Undo" bar
  confirms. Built on `src/sheet.js` (`useDraft`, `SheetPage`). Logging (ticks, counters, journal)
  still saves instantly.
- **Today** only logs. Lists (calm moments, people) are edited in Edit. What shows on Today and the
  daily targets are chosen in Customise Today (`set.today`, trackers' `on`).
- **Life areas** are the person's own: 0 to 8, presets offered, rename/remove/add, or "Use life
  areas" off (`set.areasOn`). Habits and goals can have no area (`''`). Welcome has a "Your life
  areas" step.
- **Storage:** `plumo.data.<uid>` = `{v:2, set, years}`; days per year in `plumo.days.<uid>.<year>`.
  Unreadable data is never overwritten (retry screen). Error boundary around the app.
- **Builds:** phone builds without keys show "not set up" (`PREVIEW_ALLOWED` in config.js);
  production EAS builds fail without keys (`app.config.js`, `eas.json`).
- **Coach server** fails closed without keys, fixed system prompt, error codes the app maps to
  friendly text (see README).
- Android back button, midnight rollover, no logging future days, contrast (grey #76685f, filled
  buttons #7c4434), screen-reader roles/labels.

## Backup and sync (1 January 2027)

Free for everyone. The planner (journal included) is encrypted on the phone before upload.
- `src/vault.js`: random data key (XChaCha20-Poly1305); the key is locked with the password
  (scrypt N=2^15) and with a 20-character recovery code. Only locked copies and ciphertext upload.
- `src/sync.js` + `src/merge.js`: one row per account in Supabase `backups` (`supabase/backups.sql`,
  run once; row-level security; deleted with the account). Each phone merges: newest change wins
  for the settings and for each day (`plumo.stamps.<uid>`); writes check `rev` so phones never
  overwrite each other. Uploads 4 s after changes, on leaving the app and every 2 minutes.
- The sign-in password is held in memory only (`rememberPassword`) to unlock or create the backup.
  After a password reset, the recovery code unlocks it once and it is re-locked with the new password.
- `src/screens/Backup.js`: Backup page (status, recovery code, backup file), the "Welcome back" unlock
  screen on a new phone, and the reminder card on Today. Backup file = plain JSON (`src/backupFile.js`).
- Preview mode keeps the "server" copy in `plumo.previewCloud.<uid>` so the flow can be tried.
- Honest limit: Supabase sees the password at sign-in (as any password login does), so the
  encryption protects the stored data, not against someone running the sign-in server.

## Your year in colour, and quicker logging (1 January 2027)

A second team pass: user tests of the old build (4 personas), a design, a build, then QA and a re-test.

- **Year view.** Week tab has a Week | Year switch. Year shows 12 Monday-first months (or Weeks: rows per month, a week belongs to the month of its Thursday). Colour by: all habits, one habit, energy, a daily target, or "anything logged". Tap a day: its details open under that row, with ‹ › and "Open this day →" / "Fill it in →". Tap a week: "Open this week →". Goals this year shows progress against an even pace. Ways in: Today's "Day N of 365" line, Week's "See 2027 at a glance →", Goals' "See your year in colour →". Free: this month only, in colour, plus a Premium teaser. Code: `src/screens/Year.js`; logic in `utils.js` (`yearModel`, `yearWeekModel`, `colourOptions`, `goalStatus`), colour ramp in `theme.js` (`ramp`).
- **Logging.** Tracker numbers are typed straight in (7342 stays 7342; paste "7,342" works; capped at a sensible max). While the field is open: "Same as yesterday · X" and "Goal · N". After any change: "Was X · Undo" for 6 s. Water is a row of tappable glasses. Reading steps by 5. Energy says "Tap 1 to 10".
- **Catching up.** If one of the last 3 days is empty, Today says so ("Sunday and Monday are empty · Fill them in →"), and on a past day the footer offers "Next empty: Tuesday →" then "Back to today →".
- **Week fixes.** Day letters and dates above the habit circles, "n of m days" counts only days so far, streaks only on this week, check-in on an old week says "How was the week of 8 Feb?".
- **No stored data changed shape**, so no migration was needed.
- Re-test (same tasks, before → after): evening log 26 taps + exact steps impossible → 7 taps, exact; catch-up of 3 days 81 taps → 22; finding a day in February 115 taps → 1.
- Tests: `tests/e2e/year.js`, `tests/e2e/logging.js`; unit checks for the year model in `tests/utils.test.mjs`.
- **Calmer pass (same day).** The year view lost its title, the two stacked pills and the long legend: one row holds the year (‹ 2027 ›) and Days | Weeks, days still to come are faint squares without outlines, the legend is one line ("None ■■■■ All") under the grid. Goal pace (the small mark and "On pace" / "A little behind an even pace") moved from the year view to each goal's card on Goals. Switches (Week | Year, Days | Weeks) use a soft selected state instead of a solid brown pill.

## Reminders, Apple Health / Health Connect, bottom tabs (1 January 2027)

- **Reminders** (Account → Reminders): morning (default 8:00) and evening (default 21:00), both off until turned on, time in 15-minute steps. Local notifications (expo-notifications), no server. The next 14 days are scheduled one by one and re-planned when the app opens or today's ticks change, so the evening one skips a day that's already filled in and names what's still open. Per phone (`plumo.reminders.<uid>`), cancelled on sign-out, removed on account delete.
- **Health** (Account → Apple Health / Health Connect): read-only; steps, water (litres → glasses), exercise minutes, sleep (asleep stages, overlaps merged, night counted on the wake-up day) and mindful minutes. First import goes back 30 days, later ones 3 days, on open, on return to the app and every 10 minutes. A Health number fills in only when higher than what's there. Only targets that are on are filled. Per phone (`plumo.health.<uid>`). In the web preview it uses labelled made-up numbers.
- **New daily targets**: Exercise (minutes), Sleep (hours, one decimal) and Mindful minutes. Off by default; `migrate()` adds them switched off to saved data (`start: false`). No other data changed shape.
- **Coach consent**: while Health is connected, steps, water, exercise, sleep and mindful minutes are left out of the coach summary unless "Coaches can see these numbers" is on (Apple 5.1.3).
- **Needs a development build for Health** (not Expo Go). `app.json` has the HealthKit plugin (no background delivery), Health Connect plugin, the five READ permissions and `minSdkVersion` 26; verified with `expo prebuild`. Not yet tried on a real phone: that needs an EAS build.
- **Bottom tab bar** with a + in the middle: a thought (appended to today's journal as a new paragraph), gratitude, tick a habit, a glass of water, or a habit or goal (opens Edit). Tabs keep role `tab` and the same names.
- Tests: `tests/unit.sh` (adds `connected.test.mjs`), `tests/e2e/connected.js`.
