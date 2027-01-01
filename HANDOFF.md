# Plumo: handoff notes for the next session

Full handoff doc: https://claude.ai/artifact/JkXjFjNM4VYnt3tLEXwHa4 (copy in docs/project-handoff.md)
Code: https://github.com/alekssandrabelcheva/Plumo (branch main)

## Start
1. Clone the repo (or start a session with it selected), then `npm install` in this folder (cloud sessions: prefix Expo commands with `EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 CI=1`).
2. `npx expo start` and open in Expo Go. Build check: `npx expo export --platform web` (also android, ios).
3. Setup for Supabase, RevenueCat, the stores and the coach server: see README.md.

## Live pages (owner's claude.ai account)
- App preview: https://claude.ai/artifact/NsRoojSwvyV5ZwvnkVMjTk (slug b11a6361-f9d4-401e-8f16-0e55d40a7477)
- Marketing page: https://claude.ai/artifact/5pXx3Ry6PUk3kK9qWnDyUz (slug 270795b7-4758-4d0b-aeee-5c20421f1f07)

## Decisions
- Name Plumo, tagline "A quiet place for a big year." Very minimalist look; Cormorant Garamond + DM Sans; #fbf8f5 / #2d2420 / rose #c4826f / deep #7c4434; dark mode.
- Tabs: Today, Week, Goals, Journal. Header: + (Edit page), Coach, account initial.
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
- No `toISOString()` for dates. Minimal dependencies. Ask before optional extras (date picker, notifications, custom trackers, saving coach chats, export/import, haptics, widgets).

## Before launch
Supabase project; store subscriptions; RevenueCat; real Terms and Privacy links (placeholders now); host the coach server; change bundle id `com.yourname.plumo`; EAS build and test on real phones. Not built: cloud sync, Sign in with Apple/Google.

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
