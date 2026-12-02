import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Wraps app.json. The only dynamic value is the update runtime:
 * - Store/EAS builds use a fingerprint of the native project, so an OTA update
 *   only reaches binaries whose native code matches it. A native change makes a
 *   new fingerprint, which the deploy workflow turns into a new store build.
 * - Previews for Expo Go must target the SDK runtime Expo Go ships with, so
 *   `APP_VARIANT=expo-go eas update --branch preview` keeps `exposdk:58.0.0`.
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  runtimeVersion:
    process.env.APP_VARIANT === 'expo-go' ? { policy: 'sdkVersion' } : { policy: 'fingerprint' },
});
