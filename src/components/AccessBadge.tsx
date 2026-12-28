// ─── AccessBadge / AccessNote ────────────────────────────────────────────────
// Shows whether an article's full text needs an ASHA login or is paywalled.
// Articles with no `access` value have free full text and show nothing.

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@/theme/colors';
import { text } from '@/theme/typography';

export type ArticleAccess = 'asha' | 'paywalled';

const META: Record<ArticleAccess, { label: string; note: string; bg: string; fg: string }> = {
  asha: {
    label: 'Free with ASHA login',
    note: 'Free with your ASHA member login. Sign in on ASHAWire to read the full text.',
    bg: colors.pastelBlue,
    fg: colors.pastelBlueDeep,
  },
  paywalled: {
    label: 'Paywalled',
    note: "The full text isn't free. Your workplace or a university library may give you access.",
    bg: colors.pastelPeach,
    fg: colors.pastelPeachDeep,
  },
};

export const AccessBadge: React.FC<{ access?: ArticleAccess | null }> = ({ access }) => {
  const m = access ? META[access] : undefined;
  if (!m) return null;
  return (
    <View style={[styles.badge, { backgroundColor: m.bg }]}>
      <Text allowFontScaling={false} style={[styles.badgeText, { color: m.fg }]}>{m.label}</Text>
    </View>
  );
};

export const AccessNote: React.FC<{ access?: ArticleAccess | null }> = ({ access }) => {
  const m = access ? META[access] : undefined;
  if (!m) return null;
  return <Text maxFontSizeMultiplier={1.35} style={styles.note}>{m.note}</Text>;
};

const styles = StyleSheet.create({
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { ...text.badge },
  note: { ...text.caption, color: colors.textMuted, marginTop: 6 },
});
