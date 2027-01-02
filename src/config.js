// All the knobs for accounts, payments and the free plan live here.

import { Platform } from 'react-native';

// Each key must be written out in full as process.env.EXPO_PUBLIC_X: Expo swaps in the value
// at build time by looking for that exact text. process.env[name] is always empty in a store build.
const clean = (v) => (v || '').trim();

// Preview mode (accounts on the device, free "Premium") is only for development and the
// web preview. A phone build without keys shows a "not set up" screen instead of quietly
// giving away Premium. EXPO_PUBLIC_ALLOW_PREVIEW=1 overrides this for test builds.
export const PREVIEW_ALLOWED =
  (typeof __DEV__ !== 'undefined' && __DEV__) || Platform.OS === 'web' || clean(process.env.EXPO_PUBLIC_ALLOW_PREVIEW) === '1';

// Supabase (accounts). Leave empty to run sign-up in on-device preview mode.
export const SUPABASE_URL = clean(process.env.EXPO_PUBLIC_SUPABASE_URL);
export const SUPABASE_ANON_KEY = clean(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

// RevenueCat (subscriptions through the App Store / Google Play). Leave empty for preview mode.
export const REVENUECAT_IOS_KEY = clean(process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY);
export const REVENUECAT_ANDROID_KEY = clean(process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY);
export const ENTITLEMENT = 'premium';

// Your server for the coaches. See server/coach-server.js.
export const SERVER_URL = clean(process.env.EXPO_PUBLIC_SERVER_URL).replace(/\/$/, '');

// Shown when the store can't be asked for live prices (preview, or offline).
// The real prices are set in App Store Connect / Google Play Console.
export const PLANS = {
  monthly: { id: 'monthly', title: 'Monthly', price: '€3.99', per: 'month', note: 'Cancel any time' },
  yearly: { id: 'yearly', title: 'Yearly', price: '€29.99', per: 'year', note: '€2.50 a month · save 37%', trial: '7-day free trial' },
};

// The free plan. Change these numbers to change the limits.
export const FREE = { habits: 3, goals: 1 };
// "3 habits", "1 goal": the free-plan limits in words.
export const freeWord = (kind) => `${FREE[kind]} ${FREE[kind] === 1 ? kind.slice(0, -1) : kind}`;
// Edit page line: "1 of 3 on the free plan.", or, above the limit (kept from before), "2 goals · the free plan has room for 1."
export const freeCount = (n, kind) => (n > FREE[kind] ? `${n} ${kind} · the free plan has room for ${FREE[kind]}.` : `${n} of ${FREE[kind]} on the free plan.`);

export const PREMIUM_FEATURES = [
  'AI coaches for your goals, food & water and your week',
  'Unlimited habits and goals',
  'Week insights from your weekly check-ins',
  'Medals and charts for energy and life areas',
  'Your whole year in colour, day by day, and a full year in review',
];

// Links the paywall must show (Apple requires Terms and Privacy). Replace with your real pages.
export const LINKS = {
  terms: clean(process.env.EXPO_PUBLIC_TERMS_URL) || 'https://example.com/plumo/terms',
  privacy: clean(process.env.EXPO_PUBLIC_PRIVACY_URL) || 'https://example.com/plumo/privacy',
  manageIOS: 'https://apps.apple.com/account/subscriptions',
  manageAndroid: 'https://play.google.com/store/account/subscriptions',
};
