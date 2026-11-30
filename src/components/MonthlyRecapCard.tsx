// ─── Monthly recap card ───────────────────────────────────────────────────────
// "Your November in EBP-SLP" — shown on Home during the first days of a month.

import React, { useCallback, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { colors } from '@/theme/colors';
import { text, fontFamily } from '@/theme/typography';
import { getRecapToShow, dismissRecap, type MonthlyRecap } from '@/services/monthlyRecap';

export const MonthlyRecapCard: React.FC = () => {
  const [recap, setRecap] = useState<MonthlyRecap | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getRecapToShow().then((r) => { if (active) setRecap(r); });
      return () => { active = false; };
    }, [])
  );

  if (!recap) return null;

  const stats = [
    { n: recap.plansSaved, label: recap.plansSaved === 1 ? 'session plan' : 'session plans', bg: colors.pastelLavender, fg: colors.pastelLavenderDeep },
    { n: recap.sessionsLogged, label: recap.sessionsLogged === 1 ? 'session logged' : 'sessions logged', bg: colors.pastelMint, fg: colors.pastelMintDeep },
    { n: recap.articlesRead, label: recap.articlesRead === 1 ? 'article read' : 'articles read', bg: colors.pastelBlue, fg: colors.pastelBlueDeep },
  ];

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text allowFontScaling={false} style={styles.label}>📊  YOUR {recap.monthName.toUpperCase()} IN EBP-SLP</Text>
        <Pressable
          hitSlop={12}
          accessibilityLabel="Dismiss monthly recap"
          onPress={() => { dismissRecap(recap.month); setRecap(null); }}
        >
          <Text allowFontScaling={false} style={styles.close}>✕</Text>
        </Pressable>
      </View>
      <View style={styles.statsRow}>
        {stats.map((s) => (
          <View key={s.label} style={[styles.stat, { backgroundColor: s.bg }]}>
            <Text allowFontScaling={false} style={[styles.statNum, { color: s.fg }]}>{s.n}</Text>
            <Text allowFontScaling={false} style={[styles.statLabel, { color: s.fg }]}>{s.label}</Text>
          </View>
        ))}
      </View>
      <Text allowFontScaling={false} style={styles.footer}>
        Evidence-based practice, one month at a time. 💜
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    marginTop: 14,
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: 16,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { ...text.label, color: colors.primaryDark },
  close: { fontFamily: fontFamily.bold, fontSize: 14, color: colors.textMuted },
  statsRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  stat: { flex: 1, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  statNum: { fontFamily: fontFamily.bold, fontSize: 26 },
  statLabel: { ...text.caption, textAlign: 'center', marginTop: 2 },
  footer: { ...text.bodySmall, color: colors.textMuted, marginTop: 12, textAlign: 'center' },
});
