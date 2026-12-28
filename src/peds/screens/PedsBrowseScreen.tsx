// ─── Pediatric Browse ─────────────────────────────────────────────────────────
// Filter the pediatric library by Big Nine area, age range and keyword.
// Used both as a pushed screen (/peds/browse) and as the Browse tab when the
// practice mode is Pediatric (asTab).

import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, TextInput, Alert, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { colors } from '@/theme/colors';
import { text } from '@/theme/typography';
import { EVIDENCE_COLORS, EVIDENCE_LABELS } from '@/data/articles';
import { SearchIcon, SavedIcon } from '@/components/icons/NavIcons';
import { toggleSavedArticle } from '@/store/savedArticlesStore';
import { hapticLight } from '@/utils/haptics';
import { useSavedIds } from '../useSavedIds';
import { isPremium } from '@/config/premium';
import { canBuildPlan } from '@/config/freePlans';
import { BrowseAudienceSwitch } from '../components/AudienceSwitch';
import { usePedsArticles } from '../pedsArticles';
import { PEDS_AREAS, AGE_RANGES, LANGUAGE_DOMAINS, pedsAreaMeta } from '../options';
import type { AgeRangeId, LanguageDomain, PedsArea } from '../types';

export const PedsBrowseScreen: React.FC<{ asTab?: boolean; showAudienceSwitch?: boolean }> = ({ asTab = false, showAudienceSwitch = false }) => {
  const router = useRouter();
  const params = useLocalSearchParams<{ area?: string }>();
  const articles = usePedsArticles();
  const [area, setArea] = useState<PedsArea | null>((params.area as PedsArea) || null);
  const [age, setAge] = useState<AgeRangeId | null>(null);
  const [domain, setDomain] = useState<LanguageDomain | null>(null);
  const pickArea = (a: PedsArea | null) => { setArea(a); if (a !== 'Language') setDomain(null); };
  const [query, setQuery] = useState('');
  const savedIds = useSavedIds();

  const shown = useMemo(() => {
    const rank: Record<string, number> = { '1a': 0, '1b': 1, '2': 2, '3': 3 };
    const q = query.trim().toLowerCase();
    const matches = (a: (typeof articles)[number]) =>
      !q || [a.title, a.shortTitle, a.authors, a.summary, ...(a.tags ?? []), ...a.areas]
        .some((f) => (f ?? '').toLowerCase().includes(q));
    return articles
      .filter((a) => {
        // A language domain (e.g. Phonology) also pulls in studies filed under
        // other areas, such as phonological speech sound treatment.
        const areaOk = domain
          ? (a.languageDomains ?? []).includes(domain)
          : !area || a.areas.includes(area);
        return areaOk && (!age || a.ageRanges.includes(age)) && matches(a);
      })
      .sort((a, b) => (rank[a.evidenceLevel] ?? 4) - (rank[b.evidenceLevel] ?? 4) || b.year - a.year);
  }, [articles, area, domain, age, query]);

  // Lightning bolt — generate a session plan (treatment-focused articles only)
  const handleGenerate = (a: (typeof articles)[number]) => {
    Alert.alert(
      '⚡ Generate session plan',
      `Create an evidence-based plan from:\n"${a.shortTitle}"`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Generate',
          onPress: () => {
            if (!canBuildPlan()) { router.push('/paywall'); return; }
            router.push({ pathname: '/peds/builder', params: { articleId: a.id } });
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      {asTab ? (
        <View style={styles.tabHeader}>
          <View style={styles.tabTitleRow}>
            <Text maxFontSizeMultiplier={1.35} style={styles.tabTitle}>Browse</Text>
          </View>
          <Text maxFontSizeMultiplier={1.35} style={styles.meta}>
            Pediatric research · {shown.length} {shown.length === 1 ? 'article' : 'articles'}
          </Text>
        </View>
      ) : (
        <View style={styles.topBar}>
          <Pressable accessibilityRole="button" onPress={() => router.back()}>
            <Text maxFontSizeMultiplier={1.35} style={styles.back}>← Back</Text>
          </Pressable>
          <Text maxFontSizeMultiplier={1.35} style={styles.title}>Pediatric research</Text>
          <View style={{ width: 50 }} />
        </View>
      )}

      {showAudienceSwitch && <BrowseAudienceSwitch />}

      <View style={styles.searchBar}>
        <SearchIcon color={colors.textMuted} size={18} />
        <TextInput maxFontSizeMultiplier={1.35}
          style={styles.searchInput}
          placeholder="Search pediatric articles, authors, tags…"
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipScroll}>
        {[null, ...PEDS_AREAS.map((a) => a.area)].map((a) => (
          <Pressable accessibilityState={{ selected: !!(area === a) }} accessibilityRole="button" key={a ?? 'all'} style={[styles.chip, area === a && styles.chipOn]} onPress={() => pickArea(a)}>
            <Text maxFontSizeMultiplier={1.35} style={[styles.chipText, area === a && styles.chipTextOn]}>
              {a ? pedsAreaMeta(a).chip : 'All areas'}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {area === 'Language' && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipScroll}>
          {[null, ...LANGUAGE_DOMAINS].map((d) => {
            const id = d?.id ?? null;
            return (
              <Pressable accessibilityState={{ selected: !!(domain === id) }} accessibilityRole="button" key={id ?? 'all'} style={[styles.chip, styles.subChip, domain === id && styles.subChipOn]} onPress={() => setDomain(id)}>
                <Text maxFontSizeMultiplier={1.35} style={[styles.chipText, domain === id && styles.subChipTextOn]}>{d ? d.label : 'All language'}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipScroll}>
        {[null, ...AGE_RANGES].map((r) => {
          const id = r?.id ?? null;
          return (
            <Pressable accessibilityState={{ selected: !!(age === id) }} accessibilityRole="button" key={id ?? 'all'} style={[styles.chip, age === id && styles.chipOn]} onPress={() => setAge(id)}>
              <Text maxFontSizeMultiplier={1.35} style={[styles.chipText, age === id && styles.chipTextOn]}>{r ? r.short : 'All ages'}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.list}>
        {shown.length === 0 ? (
          <View style={styles.empty}>
            <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.emptyIcon}>🧸</Text>
            <Text maxFontSizeMultiplier={1.35} style={styles.emptyTitle}>
              {articles.length === 0 ? 'Pediatric library coming soon' : 'No articles match these filters'}
            </Text>
            <Text maxFontSizeMultiplier={1.35} style={styles.emptyBody}>
              {articles.length === 0
                ? 'Peer-reviewed pediatric and school-based research is being reviewed and added.'
                : 'Try another keyword, area, language domain or age range.'}
            </Text>
          </View>
        ) : (
          shown.map((a) => {
            const ev = EVIDENCE_COLORS[a.evidenceLevel];
            return (
              <Pressable accessibilityRole="button" key={a.id} style={styles.card} onPress={() => router.push({ pathname: '/peds/article/[id]', params: { id: a.id } })}>
                {/* Same layout and type sizes as the adult Browse card */}
                <View style={styles.cardTopRow}>
                  <View style={styles.badgeRow}>
                    <View style={[styles.badge, { backgroundColor: ev.bg }]}>
                      <Text allowFontScaling={false} style={[styles.badgeText, { color: ev.text }]}>{EVIDENCE_LABELS[a.evidenceLevel]}</Text>
                    </View>
                    {a.access === 'asha' && (
                      <View style={[styles.badge, { backgroundColor: colors.pastelBlue }]}>
                        <Text allowFontScaling={false} style={[styles.badgeText, { color: colors.pastelBlueDeep }]}>Free with ASHA login</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.cardActions}>
                    {a.isTreatmentFocused !== false && (
                      <Pressable
                        onPress={(e) => { e.stopPropagation(); handleGenerate(a); }}
                        hitSlop={8}
                        style={styles.boltBtn}
                        accessibilityLabel="Generate session plan"
                        accessibilityRole="button"
                      >
                        <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.boltIcon}>⚡</Text>
                      </Pressable>
                    )}
                    <Pressable
                      onPress={(e) => { e.stopPropagation(); hapticLight(); toggleSavedArticle(a.id); }}
                      hitSlop={8}
                      style={[styles.saveBtn, savedIds.has(a.id) && styles.saveBtnOn]}
                      accessibilityLabel={savedIds.has(a.id) ? 'Remove from saved' : 'Save article'}
                      accessibilityRole="button"
                    >
                      <SavedIcon color={savedIds.has(a.id) ? colors.surface : colors.primaryDeep} size={13} filled={savedIds.has(a.id)} />
                    </Pressable>
                  </View>
                </View>
                <Text maxFontSizeMultiplier={1.35} style={styles.cardTitle} numberOfLines={2}>{a.shortTitle}</Text>
                <Text maxFontSizeMultiplier={1.35} style={styles.cardMeta}>
                  {a.authorShort} · {a.journal.split(',')[0]} · {a.year}
                </Text>
                <Text maxFontSizeMultiplier={1.35} style={styles.cardAges}>
                  Ages {a.ageRanges.map((r) => AGE_RANGES.find((x) => x.id === r)?.short ?? r).join(' · ')} · {a.areas.map((x) => pedsAreaMeta(x).chip).join(', ')}
                </Text>
                <Text maxFontSizeMultiplier={1.35} style={styles.cardSummary} numberOfLines={3}>{a.summary}</Text>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10 },
  back: { ...text.body, color: colors.primary, fontFamily: 'Quicksand_600SemiBold' },
  title: { ...text.h3, color: colors.text },
  tabHeader: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 4, gap: 2 },
  tabTitle: { ...text.h2, color: colors.text },
  tabTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  patientBtn: {
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999,
    backgroundColor: colors.primaryLighter, borderWidth: 1.5, borderColor: colors.primary,
  },
  patientBtnText: { ...text.caption, color: colors.primaryDeep, fontFamily: 'Quicksand_700Bold' },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginTop: 6, marginBottom: 2,
    backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 10,
  },
  searchInput: { flex: 1, ...text.body, color: colors.text, paddingVertical: 2 },
  chips: { paddingHorizontal: 20, gap: 8, paddingVertical: 6 },
  chipScroll: { flexGrow: 0, flexShrink: 0 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, flexShrink: 0, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...text.bodySmall, color: colors.textMuted, fontFamily: 'Quicksand_600SemiBold' },
  chipTextOn: { color: colors.surface },
  subChip: { backgroundColor: colors.primaryLighter, borderColor: colors.primaryLighter },
  subChipOn: { backgroundColor: colors.surface, borderColor: colors.primary },
  subChipTextOn: { color: colors.primaryDeep, fontFamily: 'Quicksand_700Bold' },
  list: { padding: 20 },
  card: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 16, marginBottom: 10 },
  cardTopRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 },
  badgeRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { ...text.badge },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 8, flexShrink: 0 },
  cardMeta: { ...text.caption, color: colors.textMuted, marginBottom: 4 },
  cardAges: { ...text.caption, color: colors.textMuted, marginBottom: 8 },
  cardSummary: { ...text.bodySmall, color: colors.text, lineHeight: 18 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  boltBtn: {
    width: 28, height: 28, borderRadius: 8, backgroundColor: '#FFF9C4',
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#F9C700',
  },
  boltIcon: { fontSize: 13 },
  ashaTag: { alignSelf: 'flex-start', backgroundColor: colors.pastelBlue, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  ashaTagText: { ...text.badge, color: colors.pastelBlueDeep },
  saveBtn: { width: 28, height: 28, borderRadius: 8, backgroundColor: colors.primaryLighter, alignItems: 'center', justifyContent: 'center' },
  saveBtnOn: { backgroundColor: colors.primary },
  ev: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  evText: { ...text.badge },
  cardTitle: { ...text.h3, color: colors.text, marginBottom: 4, lineHeight: 22 },
  meta: { ...text.caption, color: colors.textMuted },
  empty: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 24, gap: 8 },
  emptyIcon: { fontSize: 40 },
  emptyTitle: { ...text.h3, color: colors.text, textAlign: 'center' },
  emptyBody: { ...text.body, color: colors.textMuted, textAlign: 'center', lineHeight: 20 },
});
