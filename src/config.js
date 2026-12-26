// All the knobs for accounts, payments and the free plan live here.

const env = (k) => (process.env[k] || '').trim();

// Supabase (accounts). Leave empty to run sign-up in on-device preview mode.
export const SUPABASE_URL = env('EXPO_PUBLIC_SUPABASE_URL');
export const SUPABASE_ANON_KEY = env('EXPO_PUBLIC_SUPABASE_ANON_KEY');

// RevenueCat (subscriptions through the App Store / Google Play). Leave empty for preview mode.
export const REVENUECAT_IOS_KEY = env('EXPO_PUBLIC_REVENUECAT_IOS_KEY');
export const REVENUECAT_ANDROID_KEY = env('EXPO_PUBLIC_REVENUECAT_ANDROID_KEY');
export const ENTITLEMENT = 'premium';

// Your server (coach + account deletion). See server/coach-server.js.
export const SERVER_URL = env('EXPO_PUBLIC_SERVER_URL').replace(/\/$/, '');

// Shown when the store can't be asked for live prices (preview, or offline).
// The real prices are set in App Store Connect / Google Play Console.
export const PLANS = {
  monthly: { id: 'monthly', title: 'Monthly', price: '€3.99', per: 'month', note: 'Cancel any time' },
  yearly: { id: 'yearly', title: 'Yearly', price: '€29.99', per: 'year', note: '€2.50 a month · save 37%', trial: '7-day free trial' },
};

// The free plan. Change these numbers to change the limits.
export const FREE = { habits: 3, goals: 2 };

export const PREMIUM_FEATURES = [
  'Unlimited habits and goals',
  'Week insights from your check-ins',
  'Medals, energy and life-area charts',
  'Your year in weeks, and a full year in review',
  'AI coaches for goals, food & water and your week',
];

// Links the paywall must show (Apple requires Terms and Privacy). Replace with your real pages.
export const LINKS = {
  terms: env('EXPO_PUBLIC_TERMS_URL') || 'https://example.com/plumo/terms',
  privacy: env('EXPO_PUBLIC_PRIVACY_URL') || 'https://example.com/plumo/privacy',
  manageIOS: 'https://apps.apple.com/account/subscriptions',
  manageAndroid: 'https://play.google.com/store/account/subscriptions',
};
