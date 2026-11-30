// ─── Pediatric feature flag ───────────────────────────────────────────────────
// EVERYTHING pediatric is switched off unless the app is built with
// EXPO_PUBLIC_ENABLE_PEDS=1 (the "peds-preview" EAS profile sets it).
// The normal App Store build never sets it, so even if this folder were ever
// merged by accident, no user would see any pediatric content.
export const PEDS_ENABLED: boolean = process.env.EXPO_PUBLIC_ENABLE_PEDS === '1';
