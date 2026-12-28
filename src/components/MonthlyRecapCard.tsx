// ─── Monthly recap popup ──────────────────────────────────────────────────────
// "Your November in EBP-SLP" — opened from the 📊 chip next to the streak on Home.

import React from 'react';
import { View, Text, Pressable, Modal, StyleSheet } from 'react-native';
import { colors } from '@/theme/colors';
import { text, fontFamily } from '@/theme/typography';
import type { MonthlyRecap } from '@/services/monthlyRecap';

interface Props {
  recap: MonthlyRecap | null;
  visible: boolean;
  onClose: () => void;
}

export const MonthlyRecapModal: React.FC<Props> = ({ recap, visible, onClose }) => {
  if (!recap) return null;

  const stats = [
    { emoji: '📝', n: recap.plansSaved, label: recap.plansSaved === 1 ? 'session plan' : 'session plans', bg: colors.pastelLavender, fg: colors.pastelLavenderDeep },
    { emoji: '✅', n: recap.sessionsLogged, label: recap.sessionsLogged === 1 ? 'session logged' : 'sessions logged', bg: colors.pastelMint, fg: colors.pastelMintDeep },
    { emoji: '📚', n: recap.articlesRead, label: recap.articlesRead === 1 ? 'article read' : 'articles read', bg: colors.pastelBlue, fg: colors.pastelBlueDeep },
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityRole="button" style={styles.backdrop} onPress={onClose} accessibilityLabel="Close monthly recap">
        <Pressable accessibilityRole="button" style={styles.card} onPress={() => {}}>
          <View style={styles.headerRow}>
            <Text maxFontSizeMultiplier={1.35} style={styles.label}>📊  YOUR {recap.monthName.toUpperCase()} IN EBP-SLP</Text>
            <Pressable accessibilityRole="button" hitSlop={12} accessibilityLabel="Close monthly recap" onPress={onClose}>
              <Text accessibilityElementsHidden importantForAccessibility="no" maxFontSizeMultiplier={1.35} style={styles.close}>✕</Text>
            </Pressable>
          </View>
          <View style={styles.statsRow}>
            {stats.map((s) => (
              <View key={s.label} style={[styles.stat, { backgroundColor: s.bg }]}>
                <Text allowFontScaling={false} style={styles.statEmoji}>{s.emoji}</Text>
                <Text maxFontSizeMultiplier={1.35} style={[styles.statNum, { color: s.fg }]}>{s.n}</Text>
                <Text maxFontSizeMultiplier={1.35} style={[styles.statLabel, { color: s.fg }]}>{s.label}</Text>
              </View>
            ))}
          </View>
          <Text maxFontSizeMultiplier={1.35} style={styles.footer}>
            Evidence-based practice, one month at a time. 💜
          </Text>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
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
  statEmoji: { fontSize: 18 },
  statNum: { fontFamily: fontFamily.bold, fontSize: 26, marginTop: 2 },
  statLabel: { ...text.caption, textAlign: 'center', marginTop: 2 },
  footer: { ...text.bodySmall, color: colors.textMuted, marginTop: 12, textAlign: 'center' },
});
