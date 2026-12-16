// ─── Adult | Pediatric segmented switch ───────────────────────────────────────
// Shown at the top of Browse in Both mode, matching the switch on Home.

import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors } from '@/theme/colors';
import { text } from '@/theme/typography';
import { hapticLight } from '@/utils/haptics';
import { useBrowseAudience, setBrowseAudience, type BrowseAudience } from '../browseAudience';

const OPTIONS: { value: BrowseAudience; label: string }[] = [
  { value: 'adult', label: 'Adult' },
  { value: 'pediatric', label: 'Pediatric' },
];

export const BrowseAudienceSwitch: React.FC = () => {
  const audience = useBrowseAudience();
  return (
    <View style={styles.wrap}>
      {OPTIONS.map((o) => {
        const on = audience === o.value;
        return (
          <Pressable
            key={o.value}
            style={[styles.option, on && styles.optionOn]}
            onPress={() => { if (!on) { hapticLight(); setBrowseAudience(o.value); } }}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`Show ${o.label.toLowerCase()} articles`}
          >
            <Text maxFontSizeMultiplier={1.35} style={[styles.text, on && styles.textOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    backgroundColor: colors.border,
    borderRadius: 12,
    padding: 3,
    marginHorizontal: 20,
    marginTop: 4,
    marginBottom: 6,
  },
  option: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  optionOn: { backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  text: { ...text.bodySmall, color: colors.textMuted, fontFamily: 'Quicksand_600SemiBold' },
  textOn: { color: colors.text },
});
