# Plumo

Plumo is a personal 2027 life-planner app for iPhone and Android, built with Expo (React Native, SDK 58).
Your planner data stays on your phone. The AI coaches are optional.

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

## How it works

- **Welcome setup**: new accounts pick a word for the year, habits, goals and daily targets (or skip).
- **Edit page** (the + at the top): add, rename and remove habits and goals, set daily targets, rename life areas,
  or run the welcome setup again.
- **Plan year**: stored in the data as `year`. New accounts plan the current year, or next year if they sign up in December.
- **Year in review**: from 1 December a pop-up invites people to review the year (numbers, then private reflection
  questions stored with the journal and never sent to the coaches). Afterwards "Plan next year" reruns the setup for
  the new year, keeping habits and offering unfinished goals with their progress. Also reachable any time from Goals.
  To try it, change your device date to December of the plan year.

## Preview mode

With no keys in `.env`, Plumo runs in **preview mode**: sign-up saves the account on the device only,
and "subscribing" just unlocks Premium on that device, with no charge. Both screens say so.
Never ship a store build in preview mode.

## Free and Premium

Set in `src/config.js`:
- Free: Today, journal, word of the year and vision, a simple week view, `FREE.habits` (3) habits and `FREE.goals` (2) goals.
- Premium (€3.99/month or €29.99/year, 7-day trial on yearly): unlimited habits and goals, week insights,
  medals, energy and life-area charts, the 2027 weeks grid, AI coaches.

## Go live: accounts (Supabase)

1. Create a project at supabase.com. Under Authentication → Providers, keep Email on.
2. Put the project URL and **anon** key in `.env` as `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
3. Give the server `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (secret: server only). It needs these
   to delete accounts, which Apple requires for any app with sign-up.
4. Set your real Terms and Privacy Policy links: `EXPO_PUBLIC_TERMS_URL`, `EXPO_PUBLIC_PRIVACY_URL`.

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

1. Get an API key from the Anthropic Console.
2. Start the coach server (Node 18+, nothing to install):
   ```bash
   cd server
   ANTHROPIC_API_KEY=sk-ant-... node coach-server.js
   ```
   On Windows PowerShell: `$env:ANTHROPIC_API_KEY="sk-ant-..."; node coach-server.js`
3. Copy `.env.example` to `.env` and set your computer's LAN IP address (not `localhost`), for example:
   `EXPO_PUBLIC_SERVER_URL=http://192.168.1.20:8787`
4. Restart Expo with `npx expo start -c`.

Server settings (environment variables): `PORT` (default 8787), `COACH_MODEL` (default `claude-sonnet-5-5`),
`COACH_LIMIT_PER_HOUR` (default 40), plus the Supabase and RevenueCat secrets above.
Without the Supabase values the server is open to anyone: fine on your own network, never on the internet. The API key stays on the server and is never put in the app.
Only a summary of the planner is sent to it; journal and gratitude text never are.

## Install it as a real app (optional)

When you want it on your home screen without Expo Go, use EAS Build:
```bash
npm install -g eas-cli
eas build --platform ios       # needs an Apple Developer account
eas build --platform android   # produces an installable APK/AAB
```
Change the bundle id `com.yourname.plumo` in `app.json` first.

## Code map

- `App.js`: fonts, providers, header and tabs
- `src/config.js`: prices, free-plan limits, keys and links
- `src/auth.js`, `src/billing.js`: sign-up (Supabase) and subscriptions (RevenueCat), each with a preview mode
- `src/store.js`: planner data per account in AsyncStorage (`plumo.data.<user id>`), saved 400 ms after a change
- `src/utils.js`: dates (always local, never `toISOString()`), defaults, `migrate()` / `norm()`, stats, medals
- `src/components.js`: shared UI
- `src/screens/`: one file per screen (tabs, Welcome, Edit, Review, Auth, Paywall, Account)
- `src/coach.js` + `server/coach-server.js`: AI coaches and account deletion
- `marketing/`: the marketing page (index.html and screenshots)
