// Shown in the session builders to non-subscribers: how many free plans are left.
import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { usePlanAllowance, FREE_PLAN_LIMIT } from '@/config/freePlans';
import { colors } from '@/theme/colors';

export function FreePlanBanner() {
  const router = useRouter();
  const { premium, remaining } = usePlanAllowance();
  if (premium) return null;
  const label = remaining === FREE_PLAN_LIMIT
    ? `Try it free: you have ${FREE_PLAN_LIMIT} free session plans.`
    : remaining === 1
      ? 'This is your last free session plan.'
      : "You've used your free session plans.";
  return (
    <View style={styles.banner}>
      <Text maxFontSizeMultiplier={1.35} style={styles.text}>⚡ {label}</Text>
      <Pressable onPress={() => router.push('/paywall')} hitSlop={8} accessibilityRole="button">
        <Text maxFontSizeMultiplier={1.35} style={styles.link}>Go Pro</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 4,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.primaryLighter,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  text: { flex: 1, fontFamily: 'Quicksand_600SemiBold', fontSize: 13, color: colors.primaryDeep },
  link: { fontFamily: 'Quicksand_700Bold', fontSize: 13, color: colors.primaryDark },
});
