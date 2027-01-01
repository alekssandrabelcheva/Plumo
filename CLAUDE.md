# Plumo

Expo (React Native, SDK 58) life-planner app for iPhone and Android, plain JavaScript.
Read `HANDOFF.md` first (decisions, what's built, newest sections at the end), then `README.md` (setup, code map)
and `tests/README.md`. `docs/project-handoff.md` is a copy of the owner's handoff doc.

## Rules (from the owner's spec; don't break them)
- No analytics. Never send journal, gratitude or year-review text to the coach server.
- The Anthropic API key lives only on the coach server (`server/`), never in the app.
- Any change to the shape of stored data needs a step in `migrate()` in `src/utils.js` for data already saved.
- Never use `toISOString()` for dates (use the local-date helpers in `src/utils.js`).
- Minimal dependencies: no state library, UI kit or navigation library.
- Ask the owner before adding optional extras (date picker, custom trackers, saving coach chats, haptics, widgets).
- Health numbers go to the coaches only when the person switches that on.

## Working
- `npm install`, `npx expo start`. Build check: `npx expo export --platform web` (also `ios`, `android`).
- Unit tests: `tests/unit.sh`. Browser tests: export web, serve it, `PLUMO_URL=http://localhost:8090/ tests/e2e/run-all.sh`.
- Apple Health / Health Connect need a development build, not Expo Go.
- Copy in the app is plain and calm: short sentences, no jargon, no exclamation marks.
- When you finish a piece of work, add a short dated section to the end of `HANDOFF.md`.
