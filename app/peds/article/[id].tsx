import React from 'react';
import { Text } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PEDS_ENABLED } from '@/peds/flags';
import { getPedsArticleById } from '@/peds/pedsArticles';
import { PedsArticleScreen } from '@/peds/screens/PedsArticleScreen';
import { colors } from '@/theme/colors';

export default function PedsArticleRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!PEDS_ENABLED) return <Redirect href="/(tabs)" />;
  const article = getPedsArticleById(id);
  if (!article) {
    return (
      <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <Text maxFontSizeMultiplier={1.35} style={{ color: colors.textMuted }}>Article not found.</Text>
      </SafeAreaView>
    );
  }
  return <PedsArticleScreen article={article} />;
}
