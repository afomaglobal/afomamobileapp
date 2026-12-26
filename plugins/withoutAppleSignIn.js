const { withEntitlementsPlist } = require('expo/config-plugins');

/**
 * Expo adds Apple's sign-in permission to every iOS build once expo-apple-authentication is installed.
 * Takes it out again while the feature is off: a build fails when the App ID doesn't have that permission.
 */
module.exports = (config) =>
  withEntitlementsPlist(config, (result) => {
    delete result.modResults['com.apple.developer.applesignin'];
    return result;
  });
