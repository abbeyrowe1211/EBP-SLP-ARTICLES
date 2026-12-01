// Wraps app.json. Only the internal pediatric test build ("peds-preview" EAS
// profile, which sets EXPO_PUBLIC_ENABLE_PEDS=1) is changed: it gets its own
// name and bundle ID so it installs NEXT TO the App Store app instead of
// replacing it. Every other build uses app.json exactly as-is.
module.exports = ({ config }) => {
  if (process.env.EXPO_PUBLIC_ENABLE_PEDS !== '1') return config;
  return {
    ...config,
    name: 'EBP Peds',
    scheme: 'ebpslppeds',
    ios: { ...config.ios, bundleIdentifier: 'com.abbeyrowe.ebpslp.peds' },
    android: config.android ? { ...config.android, package: 'com.abbeyrowe.ebpslp.peds' } : config.android,
  };
};
