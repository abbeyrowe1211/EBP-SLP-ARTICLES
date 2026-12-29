import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '@/theme/colors';
import { text } from '@/theme/typography';
import { PEDS_ENABLED } from '@/peds/flags';

// Moved out of onboarding so new users reach the app faster; still one tap
// away from Profile → About the articles.
const EVIDENCE_LEVELS = [
  {
    label: 'Level 1a',
    color: '#059669',
    bg: '#D1FAE5',
    title: 'Systematic reviews & meta-analyses',
    desc: 'The highest level. Multiple RCTs pooled together. Strongest confidence in the finding.',
  },
  {
    label: 'Level 1b',
    color: '#1D4ED8',
    bg: '#DBEAFE',
    title: 'Randomized controlled trials (RCTs)',
    desc: 'A single well-designed RCT. Random assignment, control group. High confidence.',
  },
  {
    label: 'Level 2',
    color: '#7E22CE',
    bg: '#E9D5FF',
    title: 'Controlled, single-case & cohort studies',
    desc: 'Non-randomized controlled trials, single-case experimental designs and cohort studies. Some systematic and scoping reviews are also rated Level 2. A good evidence base.',
  },
  {
    label: 'Level 3',
    color: '#C2410C',
    bg: '#FED7AA',
    title: 'Tutorials, expert reviews & descriptive studies',
    desc: 'Clinical tutorials, narrative and scoping reviews, consensus statements, and case or descriptive studies. Still valuable — especially where trials are rare.',
  },
];

export const AboutArticlesScreen: React.FC = () => {
  const router = useRouter();
  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button">
          <Text maxFontSizeMultiplier={1.35} style={styles.backText}>← Back</Text>
        </Pressable>
      </View>

  <ScrollView contentContainerStyle={styles.slideScroll} showsVerticalScrollIndicator={false}>
    <LinearGradient
      colors={[colors.pastelBlue, colors.pastelLavender]}
      style={styles.iconCircle}
    >
      <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.iconEmoji}>📖</Text>
    </LinearGradient>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideTitle}>About the articles</Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideSubtitle}>Where they come from and how to read them</Text>

    <Text maxFontSizeMultiplier={1.35} style={styles.sectionHeading}>Sources</Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideBody}>
      All articles are drawn from peer-reviewed journals indexed in PubMed, aligned with ASHA's scope of practice for {PEDS_ENABLED ? 'adult and pediatric speech-language pathology — from medical settings and private practice to early intervention and schools' : 'adult speech-language pathology, from medical settings to private practice'}. Each article is selected for its direct clinical applicability — not just academic interest. Every article in the app has been personally reviewed by the creator, a licensed medical SLP, before being included.
    </Text>

    <View style={styles.accessNote}>
      <Text maxFontSizeMultiplier={1.35} style={styles.accessNoteTitle}>ℹ️  A note on access</Text>
      <Text maxFontSizeMultiplier={1.35} style={styles.accessNoteBody}>
        Most articles have free full text. Some are free with an ASHA member login, and a few landmark studies without free full text are kept because the field relies on them; these are labeled on each card. Because the creator doesn't have paid journal subscriptions, some relevant paywalled research may not be represented here.
      </Text>
    </View>

    <Text maxFontSizeMultiplier={1.35} style={styles.sectionHeading}>How summaries are written</Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideBody}>
      Every article includes a plain-language summary, key research findings, clinical application notes, and session parameters drawn directly from the source study. Summaries are written to reflect what the authors actually found — not generalized clinical advice.
    </Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideBody}>
      Summaries are drafted with the help of AI, working only from each article's own text. The findings stick to what the authors reported, every number is checked against the paper, and each card is reviewed by the creator, a licensed SLP, before it's added. Every card links to the original article so you can check it yourself.
    </Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideBody}>
      Spot something that doesn't match the paper? Tap "Report an issue" on any article and it will be corrected.
    </Text>

    <Text maxFontSizeMultiplier={1.35} style={styles.sectionHeading}>Evidence levels</Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideBody}>
      Articles are graded using a standard evidence hierarchy. Higher levels mean more confidence in the finding — but lower-level evidence is still valuable, especially in areas where RCTs are rare or impractical.
    </Text>

    <View style={styles.evidenceGrid}>
      {EVIDENCE_LEVELS.map((level) => (
        <View key={level.label} style={[styles.evidenceCard, { borderColor: level.color + '40' }]}>
          <View style={[styles.evidenceBadge, { backgroundColor: level.bg }]}>
            <Text allowFontScaling={false} style={[styles.evidenceBadgeText, { color: level.color }]}>{level.label}</Text>
          </View>
          <Text maxFontSizeMultiplier={1.35} style={styles.evidenceCardTitle}>{level.title}</Text>
          <Text maxFontSizeMultiplier={1.35} style={styles.evidenceCardDesc}>{level.desc}</Text>
        </View>
      ))}
    </View>

    <Text maxFontSizeMultiplier={1.35} style={styles.sectionHeading}>How articles are sorted</Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideBody}>
      In Browse, articles default to newest publication year first, with stronger evidence ranked higher within the same year. You can filter by ASHA area or search by author, keyword, diagnosis, or treatment name.
    </Text>
  </ScrollView>

    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: { paddingHorizontal: 20, paddingVertical: 10 },
  backText: { ...text.body, color: colors.primaryDark, fontFamily: 'Quicksand_700Bold' },
  accessNote: {
    backgroundColor: colors.primaryLighter,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  accessNoteBody: {
    ...text.caption,
    color: colors.primaryDeep,
    lineHeight: 17,
  },
  accessNoteTitle: {
    ...text.bodySmall,
    color: colors.primaryDeep,
    fontFamily: 'Quicksand_700Bold',
    marginBottom: 6,
  },
  evidenceBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 6,
  },
  evidenceBadgeText: { ...text.badge, fontSize: 11, fontFamily: 'Quicksand_700Bold' },
  evidenceCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 12,
  },
  evidenceCardDesc: { ...text.caption, color: colors.textMuted, lineHeight: 17 },
  evidenceCardTitle: { ...text.bodySmall, color: colors.text, fontFamily: 'Quicksand_700Bold', marginBottom: 4 },
  evidenceGrid: { gap: 10, marginBottom: 16 },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 20,
  },
  iconEmoji: { fontSize: 36 },
  sectionHeading: {
    ...text.label,
    color: colors.primaryDeep,
    marginBottom: 6,
    marginTop: 4,
    fontFamily: 'Quicksand_700Bold',
  },
  slideBody: { ...text.bodySmall, color: colors.text, lineHeight: 21, marginBottom: 16 },
  slideScroll: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 24 },
  slideSubtitle: { ...text.body, color: colors.textMuted, textAlign: 'center', marginBottom: 20, lineHeight: 22 },
  slideTitle: { ...text.h2, color: colors.text, textAlign: 'center', marginBottom: 6 },
});
