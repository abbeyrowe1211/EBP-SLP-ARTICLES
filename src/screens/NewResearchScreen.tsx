// ─── New research screen ──────────────────────────────────────────────────────
// Every article from the latest monthly drop on one page, with title, evidence
// level, area and a one-line summary, filterable by area. Opened from the
// "See all" link on Home and directly from new-research notifications, so
// clinicians land on the new articles instead of hunting through Browse.

import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors } from '@/theme/colors';
import { text, fontFamily } from '@/theme/typography';
import { EVIDENCE_LABELS, EVIDENCE_COLORS } from '@/data/articles';
import { useArticles } from '@/context/ArticlesContext';
import { getLatestDrop } from '@/data/latestDrop';

function firstSentence(s: string): string {
  const m = s.match(/^.*?[.!?](?=\s|$)/);
  return (m ? m[0] : s).trim();
}

export const NewResearchScreen = () => {
  const router = useRouter();
  const { articles } = useArticles();
  const drop = useMemo(() => getLatestDrop(articles), [articles]);
  const [area, setArea] = useState<string | null>(null);

  const areas = useMemo(() => {
    if (!drop) return [] as string[];
    const counts = new Map<string, number>();
    drop.articles.forEach((a) => a.areas.forEach((ar) => counts.set(ar, (counts.get(ar) ?? 0) + 1)));
    return [...counts.entries()].sort((x, y) => y[1] - x[1]).map(([a]) => a);
  }, [drop]);

  const shown = drop ? drop.articles.filter((a) => !area || a.areas.includes(area as any)) : [];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" style={styles.backBtn} onPress={() => router.back()} hitSlop={10}>
          <Text maxFontSizeMultiplier={1.35} style={styles.backText}>‹ Back</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text maxFontSizeMultiplier={1.35} style={styles.eyebrow}>✨ MONTHLY RESEARCH DROP</Text>
        <Text maxFontSizeMultiplier={1.35} style={styles.title}>{drop ? drop.heading : 'New research'}</Text>

        {!drop ? (
          <View style={styles.empty}>
            <Text maxFontSizeMultiplier={1.35} style={styles.emptyText}>
              New articles land on the 1st of every month. Check back soon!
            </Text>
            <Pressable accessibilityRole="button" style={styles.browseBtn} onPress={() => router.push('/(tabs)/browse')}>
              <Text maxFontSizeMultiplier={1.35} style={styles.browseText}>Browse the library</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text maxFontSizeMultiplier={1.35} style={styles.sub}>
              {drop.articles.length} new peer-reviewed article{drop.articles.length === 1 ? '' : 's'}, graded by evidence level. Tap any one to read it.
            </Text>

            {areas.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {[null, ...areas].map((a) => {
                  const on = area === a;
                  return (
                    <Pressable accessibilityState={{ selected: !!(on) }} accessibilityRole="button" key={a ?? 'all'} onPress={() => setArea(a)} style={[styles.chip, on && styles.chipOn]}>
                      <Text maxFontSizeMultiplier={1.35} style={[styles.chipText, on && styles.chipTextOn]}>
                        {a ?? `All (${drop.articles.length})`}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            {shown.map((a) => {
              const ev = EVIDENCE_COLORS[a.evidenceLevel];
              return (
                <Pressable accessibilityRole="button"
                  key={a.id}
                  style={styles.card}
                  onPress={() => router.push({ pathname: '/article/[id]', params: { id: a.id } })}
                >
                  <View style={styles.badgeRow}>
                    <View style={[styles.badge, { backgroundColor: ev.bg }]}>
                      <Text allowFontScaling={false} style={[styles.badgeText, { color: ev.text }]}>
                        {EVIDENCE_LABELS[a.evidenceLevel]}
                      </Text>
                    </View>
                    <Text maxFontSizeMultiplier={1.35} style={styles.area}>{a.areas.join(' · ')}</Text>
                  </View>
                  <Text maxFontSizeMultiplier={1.35} style={styles.cardTitle}>{a.shortTitle}</Text>
                  <Text maxFontSizeMultiplier={1.35} style={styles.meta}>{a.authorShort} · {a.journal} · {a.year}</Text>
                  <Text maxFontSizeMultiplier={1.35} style={styles.summary} numberOfLines={3}>{firstSentence(a.summary)}</Text>
                  <Text maxFontSizeMultiplier={1.35} style={styles.read}>Read article →</Text>
                </Pressable>
              );
            })}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 4 },
  backBtn: { alignSelf: 'flex-start', paddingVertical: 6 },
  backText: { fontFamily: fontFamily.semibold, fontSize: 16, color: colors.primaryDark },
  scroll: { paddingHorizontal: 20, paddingBottom: 40 },
  eyebrow: { ...text.label, color: colors.primaryDark, marginTop: 6 },
  title: { ...text.h1, color: colors.text, marginTop: 6 },
  sub: { ...text.body, color: colors.textMuted, marginTop: 6, lineHeight: 20 },
  chips: { gap: 8, paddingVertical: 14 },
  chip: {
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipOn: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  chipText: { ...text.bodySmall, color: colors.textMuted },
  chipTextOn: { color: colors.primaryDeep },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 12,
  },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { ...text.badge },
  area: { ...text.caption, color: colors.textMuted, flexShrink: 1 },
  cardTitle: { ...text.h3, color: colors.text, marginTop: 8 },
  meta: { ...text.caption, color: colors.textMuted, marginTop: 3 },
  summary: { ...text.bodySmall, color: colors.text, marginTop: 8, lineHeight: 18 },
  read: { fontFamily: fontFamily.semibold, fontSize: 13, color: colors.primaryDark, marginTop: 10 },
  empty: { marginTop: 24, alignItems: 'flex-start' },
  emptyText: { ...text.body, color: colors.textMuted, lineHeight: 20 },
  browseBtn: {
    marginTop: 16,
    backgroundColor: colors.primaryDark,
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  browseText: { fontFamily: fontFamily.bold, fontSize: 14, color: '#fff' },
});
