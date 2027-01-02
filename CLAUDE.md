# Plumo

Expo (React Native, SDK 58) life-planner app for iPhone and Android, plain JavaScript.
Read `HANDOFF.md` first (decisions, what's built, newest sections at the end), then `README.md` (setup, code map)
and `tests/README.md`. `docs/project-handoff.md` is a copy of the owner's handoff doc.

## Rules (from the owner's spec; don't break them)
- No analytics. Never send journal, gratitude or year-review text to the coach server.
- The OpenAI API key lives only on the coach server (`server/`), never in the app.
- Any change to the shape of stored data needs a step in `migrate()` in `src/utils.js` for data already saved.
  Raise `DATA_VERSION` there too, so phones with an older Plumo leave the newer backup alone.
- Never use `toISOString()` for dates (use the local-date helpers in `src/utils.js`).
- Minimal dependencies: no state library, UI kit or navigation library.
- Ask the owner before adding optional extras (date picker, custom trackers, saving coach chats, haptics, widgets).
- Health numbers go to the coaches only when the person switches that on.

## Current decisions (details and dates in `HANDOFF.md`)
- Work on `main` (`launch-prep` was merged into it on 2 January 2027).
- Free plan: 3 habits and 1 goal (`FREE` in `src/config.js`; use `freeWord` / `freeCount` for the wording).
  Goals that have been reached don't count.
  Free accounts that already have more keep them but can't add until they're under the limit.
- Forest green is the default palette (`DEFAULT_PALETTE` in `src/theme.js`); Clay and Ocean can be chosen in Account
  or on the first welcome page. App icons, opening screens, `assets/logo.svg` and the marketing page are Forest.
- Reminders show no habit or "Don't forget" names on the lock screen: one short question or a count
  (`src/reminderPlan.js`). One "Don't forget" item may be named.
- Tabs are at the bottom with a + in the middle (thought, gratitude, habit tick, water, habit or goal).
- Reminders are local notifications only (no remote push entitlement), so a free Apple ID can install the app.

## Working
- `npm install`, `npx expo start`. Build check: `npx expo export --platform web` (also `ios`, `android`).
- Unit tests: `tests/unit.sh`. Browser tests: export web, serve it, `PLUMO_URL=http://localhost:8090/ tests/e2e/run-all.sh`.
- Apple Health / Health Connect need a development build, not Expo Go.
- Installing on the owner's iPhone (free Apple ID, Mac with Xcode, phone on a cable):
  `PLUMO_TEST_TEAM=<team id> npx expo prebuild --clean --platform ios` (needed after icon or native changes, because
  `expo run:ios` reuses `ios/`; sets the `.test` app id and the team),
  then `EXPO_PUBLIC_ALLOW_PREVIEW=1 npx expo run:ios --device --configuration Release`. The build lasts 7 days.
  Reminders already scheduled keep their old text until the new build is opened once.
- The web previews (app and marketing page) are claude.ai artifacts; their ids are in `HANDOFF.md`. Rebuild with
  `scripts/build-preview.sh` and `node scripts/marketing-screenshots.js` after visible changes.
- Copy in the app is plain and calm: short sentences, no jargon, no exclamation marks.
- When you finish a piece of work, add a short dated section to the end of `HANDOFF.md`.
