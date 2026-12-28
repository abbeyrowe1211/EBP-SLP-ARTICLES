// ─── Practice mode picker (Profile) ───────────────────────────────────────────

import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors } from '@/theme/colors';
import { text } from '@/theme/typography';
import { PEDS_ENABLED } from '../flags';
import { usePracticeMode, setPracticeMode } from '../practiceMode';
import type { PracticeMode } from '../types';

const OPTIONS: { mode: PracticeMode; label: string; sub: string }[] = [
  { mode: 'adult', label: 'Adult', sub: 'Adult research and session plans' },
  { mode: 'pediatric', label: 'Pediatric', sub: 'Birth–21, including school-based' },
  { mode: 'both', label: 'Both', sub: 'See adult and pediatric side by side' },
];

export const PracticeModePicker: React.FC = () => {
  const mode = usePracticeMode();
  if (!PEDS_ENABLED) return null;
  return (
    <View style={styles.wrap}>
      <Text maxFontSizeMultiplier={1.35} style={styles.label}>Who do you work with?</Text>
      <View style={styles.row}>
        {OPTIONS.map((o) => {
          const on = o.mode === mode;
          return (
            <Pressable accessibilityState={{ selected: !!(on) }} accessibilityRole="button" key={o.mode} style={[styles.opt, on && styles.optOn]} onPress={() => setPracticeMode(o.mode)}>
              <Text maxFontSizeMultiplier={1.35} style={[styles.optLabel, on && styles.optLabelOn]}>{o.label}</Text>
              <Text maxFontSizeMultiplier={1.35} style={[styles.optSub, on && styles.optSubOn]}>{o.sub}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text maxFontSizeMultiplier={1.35} style={styles.note}>
        {mode === 'adult' ? 'Home shows adult areas and research.'
          : mode === 'pediatric' ? 'Home shows pediatric areas and research.'
          : 'Home shows pediatric and adult areas — scroll for both.'}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { marginBottom: 16 },
  label: { ...text.label, color: colors.text, marginBottom: 10 },
  row: { flexDirection: 'row', gap: 8 },
  opt: { flex: 1, padding: 10, borderRadius: 14, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface, gap: 2 },
  optOn: { borderColor: colors.primary, backgroundColor: colors.primaryLighter },
  optLabel: { ...text.h4, color: colors.text },
  optLabelOn: { color: colors.primaryDeep },
  optSub: { ...text.caption, color: colors.textMuted },
  optSubOn: { color: colors.primaryDeep },
  note: { ...text.caption, color: colors.textMuted, marginTop: 8 },
});
