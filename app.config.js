/**
 * Two app variants from one codebase (app.json is the base config):
 *
 *   APP_VARIANT=test   → "AFOMATest", bundle/package com.afomamarketplace.afomamobile.test
 *   (unset)            → "AFOMA",     bundle/package com.afomamarketplace.afomamobile (live)
 *
 * Different identifiers let both apps be installed side by side. The EAS build profiles in
 * eas.json set APP_VARIANT (development + preview = test, production = live).
 *
 * The URL scheme stays "afoma" for both: checkout redirects (PayPal/Korapay) are hard-coded
 * to afoma://. Avoid relying on deep links when both apps are installed on one device.
 */
const IS_TEST = process.env.APP_VARIANT === 'test';

const LIVE_ID = 'com.afomamarketplace.afomamobile';
const TEST_ID = `${LIVE_ID}.test`;

/** The test app opens shared links from the staging site (its storefront), not the live one. */
const TEST_LINK_HOST = 'staging.afomamarketplace.com';
const linkFilters = (host) => [
  {
    action: 'VIEW',
    autoVerify: true,
    data: [
      { scheme: 'https', host, pathPrefix: '/product/' },
      { scheme: 'https', host, pathPrefix: '/shop/' },
      { scheme: 'https', host, pathPrefix: '/s/' },
    ],
    category: ['BROWSABLE', 'DEFAULT'],
  },
];

/** Google sign-in on iOS returns to the app through this URL scheme. Off without the iOS client ID. */
const googlePlugins = () => {
  const id = (process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || '').trim().replace(/\.apps\.googleusercontent\.com$/, '');
  return id
    ? [['@react-native-google-signin/google-signin', { iosUrlScheme: `com.googleusercontent.apps.${id}` }]]
    : [];
};

/** "Continue with Apple" (iPhone) adds Apple's permission to the app, which the App ID must have too. */
const applePlugins = () => [
  process.env.EXPO_PUBLIC_APPLE_SIGN_IN === 'true' ? 'expo-apple-authentication' : './plugins/withoutAppleSignIn.js',
];

module.exports = ({ config: base }) => {
  const config = { ...base, plugins: [...(base.plugins ?? []), ...googlePlugins(), ...applePlugins()] };
  if (!IS_TEST) {
    return config;
  }

  return {
    ...config,
    name: 'AFOMATest',
    ios: {
      ...config.ios,
      bundleIdentifier: TEST_ID,
      associatedDomains: [`applinks:${TEST_LINK_HOST}`, `webcredentials:${TEST_LINK_HOST}`],
    },
    android: {
      ...config.android,
      package: TEST_ID,
      intentFilters: linkFilters(TEST_LINK_HOST),
      // google-services.json must contain an Android client for TEST_ID (add the app in
      // Firebase, then re-download the file — one file covers both packages).
      googleServicesFile: process.env.GOOGLE_SERVICES_JSON || config.android?.googleServicesFile,
    },
  };
};
