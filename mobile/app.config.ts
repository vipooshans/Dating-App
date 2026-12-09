import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Extends app.json with build-time switches.
 *
 * LOVEMAP_ALLOW_HTTP=1 allows plain-HTTP (cleartext) traffic in release builds. Use it ONLY
 * for local test APKs that talk to a backend on your LAN (http://192.168.x.x:4000). Production
 * builds must leave it unset and use an HTTPS API URL.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const allowHttp = process.env.LOVEMAP_ALLOW_HTTP === '1';

  return {
    ...(config as ExpoConfig),
    plugins: [
      ...(config.plugins ?? []),
      ['expo-build-properties', { android: { usesCleartextTraffic: allowHttp } }],
    ],
  };
};
