// ─── Patient Scenario Smart Search ───────────────────────────────────────────
// Lets clinicians describe a patient in natural language and surfaces articles
// relevant to that presentation. Keyword matching maps clinical terms → ASHA
// areas, tags, and article content without requiring any network call.

import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  StyleSheet,
  Keyboard,
  ActivityIndicator,
  Alert,
  Linking,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { canSearchPatient, recordPatientSearch } from '@/config/freePlans';
import { colors } from '@/theme/colors';
import { text } from '@/theme/typography';
import { useArticles } from '@/context/ArticlesContext';
import { EVIDENCE_LABELS, EVIDENCE_COLORS, type Article, type AshaArea } from '@/data/articles';
import { setBrowseArea } from '@/store/browseStore';
import { usePracticeMode, showsAdult, showsPeds } from '@/peds/practiceMode';
import { usePedsArticles, getPedsArticleById } from '@/peds/pedsArticles';
import { useBrowseAudience } from '@/peds/browseAudience';
import { BrowseAudienceSwitch } from '@/peds/components/AudienceSwitch';
import { PEDS_AREAS } from '@/peds/options';
import { areaEmoji } from '@/components/icons/areaVisuals';

// ─── Keyword → area mapping ───────────────────────────────────────────────────

const AREA_KEYWORDS: Record<string, string[]> = {
  // Pediatric-only areas (only pediatric articles carry these area names, so
  // they never affect adult results)
  'Speech Sound Disorders': [
    'articulation', 'phonolog', 'speech sound', 'apraxia', 'childhood apraxia', 'lisp',
    'intelligib', 'fronting', 'stopping', 'cluster reduction', 'final consonant',
    'r sound', 'motor speech', 'unintelligible',
  ],
  'Feeding & Swallowing': [
    'feeding', 'picky', 'bottle', 'nipple', 'breastfeed', 'texture', 'g-tube', 'tube fed',
    'swallow', 'dysphagia', 'drooling', 'chewing', 'aspiration',
  ],
  Language: [
    'late talker', 'toddler', 'language delay', 'dld', 'narrative', 'vocabulary', 'story',
    'aphasia', 'language', 'word finding', 'anomia', 'expressive', 'receptive',
    'comprehension', 'naming', 'semantic', 'reading', 'writing', 'word retrieval',
    'agrammatism', 'paraphasia', 'broca', 'wernicke', 'global aphasia',
    'progressive aphasia', 'ppa', 'stroke language', 'discourse',
  ],
  Swallowing: [
    'swallowing', 'dysphagia', 'aspiration', 'choking', 'feeding', 'oral',
    'pharyngeal', 'esophageal', 'tube feeding', 'npo', 'peg', 'thin liquid',
    'thickened liquid', 'modified diet', 'silent aspiration', 'coughing when eating',
    'difficulty swallowing', 'mbss', 'fees', 'videofluoroscopy', 'chin tuck',
    'head turn', 'supraglottic swallow', 'effortful swallow',
  ],
  'Voice & Resonance': [
    'voice', 'vocal', 'hoarseness', 'dysphonia', 'resonance', 'hypernasality',
    'hyponasality', 'vocal fold', 'laryngeal', 'pitch', 'loudness', 'breathiness',
    'spasmodic dysphonia', 'vocal nodules', 'polyp', 'lsvt', 'resonant voice',
    'vhi', 'vrqol', 'voice therapy', 'vocal hygiene',
  ],
  'Motor Speech': [
    'apraxia', 'dysarthria', 'motor speech', 'articulation', 'intelligibility',
    'speech rate', 'aos', 'dttc', 'lsvt', 'rate control', 'spastic',
    'flaccid', 'ataxic', 'hypokinetic', 'hyperkinetic', 'parkinson',
    'als motor', 'cerebral palsy speech', 'slurred speech', 'sound production',
  ],
  'Cognitive-Communication': [
    'cognitive', 'memory', 'attention', 'executive function', 'tbi', 'brain injury',
    'traumatic brain injury', 'dementia', 'confusion', 'disorientation',
    'reasoning', 'problem solving', 'social communication', 'pragmatics',
    'frontal lobe', 'right hemisphere', 'acquired brain',
  ],
  'Social Communication': [
    'social communication', 'social skills', 'pragmatics', 'pragmatic', 'conversation',
    'autism', 'autistic', 'asd', 'down syndrome', 'trisomy 21', 'intellectual disability',
    'developmental disability', 'idd', 'neurodivergent', 'theory of mind', 'social cognition',
    'perspective taking', 'turn taking', 'topic maintenance', 'peer interaction',
    'workplace communication', 'job interview', 'self-advocacy', 'tbi social',
    'right hemisphere', 'social anxiety', 'emotion recognition',
  ],
  Fluency: [
    'stuttering', 'fluency', 'cluttering', 'disfluency', 'stammering',
    'stutter', 'prolongation', 'repetition', 'block', 'fluency shaping',
    'stuttering modification', 'anxiety stutter', 'oases',
  ],
  AAC: [
    'aac', 'augmentative', 'alternative communication', 'communication device',
    'nonverbal', 'nonspeaking', 'pecs', 'sgd', 'speech generating',
    'als communication', 'low tech', 'high tech', 'core vocabulary',
    'aided language', 'symbol based',
  ],
  'General Practice': [
    'telehealth', 'telepractice', 'teletherapy', 'remote', 'virtual therapy',
    'evidence-based', 'ebp', 'clinical evidence', 'icf', 'framework',
    'service delivery', 'face-to-face', 'best practice', 'guidelines',
  ],
};

// ─── Score an article against a query ────────────────────────────────────────

export interface ScoredArticle {
  article: Article;
  score: number;
  matchedTerms: string[];
}

function scoreArticle(article: Article, tokens: string[]): ScoredArticle {
  let score = 0;
  const matchedTerms: string[] = [];

  // Guard against malformed remote articles — any missing field = skip safely
  const areas: string[] = Array.isArray(article.areas) ? article.areas : [];
  const tags: string[] = Array.isArray(article.tags) ? article.tags : [];
  const bestFitCriteria: string[] = Array.isArray(article.bestFitCriteria) ? article.bestFitCriteria : [];
  const summary = (article.summary ?? '').toLowerCase();
  const shortTitle = (article.shortTitle ?? '').toLowerCase();
  const title = (article.title ?? '').toLowerCase();

  // Check each token against every area's keyword list
  for (const token of tokens) {
    for (const [area, keywords] of Object.entries(AREA_KEYWORDS)) {
      if (keywords.some((kw) => token.includes(kw) || (kw.length >= 5 && kw.includes(token)))) {
        if (areas.includes(area)) {
          score += 5; // strong signal: article is tagged with this area
          if (!matchedTerms.includes(area)) matchedTerms.push(area);
        }
        // No points for area mismatch — prevents all articles from scoring ≥ 1
      }
    }

    // Tag match
    if (tags.some((t) => t?.toLowerCase().includes(token) || token.includes(t?.toLowerCase() ?? ''))) {
      score += 3;
      const tag = tags.find((t) => t?.toLowerCase().includes(token) || token.includes(t?.toLowerCase() ?? ''));
      if (tag && !matchedTerms.includes(tag)) matchedTerms.push(tag);
    }

    // Summary / title match
    if (summary.includes(token)) score += 2;
    if (shortTitle.includes(token)) score += 2;
    if (title.includes(token)) score += 1;

    // Best fit criteria match — very clinically meaningful
    if (bestFitCriteria.some((c) => c?.toLowerCase().includes(token))) {
      score += 4;
    }
  }

  return { article, score, matchedTerms };
}

// Common words that appear in almost every article and would inflate match counts
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'has', 'are', 'can', 'not', 'but', 'this',
  'that', 'from', 'have', 'been', 'will', 'they', 'when', 'who', 'what',
  'how', 'post', 'per', 'via', 'age', 'use', 'used', 'also', 'both',
  'may', 'was', 'who', 'its', 'all', 'one', 'two', 'due', 'low', 'high',
  'which', 'these', 'their', 'than', 'more', 'using', 'during', 'after',
  'well', 'based', 'study', 'show', 'shown', 'found', 'patient', 'patients',
  'adult', 'adults', 'clinical', 'treatment', 'therapy', 'evidence',
  'child', 'children', 'kids', 'year', 'years', 'student',
]);

export function runSearch(query: string, articles: Article[]): ScoredArticle[] {
  if (!query.trim()) return [];

  const lower = query.toLowerCase();
  // Only keep meaningful clinical terms (4+ chars, not stop words)
  const tokens = Array.from(
    new Set(
      lower
        .split(/[\s,;.()\-]+/)
        .filter((t) => t.length >= 4 && !STOP_WORDS.has(t)),
    ),
  );

  // If no meaningful tokens extracted, fall back to the full trimmed query
  if (tokens.length === 0) tokens.push(lower.trim());

  return articles
    .map((a) => scoreArticle(a, tokens))
    .filter((r) => r.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      // Tiebreak: evidence strength
      const rank: Record<string, number> = { '1a': 0, '1b': 1, '2': 2, '3': 3 };
      return (rank[a.article.evidenceLevel] ?? 4) - (rank[b.article.evidenceLevel] ?? 4);
    });
}

// ─── Pick best-matching articles (3–8) ───────────────────────────────────────
// Show only articles whose score is at least 35% of the top score,
// capped at 8 and floored at 3.

export function getTopResults(results: ScoredArticle[], max = 8): ScoredArticle[] {
  if (results.length === 0) return [];
  const topScore = results[0].score;
  // Require a decent score both relative to the best match AND in absolute
  // terms (e.g. a real area/tag/best-fit hit, not just one stray title word),
  // so weakly-related articles don't get padded in just to hit a minimum count.
  const threshold = Math.max(topScore * 0.45, 4);
  const filtered = results.filter((r) => r.score >= threshold);
  if (filtered.length > 0) return filtered.slice(0, max);
  // Nothing clears the bar — show the single best match only if it's a
  // genuinely meaningful hit, otherwise report no matches at all.
  return topScore >= 4 ? results.slice(0, 1) : [];
}

// ─── Detect relevant areas from query tokens ──────────────────────────────────




// Secondary fallback: keyword-based area detection (used when results are empty)
function detectAreasFromQuery(tokens: string[]): string[] {
  const areaScores: Record<string, number> = {};
  for (const token of tokens) {
    for (const [area, keywords] of Object.entries(AREA_KEYWORDS)) {
      if (keywords.some((kw) => token.includes(kw) || (kw.length >= 5 && kw.includes(token)))) {
        areaScores[area] = (areaScores[area] ?? 0) + 1;
      }
    }
  }
  return Object.entries(areaScores)
    .sort((a, b) => b[1] - a[1])
    .map(([area]) => area);
}

// ─── Result card ──────────────────────────────────────────────────────────────

type Audience = 'adult' | 'pediatric';
interface AreaSuggestion { area: string; audience: Audience }
const isPedsArticle = (a: Article) => (a as unknown as { population?: string }).population === 'pediatric';
const PEDS_ONLY_AREAS = ['Speech Sound Disorders', 'Feeding & Swallowing'];
const ADULT_ONLY_AREAS = ['Swallowing', 'Motor Speech'];

const ResultCard: React.FC<{
  result: ScoredArticle;
  onPress: () => void;
  /** Both mode: label each result Adult or Pediatric. */
  showAudience?: boolean;
}> = ({ result, onPress, showAudience = false }) => {
  const { article, matchedTerms } = result;
  const evColor = EVIDENCE_COLORS[article.evidenceLevel] ?? EVIDENCE_COLORS['3'];

  return (
    <Pressable accessibilityRole="button" style={styles.card} onPress={onPress}>
      <View style={styles.cardTopRow}>
        <View style={styles.badgeRow}>
          <View style={[styles.badge, { backgroundColor: evColor.bg }]}>
            <Text allowFontScaling={false} style={[styles.badgeText, { color: evColor.text }]}>
              {EVIDENCE_LABELS[article.evidenceLevel]}
            </Text>
          </View>
          {showAudience && (
            <View style={[styles.badge, { backgroundColor: colors.border }]}>
              <Text allowFontScaling={false} style={[styles.badgeText, { color: colors.text }]}>
                {isPedsArticle(article) ? 'Pediatric' : 'Adult'}
              </Text>
            </View>
          )}
          {article.isTreatmentFocused !== false && (
            <View style={[styles.badge, { backgroundColor: '#FFF3E0' }]}>
              <Text allowFontScaling={false} style={[styles.badgeText, { color: '#E65100' }]}>⚡ Plan ready</Text>
            </View>
          )}
        </View>
        <Text accessibilityElementsHidden importantForAccessibility="no" maxFontSizeMultiplier={1.35} style={styles.cardArrow}>›</Text>
      </View>

      <Text maxFontSizeMultiplier={1.35} style={styles.cardTitle} numberOfLines={2}>{article.shortTitle}</Text>
      <Text maxFontSizeMultiplier={1.35} style={styles.cardMeta}>{article.authorShort} · {article.year}</Text>

      {matchedTerms.length > 0 && (
        <View style={styles.matchRow}>
          {matchedTerms.slice(0, 3).map((term) => (
            <View key={term} style={styles.matchPill}>
              <Text maxFontSizeMultiplier={1.35} style={styles.matchPillText}>{term}</Text>
            </View>
          ))}
        </View>
      )}

      <Text maxFontSizeMultiplier={1.35} style={styles.cardSummary} numberOfLines={2}>{article.summary}</Text>
    </Pressable>
  );
};

// ─── Screen ───────────────────────────────────────────────────────────────────

export const PatientScenarioScreen: React.FC = () => {
  const router = useRouter();
  const { articles: adultArticles } = useArticles();
  // In Both mode the clinician picks Adult or Pediatric (the same switch as
  // Browse), so examples, results and areas are always for one population.
  const rawMode = usePracticeMode(); // always 'adult' in the App Store build
  const pickedAudience = useBrowseAudience();
  const practiceMode = rawMode === 'both' ? pickedAudience : rawMode;
  const pedsArticles = usePedsArticles();
  const articles = React.useMemo<Article[]>(
    () => [
      ...(showsAdult(practiceMode) ? adultArticles : []),
      ...(showsPeds(practiceMode) ? (pedsArticles as unknown as Article[]) : []),
    ],
    [practiceMode, adultArticles, pedsArticles],
  );
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ScoredArticle[]>([]);
  const [suggestedAreas, setSuggestedAreas] = useState<AreaSuggestion[]>([]);
  const bothMode = showsAdult(practiceMode) && showsPeds(practiceMode);
  const [hasSearched, setHasSearched] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);
  const inputRef = useRef<TextInput>(null);
  // iOS doesn't reliably auto-scroll a focused input near the bottom of a
  // long, already-scrolled ScrollView above the keyboard on its own —
  // KeyboardAvoidingView only shrinks the visible area, it doesn't move the
  // scroll position. A fixed setTimeout after focus raced the keyboard's
  // own show animation and could fire before the view had actually
  // resized, undershooting the scroll. Waiting for the real
  // keyboardDidShow event (fired once the keyboard animation finishes)
  // is what reliably brings the feedback box fully above it; the
  // setTimeout is just a fallback in case that event never fires.
  const scrollRef = useRef<ScrollView>(null);
  const scrollFeedbackIntoView = () => {
    let done = false;
    const scrollNow = () => {
      if (done) return;
      done = true;
      scrollRef.current?.scrollToEnd({ animated: true });
      sub.remove();
    };
    const sub = Keyboard.addListener('keyboardDidShow', scrollNow);
    setTimeout(scrollNow, 400); // fallback if the event never fires
  };

  const ADULT_EXAMPLES = [
    'severe expressive aphasia post-stroke',
    "patient with Parkinson's and quiet voice",
    'adult TBI with memory and attention deficits',
    'dysphagia with aspiration risk on thin liquids',
    'stuttering with social anxiety in adults',
    'ALS with declining intelligibility',
  ];
  const PEDS_EXAMPLES = [
    'toddler late talker, 2 years old',
    'preschooler with autism, minimally verbal',
    'child with childhood apraxia of speech',
    '4-year-old with phonological disorder',
    'preschooler who stutters',
    'baby with feeding difficulties',
    'middle schooler with language disorder',
    'child with vocal nodules',
    'student who uses an AAC device',
  ];
  const EXAMPLES = practiceMode === 'pediatric' ? PEDS_EXAMPLES : ADULT_EXAMPLES;

  const handleSearch = useCallback((q: string) => {
    if (!q.trim()) return;
    setIsSearching(true);
    Keyboard.dismiss();
    // Small delay so the spinner renders before the synchronous search
    setTimeout(() => {
      const lower = q.toLowerCase();
      const tokens = Array.from(
        new Set(
          lower.split(/[\s,;.()\-]+/).filter((t) => t.length >= 4 && !STOP_WORDS.has(t)),
        ),
      );
      if (tokens.length === 0) tokens.push(lower.trim());

      const allResults = runSearch(q, articles);
      const topResults = getTopResults(allResults);

      // Area suggestions, each tied to Adult or Pediatric so the same area name
      // never appears twice without saying which library it opens.
      const defaultAudience: Audience = showsAdult(practiceMode) ? 'adult' : 'pediatric';
      const audienceForArea = (area: string): Audience[] => {
        if (PEDS_ONLY_AREAS.includes(area)) return showsPeds(practiceMode) ? ['pediatric'] : [];
        if (ADULT_ONLY_AREAS.includes(area)) return showsAdult(practiceMode) ? ['adult'] : [];
        return bothMode ? ['adult', 'pediatric'] : [defaultAudience];
      };
      const score: Record<string, number> = {};
      for (const { article, score: sc } of allResults) {
        const aud: Audience = isPedsArticle(article) ? 'pediatric' : 'adult';
        for (const area of article.areas ?? []) {
          const k = `${aud}|${area}`;
          score[k] = (score[k] ?? 0) + sc;
        }
      }
      const suggestions: AreaSuggestion[] = Object.entries(score)
        .sort((a, b) => b[1] - a[1])
        .map(([k]) => { const [audience, area] = k.split('|'); return { area, audience: audience as Audience }; });
      const have = new Set(suggestions.map((x) => `${x.audience}|${x.area}`));
      for (const area of detectAreasFromQuery(tokens)) {
        for (const audience of audienceForArea(area)) {
          if (!have.has(`${audience}|${area}`)) { suggestions.push({ area, audience }); have.add(`${audience}|${area}`); }
        }
      }

      setResults(topResults);
      setSuggestedAreas(suggestions.slice(0, 4));
      setHasSearched(true);
      setIsSearching(false);
      setFeedbackText('');
      setFeedbackSent(false);
    }, 80);
  }, [articles, practiceMode]);

  // A search the user runs (not the automatic re-run on mode change) counts
  // toward the free My Patient searches; when none are left it opens the paywall.
  const submitSearch = useCallback((q: string) => {
    if (!q.trim()) return;
    if (!canSearchPatient()) { router.push('/paywall'); return; }
    recordPatientSearch();
    handleSearch(q);
  }, [handleSearch, router]);

  // Switching Adult ↔ Pediatric re-runs the current search for that population.
  const lastModeRef = useRef(practiceMode);
  useEffect(() => {
    if (lastModeRef.current === practiceMode) return;
    lastModeRef.current = practiceMode;
    if (hasSearched && query.trim()) handleSearch(query);
  }, [practiceMode, handleSearch, hasSearched, query]);

  const handleSendFeedback = () => {
    const trimmed = feedbackText.trim();
    if (!trimmed) return;
    const subject = encodeURIComponent('EBP-SLP: Article request');
    const body = encodeURIComponent(
      `A clinician searched "My Patient" and didn't find a match.\n\nSearch query: ${query}\n\nWhat they were looking for: ${trimmed}`
    );
    Linking.openURL(`mailto:info@ebpslpapp.com?subject=${subject}&body=${body}`).catch(() => {
      Alert.alert('Could not open Mail', 'Please email info@ebpslpapp.com directly with your suggestion.');
    });
    setFeedbackSent(true);
  };

  const handleExample = (ex: string) => {
    setQuery(ex);
    submitSearch(ex);
  };

  const handleArticlePress = (article: Article) => {
    if (getPedsArticleById(article.id)) {
      router.push({ pathname: '/peds/article/[id]', params: { id: article.id } });
      return;
    }
    router.push({ pathname: '/article/[id]', params: { id: article.id } });
  };

  const handleAreaPress = ({ area, audience }: AreaSuggestion) => {
    if (audience === 'pediatric') {
      router.push({ pathname: '/peds/browse', params: { area } });
      return;
    }
    setBrowseArea(area as AshaArea);
    router.push('/(tabs)/browse');
  };

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      {/* Header */}
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/(tabs)')} style={styles.backBtn}>
          <Text maxFontSizeMultiplier={1.35} style={styles.backText}>← Home</Text>
        </Pressable>
        <Text maxFontSizeMultiplier={1.35} style={[styles.screenTitle, { flex: 1, textAlign: 'center' }]}>
          Evidence-Based Plans for My Patient
        </Text>
      </View>

      {/* Search bar */}
      <View style={styles.searchWrap}>
        <TextInput maxFontSizeMultiplier={1.35}
          ref={inputRef}
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Describe your patient…"
          placeholderTextColor={colors.textMuted}
          multiline
          textAlignVertical="top"
          returnKeyType="search"
          onSubmitEditing={() => submitSearch(query)}
          blurOnSubmit
        />
        <Pressable accessibilityRole="button"
          style={[styles.searchBtn, !query.trim() && styles.searchBtnDisabled]}
          onPress={() => submitSearch(query)}
          disabled={!query.trim() || isSearching}
        >
          {isSearching ? (
            <ActivityIndicator color={colors.surface} size="small" />
          ) : (
            <Text maxFontSizeMultiplier={1.35} style={styles.searchBtnText}>Search</Text>
          )}
        </Pressable>
      </View>

      {rawMode === 'both' && <BrowseAudienceSwitch />}

      <Text maxFontSizeMultiplier={1.35} style={styles.hint}>
        Describe your patient's diagnosis, deficits, or goals. The more detail, the better the match.
      </Text>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}
      >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* Examples */}
        {!hasSearched && (
          <>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.35} style={styles.sectionLabel}>TRY AN EXAMPLE</Text>
            {EXAMPLES.map((ex) => (
              <Pressable accessibilityRole="button" key={ex} style={styles.exampleBtn} onPress={() => handleExample(ex)}>
                <Text maxFontSizeMultiplier={1.35} style={styles.exampleText}>{ex}</Text>
                <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.exampleArrow}>→</Text>
              </Pressable>
            ))}
          </>
        )}

        {/* Results */}
        {hasSearched && (
          <>
            <View style={styles.resultsHeader}>
              <Text accessibilityRole="header" maxFontSizeMultiplier={1.35} style={styles.sectionLabel}>
                {results.length > 0
                  ? `${results.length} ARTICLE${results.length !== 1 ? 'S' : ''} MATCHED`
                  : 'NO MATCHES'}
              </Text>
              <Pressable accessibilityRole="button"
                onPress={() => { setQuery(''); setResults([]); setSuggestedAreas([]); setHasSearched(false); }}
                style={styles.clearBtn}
              >
                <Text maxFontSizeMultiplier={1.35} style={styles.clearBtnText}>Clear</Text>
              </Pressable>
            </View>

            {results.length === 0 ? (
              <View style={styles.emptyState}>
                <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.emptyIcon}>🔍</Text>
                <Text maxFontSizeMultiplier={1.35} style={styles.emptyTitle}>No articles matched</Text>
                <Text maxFontSizeMultiplier={1.35} style={styles.emptyBody}>
                  Try different clinical terms — diagnosis names, deficit types, or treatment approaches work well.
                </Text>
                {suggestedAreas.length > 0 && (
                  <View style={styles.areaSection}>
                    <Text maxFontSizeMultiplier={1.35} style={styles.areaSectionLabel}>BROWSE BY TOPIC</Text>
                    <View style={styles.areaChipRow}>
                      {suggestedAreas.map((s) => (
                        <Pressable accessibilityRole="button" key={`${s.audience}|${s.area}`} style={styles.areaChip} onPress={() => handleAreaPress(s)}>
                          <Text allowFontScaling={false} style={styles.areaChipIcon}>{areaEmoji(s.area)}</Text>
                          <Text maxFontSizeMultiplier={1.35} style={styles.areaChipText}>
                            {s.area}{bothMode ? (s.audience === 'pediatric' ? ' · Pediatric' : ' · Adult') : ''}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            ) : (
              <>
                <Text maxFontSizeMultiplier={1.35} style={styles.queryEcho}>Best matches for: <Text maxFontSizeMultiplier={1.35} style={styles.queryEchoItalic}>"{query}"</Text></Text>
                {results.map((r) => (
                  <ResultCard
                    key={r.article.id}
                    result={r}
                    onPress={() => handleArticlePress(r.article)}
                    showAudience={bothMode}
                  />
                ))}
                <View style={styles.tipCard}>
                  <Text maxFontSizeMultiplier={1.35} style={styles.tipText}>
                    💡 Articles with ⚡ <Text maxFontSizeMultiplier={1.35} style={{ fontFamily: 'Quicksand_700Bold' }}>Plan ready</Text> can generate a full evidence-based session plan directly from the article detail page.
                  </Text>
                </View>

                {/* Continue Searching */}
                {suggestedAreas.length > 0 && (
                  <View style={styles.areaSection}>
                    <Text maxFontSizeMultiplier={1.35} style={styles.areaSectionLabel}>CONTINUE SEARCHING</Text>
                    <Text maxFontSizeMultiplier={1.35} style={styles.areaSectionHint}>Browse the full topic library for more articles</Text>
                    <View style={styles.areaChipRow}>
                      {suggestedAreas.map((s) => (
                        <Pressable accessibilityRole="button" key={`${s.audience}|${s.area}`} style={styles.areaChip} onPress={() => handleAreaPress(s)}>
                          <Text allowFontScaling={false} style={styles.areaChipIcon}>{areaEmoji(s.area)}</Text>
                          <Text maxFontSizeMultiplier={1.35} style={styles.areaChipText}>
                            {s.area}{bothMode ? (s.audience === 'pediatric' ? ' · Pediatric' : ' · Adult') : ''}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                )}
              </>
            )}

            {/* Feedback — send what they were looking for straight to EBP-SLP.
                Shown after every search, whether or not it found a match —
                they may have gotten results but not the ones they needed. */}
            <View style={styles.feedbackSection}>
              {feedbackSent ? (
                <Text maxFontSizeMultiplier={1.35} style={styles.feedbackSentText}>
                  ✓ Thanks — your note was sent to EBP-SLP.
                </Text>
              ) : (
                <>
                  <Text maxFontSizeMultiplier={1.35} style={styles.feedbackLabel}>
                    {results.length === 0
                      ? 'What kind of article were you looking for?'
                      : "Didn't find what you were looking for? Let us know!"}
                  </Text>
                  <TextInput maxFontSizeMultiplier={1.35}
                    style={styles.feedbackInput}
                    value={feedbackText}
                    onChangeText={setFeedbackText}
                    placeholder="e.g. memory strategies for early-stage dementia"
                    placeholderTextColor={colors.textMuted}
                    multiline
                    returnKeyType="send"
                    blurOnSubmit
                    onSubmitEditing={handleSendFeedback}
                    onFocus={scrollFeedbackIntoView}
                  />
                  <Pressable accessibilityRole="button"
                    style={[styles.feedbackSendBtn, !feedbackText.trim() && styles.feedbackSendBtnDisabled]}
                    onPress={handleSendFeedback}
                    disabled={!feedbackText.trim()}
                  >
                    <Text maxFontSizeMultiplier={1.35} style={styles.feedbackSendBtnText}>✉️  Send to EBP-SLP</Text>
                  </Pressable>
                </>
              )}
            </View>
          </>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },

  topBar: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: { paddingVertical: 4 },
  backText: { ...text.body, color: colors.primary, fontFamily: 'Quicksand_600SemiBold' },
  screenTitle: { ...text.h3, color: colors.text },

  searchWrap: {
    marginHorizontal: 20,
    marginTop: 12,
    marginBottom: 4,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-end',
  },
  searchInput: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    ...text.body,
    color: colors.text,
    minHeight: 64,
    maxHeight: 110,
  },
  searchBtn: {
    backgroundColor: colors.primaryDark,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 80,
  },
  searchBtnDisabled: { opacity: 0.5 },
  searchBtnText: { ...text.bodySmall, color: colors.surface, fontFamily: 'Quicksand_700Bold' },

  hint: {
    ...text.caption,
    color: colors.textMuted,
    marginHorizontal: 20,
    marginBottom: 12,
    lineHeight: 17,
  },

  scroll: { paddingHorizontal: 20, paddingBottom: 24 },

  sectionLabel: { ...text.label, color: colors.textMuted, marginBottom: 10 },

  exampleBtn: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  exampleText: { ...text.bodySmall, color: colors.primaryDark, flex: 1, lineHeight: 18 },
  exampleArrow: { ...text.body, color: colors.primary, marginLeft: 8 },

  resultsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  clearBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  clearBtnText: { ...text.caption, color: colors.textMuted, fontFamily: 'Quicksand_600SemiBold' },

  queryEcho: { ...text.caption, color: colors.textMuted, marginBottom: 12 },
  queryEchoItalic: { fontStyle: 'italic' },

  card: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  badgeRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', flex: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 11, fontFamily: 'Quicksand_600SemiBold' },
  cardArrow: { ...text.h3, color: colors.textMuted, marginLeft: 8 },
  cardTitle: { ...text.h4, color: colors.text, marginBottom: 3, lineHeight: 20 },
  cardMeta: { ...text.caption, color: colors.textMuted, marginBottom: 8 },
  matchRow: { flexDirection: 'row', gap: 5, flexWrap: 'wrap', marginBottom: 8 },
  matchPill: {
    backgroundColor: colors.primaryLighter,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  matchPillText: { ...text.caption, color: colors.primaryDeep, fontFamily: 'Quicksand_600SemiBold' },
  cardSummary: { ...text.caption, color: colors.textMuted, lineHeight: 17 },

  emptyState: { alignItems: 'center', paddingVertical: 40 },
  emptyIcon: { fontSize: 40, marginBottom: 12 },
  emptyTitle: { ...text.h3, color: colors.text, marginBottom: 8 },
  emptyBody: {
    ...text.bodySmall,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 20,
  },

  tipCard: {
    backgroundColor: colors.primaryLighter,
    borderRadius: 14,
    padding: 14,
    marginTop: 4,
    marginBottom: 8,
  },
  tipText: { ...text.caption, color: colors.primaryDeep, lineHeight: 18 },

  areaSection: {
    marginTop: 20,
    marginBottom: 8,
  },
  areaSectionLabel: { ...text.label, color: colors.textMuted, marginBottom: 4 },
  areaSectionHint: { ...text.caption, color: colors.textMuted, marginBottom: 12, lineHeight: 16 },
  areaChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  areaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.primaryDark,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  areaChipIcon: { fontSize: 14 },
  areaChipText: {
    ...text.bodySmall,
    color: colors.primaryDark,
    fontFamily: 'Quicksand_600SemiBold',
  },
  feedbackSection: {
    marginTop: 24,
    width: '100%',
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 14,
  },
  feedbackLabel: {
    ...text.bodySmall,
    color: colors.text,
    fontFamily: 'Quicksand_600SemiBold',
    marginBottom: 8,
  },
  feedbackInput: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    color: colors.text,
    ...text.bodySmall,
    marginBottom: 10,
  },
  feedbackSendBtn: {
    backgroundColor: colors.primaryDark,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  feedbackSendBtnDisabled: { backgroundColor: colors.textMuted },
  feedbackSendBtnText: {
    ...text.bodySmall,
    color: colors.surface,
    fontFamily: 'Quicksand_700Bold',
  },
  feedbackSentText: {
    ...text.bodySmall,
    color: colors.primaryDark,
    fontFamily: 'Quicksand_600SemiBold',
    textAlign: 'center',
    paddingVertical: 6,
  },
});
