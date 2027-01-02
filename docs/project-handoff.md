# Plumo: project handoff

Dec 26, 2026 · @Aleksandra

## Start here

The code lives on GitHub at [alekssandrabelcheva/Plumo](https://github.com/alekssandrabelcheva/Plumo), branch `main`. A new session starts with an empty computer, so it begins from the repo. To pick up the work:

1. Start a new Claude Code session with the Plumo repo selected. For a copy on the laptop, clone it into the Desktop `masterplan` folder, or share that folder with a session through Remote Control (Claude desktop app → Settings → Claude Code → Remote Control).
2. Paste this message: “Read the Plumo handoff doc at https://claude.ai/artifact/JkXjFjNM4VYnt3tLEXwHa4, run `npm install` in the repo, then continue.”
3. The project also has `HANDOFF.md` with the same notes, so the code explains itself even without this doc.

**Where everything is**

| What | Where |
| --- | --- |
| App code, server, marketing page, tests, scripts | GitHub repo, `main` branch |
| Setup and go-live steps | `README.md` in the repo |
| Short notes | `HANDOFF.md` in the repo |
| Copy of this doc | `docs/project-handoff.md` in the repo (this doc is the up-to-date one) |
| Live previews | The two claude.ai pages in the next section |
| Laptop copy | `~/Developer/Plumo`, outside iCloud (shared in Remote Control; unzip `Plumo-masterplan.zip` or clone the repo there) |

**State on 31 December 2026 (evening):** a full team review was run and its findings fixed; everything is on `main` (commit `62a3740`), tested and pushed, and both preview pages are updated. The parked `wip/life-areas` branch is merged and can be deleted. Details in “Team review, 31 December” below. To work on the laptop, run a Claude Code session there in `~/Developer/Plumo`; the owner’s other project, Metrivo (`~/Desktop/Metrivo`), is separate and untouched.

The two preview pages below stay online between sessions. Updating them needs a session on the same Claude account.

## What Plumo is

Plumo is a calm, minimalist life-planner phone app (iPhone and Android, built with Expo / React Native). It pairs a big-picture year plan (word of the year, vision, goals, the weeks of the year) with small daily tracking (habits, water, reading, steps, energy, the one thing that mattered, journal) on a Today page each person shapes with switches. Tagline: “A quiet place for a big year.”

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
| Removing | One tap removes; an Undo bar shows for 5 seconds. Only Delete account keeps two taps. Daily trackers can be switched off (Edit page); the reading target is offered in setup and shown on Today only when a reading habit or goal was chosen. |
| Today page | Adaptable, easy, and never overwhelming after a long day. “Top three” became one line, “The one thing” (what mattered most), at the end of the page. Energy, life areas, calm mind and people I love are each a switch: in the setup step “Your Today page” and on the Edit page. Every account, old or new, starts with the one thing and energy on (habits and daily targets always show) and life areas, calm mind and people I love off. The owner asked for calm mind and people I love to be opt-in; life areas starting off was my call and is open to change. |
| Marketing | “Coming soon to iPhone and Android”. No fake testimonials, download counts or store badges. |

## Code map and data model

Expo SDK 58, React Native 0.88, plain JavaScript, no state, UI-kit or navigation library. All paths below are from the repo root; tests live in `tests/`, helper scripts in `scripts/`, the marketing page in `marketing/`.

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
| `server/coach-server.js` | Node server, no dependencies: `/coach` (OpenAI API, signed-in Premium users only), `/health` |

**Stored data** is one blob `{ set, days }`. `set` holds: `year`, `onboarded`, `sample`, `word`, `statement`, `vision`, `areas` (5), today (which Today sections show: one, energy, areas, calm, people), `habits`, `goals` (with `ms` milestones), `trackers`, `people`, `calm`, `checkins` (by Monday), `reviews` (by year: `answers`, `word`, `snooze`, `done`, `goals`). `days` is keyed by `YYYY-MM-DD`. Any change to this shape needs a step in `migrate()` so saved data still opens; older data without `year` counts as 2027. The one thing is stored in the day’s top\[0\].t (the day keeps its three-item top list, so no migration was needed).

## Build, test and update the previews

1. **Install:** `npm install` at the repo root. In a cloud session, api.expo.dev is blocked, so prefix Expo commands with `EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 CI=1`.
2. **Run on a phone:** `npx expo start`, then open it in Expo Go. Real purchases need an EAS development build, not Expo Go.
3. **Check it builds:** `npx expo export --platform web` (also `android`, `ios`).
4. **Test:** `tests/README.md` lists every test and how to run it. Unit tests are in `tests/utils.test.mjs`; browser tests (Playwright) are in `tests/e2e/`. Type with click + `keyboard.type` (`fill()` is unreliable on React Native Web), wait about 600 ms before reading storage (saves are delayed 400 ms), and set the clock with `page.clock.install` to test December. A new account shows the welcome setup first: tests click “Skip setup”. The setup has seven steps (hello, word, habits, goals, targets, Your Today page, done). Tests that need calm mind, people or life areas on Today must turn them on in saved data (set.today).
5. **Update the app preview:** run `scripts/build-preview.sh`, which builds a self-contained page into `preview-web/` (bundle in `js/app.js`, fonts in `fonts/`, relative paths; artifact paths can’t start with `_`). Republish those files to the app-preview artifact with mode `replace`.
6. **Update the marketing page:** source is `marketing/index.html` plus `marketing/img/*.webp`. `scripts/marketing-screenshots.js` retakes the screenshots (390×844 at 2×, light and dark, Premium preview account with sample data, clock set to 14 April 2027) as PNG; convert them to WebP. Republish to the marketing artifact.

Preview mode: with no keys in `.env`, accounts are saved on the device and “buying” Premium is free. Never ship a store build in preview mode.

**Decision, 1 January 2027:** the year review opens on **15 December** of the plan year, not before (owner: “it doesn’t make sense” earlier; they suggested 15–20 December). The pop-up, the Goals link and the Review page all follow `reviewOpen()` in `src/utils.js`; before then Goals says “Opens on 15 December”. It stays open after the year ends. Commit `c3a3e24`.

## Backup and sync, 1 January 2027

The owner asked for backup and sync and chose: **encrypted on the phone**, unlocked by **password + recovery code**, **free for everyone**, plus **save/restore a backup file**. Built, tested and pushed (commit `e5c13d9`).

- **How it works:** a random data key encrypts the whole planner, journal included (XChaCha20-Poly1305). That key is locked with the password (scrypt) and with a 20-character recovery code. Only the locked copies and the encrypted planner are uploaded, to one row per account in the Supabase `backups` table. Code: `src/vault.js`, `src/sync.js`, `src/merge.js`.
- **Sync:** every phone merges with the backup; changes from both are combined field by field (the newest wins only when both changed the same thing), and writing is kept from both. A revision number stops two phones overwriting each other. Uploads happen 4 seconds after changes, when leaving the app and every 2 minutes. Change times are kept in `plumo.stamps.<uid>`, so the planner’s saved shape is unchanged.
- **New phone:** signing in brings everything back (a “Welcome back” unlock screen if needed). After a password reset the recovery code unlocks it once, then it is re-locked with the new password. The sign-in password is held in memory only.
- **In the app:** a Backup page (from Account, and from a quiet card on Today) shows the status, the recovery code with “I’ve saved it”, “Make a new code”, and Save a backup file / Restore from a file (plain JSON, restore has Undo). Deleting the account deletes the backup.
- **To go live:** run `supabase/backups.sql` once in the Supabase SQL editor. New packages: @noble/ciphers, @noble/hashes, expo-crypto, expo-file-system, expo-sharing, expo-document-picker.
- **Honest limit:** Supabase sees the password at sign-in (as with any password login), so the encryption protects the stored data, not against someone running the sign-in server. Privacy wording says “can’t be read without your password or recovery code”, not “even we can’t”.
- **Tests:** new `tests/e2e/backup.js` and `tests/merge.test.mjs`; all 13 browser suites, unit and merge checks pass.

## Team review, 31 December

The owner asked for a project-manager-led review of the whole app: “bugs, features, UI/UX design, everything”. Five reviewers worked in parallel (QA, design, accessibility and mobile, product, security and privacy), then a backend engineer hardened the server and QA rewrote the tests. The owner’s open feedback (switches badly placed, no Save button, life areas must be the person’s choice) was decided as below.

**Decided and built**

- **Editing with a clear Save.** The header “+” became “Edit”. Edit your plan and the new Customise Today page work on a draft: top bar Close/Cancel, one bottom button that reads Done until something changes, then Save changes. Saving shows a “Changes saved · Undo” bar; Cancel with changes asks “Leave without saving your changes?”. Text typed in an add field is saved too. Logging (ticks, counters, energy, journal, the one thing) still saves instantly. Code: `src/sheet.js` (`useDraft`, `SheetPage`).
- **Customise Today** (button at the end of Today, and a row at the top of Edit): daily targets with switch and daily goal, and extras (Energy, Life areas, Calm mind, People I love, The one thing). It replaced the switches at the top of Edit and the setup’s separate targets step.
- **Today only logs.** Calm moments and people are added, renamed and removed in Edit; Today keeps the ticks and “Reached out” (which now records the day shown and can be undone).
- **Life areas are the person’s own:** 0 to 8, preset ideas, rename, remove, add their own, or turn “Use life areas” off (`set.areasOn`, list kept). Habits and goals can have no area. Setup has a “Your life areas” step with “I’d rather not use life areas”. Setup steps: hello, word, life areas, habits, goals, Your Today page, done.
- **Bugs fixed:** example goals blocked free users from adding goals; future days could be logged and counted; the date stuck on yesterday after midnight; the year never moved on unless the review was finished; one broken screen blanked the app (error boundary added); unreadable saved data could be overwritten (now a retry screen, never overwritten); duplicate areas from migration; bad saved values; Reflective medal earned by an empty check-in; Close from Premium went to the wrong page; decimals rounded; past-year dates missing the year.
- **Storage:** days are saved per year (`plumo.days.<uid>.<year>`), settings in `plumo.data.<uid>` as `{v:2, set, years}`; old data converts on first save.
- **Phones:** Android back button; offline sign-in keeps the planner open; sign out works offline; keyboard offset on the coach chat; iOS store flags in app.json.
- **Accessibility and look:** darker grey text (#76685f) and filled buttons (#7c4434) for contrast; visible switches; lining numbers in headings; roles, labels and states on controls; mood picker as clear choices; no “0 day streak”.
- **Security:** a phone build without keys shows “Plumo isn’t set up yet” instead of free Premium; production EAS builds fail without keys (`app.config.js`, `eas.json`). The coach server fails closed without keys, uses a fixed system prompt, caches only “is Premium”, returns error codes the app turns into friendly words, limits requests before sign-in checks, has no open CORS, and deletes the RevenueCat customer on account deletion. Privacy wording in the app and on the marketing page now lists exactly what a coach receives (messages, word, goal/habit/target names and progress, energy, the one thing, weekly check-in) and that Anthropic processes it.
- **Tests:** 12 browser suites (`tests/e2e/run-all.sh`, base URL from `PLUMO_URL`) and 29 unit checks, all passing, no console errors.

**Recommended next, ask the owner first**

1. Backup and sync: done on 1 January 2027 (see above).
2. An optional evening reminder for the one thing.
3. A free taste of the coaches (free users never see what Premium’s main feature is like).
4. Saved coach chats, a date picker for due dates, custom trackers, widgets, haptics.
5. A “Past years” list so finished year reviews can be reopened.
6. `npm audit fix` and `npm ci` before release (8 advisories, all in build tooling).

## Rules to keep

- Never send journal, gratitude or year-review answers to the coach server.
- No analytics or tracking.
- The OpenAI API key and RevenueCat secret key live only on the server (the Supabase secret key only in the delete-account function), never in the app or `.env`.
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
- [ ] Host the coach server with the OpenAI API key
- [x] Change the bundle id in `app.json` (now `com.quietyear.plumo`)
- [ ] Make an EAS development build and test on a real iPhone and Android phone
- [ ] Decide on the free habit limit: 3 now, the user first suggested 2

**Ideas not built yet:** cloud backup and sync (data lives only on the phone, so a new phone starts empty), Sign in with Apple and Google, and the optional extras listed under the rules.

## Your year in colour, and quicker logging (1 January 2027)

A second team pass: user tests of the old build with 4 personas, a design, the build, then QA and a re-test.

- **Year view.** The Week tab has a Week | Year switch. Year shows all 12 months day by day (weeks start on Monday), or a Weeks grid. Colour by: all habits, one habit, energy, a daily target, or anything logged. Tap a day to see its details right under that row, with arrows and “Open this day” or “Fill it in”. Goals this year show progress against an even pace. Ways in: Today’s “Day N of 365” line, the link at the bottom of Week, and the link on Goals.
- **Free plan.** This month in colour, plus a Premium teaser.
- **Logging.** Type exact numbers (7,342 steps stays 7,342). While a number is open: “Same as yesterday” and “Goal” shortcuts. After a change: “Was X · Undo” for 6 seconds. Water is a row of glasses you tap. Reading steps by 5.
- **Catching up.** Today names recent empty days (“Sunday and Monday are empty · Fill them in →”), and a past day’s footer walks to the next empty day, then back to today.
- **Week fixes.** Day letters and dates above the habit circles; “n of m days” counts only days so far; streaks show on the current week only; the check-in on an older week names that week.
- **Stored data did not change shape**, so no migration was needed.
- **Re-test, before → after:** evening log 26 taps and exact steps impossible → 7 taps, exact. Catching up 3 days 81 taps → 22. Finding a day in February 115 taps → 1.
- **Tests:** 15 browser suites (new: year, logging) and the unit tests all pass; iOS and Android bundles build.

Open questions for the owner: step import from Apple Health / Health Connect (needs native modules and store review); keeping a history of goal progress (needs a migration); an evening reminder.

## Reminders, Apple Health and bottom tabs (1 January 2027)

- **Calmer year view:** one row for the year and Days | Weeks, faint future days, a one-line legend. Goal pace moved to the Goals tab.
- **Reminders:** an optional morning and evening notification, set on the Account page. The evening one stays quiet when the day is already filled in.
- **Apple Health / Health Connect:** read-only. Steps, water, exercise, sleep and mindful minutes fill in the daily targets when Health has a higher number. Exercise, Sleep and Mindful minutes are new daily targets, off until turned on. Coaches only see these numbers with permission.
- **Needs Plumo’s own app build for Health** (an EAS development build), not Expo Go. The native setup was checked with expo prebuild and Health works on a real iPhone (1 January 2027); Android is not yet tried on a real phone.
- **Tabs at the bottom** with a + for a thought (goes to today’s journal), gratitude, a habit tick or a glass of water.
- **Tests:** unit tests and 16 browser suites pass; iOS and Android bundles build.
