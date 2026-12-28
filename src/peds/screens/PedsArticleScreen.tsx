// ─── Pediatric Article detail ─────────────────────────────────────────────────

import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors } from '@/theme/colors';
import { text } from '@/theme/typography';
import { EVIDENCE_COLORS, EVIDENCE_LABELS } from '@/data/articles';
import { usePlanAllowance } from '@/config/freePlans';
import { SavedIcon } from '@/components/icons/NavIcons';
import { toggleSavedArticle } from '@/store/savedArticlesStore';
import { GroupPickerSheet } from '@/components/GroupPickerSheet';
import { ArticleActions } from '@/components/ArticleActions';
import { markNotifPromptEarned } from '@/services/notifPrompt';
import { hapticLight } from '@/utils/haptics';
import { useSavedIds } from '../useSavedIds';
import { AGE_RANGES, pedsAreaMeta } from '../options';
import type { PedsArticle } from '../types';

const Panel: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <View style={styles.panel}>
    <Text maxFontSizeMultiplier={1.35} style={styles.panelTitle}>{title}</Text>
    {children}
  </View>
);

export const PedsArticleScreen: React.FC<{ article: PedsArticle }> = ({ article }) => {
  const router = useRouter();
  const { canBuild: premium } = usePlanAllowance();
  const saved = useSavedIds().has(article.id);
  const [groupSheet, setGroupSheet] = useState(false);
  const ev = EVIDENCE_COLORS[article.evidenceLevel];
  const link = article.url || (article.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${article.pmid}/` : null);
  const stats = Object.entries(article.sessionStats ?? {}).filter(([, v]) => !!v) as [string, string][];
  const statLabel: Record<string, string> = { frequency: 'Frequency', sessionLength: 'Session length', dose: 'Dose', bestFit: 'Best fit' };

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" onPress={() => router.back()}>
          <Text maxFontSizeMultiplier={1.35} style={styles.back}>← Back</Text>
        </Pressable>
        <Pressable accessibilityState={{ selected: !!(saved) }}
          onPress={async () => {
            hapticLight();
            const nowSaved = await toggleSavedArticle(article.id);
            if (nowSaved) { setGroupSheet(true); markNotifPromptEarned(); } // optional: offer a group right away
          }}
          hitSlop={8}
          style={[styles.saveBtn, saved && styles.saveBtnOn]}
          accessibilityLabel={saved ? 'Remove from saved' : 'Save article'}
          accessibilityRole="button"
        >
          <SavedIcon color={saved ? colors.surface : colors.primaryDeep} size={15} filled={saved} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.ev, { backgroundColor: ev.bg }]}>
          <Text maxFontSizeMultiplier={1.35} style={[styles.evText, { color: ev.text }]}>{EVIDENCE_LABELS[article.evidenceLevel]}</Text>
        </View>
        <Text maxFontSizeMultiplier={1.35} style={styles.title}>{article.title}</Text>
        <Text maxFontSizeMultiplier={1.35} style={styles.meta}>{article.authors}</Text>
        <Text maxFontSizeMultiplier={1.35} style={styles.meta}>{article.journal} · {article.year}</Text>

        <View style={styles.tagRow}>
          {article.areas.map((a) => {
            const m = pedsAreaMeta(a);
            return (
              <View key={a} style={[styles.tag, { backgroundColor: m.bg }]}>
                <Text maxFontSizeMultiplier={1.35} style={[styles.tagText, { color: m.fg }]}>{m.emoji} {m.label}</Text>
              </View>
            );
          })}
          {article.ageRanges.map((r) => (
            <View key={r} style={styles.tag}>
              <Text maxFontSizeMultiplier={1.35} style={styles.tagText}>{AGE_RANGES.find((x) => x.id === r)?.label ?? r}</Text>
            </View>
          ))}
        </View>

        <Text maxFontSizeMultiplier={1.35} style={styles.summary}>{article.summary}</Text>

        {link && (
          <Pressable accessibilityRole="button" style={styles.linkBtn} onPress={() => Linking.openURL(link)}>
            <Text maxFontSizeMultiplier={1.35} style={styles.linkText}>🔗  See full article</Text>
          </Pressable>
        )}
        <ArticleActions article={article} />
        {article.access === 'asha' && (
          <Text maxFontSizeMultiplier={1.35} style={styles.ashaNote}>
            Free with your ASHA member login. Sign in on ASHAWire to read the full text.
          </Text>
        )}

        <Panel title="What the research found">
          {article.researchFindings.map((f, i) => (
            <Text maxFontSizeMultiplier={1.35} key={i} style={styles.bullet}>•  {f}</Text>
          ))}
        </Panel>

        <Panel title="Clinical application">
          <Text maxFontSizeMultiplier={1.35} style={styles.body}>{article.clinicalApplication}</Text>
        </Panel>

        {stats.length > 0 && (
          <Panel title="Dosage in the study">
            {stats.map(([k, v]) => (
              <Text maxFontSizeMultiplier={1.35} key={k} style={styles.bullet}><Text style={{ fontFamily: 'Quicksand_700Bold' }}>{statLabel[k] ?? k}: </Text>{v}</Text>
            ))}
          </Panel>
        )}

        {article.bestFitCriteria.length > 0 && (
          <Panel title="Best fit for">
            {article.bestFitCriteria.map((c, i) => (
              <Text maxFontSizeMultiplier={1.35} key={i} style={styles.bullet}>•  {c}</Text>
            ))}
          </Panel>
        )}

        {article.isTreatmentFocused !== false ? (
          <Pressable accessibilityRole="button"
            style={styles.cta}
            onPress={() =>
              premium
                ? router.push({ pathname: '/peds/builder', params: { articleId: article.id } })
                : router.push('/paywall')
            }
          >
            <Text maxFontSizeMultiplier={1.35} style={styles.ctaText}>⚡  Generate session plan from this article</Text>
          </Pressable>
        ) : (
          <Text maxFontSizeMultiplier={1.35} style={styles.noCta}>
            This article is a framework, review or assessment guide. Session plans are available for treatment-focused articles.
          </Text>
        )}
        <View style={{ height: 40 }} />
      </ScrollView>
      <GroupPickerSheet visible={groupSheet} articleIds={[article.id]} title="Saved! Add to a group?" onClose={() => setGroupSheet(false)} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: { paddingHorizontal: 20, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  saveBtn: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.primaryLighter, alignItems: 'center', justifyContent: 'center' },
  saveBtnOn: { backgroundColor: colors.primary },
  back: { ...text.body, color: colors.primary, fontFamily: 'Quicksand_600SemiBold' },
  scroll: { paddingHorizontal: 20, gap: 12 },
  ev: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  evText: { ...text.badge },
  title: { ...text.h2, color: colors.text },
  meta: { ...text.bodySmall, color: colors.textMuted },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.primaryLighter },
  tagText: { ...text.caption, color: colors.primaryDeep, fontFamily: 'Quicksand_600SemiBold' },
  summary: { ...text.body, color: colors.text, lineHeight: 21 },
  ashaNote: { ...text.caption, color: colors.textMuted, marginTop: 6 },
  linkBtn: { alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5, borderColor: colors.primary },
  linkText: { ...text.bodySmall, color: colors.primaryDark, fontFamily: 'Quicksand_600SemiBold' },
  panel: { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1.5, borderColor: colors.border, padding: 14, gap: 6 },
  panelTitle: { ...text.label, color: colors.text, marginBottom: 4 },
  bullet: { ...text.body, color: colors.text, lineHeight: 20 },
  body: { ...text.body, color: colors.text, lineHeight: 21 },
  cta: { backgroundColor: colors.primaryDark, borderRadius: 16, paddingVertical: 18, alignItems: 'center', marginTop: 8 },
  ctaText: { ...text.h4, color: colors.surface },
  noCta: { ...text.bodySmall, color: colors.textMuted, textAlign: 'center', marginTop: 8 },
});
