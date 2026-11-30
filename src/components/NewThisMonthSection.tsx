// ─── "New this month" section ─────────────────────────────────────────────────
// Shows the latest monthly research drop (articles stamped with `addedMonth`
// by the monthly launch). Works for brand-new installs too, since it reads the
// article data rather than what this device has seen before.

import React, { useMemo } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@/theme/colors';
import { text } from '@/theme/typography';
import { type Article, EVIDENCE_LABELS, EVIDENCE_COLORS } from '@/data/articles';
import { monthKey } from '@/services/activityLog';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MAX_AGE_MONTHS = 1; // show this month's drop, or last month's until the next one lands

function monthsBetween(a: string, b: string): number {
  const [ay, am] = a.split('-').map(Number);
  const [by, bm] = b.split('-').map(Number);
  return (by - ay) * 12 + (bm - am);
}

export const NewThisMonthSection: React.FC<{ articles: Article[] }> = ({ articles }) => {
  const router = useRouter();

  const { items, heading } = useMemo(() => {
    const months = articles
      .map((a) => a.addedMonth)
      .filter((m): m is string => !!m && /^\d{4}-\d{2}$/.test(m))
      .sort();
    const latest = months[months.length - 1];
    const current = monthKey();
    if (!latest || monthsBetween(latest, current) > MAX_AGE_MONTHS || monthsBetween(latest, current) < 0) {
      return { items: [] as Article[], heading: '' };
    }
    const name = MONTH_NAMES[Number(latest.split('-')[1]) - 1];
    return {
      items: articles.filter((a) => a.addedMonth === latest),
      heading: latest === current ? 'New this month' : `New in ${name}`,
    };
  }, [articles]);

  if (items.length === 0) return null;

  return (
    <>
      <View style={styles.sectionLabel}>
        <Text allowFontScaling={false} style={styles.sectionLabelText}>✨ {heading}</Text>
        <Text allowFontScaling={false} style={styles.count}>
          {items.length} new article{items.length === 1 ? '' : 's'}
        </Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {items.map((a) => {
          const ev = EVIDENCE_COLORS[a.evidenceLevel];
          return (
            <Pressable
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
                <View style={styles.newPill}>
                  <Text allowFontScaling={false} style={styles.newPillText}>NEW</Text>
                </View>
              </View>
              <Text allowFontScaling={false} style={styles.title} numberOfLines={2}>{a.shortTitle}</Text>
              <Text allowFontScaling={false} style={styles.meta} numberOfLines={1}>
                {a.areas[0]} · {a.authorShort} {a.year}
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
  scroll: { gap: 10, paddingRight: 20 },
  card: {
    width: 210,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: 12,
  },
  badgeRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { ...text.badge },
  newPill: { borderRadius: 999, paddingHorizontal: 7, paddingVertical: 3, backgroundColor: colors.pastelYellow },
  newPillText: { ...text.badge, color: colors.pastelYellowDeep },
  title: { ...text.h4, color: colors.text, marginTop: 8 },
  meta: { ...text.caption, color: colors.textMuted, marginTop: 4 },
});
