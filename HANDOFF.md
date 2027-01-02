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
- Name Plumo, tagline "A quiet place for a big year." Very minimalist look; Cormorant Garamond + DM Sans; Forest palette by default (#f8f9f5 / #232922 / #6f9673 / deep #33553f), Clay and Ocean to choose; dark mode.
- Tabs at the bottom: Today, Week, + (quick add), Goals, Journal. Header: Edit, Coach, account initial.
- Account required (Supabase). Premium €3.99/month or €29.99/year with 7-day trial (RevenueCat).
- Free: Today, journal, word and vision, simple week view, 3 habits (`FREE` in src/config.js; user first suggested 2), 1 goal (was 2 until 2 January 2027), year-review numbers and questions.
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
Supabase project; store subscriptions; RevenueCat; real Terms and Privacy links (placeholders now); host the coach server; EAS build and test on real phones (reminders and Apple Health work on a real iPhone; nothing tried on a real Android phone yet); privacy policy must mention health data; Google Play Health Connect declaration. Not built: Sign in with Apple/Google, widgets, custom trackers.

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
  run once; row-level security; deleted with the account). Each phone merges field by field
  against what it last agreed on with the backup (`plumo.stamps.<uid>`; see 2 January, full review); writes check `rev` so phones never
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

- **Reminders** (Account → Reminders): morning (default 8:00) and evening (default 21:00), both off until turned on, time in 15-minute steps. Local notifications (expo-notifications), no server. The next 14 days are scheduled one by one and re-planned when the app opens or today's ticks change, so the evening one skips a day that's already filled in. Per phone (`plumo.reminders.<uid>`), cancelled on sign-out, removed on account delete.
- **Health** (Account → Apple Health / Health Connect): read-only; steps, water (litres → glasses), exercise minutes, sleep (asleep stages, overlaps merged, night counted on the wake-up day) and mindful minutes. First import goes back 30 days, later ones 3 days, on open, on return to the app and every 10 minutes. A Health number fills in only when higher than what's there. Only targets that are on are filled. Per phone (`plumo.health.<uid>`). In the web preview it uses labelled made-up numbers.
- **New daily targets**: Exercise (minutes), Sleep (hours, one decimal) and Mindful minutes. Off by default; `migrate()` adds them switched off to saved data (`start: false`). No other data changed shape.
- **Coach consent**: while Health is connected, steps, water, exercise, sleep and mindful minutes are left out of the coach summary unless "Coaches can see these numbers" is on (Apple 5.1.3).
- **Needs a development build for Health** (not Expo Go). `app.json` has the HealthKit plugin (no background delivery), Health Connect plugin, the five READ permissions and `minSdkVersion` 26; verified with `expo prebuild`. Works on a real iPhone (1 January 2027); Health Connect not yet tried on a real Android phone.
- **Bottom tab bar** with a + in the middle: a thought (appended to today's journal as a new paragraph), gratitude, tick a habit, a glass of water, or a habit or goal (opens Edit). Tabs keep role `tab` and the same names.
- Tests: `tests/unit.sh` (adds `connected.test.mjs`), `tests/e2e/connected.js`.

## Ten fixes from the iPhone test (1 January 2027)

Found by going through the app on an iPhone simulator (iOS 27).

- **Store build keys.** `src/config.js` read its keys as `process.env[name]`, which is always empty in a release build, so no key reached the app. Each one is now written out as `process.env.EXPO_PUBLIC_X`. Keep it that way; `tests/unit.sh` fails if the old form comes back.
- **No lost text.** Opening Premium from Edit saves the changes first (with Undo). In setup, Continue adds a habit or goal that was typed but not added; a goal without a number stays on the page and says what's missing. In the + sheet, a tap outside while writing only closes the keyboard, and unsaved text is kept until it's saved or the app closes (in memory only, per account).
- **First week.** Days before the first habit tick ever don't count in `weekStats`, so joining on a Friday shows "1 of 3", not "1 of 15". The same rule feeds "n of m days", the habit medal and the check-in insights.
- **"From Apple Health"** shows only when a number on that day came from Health, and says "Some from" when it's mixed. Which numbers came from Health is kept with the per-phone Health settings (`filled` in `plumo.health.<uid>`). The planner data has not changed shape, so there is no migration. Days imported before this have no label until the next import covers them.
- **Coach errors** show the message for what went wrong, never raw error text.
- **Layout.** Switches are centred in their rows. Long text boxes stay above the iPhone keyboard as they grow (`Screen` and `Input` in `components.js`). Each setup step opens at the top, and the goal fields stay in view above the keyboard.
- **`react-native-purchases` is on v11, not v12.** v12 dropped CocoaPods, which this project's iPhone build uses.
- Not tried yet: real keys, payments, coach replies, real Health numbers, or an Android phone.

## Five small fixes (1 January 2027)

- **Sign-up and sign-in:** the keyboard's "next" goes from name to email to password.
- **Sign-up wording:** "locked before it's backed up, and can't be read without your password or recovery code", the same promise as the Backup page.
- **Today:** the streak line keeps its space when there is no streak, so the first tick of the day doesn't move the page.
- **Edit:** a new goal typed without a number is no longer dropped. Save, the Premium links and the links to other pages stay on Edit, say what's missing and go to Target. Cancel asks first, as for any other change. `SheetPage` takes an optional `ready` function for this.
- **README:** the year review opens on 15 December, as in the app.
- Tests: new checks in `tests/e2e/acct.js`, `today.js` and `edit.js`.

## App id (1 January 2027)

- The app id is `com.quietyear.plumo` on iPhone and Android, replacing the placeholder. Use the same id in App Store Connect, Google Play and RevenueCat. Not registered with Apple or Google yet.

## Reminders reach the phone straight away (1 January 2027)

- Found on a real iPhone test: changing a reminder saved the time at once, but the phone's schedule was only updated 1.5 seconds later. Closing Plumo in between left the old schedule.
- Now a change to a reminder is scheduled immediately, all 14 days at once. Ticks still wait 1.5 seconds, but leaving the app finishes a waiting update. Updates run one at a time and the newest wins (`latestOnly` in `reminderPlan.js`, unit tested).
- The main cause on the iPhone: swiping Plumo closed cancelled every reminder, because iOS takes the screen down and that ran the sign-out clean-up. Reminders are now cancelled only when nobody is signed in (`Gate` in `App.js`), never when `RemindersProvider` goes away.
- Checked on a real iPhone (iOS 27.3.1) on 1 January 2027: the evening reminder arrived after Plumo was swiped closed. In the simulator, all 26 reminders stayed after a swipe, and signing out cleared them.
- Building for iPhone from a folder that iCloud syncs (such as Desktop) can fail: iCloud leaves copies like `index 2.ts` in `node_modules`. Build from a folder outside iCloud, with a fresh `npm ci` and `pod install`.

## Apple Health on a real iPhone (1 January 2027)

- The owner tested Apple Health on their iPhone and reports that it works. Health Connect on Android is still untested.

## Getting ready for launch (1 January 2027)

Went through the code for unfinished parts, and ran Plumo day by day over six simulated weeks and New Year.

- **Codes instead of links.** After sign-up and "Forgot password?" the app asks for a code from the email, then a new password. Before, a reset link had nowhere to go. The Supabase emails must use the templates in `supabase/email-templates/`.
- **Offline.** With an expired sign-in and no connection the planner opens within about 3 seconds instead of showing sign-up. Being unable to reach the store no longer takes Premium away.
- **Paywall.** Monthly equivalent, savings and trial length come from the store (`src/storePlans.js`). No free trial is promised on iPhone to someone who has had one. If the store can't be reached it says so, with Try again.
- **Backup on a new phone.** After a reset it asks for the recovery code first. "Not now" works. A fresh setup made while the backup was locked never replaces the real plan when it's unlocked.
- **Habits remember the day they were added** (`from`, optional, kept by `migrate()`; older habits have none). Adding a habit no longer lowers past weeks. In the new-year setup, unticking and re-ticking a habit keeps its history.
- **Android:** the phone's own backup is off (`allowBackup: false`), because it would hold the planner unlocked. Plumo's encrypted backup does that job.
- **For launch:** `server/Dockerfile` (not built yet), table permissions in `supabase/backups.sql`, and drafts in `docs/legal/` that need the owner's details and a lawyer's check.
- Tests: `live.js` with `mock-live.js` (replaces `mock-all.js`), `days.js`, `storePlans.test.mjs`. Stand-ins only: real Supabase, RevenueCat, stores and Anthropic are still untested.
- (Solved on 2 January 2027: two phones changing the plan itself while offline. See the full review.)
- The project now lives in `~/Developer/Plumo`, outside iCloud.
- Installed on the owner's iPhone over the earlier version (1 January 2027): it opens, and the planner, reminders and Apple Health connection were kept.

## Supabase connected (1 January 2027)

- The owner created the project and ran `supabase/backups.sql`. Its URL and publishable key are in `.env` on their Mac (not in git). Checked without an account: email sign-in is on, and the `backups` table refuses anyone not signed in. Signing up for real is still untested.
- The server sends new-style secret keys (`sb_secret_…`) in `apikey` only, as Supabase asks.
- On the Free plan the email templates can't be changed without a custom email sender. Until that exists, sign-up codes and password reset can't work; for testing, "Confirm email" can be switched off in Supabase for a while. Switch it back on before launch.
- Any build made with this `.env` uses real accounts. The planner on the owner's iPhone belongs to a preview account: save a backup file there before installing such a build.
- Real sign-up and the first encrypted backup work from the web build (1 January 2027, with "Confirm email" switched off for testing). The owner looked for an add button under "The one thing", so that box and the Journal now say "Saves as you type."
- Checked by the owner on the real project: the `data` column can't be read, signing in on an empty second browser brought the planner back, and a tick made there reached the first one. Still to test for real: sign-up and reset codes by email, the recovery code, and account deletion (needs the server).

## Account deletion as a Supabase function (1 January 2027)

- `supabase/functions/delete-account/index.ts` deletes the caller's own account (Supabase checks the sign-in; nothing in the request can name another account). The backup goes with it. With `REVENUECAT_SECRET_KEY` set it also erases the purchase record. Asking again after it worked counts as done.
- The app's Delete account button calls it, so the separate server is now only needed for the coaches. `/account/delete` in `server/coach-server.js` is no longer used by the app; it can go, with `SUPABASE_SERVICE_ROLE_KEY`, when the server is next worked on.
- Tests: `tests/deleteAccount.test.mjs`, and `live.js` runs the real function, including a failed deletion that must remove nothing. Not yet deployed or tested on the real project.
- The domain and email sender are on hold (the owner's choice), so "Confirm email" stays off for now.
- Deployed by the owner and tested on the real project (1 January 2027): calls without a valid sign-in are refused, and deleting the test account removed the user and its `backups` row.
- (The check described here was replaced on 2 January 2027: see "Data safety and everyday bugs".) **Other phones are wiped automatically** (the owner's choice, over asking first). When the app opens, when a sign-in ends, or when the server refuses a backup, each planner on the phone is checked with `account_exists` (`supabase/account-exists.sql`). Only a plain "no" removes it, signed in or not; errors, no connection and ended sign-ins never do. The sign-in screen then says why. Changes that phone hadn't backed up are lost.
- Careful: never point a released app at a different Supabase project without moving the accounts with their ids. Every account would look deleted, and phones would remove their planners.
- `live.js` covers deleted, signed-out and offline phones. The SQL still has to be run on the real project; until then nothing is wiped.
- The SQL is on the real project, and the deleted test account's second browser cleared itself (1 January 2027). For a second, existing account `account_exists` answers "yes", and its planner stayed through three reloads, one with an expired sign-in. Run that check again after any change to the SQL: a wrong "no" would remove someone's planner.

## Coaches stay, on OpenAI (1 January 2027)

- The owner keeps the coaches in the first release and chose OpenAI instead of Anthropic. `server/coach-server.js` calls OpenAI's Responses API: model `gpt-6.2-sol` (change it with `COACH_MODEL`), low reasoning effort, `store: false`, and a scrambled id per person for misuse checks. The coaches' instructions and limits are unchanged.
- Ready to host: `/account/delete` and the Supabase secret key are gone from it, `CLIENT_IP_HEADER` makes the per-visitor limit work behind a host's proxy, and a restart lets replies under way finish. Steps in README, "Turn on the AI coaches".
- It refuses to start without `REVENUECAT_SECRET_KEY`, so it goes live after RevenueCat (which needs the Apple Developer account). It can be tried on this Mac before that.
- The app, marketing page, privacy draft, README and CLAUDE.md now name OpenAI. The published marketing and app previews still name Anthropic until they're published again.
- Tests: `tests/coachServer.test.mjs` (in `unit.sh`) and `live.js`, with stand-ins. Not yet tried with a real OpenAI key, and the Dockerfile hasn't been built (no Docker on this Mac).

## New logo, Enter key, recovery code (1 January 2027)

- Logo: a tick whose long stroke is a feather (done, written, and "plume"). Source `assets/logo.svg`; iPhone light, dark and tinted icons, Android adaptive, one-colour and notification icons, and opening-screen images are made from it. `Logo` in `src/components.js` draws it in the header and on the sign-in page.
- `Input` in `src/components.js` has `short` (grows, Enter finishes), `next` (Enter goes to that box), `adds` (Enter adds and stays; on an empty box it closes the keyboard). Long boxes get a Done button above the iPhone keyboard. Use these for new text boxes.
- The recovery code is mentioned only in Account, never on Today. The reminder that backup is off or locked is now at the end of Today.
- Tests: `tests/e2e/keyboard.js`; keyboard, keypad and icons also checked in the iPhone simulator. The published previews still show the old logo.

## Colours, due-date calendar, opening screen (1 January 2027)

- Three palettes in `src/theme.js`: Clay (the original), Ocean and Forest, each light and dark, each with its own eight life-area colours. Chosen in Account or on the first welcome page (`PalettePicker`). Saved on the phone under `plumo.palette`, not in the planner, so no `migrate()` step and no syncing. Use `useTheme()` for every colour; never write one into a screen.
- The app icon and the opening screen are in the Forest colours (see 2 January below).
- Due dates are picked from a calendar (`DatePicker` in `src/components.js`), for new and existing goals. Days before today can't be picked. The owner agreed to this extra.
- Added `expo-splash-screen` (owner agreed). The logo stays up until the first page is ready (`hideOpening` in `App.js`), so there is no blank flash. Its settings are in `app.json`; `assets/splash.png` and `splash-dark.png` are now just the mark, square.
- Tests: `tests/e2e/colours.js`.

## "Don't forget" (1 January 2027)

- One short list for things to do once and things to do every day for a while (supplements). The owner chose one list over separate to-do and supplement sections, so the app stays light. Keep it that way: no priorities, folders, due dates or overdue warnings.
- Added from + (first row; it replaced "A habit or goal", as Edit is in the header) or from "Add" on Today. Today shows it only when there's something on it, three at most, and folds ticked things into "1 done", where a tick can be undone.
- Data: `set.keep` = `{ id, t, every, from, until, done }`; daily ticks are in the day's log under `k`. Rules in `keepFor()` in `src/utils.js`; `migrate()` and `norm()` fill both in for older data. One-offs wait until ticked and are dropped the day after. Daily things end by themselves.
- A daily thing has a start (today or up to a year back) and its end is counted from that start. Tapping something on the list in the + sheet changes it.
- Free for everyone, separate from habits and their score. Never sent to the coaches (tested).
- Morning and evening reminders name what's open. The evening one isn't skipped while a daily thing is unticked. There's no reminder at each thing's own time: add that only if the owner still forgets.
- `adds` boxes: Enter waits for fast typing to reach the page before adding.
- Tests: `tests/e2e/forget.js`.

## Calmer reminder text (2 January 2027)

- Reminders no longer list habit or "Don't forget" names (they showed on the lock screen and read like a to-do list).
  Morning: "What's the one thing for today?" (or "A minute to set up your day."). Evening: "2 habits still open." or
  "A minute to look back before bed." One "Don't forget" item is named ("Don't forget: Magnesium."); more become
  "3 things not to forget." Code: `baseText` / `reminderText` in `src/reminderPlan.js`.
- App icon not updating on a phone: `expo run:ios` reuses an existing `ios/` folder, so run
  `npx expo prebuild --clean --platform ios` after changing icons. Don't delete the app from the phone to refresh the icon: that erases its planner.

## Forest green by default (2 January 2027)

- New installs start in the Forest palette (`DEFAULT_PALETTE` in `src/theme.js`; Forest is listed first). People who
  never picked a palette also move to Forest; anyone who picked one keeps it (`plumo.palette`).
- App icons (light, dark, Android adaptive) and opening screens recoloured to Forest with the same drawing
  (light icon background #eef3e8). `assets/logo.svg`, splash and notification colours in `app.json`, and the
  marketing page follow. Tinted and one-colour icons are unchanged.
- After pulling, rebuild the iPhone app with `npx expo prebuild --clean --platform ios` so the new icon is used.

## Free plan: 3 habits and 1 goal (2 January 2027)

- `FREE.goals` is now 1 (was 2). Wording comes from `freeWord` / `freeCount` in `src/config.js` ("1 goal",
  "0 of 1 on the free plan."). Free accounts that already have 2 goals keep both; Edit says
  "2 goals · the free plan has room for 1." and no new goal can be added until one is removed or they go Premium.
- Marketing: "One year goal with milestones". Tests updated: welcome, edit, acct.

## Full review and fixes (2 January 2027)

Six reviewers went through the app (data safety, logic, daily use, design and accessibility, launch, market), and two more rechecked the fixes.

- **Writing is never lost between phones.** `src/merge.js` merges three ways, field by field: `base` in `plumo.stamps.<uid>` is what the phone and
  the backup last agreed on, kept only for what changed since. Both phones' journal, gratitude, check-in and review texts are joined; daily
  numbers take the higher one. Stamps always go up, even if the clock was wrong. Without a `base` (older version) the newest change wins once.
- **Restoring a file** raises `gen` and sets `replace`: the upload waits until Undo is over, then takes the backup's place once. Other phones then
  drop old days but keep what they wrote since. Opening a locked backup afterwards merges instead (`adoptPlan`).
- **Keys:** locked copies of the key that haven't been uploaded are saved on the phone (`pend` in the vault), so a backup can always be opened, a new
  recovery code is only trusted once uploaded, and a password reset finishes later if it fails the first time.
- **Trouble on the phone:** it says so when nothing can be saved; an unreadable planner can be put aside (`plumo.damaged.`) and the backup brought back.
- **Coaches:** permission is asked once, before the first message (what is sent, to OpenAI, what never is). Health-type numbers are off until switched
  on, also when typed by hand, and are asked about again after connecting Health. Both can be changed in Account.
- **Years:** `keepYear()` stores a year's goals, word and habits with its review (`reviews[y].habits`, `planWord`), and Goals has "Look back at 2027".
  After a missed New Year, setup plans the current year.
- **Goals:** new goals have `from`, so the pace starts on the day they were added. Examples you started stay, and count towards the free limit.
- **Small things:** half-typed things survive closing a page or the + sheet; a number is saved without tapping Done; "1,5" and "10,000" are both read
  right; setting up again can be undone; Today always opens on today; nothing nags after a gap of more than 3 days; reminders are planned 30 days ahead.
- **Reading and seeing:** outlines are at least 3:1, messages are spoken, pages behind a sheet are hidden from screen readers, large text has limits in tight places.
- **iPhone only:** the bar with "Done" above the keyboard could be drawn on the page and hide what was there (the Gratitude heading, after visiting Goals).
  In `Input`, keep the colour off `InputAccessoryView` itself. Check layout in the simulator too: the browser doesn't show this.
- Tests: `tests/e2e/safety.js`, `tests/e2e/corners.js`, more in `merge.test.mjs`, `utils.test.mjs`, `coachServer.test.mjs`.
- Not checked: Android (the + sheet above its keyboard is new there), VoiceOver on a real phone, real payments, two real phones, a real OpenAI key.
- Known limit: a phone that updates from before today only after another phone restored a file brings its old days back once.
- Installed on the owner's iPhone over the earlier version (2 January 2027): the owner confirmed it opens and everything works, planner kept. The test build stops opening on 8 January at about 18:11.

## Flexible habits and Pause (2 January 2027)
Chosen by the owner from a mockup.
- **Edit:** under each habit, one line ("3 times a week · Health & wellness") opens Every day / Some days / Times a week (1 to 6),
  the life area and Pause. The area dots moved in there, so the page is shorter.
- **Saved as** `habit.plan`: `{ 'YYYY-MM-DD': { kind, days, n, off } }`, one rule per day it changed (`ruleOn`, `setRule`, `cleanPlan` in
  `src/utils.js`). No plan means every day, so older data needs nothing. Free for everyone; a paused habit still counts towards the free three.
- **Counting** is in one place, `habitWeek()`: another day makes up for a missed one, pauses are never missed, "times a week" is only missed
  when too few days are left, and a habit changed during the week is judged kindly for that week. Earlier weeks keep their old rule.
- **Today, the + sheet, the day panel in Year and reminders** use `habitsFor()`. "3 times a week" leaves Today the day after the third.
- **Week:** days off are small dots that can still be ticked.
- **"Days in a row" is gone** from Today, Week and the one-habit year. Today says "Something logged on 5 of the last 7 days", and only when it's
  at least half. The year review still shows the longest run, as a look back.
- Coaches get each habit's rule with its ticks ("Run: 2 (3 times a week)").
- The marketing page's line about streaks was changed in the file, not published. Its screenshots still show the old wording.
- Tests: `tests/e2e/plan.js`, and new checks in the utils, merge and connected tests.
- Installed on the owner's iPhone on 2 January 2027, planner kept. The owner confirms changing and pausing a habit feels right. An evening reminder under the new rules hasn't been confirmed yet.

## App lock (2 January 2027)
Chosen by the owner, like a banking app: off at first, and when it's on Plumo always asks when it starts. Each person
chooses whether it also asks after time away: 3 minutes (to begin with), 5 minutes, or only when it starts.
- **Where:** Account → App lock → Lock Plumo. Free. Kept per phone in `plumo.lock.<uid>` (not synced, removed with the account).
- **How:** `expo-local-authentication` (Face ID, Touch ID, fingerprint, and the phone's own passcode if that fails). No Plumo PIN.
  Turning it on or off asks too. Signing in with a password doesn't ask a second time.
- **Covered** while Plumo isn't in front, so the app switcher shows no planner. Pages stay open underneath, so half-typed words are kept.
- **No passcode on the phone:** the switch says to set one. If the passcode is removed later, Plumo opens without asking.
- It hides the planner; it doesn't encrypt what's saved on the phone.
- Code: `src/lockRules.js` (when it asks again), `src/lock.js`, `LockCard` in `src/screens/Connected.js`. Tests: `tests/lock.test.mjs`, `tests/e2e/lock.js`.
- It's a native change: `npx expo prebuild --clean --platform ios` before building. Android is untested, including whether the
  cover shows in its app switcher.
- Tested in the iPhone simulator: wrong face, Cancel, right face, app switcher, 10 seconds and 3 minutes away, leaving with the
  question open, and the passcode page when Face ID isn't set up. Not installed on the owner's iPhone yet.

## Home screen widget (2 January 2027)
Chosen by the owner from a mockup. iPhone only, free, small and medium. The app lock above is installed on the owner's iPhone and confirmed working.
- **Shows** today's habits (the planned ones) and Don't forget, ready to tick. Small: three, open ones first. Medium: two columns.
  Tapping a name or its circle ticks it; anywhere else opens Plumo. Colours follow the palette. Journal, gratitude and goals never appear.
- **Ticks work while Plumo is closed.** They wait in the widget's storage and go into the planner the next time Plumo opens, on the day
  they were made. Until then Plumo doesn't know: the evening reminder may still come, and a one-off ticked today shows again tomorrow.
- **Names:** shown, but hidden while the app lock is on (only "2 left today"; the names then never leave Plumo). Account → Home screen
  widget → Show names overrides that. Kept per phone in `plumo.widget.<uid>`.
- **Days ahead:** 14 days are prepared, so it changes at midnight by itself. After that, or signed out, it says "Open Plumo to see today".
- **How:** `expo-widgets`. Code: `src/widgetPlan.js` (what it shows, reading ticks), `src/widget.js` (keeps it in step),
  `src/widget/PlumoToday.ios.js` (how it looks; iOS runs it outside the app, so it can't use anything else from the app), `WidgetCard` in
  `src/screens/Connected.js`. Tests: `tests/widget.test.mjs`. Headings use the iPhone's own serif, not Cormorant.
- **Building for a phone with a free Apple ID:** `PLUMO_TEST_TEAM=<team id> npx expo prebuild --clean --platform ios` now sets the `.test` app id,
  the widget's id and the team (see `app.config.js`), instead of editing the project by hand. Apple allows App Groups on free accounts.
  Xcode must be signed in to the Apple ID the first time, to create the widget's profile. Store builds need the same App Group on the paid account.
- Tested in the simulator: both sizes, light and dark, ticks with Plumo closed and in the background, unticking in Plumo, names hidden, signing out.
  Not tested: midnight passing for real, and a real iPhone. Android would be separate work (ticks can't be read back there yet).

### Quicker ticks on the widget (2 January 2027)
The widget is on the owner's iPhone and works; the owner found ticking a little slow. iOS redraws every prepared day on each tick,
and there are 15. `plugins/widget-near-days.js` now hands it only today and the next two days. The rest stays stored, and the widget
asks for the next days each midnight. In the simulator a redraw went from about 0.6 to 0.1-0.2 seconds (the 0.6 included a second size).
- It edits the widget file expo-widgets generates, so it must stay listed before `expo-widgets` in `app.json`.
  `tests/widget-near.test.mjs` fails if an update of expo-widgets changes that file. Needs a prebuild to take effect.
- The first tick after a while can still take a moment longer: that is iOS waking the widget, which Plumo can't change.
- Checked: a new day starting by itself (with moved dates), and ticks landing on the right day.
- The simulator can leave a ticked row pale until the next touch. Apple's Reminders widget did the same there, so it isn't Plumo.

### Data safety and everyday bugs (2 January 2027)
From the second full review. Six ways to lose planner data, and the bugs people would notice.

**Data**
- **Undo after restoring a file** is final, even if a backup check was waiting on a slow connection. `held` in `snapshot()` (`src/store.js`) is true
  while it can be undone; `sync.js` uploads nothing until then.
- **"Bring back my last backup" with no connection** shows "Can't reach your backup", not setup. If someone starts without it, the backup's plan still wins later.
- **Edit, Customise and a second setup** save only what was changed there (`merge3`), so another phone's changes made meanwhile stay.
- **"The one thing"** written on two phones keeps both texts ("Report; Walk").
- **Unlocking after another phone started a new backup** keeps everything from both (`join` in `sync.js`, `adoptPlan(..., true)`).
- **Planning a new year** keeps the old year's statement, visions and milestones with its review. They show under Goals → Look back at 2027.
- **Newer backups are left alone.** `DATA_VERSION` in `src/utils.js` is saved with each backup. **Raise it with every change to the stored shape.**
  A phone with an older Plumo then stops backing up and says to update. Now 2. Versions before this one don't check, and none of them is in a store.
- **Deleted accounts:** `supabase/account-deleted.sql` replaces `account-exists.sql`. Deletions are written down, and only those remove a planner from
  another phone. An account that is merely missing (an older database was restored) never does. **The owner still has to run it on the real
  project.** Until then no phone removes a planner by itself. This replaces what "Other phones are wiped automatically" says above.

**Everyday**
- **After a flight:** iPhone reminders ring at the clock time where the person is. This needs `plugins/reminders-local-time.js`: expo-notifications
  ties each reminder to the home time zone, and the plugin takes that line out during prebuild (the build stops if the library changes). Android corrects itself when Plumo is opened. Widget ticks carry
  the phone's own date, so they land on the right day.
- **Evening reminder:** set for 0:00 to 3:59 it belongs to the evening before. On days with no habits planned, any writing counts as filled in.
- **Notifications switched off in Settings** now show in the Reminders card (checked at start and on return).
  A phone that was never asked (say, a new iPhone filled from an iCloud backup) gets "Allow notifications" instead.
- **Monday and Tuesday:** the check-in asks "How was last week?" if that week has entries but no check-in. Otherwise "How is your week going?"
- **Free plan:** reached goals don't count (`openGoals`). A started example still counts, but can be swapped with "Choose my own goal instead".

Tests: `safety.js both` is new; `live.js`, `corners.js`, `review.js` and the unit tests cover the rest. Left from that review: the small things, the
store requirements (widget privacy file, iPad width, Health privacy link on Android, reporting a coach reply) and a slow phone clock around a file restore.
