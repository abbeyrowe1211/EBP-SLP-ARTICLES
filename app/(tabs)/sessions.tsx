import React, { useMemo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors } from '@/theme/colors';
import { text } from '@/theme/typography';
import { useArticles } from '@/context/ArticlesContext';
import { isPremium } from '@/config/premium';
import { canBuildPlan } from '@/config/freePlans';

// Sessions tab — shows a prompt to pick an article and build a session.
// Hidden from tab bar (href: null in _layout) — reached via router.push.
export default function Sessions() {
  const router = useRouter();
  // Pull from the live (remote-synced) article list so this stays current as
  // new articles are pushed — previously read the static bundled list, which
  // meant "recent articles" was frozen to whatever shipped in the last build.
  const { articles } = useArticles();
  const recentArticles = useMemo(
    () => [...articles].sort((a, b) => b.year - a.year).slice(0, 3),
    [articles]
  );

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <View style={styles.header}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.35} style={styles.screenTitle}>Sessions</Text>
      </View>

      <View style={styles.content}>
        <Text accessibilityElementsHidden importantForAccessibility="no" maxFontSizeMultiplier={1.35} style={styles.bolt}>⚡</Text>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.35} style={styles.heading}>Build a session plan</Text>
        <Text maxFontSizeMultiplier={1.35} style={styles.subheading}>
          Open any article in Browse and tap{'\n'}"Generate session plan" to get started.
        </Text>

        <View style={styles.divider} />

        <Text maxFontSizeMultiplier={1.35} style={styles.quickLabel}>QUICK START — RECENT ARTICLES</Text>

        {recentArticles.map((article) => (
          <Pressable accessibilityRole="button"
            key={article.id}
            style={styles.quickCard}
            onPress={() => {
              if (!canBuildPlan()) { router.push('/paywall'); return; }
              router.push({
                pathname: '/session/builder',
                params: { articleId: article.id },
              });
            }}
          >
            <View style={styles.quickCardInner}>
              <Text maxFontSizeMultiplier={1.35} style={styles.quickCardTitle} numberOfLines={2}>
                {article.shortTitle}
              </Text>
              <Text maxFontSizeMultiplier={1.35} style={styles.quickCardMeta}>
                {article.authorShort} · {article.year}
              </Text>
            </View>
            <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.quickCardArrow}>→</Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  screenTitle: { ...text.h2, color: colors.text },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  bolt: { fontSize: 48, marginBottom: 12 },
  heading: { ...text.h2, color: colors.text, marginBottom: 8 },
  subheading: {
    ...text.body,
    color: colors.textMuted,
    lineHeight: 22,
    marginBottom: 24,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginBottom: 20,
  },
  quickLabel: { ...text.label, color: colors.textMuted, marginBottom: 12 },
  quickCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  quickCardInner: { flex: 1 },
  quickCardTitle: { ...text.h4, color: colors.text, marginBottom: 3 },
  quickCardMeta: { ...text.caption, color: colors.textMuted },
  quickCardArrow: { ...text.h3, color: colors.primary, marginLeft: 8 },
});
