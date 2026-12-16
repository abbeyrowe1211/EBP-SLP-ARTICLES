// ─── Home Screen widget sync ─────────────────────────────────────────────────
// Writes the next two weeks of 1-minute research facts into the shared App
// Group so the iOS widget can show today's fact (the same pick the Home card
// and the notification use) and roll over at midnight on its own.

import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { getFactsForDays, type FactArticle } from '@/services/researchFact';
import type { PracticeMode } from '@/peds/types';

const DAYS = 14;

export async function syncWidgetFacts(mode: PracticeMode, adult: FactArticle[], peds: FactArticle[]): Promise<void> {
  if (Platform.OS !== 'ios') return;
  const appGroup = (Constants.expoConfig?.extra as any)?.appGroup as string | undefined;
  if (!appGroup) return;
  try {
    // Loaded lazily: the native module only exists in builds that include the widget.
    const { ExtensionStorage } = require('@bacons/apple-targets');
    const facts = await getFactsForDays(new Date(), DAYS, mode, adult, peds);
    const storage = new ExtensionStorage(appGroup);
    storage.set('researchFacts', JSON.stringify(facts.map((f) => ({
      date: f.date, articleId: f.articleId, peds: f.peds,
      shortTitle: f.shortTitle, authorShort: f.authorShort, year: Number(f.year) || 0, fact: f.fact,
    }))));
    storage.set('scheme', String(Constants.expoConfig?.scheme ?? 'ebpslp'));
    ExtensionStorage.reloadWidget('ResearchFactWidget');
  } catch {
    // No widget support in this build (Expo Go / web) — nothing to do.
  }
}
