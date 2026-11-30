# Pediatric EBP-SLP (prep — NOT released)

Everything pediatric lives in this folder and is OFF unless the app is built with
`EXPO_PUBLIC_ENABLE_PEDS=1`:

    eas build --profile peds-preview --platform ios

`peds-preview` is an internal (ad hoc) build — it installs on registered test
devices only and cannot be submitted to the App Store.

- `flags.ts` — the on/off switch
- `types.ts` — PedsArea (ASHA Big Nine), age ranges, PedsArticle
- `options.ts` — age ranges, settings, service delivery, cue types, goals by area + age
- `pedsArticles.ts` — pediatric library (bundled `data/articles-peds.json`, live `peds/articles-peds.json` on GitHub main; the adult app never reads it)
- `practiceMode.ts` — Adult / Pediatric / Both
- `pedsSessionPlan.ts` — pediatric session-plan prompt
- `screens/`, `components/` — Browse, Article, Session Builder, Home section, mode picker

Touch points in adult code (all inert when the flag is off): HomeScreen
(PedsHomeSection, hides adult grid in Pediatric-only mode), ProfileScreen
(PracticeModePicker), data/articles.ts (extra id lookup), services/claude.ts
(helpers exported).
