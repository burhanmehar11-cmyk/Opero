// Lets Opero see whether WhatsApp, WhatsApp Business and Telegram are installed (Android 11+
// package visibility), so the Send screen only lists apps the phone has. Specific packages
// only — never QUERY_ALL_PACKAGES.
const { withAndroidManifest } = require('expo/config-plugins');

const PACKAGES = ['com.whatsapp', 'com.whatsapp.w4b', 'org.telegram.messenger'];

module.exports = function withShareTargets(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest.queries = manifest.queries?.length ? manifest.queries : [{}];
    const queries = manifest.queries[0];
    queries.package = queries.package ?? [];
    for (const name of PACKAGES) {
      if (!queries.package.some((p) => p.$?.['android:name'] === name)) queries.package.push({ $: { 'android:name': name } });
    }
    return cfg;
  });
};
