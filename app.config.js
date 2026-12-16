// Wraps app.json. Only the pediatric BETA builds ("peds-preview" and
// "peds-testflight" EAS profiles, which set EXPO_PUBLIC_PEDS_BETA_APP=1) are
// changed: they get their own name and bundle ID so they install NEXT TO the
// App Store app instead of replacing it. Every other build, including the
// production launch build (which turns pediatrics on with
// EXPO_PUBLIC_ENABLE_PEDS=1), uses app.json's real app identity as-is.
module.exports = ({ config }) => {
  if (process.env.EXPO_PUBLIC_PEDS_BETA_APP !== '1') return config;
  return {
    ...config,
    name: 'EBP Peds',
    scheme: 'ebpslppeds',
    ios: {
      ...config.ios,
      bundleIdentifier: 'com.abbeyrowe.ebpslp.peds',
      // Separate App Group so the beta's widget never reads the App Store app's data.
      entitlements: { ...(config.ios?.entitlements ?? {}), 'com.apple.security.application-groups': ['group.com.abbeyrowe.ebpslp.peds'] },
    },
    extra: { ...config.extra, appGroup: 'group.com.abbeyrowe.ebpslp.peds' },
    android: config.android ? { ...config.android, package: 'com.abbeyrowe.ebpslp.peds' } : config.android,
  };
};
