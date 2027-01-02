// Wraps app.json. A production build (EAS profile "production") stops if any public key is
// missing, so a store build can never ship in preview mode with free Premium.
const base = require('./app.json');

const REQUIRED = [
  'EXPO_PUBLIC_SUPABASE_URL',
  'EXPO_PUBLIC_SUPABASE_ANON_KEY',
  'EXPO_PUBLIC_SERVER_URL',
  'EXPO_PUBLIC_TERMS_URL',
  'EXPO_PUBLIC_PRIVACY_URL',
];

module.exports = () => {
  if (process.env.EAS_BUILD_PROFILE === 'production') {
    // Only the store being built for; both when it isn't known.
    const on = process.env.EAS_BUILD_PLATFORM;
    const store = [on !== 'android' && 'EXPO_PUBLIC_REVENUECAT_IOS_KEY', on !== 'ios' && 'EXPO_PUBLIC_REVENUECAT_ANDROID_KEY'].filter(Boolean);
    const val = (k) => (process.env[k] || '').trim();
    const missing = [...REQUIRED, ...store].filter((k) => !val(k));
    if (missing.length) throw new Error(`Production build is missing: ${missing.join(', ')}. Set them in eas.json or EAS secrets.`);
    const bad = REQUIRED.filter((k) => k.endsWith('_URL') && (!/^https:\/\//.test(val(k)) || /example\.com|localhost|127\.0\.0\.1/.test(val(k))));
    if (bad.length) throw new Error(`Production build needs real https addresses for: ${bad.join(', ')}.`);
    if (process.env.EXPO_PUBLIC_ALLOW_PREVIEW === '1') throw new Error('EXPO_PUBLIC_ALLOW_PREVIEW must not be set for production.');
  }
  // For trying the app on a phone with a free Apple ID: its own app id (and widget id), signed by that team.
  const team = process.env.PLUMO_TEST_TEAM;
  if (!team) return base.expo;
  return { ...base.expo, ios: { ...base.expo.ios, bundleIdentifier: `${base.expo.ios.bundleIdentifier}.test`, appleTeamId: team } };
};
