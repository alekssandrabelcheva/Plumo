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

## Parked work (31 December 2026)

- **Today page (done, on `main`):** "The one thing" sits at the end of Today. Energy, life areas,
  calm mind and people I love are switches (`set.today`). Every account starts with the one thing and
  energy on, and the rest off.
- **Life areas the person chooses (parked on branch `wip/life-areas`, not tested):** presets plus
  their own areas (0 to 8), and habits and goals can have no area. Parked because the owner said the
  switch and editor placement isn't right and there's no clear Save button. Decide placement and
  saving with the owner first. Details are in the handoff doc's "Parked: life areas" section.
