/**
 * Registers the Google Sign-In iOS URL scheme from EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID at prebuild.
 * Adapted from oq-agile-athletes. Used instead of the library's own config plugin, which
 * without options expects Firebase GoogleService files that Blinger does not use.
 * The client ID is public (it ships in every Google Sign-In app); it is not a secret.
 */
const { createRunOncePlugin, IOSConfig, withInfoPlist } = require('expo/config-plugins');

function withGoogleSignInIosScheme(config) {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  if (!iosClientId?.endsWith('.apps.googleusercontent.com')) {
    console.warn(
      '[with-google-sign-in-ios-scheme] EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID is not set; the Google Sign-In iOS URL scheme was not added.',
    );
    return config;
  }

  const iosUrlScheme = `com.googleusercontent.apps.${iosClientId.replace('.apps.googleusercontent.com', '')}`;

  return withInfoPlist(config, (cfg) => {
    if (!IOSConfig.Scheme.hasScheme(iosUrlScheme, cfg.modResults)) {
      cfg.modResults = IOSConfig.Scheme.appendScheme(iosUrlScheme, cfg.modResults);
    }
    return cfg;
  });
}

module.exports = createRunOncePlugin(withGoogleSignInIosScheme, 'with-google-sign-in-ios-scheme');
