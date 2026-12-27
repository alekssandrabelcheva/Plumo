# Plumo: project handoff

Dec 26, 2026 · @Aleksandra

## Start here

The code lives on GitHub at [alekssandrabelcheva/Plumo](https://github.com/alekssandrabelcheva/Plumo), branch `main`. A new session starts with an empty computer, so it begins from the repo. To pick up the work:

1. Start a new Claude Code session with the Plumo repo selected. For a copy on the laptop, clone it into the Desktop `masterplan` folder, or share that folder with a session through Remote Control (Claude desktop app → Settings → Claude Code → Remote Control).
2. Paste this message: “Read the Plumo handoff doc at https://claude.ai/artifact/JkXjFjNM4VYnt3tLEXwHa4, run `npm install` in the repo, then continue.”
3. The project also has `HANDOFF.md` with the same notes, so the code explains itself even without this doc.

The two preview pages below stay online between sessions. Updating them needs a session on the same Claude account.

## What Plumo is

Plumo is a calm, minimalist life-planner phone app (iPhone and Android, built with Expo / React Native). It pairs a big-picture year plan (word of the year, vision, goals, the weeks of the year) with small daily tracking (top three, habits, water, reading, steps, energy, journal). Tagline: “A quiet place for a big year.”

| Page | Link | What it is |
| --- | --- | --- |
| App preview | [claude.ai/artifact/NsRoojSwvyV5ZwvnkVMjTk](https://claude.ai/artifact/NsRoojSwvyV5ZwvnkVMjTk) | Web build of the app in preview mode (artifact slug `b11a6361-f9d4-401e-8f16-0e55d40a7477`) |
| Marketing page | [claude.ai/artifact/5pXx3Ry6PUk3kK9qWnDyUz](https://claude.ai/artifact/5pXx3Ry6PUk3kK9qWnDyUz) | Landing page with screenshots, pricing and FAQ (slug `270795b7-4758-4d0b-aeee-5c20421f1f07`) |

Both pages are private to the owner until shared.

**What’s built:** sign-up, sign-in and password reset; welcome setup; four tabs (Today, Week, Goals, Journal); an Edit page behind the + button; AI coaches; paywall and account page; the December year review with rollover to the next year; one-tap remove with Undo; light and dark mode.

## Decisions made so far

| Topic | Decision |
| --- | --- |
| Name and tagline | Plumo. “A quiet place for a big year.” Avoid stock AI phrases such as “one day at a time”. |
| Look | As minimalist as possible: thin lines, Cormorant Garamond headings, DM Sans text, off-white #fbf8f5, ink #2d2420, rose #c4826f, deep #7c4434, plus dark mode. |
| Tabs | Four: Today, Week, Goals, Journal. Coach and Account sit in the header; + opens the Edit page. |
| Accounts | Required. Supabase email sign-up. Account holds only name, email and plan. |
| Pricing | Premium €3.99/month or €29.99/year, 7-day free trial on yearly. Through App Store / Google Play via RevenueCat. |
| Free plan | Today, journal, word and vision, simple week view, 3 habits, 2 goals, year-review numbers and questions. The user first suggested 2 habits; 3 was recommended. One-line change in `FREE` in `src/config.js`. |
| Premium | Unlimited habits and goals, week insights, medals and charts, the year in weeks, full year-review details, AI coaches. |
| Years | The app plans whichever year is next, not only 2027. Marketing says “your next year”, never a fixed year. |
| Year end | From 1 December, a pop-up invites a year review; afterwards “Plan next year” reruns setup, keeping habits and carrying over unfinished goals. |
| Removing | One tap removes; an Undo bar shows for 5 seconds. Only Delete account keeps two taps. |
| Marketing | “Coming soon to iPhone and Android”. No fake testimonials, download counts or store badges. |

## Code map and data model

Expo SDK 58, React Native 0.88, plain JavaScript, no state, UI-kit or navigation library. Folder: `masterplan-app/` inside the zip.

| File | What it does |
| --- | --- |
| `App.js` | Fonts, providers (Auth → Billing → Store → Nav), header, screen switch, Undo bar, December pop-up |
| `src/store.js` | Data per account in AsyncStorage (`plumo.data.<user id>`), saved 400 ms after a change; `updateSet`, `updateDay`, `remove` with Undo; navigation state |
| `src/utils.js` | Dates (never `toISOString()`), defaults, `migrate()`, stats, `yearStats`, `reviewDue`, `planYearFor` |
| `src/config.js` | Prices, `FREE` limits, keys from `.env`, Terms/Privacy links |
| `src/auth.js`, `src/billing.js` | Supabase sign-up and RevenueCat subscriptions, each with a preview mode when keys are missing |
| `src/coach.js` | Builds the coach context (never journal, gratitude or review answers) and calls the server |
| `src/suggestions.js` | Word, habit and goal ideas for setup and the Edit page |
| `src/components.js` | Shared UI: Screen, Card, T, Input, Btn, Tick, Ring, Bars, Locked, RemoveBtn, ConfirmLink |
| `src/screens/` | Today, Week, Goals, Journal, Coaches, Account, Paywall, Auth, Welcome, Edit, Review |
| `server/coach-server.js` | Node server, no dependencies: `/coach` (Anthropic API, signed-in Premium users only), `/account/delete`, `/health` |

**Stored data** is one blob `{ set, days }`. `set` holds: `year`, `onboarded`, `sample`, `word`, `statement`, `vision`, `areas` (5), `habits`, `goals` (with `ms` milestones), `trackers`, `people`, `calm`, `checkins` (by Monday), `reviews` (by year: `answers`, `word`, `snooze`, `done`, `goals`). `days` is keyed by `YYYY-MM-DD`. Any change to this shape needs a step in `migrate()` so saved data still opens; older data without `year` counts as 2027.

## Build, test and update the previews

1. **Install:** `npm install` in `masterplan-app/`. In a cloud session, api.expo.dev is blocked, so prefix Expo commands with `EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 CI=1`.
2. **Run on a phone:** `npx expo start`, then open it in Expo Go. Real purchases need an EAS development build, not Expo Go.
3. **Check it builds:** `npx expo export --platform web` (also `android`, `ios`).
4. **Test:** serve the web export (`python3 -m http.server`) and drive it with Playwright. Type with click + `keyboard.type` (`fill()` is unreliable on React Native Web), wait about 600 ms before reading storage (saves are delayed 400 ms), and set the clock with `page.clock.install` to test December. A new account shows the welcome setup first: tests click “Skip setup”.
5. **Update the app preview:** export for web, move the bundle to `js/app.js` and fonts to `fonts/` with relative paths (artifact paths can’t start with `_`), cap `#root` at 440 px wide, then republish to the app-preview artifact with mode `replace`.
6. **Update the marketing page:** source is `plumo-site/index.html` plus `img/*.webp` screenshots (390×844 at 2×, light and dark, a Premium preview account with sample data, clock set to 14 April 2027). Republish to the marketing artifact.

Preview mode: with no keys in `.env`, accounts are saved on the device and “buying” Premium is free. Never ship a store build in preview mode.

## Rules to keep

- Never send journal, gratitude or year-review answers to the coach server.
- No analytics or tracking.
- The Anthropic API key, Supabase service-role key and RevenueCat secret key live only on the server, never in the app or `.env`.
- Any change to the stored data needs a migration in `migrate()` for data that’s already saved.
- Don’t use `toISOString()` for dates; use the local-date helpers in `utils.js`.
- Keep dependencies minimal: no state library, UI kit or navigation library.
- Ask before building the optional extras: date picker, notifications, custom trackers, saving coach chats, export/import, haptics, widgets.
- Keep the minimalist look and the plain, human copy.

## Still to do before launch

The README in the zip has step-by-step setup for each service.

- [ ] Create a Supabase project; add the URL and anon key to `.env`, and the service-role key to the server
- [ ] Create the monthly and yearly subscriptions in App Store Connect and Google Play (7-day trial on yearly)
- [ ] Set up RevenueCat: entitlement `premium`, default offering with Monthly and Annual; add the app keys to `.env` and the secret key to the server
- [ ] Write real Terms of Service and a Privacy Policy and set their links (currently example.com placeholders)
- [ ] Host the coach server with the Anthropic API key
- [ ] Change the bundle id `com.yourname.plumo` in `app.json`
- [ ] Make an EAS development build and test on a real iPhone and Android phone
- [ ] Decide on the free habit limit: 3 now, the user first suggested 2

**Ideas not built yet:** cloud backup and sync (data lives only on the phone, so a new phone starts empty), Sign in with Apple and Google, and the optional extras listed under the rules.
