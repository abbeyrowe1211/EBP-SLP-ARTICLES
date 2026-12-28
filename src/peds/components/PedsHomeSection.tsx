// ─── Pediatric section on Home ────────────────────────────────────────────────
// The ASHA Big Nine as area cards. Renders nothing unless PEDS_ENABLED and the
// clinician's practice mode includes pediatrics.

import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@/theme/colors';
import { text } from '@/theme/typography';
import { AreaCard } from '@/components/AreaCard';
import { PEDS_ENABLED } from '../flags';
import { usePracticeMode, showsPeds } from '../practiceMode';
import { usePedsArticles } from '../pedsArticles';
import { PEDS_AREAS, type PedsAreaMeta } from '../options';

interface Props {
  /** Inside the shared "Browse by area" section (Both mode): grid only, no header. */
  embedded?: boolean;
}

export const PedsHomeSection: React.FC<Props> = ({ embedded = false }) => {
  const router = useRouter();
  const mode = usePracticeMode();
  const articles = usePedsArticles();
  if (!PEDS_ENABLED || !showsPeds(mode)) return null;

  const count = (m: PedsAreaMeta) => articles.filter((a) => a.areas.includes(m.area)).length;
  const go = (m?: PedsAreaMeta) => router.push({ pathname: '/peds/browse', params: m ? { area: m.area } : {} });

  const rows: PedsAreaMeta[][] = [];
  for (let i = 0; i < PEDS_AREAS.length; i += 2) rows.push(PEDS_AREAS.slice(i, i + 2));

  return (
    <View style={{ marginBottom: 8 }}>
      {!embedded && (
      <View style={styles.header}>
        <Text maxFontSizeMultiplier={1.35} style={styles.headerText}>Browse by area</Text>
        <Pressable accessibilityRole="button" onPress={() => go()}>
          <Text maxFontSizeMultiplier={1.35} style={styles.link}>See all</Text>
        </Pressable>
      </View>
      )}
      <View style={{ gap: 10 }}>
        {rows.map((row) => (
          <View key={row[0].area} style={{ flexDirection: 'row' }}>
            {row.map((m, i) => (
              <React.Fragment key={m.area}>
                {i > 0 && <View style={{ width: 10 }} />}
                <AreaCard
                  title={m.label}
                  subtitle={`${count(m)} articles`}
                  iconBg={m.bg}
                  iconColor={m.fg}
                  Icon={m.Icon}
                  onPress={() => go(m)}
                />
              </React.Fragment>
            ))}
            {row.length === 1 && (
              <>
                <View style={{ width: 10 }} />
                <View style={{ flex: 1 }} />
              </>
            )}
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, marginBottom: 12 },
  headerText: { ...text.label, color: colors.text },
  link: { ...text.bodySmall, color: colors.primary, fontFamily: 'Quicksand_600SemiBold' },
});
