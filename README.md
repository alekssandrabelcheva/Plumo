# Plumo

Plumo is a personal 2027 life-planner app for iPhone and Android, built with Expo (React Native, SDK 58).
Your planner lives on your phone, with a backup and sync that is encrypted on the phone before upload (free on every plan). The AI coaches are optional.

## Run it on your phone

1. Install **Node.js 20 or newer** on your computer, and the **Expo Go** app on your phone.
2. In this folder, run:
   ```bash
   npm install
   npx expo start
   ```
3. Scan the QR code: on iPhone use the Camera app, on Android use Expo Go. Your phone and
   computer need to be on the same Wi-Fi network. If they can't connect, try `npx expo start --tunnel`.

> Expo Go must support SDK 58. If it says the project is incompatible, update Expo Go from the App Store or Play Store.

> **Apple Health and Health Connect don't work in Expo Go**: reading health data needs Plumo's own app build
> (a development build). Everything else, reminders included, works in Expo Go. To try Health on your phone:
> ```bash
> npm install -g eas-cli
> eas build --profile development --platform ios      # or android; needs an Apple Developer account for iPhone
> npx expo start --dev-client
> ```
> Install the build it gives you, then open it instead of Expo Go. On iPhone, the HealthKit capability must be
> enabled for the bundle id in your Apple Developer account (EAS does this for you when it manages signing).

## Try it on your iPhone without a paid Apple Developer account

**Option A: Expo Go (no Mac needed).** Follow "Run it on your phone" above. Everything works except Apple Health.

**Option B: your own build with a free Apple ID (needs a Mac with Xcode).** This includes Apple Health. The app
stops opening after 7 days; run step 4 again to renew it.
1. Install Xcode from the Mac App Store, open it once, and sign in with your Apple ID (Xcode → Settings → Accounts).
2. In `app.json`, change `com.quietyear.plumo` to a test id for now, e.g. `com.quietyear.plumo.test`, so the real id
   isn't tied to a free Apple ID. Don't commit that change.
3. On the iPhone: Settings → Privacy & Security → Developer Mode → on (the phone restarts). Connect it with a cable.
4. In this folder:
   ```bash
   npm install
   EXPO_PUBLIC_ALLOW_PREVIEW=1 npx expo run:ios --device --configuration Release
   ```
   If Xcode asks for a signing team, open `ios/Plumo.xcworkspace`, pick the Plumo target → Signing & Capabilities →
   Team → your "(Personal Team)", then run the command again.
5. On the iPhone: Settings → General → VPN & Device Management → your Apple ID → Trust.

Without keys in `src/config.js` the app runs in preview mode: sign-up, Premium and backup are simulated on the
phone, and the coaches need the coach server. Remote push isn't used (reminders are local), so a free Apple ID works.

## How it works

- **Welcome setup**: new accounts pick a word for the year, habits, goals and daily targets (or skip).
- **Tabs at the bottom** with a **+** in the middle: jot down a thought (to today's journal), something you're
  grateful for, tick a habit or add a glass of water from any tab.
- **Reminders** (Account): a morning and an evening notification, scheduled on the phone. The evening one stays quiet
  when today is already filled in.
- **Apple Health / Health Connect** (Account): steps, water, exercise, sleep and mindful minutes fill in the daily
  targets. Read-only. A Health number fills in when it's higher than what's there. Coaches only see these numbers if
  the person allows it.
- **When a habit is planned** (Edit, under each habit): every day, some days, or a number of times a week, and a pause.
  Saved as `plan` on the habit: its rules by the day each began, so earlier weeks keep the rule they had.
- **Edit page** (Edit at the top): add, rename and remove habits and goals, set daily targets, rename life areas,
  or run the welcome setup again.
- **Plan year**: stored in the data as `year`. New accounts plan the current year, or next year if they sign up in December.
- **Year in review**: from 15 December a pop-up invites people to review the year (numbers, then private reflection
  questions stored with the journal and never sent to the coaches). Afterwards "Plan next year" reruns the setup for
  the new year, keeping habits and offering unfinished goals with their progress. Also reachable any time from Goals.
  To try it, change your device date to 15 December of the plan year, or later.

## Preview mode

With no keys in `.env`, Plumo runs in **preview mode**: sign-up saves the account on the device only,
and "subscribing" just unlocks Premium on that device, with no charge. Both screens say so.
Never ship a store build in preview mode.

## Free and Premium

Set in `src/config.js`:
- Free: Today, journal, word of the year and vision, a simple week view, `FREE.habits` (3) habits and `FREE.goals` (1) goal.
- Premium (€3.99/month or €29.99/year, 7-day trial on yearly): unlimited habits and goals, week insights,
  medals, energy and life-area charts, the 2027 weeks grid, AI coaches.

## Go live: accounts (Supabase)

1. Create a project at supabase.com. Under Authentication → Providers, keep Email and "Confirm email" on. Under
   Authentication → Emails, paste `supabase/email-templates/confirm-signup.html` and `reset-password.html`: the app
   asks for a code, so the emails must contain `{{ .Token }}`. On the Free plan the templates can only be
   changed after you set up your own email sender (custom SMTP), and Supabase's own sender only writes to your
   team's addresses, 2 emails an hour.
2. Put the project URL and **publishable** key (`sb_publishable_…`, the newer anon key) in `.env` as `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
3. Give the coach server `SUPABASE_URL` and `SUPABASE_ANON_KEY` (checks sign-in tokens). It needs no Supabase secret key.
4. Set your real Terms and Privacy Policy links: `EXPO_PUBLIC_TERMS_URL`, `EXPO_PUBLIC_PRIVACY_URL`.
   Drafts to complete and have checked are in `docs/legal/`.
5. Backup and sync: in the Supabase SQL editor, run `supabase/backups.sql` once. It creates the `backups`
   table (one encrypted row per account, row-level security, deleted with the account).
6. Account deletion: in Supabase, Edge Functions → Deploy a new function → Via Editor. Name it `delete-account`, paste
   `supabase/functions/delete-account/index.ts`, leave "Verify JWT" on and deploy. Supabase supplies the keys. Once
   Then run `supabase/account-deleted.sql` in the SQL editor, so other phones can tell the account is gone. Once
   RevenueCat is set up, add `REVENUECAT_SECRET_KEY` under Edge Function Secrets to erase purchase records too.

## Go live: subscriptions (App Store, Google Play, RevenueCat)

Subscriptions must go through Apple's and Google's in-app purchase systems.
1. In App Store Connect and Google Play Console, create two auto-renewing subscriptions in one group,
   e.g. `plumo_premium_monthly` (€3.99) and `plumo_premium_yearly` (€29.99, 7-day free trial as an introductory offer).
2. In RevenueCat, add both apps, create an entitlement called `premium`, attach both products, and make a
   default offering with a Monthly and an Annual package.
3. Put the public app keys in `.env`: `EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`.
4. Give the server `REVENUECAT_SECRET_KEY` so only Premium members can use the coaches.
5. Real purchases need a development or store build (`eas build --profile development`); Expo Go can't complete them.

## Turn on the AI coaches (optional)

Try them on your computer first:

1. Create an API key at platform.openai.com. In the project's limits, set a monthly spend limit and turn on the hard limit.
2. Start the coach server (Node 18+, nothing to install). `ALLOW_OPEN=1` is for local testing only: it starts without
   the sign-in and Premium checks, listening on 127.0.0.1:
   ```bash
   cd server
   ALLOW_OPEN=1 HOST=0.0.0.0 OPENAI_API_KEY=sk-... node coach-server.js   # HOST=0.0.0.0 so your phone on the LAN can reach it
   ```
   On Windows PowerShell: `$env:ALLOW_OPEN="1"; $env:HOST="0.0.0.0"; $env:OPENAI_API_KEY="sk-..."; node coach-server.js`
3. In `.env`, set your computer's LAN IP address (not `localhost`), for example:
   `EXPO_PUBLIC_SERVER_URL=http://192.168.1.20:8787`
4. Restart Expo with `npx expo start -c`.

Host it for real (needs RevenueCat first, because it refuses to start without the Premium check):

1. At a host that runs Node 18+ or Docker (for example Railway), make a service from this GitHub repository with
   `server` as its root directory, in an EU region. It uses `server/Dockerfile`, or the start command `npm start`.
2. Add the settings `OPENAI_API_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` (the publishable key) and
   `REVENUECAT_SECRET_KEY`. It won't start until all four are there, and it says which one is missing.
3. Set `CLIENT_IP_HEADER` to the header in which the host puts the visitor's address (`x-real-ip` on Railway).
   Without it, everyone shares one hourly limit.
4. Set the health check path to `/health`. It must answer `{"ok":true}` at the public https address.
5. Put that address in `EXPO_PUBLIC_SERVER_URL` and build the app again.

Only the coaches need this server: account deletion is a Supabase function.

Other settings: `PORT` (default 8787; most hosts set it), `HOST` (default 0.0.0.0, or 127.0.0.1 with `ALLOW_OPEN=1`),
`COACH_MODEL` (default `gpt-6.2-sol`; must accept low reasoning effort), `COACH_LIMIT_PER_HOUR` (per user, default 40), `COACH_LIMIT_PER_DAY` (per user, default 100),
`COACH_TOTAL_PER_DAY` (everyone together, default 5000; also set a spending limit at OpenAI),
`IP_LIMIT_PER_HOUR` (per IP, checked before sign-in, default 120), `TRUST_PROXY=1` (only behind your own reverse proxy:
uses the last `X-Forwarded-For` entry), `ALLOWED_ORIGINS` (comma-separated origins for browser CORS; leave empty for the
phone app), `REVENUECAT_ENTITLEMENT` (default `premium`). The limits are kept in memory, so run a single copy.
Never run `ALLOW_OPEN=1` on the internet. The API key stays on the server and is never put in the app.
Errors come back as `{ error, message }` with a stable `error` code: `bad_request`, `signed_out`, `not_premium`,
`too_large`, `rate_limited`, `daily_limit`, `coach_unavailable`, `coach_declined`, `premium_check_unavailable`,
`signin_check_unavailable`. `GET /health` returns `{"ok":true}`.
OpenAI is asked not to store conversations, and gets a scrambled id per person instead of a name or email.
Only a summary of the planner is sent to it; journal and gratitude text never are.

## Install it as a real app (optional)

When you want it on your home screen without Expo Go, use EAS Build:
```bash
npm install -g eas-cli
eas build --platform ios       # needs an Apple Developer account
eas build --platform android   # produces an installable APK/AAB
```
The app id is `com.quietyear.plumo` on both stores (set in `app.json`). It can't change once a build is uploaded.

## Code map

- `App.js`: fonts, providers, header, bottom tab bar and the + sheet
- `src/reminders.js`, `src/reminderPlan.js`: morning and evening reminders (expo-notifications)
- `src/lock.js`, `src/lockRules.js`: app lock with Face ID, fingerprint or the phone’s passcode (expo-local-authentication)
- `src/widget.js`, `src/widgetPlan.js`, `src/widget/PlumoToday.ios.js`: iPhone home screen widget (expo-widgets)
- `plugins/widget-near-days.js`: makes ticks on the widget quick (runs during prebuild)
- `plugins/reminders-local-time.js`: lets iPhone reminders follow the time zone after a flight (runs during prebuild)
- `src/health.js`, `src/healthMath.js`: Apple Health (@kingstinct/react-native-healthkit) and Health Connect (react-native-health-connect)
- `src/screens/QuickAdd.js`, `src/screens/Connected.js`: the + sheet; Reminders and Health cards on Account
- `src/config.js`: prices, free-plan limits, keys and links
- `src/auth.js`, `src/billing.js`: sign-up (Supabase) and subscriptions (RevenueCat), each with a preview mode
- `src/vault.js`, `src/sync.js`, `src/merge.js`, `src/backupFile.js`, `src/screens/Backup.js`: encrypted backup and sync, backup file
- `src/store.js`: planner data per account in AsyncStorage (`plumo.data.<user id>`), saved 400 ms after a change
- `src/utils.js`: dates (always local, never `toISOString()`), defaults, `migrate()` / `norm()`, stats, medals
- `src/components.js`: shared UI
- `src/screens/`: one file per screen (tabs, Welcome, Edit, Review, Auth, Paywall, Account)
- `src/coach.js` + `server/coach-server.js`: AI coaches
- `marketing/`: the marketing page (index.html and screenshots)
