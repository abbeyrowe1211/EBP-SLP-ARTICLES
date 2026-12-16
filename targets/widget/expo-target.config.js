// Home Screen + Lock Screen widget showing the 1-minute research fact.
// The app writes upcoming facts into the shared App Group; the widget only
// displays them (it never picks or rewrites a fact itself).
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'widget',
  name: 'ResearchFactWidget',
  displayName: '1-Minute Research',
  bundleIdentifier: '.widget',
  deploymentTarget: '17.0',
  icon: '../../assets/icon.png',
  frameworks: ['SwiftUI', 'WidgetKit'],
  colors: {
    $accent: '#7C3AED',
    $widgetBackground: '#F5EEFF',
    brandDeep: '#5B21B6',
    textMain: '#1E1B4B',
    textMuted: '#6B7280',
  },
  entitlements: {
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
