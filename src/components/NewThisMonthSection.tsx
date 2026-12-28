// ─── "New this month" section ─────────────────────────────────────────────────
// Shows the latest monthly research drop (articles stamped with `addedMonth`
// by the monthly launch). Works for brand-new installs too, since it reads the
// article data rather than what this device has seen before.

import React, { useMemo } from 'react';
import { View, Text, Pressable, ScrollView, Alert, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@/theme/colors';
import { text } from '@/theme/typography';
import { type Article, EVIDENCE_LABELS, EVIDENCE_COLORS } from '@/data/articles';
import { getLatestDrop } from '@/data/latestDrop';
import { canBuildPlan } from '@/config/freePlans';
import { SavedIcon } from '@/components/icons/NavIcons';
import { toggleSavedArticle } from '@/store/savedArticlesStore';
import { hapticLight } from '@/utils/haptics';
import { useSavedIds } from '@/peds/useSavedIds';
import type { PedsArticle } from '@/peds/types';

type Item = { a: Article | PedsArticle; peds: boolean };

/**
 * Adult mode: adult drop only. Pediatric mode: pediatric drop only. Both mode:
 * everything, with a small Adult / Pediatric label on each card.
 */
export const NewThisMonthSection: React.FC<{
  articles: Article[];
  pedsArticles?: PedsArticle[];
  showAdult?: boolean;
  showPeds?: boolean;
}> = ({ articles, pedsArticles = [], showAdult = true, showPeds = false }) => {
  const router = useRouter();
  const savedIds = useSavedIds();
  const both = showAdult && showPeds;

  const { items, heading } = useMemo(() => {
    const adultDrop = showAdult ? getLatestDrop(articles) : null;
    // getLatestDrop only reads addedMonth, so it works for the pediatric list too.
    const pedsDrop = showPeds ? getLatestDrop(pedsArticles as unknown as Article[]) : null;
    const list: Item[] = [
      ...(adultDrop?.articles ?? []).map((a) => ({ a, peds: false })),
      ...((pedsDrop?.articles ?? []) as unknown as PedsArticle[]).map((a) => ({ a, peds: true })),
    ];
    return { items: list, heading: adultDrop?.heading ?? pedsDrop?.heading ?? '' };
  }, [articles, pedsArticles, showAdult, showPeds]);

  if (items.length === 0) return null;

  const open = ({ a, peds }: Item) =>
    router.push({ pathname: peds ? '/peds/article/[id]' : '/article/[id]', params: { id: a.id } });

  const generate = ({ a, peds }: Item) => {
    Alert.alert('⚡ Generate session plan', `Create an evidence-based plan from:\n"${a.shortTitle}"`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Generate',
        onPress: () => {
          if (!canBuildPlan()) { router.push('/paywall'); return; }
          router.push({ pathname: peds ? '/peds/builder' : '/session/builder', params: { articleId: a.id } });
        },
      },
    ]);
  };

  // "See all": the adult New research screen in Adult mode, pediatric Browse in Pediatric mode.
  const seeAll = !both
    ? () => router.push(showPeds ? '/peds/browse' : '/new-research')
    : null;

  return (
    <>
      <View style={styles.sectionLabel}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.35} style={styles.sectionLabelText}>✨ {heading}</Text>
        {seeAll ? (
          <Pressable accessibilityRole="button" hitSlop={8} onPress={seeAll}>
            <Text maxFontSizeMultiplier={1.35} style={styles.count}>See all {items.length} ›</Text>
          </Pressable>
        ) : (
          <Text maxFontSizeMultiplier={1.35} style={styles.countMuted}>{items.length} new</Text>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {items.map((item) => {
          const { a, peds } = item;
          const ev = EVIDENCE_COLORS[a.evidenceLevel];
          const saved = savedIds.has(a.id);
          return (
            <Pressable accessibilityRole="button" key={(peds ? 'p:' : 'a:') + a.id} style={styles.card} onPress={() => open(item)}>
              <View style={styles.badgeRow}>
                {/* Badges wrap onto a second line instead of running past the card's edge */}
                <View style={styles.badgeWrap}>
                  <View style={[styles.badge, { backgroundColor: ev.bg }]}>
                    <Text allowFontScaling={false} style={[styles.badgeText, { color: ev.text }]}>
                      {EVIDENCE_LABELS[a.evidenceLevel]}
                    </Text>
                  </View>
                  <View style={styles.newPill}>
                    <Text allowFontScaling={false} style={styles.newPillText}>NEW</Text>
                  </View>
                </View>
                {a.isTreatmentFocused !== false && (
                  <Pressable
                    onPress={(e) => { e.stopPropagation(); generate(item); }}
                    hitSlop={8}
                    style={styles.boltBtn}
                    accessibilityLabel="Generate session plan"
                    accessibilityRole="button"
                  >
                    <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.boltIcon}>⚡</Text>
                  </Pressable>
                )}
                <Pressable accessibilityState={{ selected: !!(saved) }}
                  onPress={(e) => { e.stopPropagation(); hapticLight(); toggleSavedArticle(a.id); }}
                  hitSlop={8}
                  style={[styles.saveBtn, saved && styles.saveBtnOn]}
                  accessibilityLabel={saved ? 'Remove from saved' : 'Save article'}
                  accessibilityRole="button"
                >
                  <SavedIcon color={saved ? colors.surface : colors.primaryDeep} size={12} filled={saved} />
                </Pressable>
              </View>
              <Text maxFontSizeMultiplier={1.35} style={styles.title}>{a.shortTitle}</Text>
              <Text maxFontSizeMultiplier={1.35} style={styles.meta}>
                {both ? (peds ? 'Pediatric · ' : 'Adult · ') : ''}{a.areas[0]} · {a.authorShort} {a.year}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </>
  );
};

const styles = StyleSheet.create({
  sectionLabel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 10,
  },
  sectionLabelText: { ...text.label, color: colors.textMuted },
  count: { ...text.caption, color: colors.primaryDark },
  countMuted: { ...text.caption, color: colors.textMuted },
  boltBtn: {
    width: 26, height: 26, borderRadius: 8, backgroundColor: '#FFF9C4',
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#F9C700',
  },
  boltIcon: { fontSize: 12 },
  saveBtn: { width: 26, height: 26, borderRadius: 8, backgroundColor: colors.primaryLighter, alignItems: 'center', justifyContent: 'center' },
  saveBtnOn: { backgroundColor: colors.primary },
  scroll: { gap: 10, paddingRight: 20 },
  card: {
    width: 230,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: 12,
  },
  badgeRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  badgeWrap: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6, minWidth: 0 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { ...text.badge },
  newPill: { borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3, backgroundColor: colors.pastelYellow },
  newPillText: { ...text.badge, color: colors.pastelYellowDeep },
  title: { ...text.h4, color: colors.text, marginTop: 8 },
  meta: { ...text.caption, color: colors.textMuted, marginTop: 4 },
});
