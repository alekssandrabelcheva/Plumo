// Wraps app.json. A production build (EAS profile "production") stops if any public key is
// missing, so a store build can never ship in preview mode with free Premium.
const base = require('./app.json');

const REQUIRED = [
  'EXPO_PUBLIC_SUPABASE_URL',
  'EXPO_PUBLIC_SUPABASE_ANON_KEY',
  'EXPO_PUBLIC_REVENUECAT_IOS_KEY',
  'EXPO_PUBLIC_REVENUECAT_ANDROID_KEY',
  'EXPO_PUBLIC_SERVER_URL',
  'EXPO_PUBLIC_TERMS_URL',
  'EXPO_PUBLIC_PRIVACY_URL',
];

module.exports = () => {
  if (process.env.EAS_BUILD_PROFILE === 'production') {
    const missing = REQUIRED.filter((k) => !(process.env[k] || '').trim());
    if (missing.length) throw new Error(`Production build is missing: ${missing.join(', ')}. Set them in eas.json or EAS secrets.`);
    if (process.env.EXPO_PUBLIC_ALLOW_PREVIEW === '1') throw new Error('EXPO_PUBLIC_ALLOW_PREVIEW must not be set for production.');
  }
  return base.expo;
};
