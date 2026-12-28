// ─── Ask the Library ──────────────────────────────────────────────────────────
// A clinician asks a question; the app finds the best-matching articles on
// the device, and the answer is written ONLY from those articles, with [n]
// citations that open each article. No match → no AI call, just "not covered".

import React, { useMemo, useRef, useState } from 'react';
import {
  View, Text, TextInput, Pressable, ScrollView, StyleSheet, ActivityIndicator, Keyboard,
  KeyboardAvoidingView, Platform, Linking, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors } from '@/theme/colors';
import { useArticles } from '@/context/ArticlesContext';
import { EVIDENCE_LABELS, EVIDENCE_COLORS, type Article } from '@/data/articles';
import { usePracticeMode, showsAdult, showsPeds } from '@/peds/practiceMode';
import { usePedsArticles } from '@/peds/pedsArticles';
import { useBrowseAudience } from '@/peds/browseAudience';
import { BrowseAudienceSwitch } from '@/peds/components/AudienceSwitch';
import { runSearch } from '@/screens/PatientScenarioScreen';
import { askLibrary, type LibrarySource } from '@/services/claude';
import { canAskLibrary, recordLibraryQuestion, usePlanAllowance } from '@/config/freePlans';
import { submitTopicRequest } from '@/services/topicRequests';

const MAX_SOURCES = 6;
const isPeds = (a: Article) => (a as unknown as { population?: string }).population === 'pediatric';

const ADULT_EXAMPLES = [
  'Does EMST improve swallowing in Parkinson’s?',
  'How intensive should aphasia therapy be?',
  'Is LSVT LOUD effective for hypokinetic dysarthria?',
];
const PEDS_EXAMPLES = [
  'What helps late talkers the most?',
  'Does AAC slow down speech development?',
  'How should I treat childhood apraxia of speech?',
];

type Result =
  | { kind: 'answer'; question: string; answer: string; sources: LibrarySource[]; cited: number[] }
  | { kind: 'notCovered'; question: string; sources: LibrarySource[] };

export const AskLibraryScreen: React.FC = () => {
  const router = useRouter();
  const { articles: adultArticles } = useArticles();
  const rawMode = usePracticeMode();
  const pickedAudience = useBrowseAudience();
  const mode = rawMode === 'both' ? pickedAudience : rawMode;
  const pedsArticles = usePedsArticles();
  const { premium, asksRemaining } = usePlanAllowance();

  const pool = useMemo<Article[]>(() => [
    ...(showsAdult(mode) ? adultArticles : []),
    ...(showsPeds(mode) ? (pedsArticles as unknown as Article[]) : []),
  ], [mode, adultArticles, pedsArticles]);

  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  // "Didn't answer your question?" request, prefilled with the question.
  const [requestText, setRequestText] = useState('');
  const [requestState, setRequestState] = useState<'idle' | 'sending' | 'sent'>('idle');

  const clearQuestion = () => {
    setQuestion('');
    setResult(null);
    setError(null);
  };

  const sendRequest = async () => {
    const topic = requestText.trim();
    if (!topic || requestState === 'sending') return;
    setRequestState('sending');
    const ok = await submitTopicRequest({ topic: `[Ask the Library] ${topic}`, area: mode === 'pediatric' ? 'Pediatric' : 'Adult' });
    if (ok) { setRequestState('sent'); return; }
    setRequestState('idle');
    const subject = encodeURIComponent('EBP-SLP: Article request');
    const body = encodeURIComponent(`A clinician asked the library a question it couldn't answer:\n\n${topic}`);
    Linking.openURL(`mailto:info@ebpslpapp.com?subject=${subject}&body=${body}`).catch(() => {
      Alert.alert('Could not send', 'Please email info@ebpslpapp.com with your question.');
    });
  };

  const ask = async (q: string) => {
    const text = q.trim();
    if (!text || loading) return;
    Keyboard.dismiss();
    setError(null);
    setRequestText(text);
    setRequestState('idle');

    const matches = runSearch(text, pool).slice(0, MAX_SOURCES).map((r) => r.article);
    const sources: LibrarySource[] = matches.map((a) => ({
      id: a.id,
      peds: isPeds(a),
      title: a.title,
      shortTitle: a.shortTitle,
      authorShort: a.authorShort,
      year: a.year,
      evidenceLevel: a.evidenceLevel,
      summary: a.summary,
      researchFindings: a.researchFindings ?? [],
      clinicalApplication: a.clinicalApplication ?? '',
    }));

    // Nothing in the library matches: say so without calling the AI.
    if (!sources.length) {
      setResult({ kind: 'notCovered', question: text, sources: [] });
      return;
    }
    if (!canAskLibrary()) { router.push('/paywall'); return; }

    setLoading(true);
    try {
      const res = await askLibrary(text, sources);
      await recordLibraryQuestion();
      setResult(res.covered
        ? { kind: 'answer', question: text, answer: res.answer, sources, cited: res.cited }
        : { kind: 'notCovered', question: text, sources });
      setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: true }), 50);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : '';
      setError(msg.startsWith('API_ERROR')
        ? 'Could not reach the server. Check your connection and try again.'
        : 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const openArticle = (s: LibrarySource) => s.peds
    ? router.push({ pathname: '/peds/article/[id]', params: { id: s.id } })
    : router.push({ pathname: '/article/[id]', params: { id: s.id } });

  const examples = mode === 'pediatric' ? PEDS_EXAMPLES : ADULT_EXAMPLES;

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button">
          <Text maxFontSizeMultiplier={1.35} style={styles.back}>← Back</Text>
        </Pressable>
        <Text maxFontSizeMultiplier={1.35} style={styles.title}>Ask the Library</Text>
        <View style={{ width: 60 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
          <Text maxFontSizeMultiplier={1.35} style={styles.intro}>
            Ask a clinical question. Answers come only from articles in EBP-SLP, with sources you can open.
          </Text>
          {rawMode === 'both' && <BrowseAudienceSwitch />}

          <View style={styles.inputRow}>
            <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              value={question}
              onChangeText={setQuestion}
              placeholder="e.g. What helps late talkers the most?"
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={300}
              returnKeyType="send"
              blurOnSubmit
              onSubmitEditing={() => ask(question)}
              accessibilityLabel="Your question"
            />
            {question.length > 0 && !loading && (
              <Pressable
                onPress={clearQuestion}
                hitSlop={10}
                style={styles.clearBtn}
                accessibilityRole="button"
                accessibilityLabel="Clear question"
              >
                <Text accessibilityElementsHidden importantForAccessibility="no" maxFontSizeMultiplier={1.35} style={styles.clearBtnText}>✕</Text>
              </Pressable>
            )}
            </View>
            <Pressable
              style={[styles.askBtn, (!question.trim() || loading) && { opacity: 0.5 }]}
              onPress={() => ask(question)}
              disabled={!question.trim() || loading}
              accessibilityRole="button"
            >
              <Text maxFontSizeMultiplier={1.35} style={styles.askBtnText}>Ask</Text>
            </Pressable>
          </View>
          {!premium && (
            <Text maxFontSizeMultiplier={1.35} style={styles.quota}>
              {asksRemaining > 0
                ? `${asksRemaining} free question${asksRemaining === 1 ? '' : 's'} left`
                : 'Free questions used. Go Pro for unlimited.'}
            </Text>
          )}

          {loading && (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.primaryDark} />
              <Text maxFontSizeMultiplier={1.35} style={styles.loadingText}>Reading the research…</Text>
            </View>
          )}
          {error && <Text maxFontSizeMultiplier={1.35} style={styles.error}>{error}</Text>}

          {!loading && result && (
            <View style={styles.card}>
              <Text maxFontSizeMultiplier={1.35} style={styles.qLabel}>YOU ASKED</Text>
              <Text maxFontSizeMultiplier={1.35} style={styles.qText}>{result.question}</Text>
              {result.kind === 'answer' ? (
                <>
                  <Text maxFontSizeMultiplier={1.35} style={styles.answer}>{result.answer}</Text>
                  <Text maxFontSizeMultiplier={1.35} style={styles.note}>
                    Drawn only from the articles below. Open them to check the details before you apply it.
                  </Text>
                </>
              ) : (
                <Text maxFontSizeMultiplier={1.35} style={styles.answer}>
                  {result.sources.length
                    ? "The articles in the library don't directly answer this. These are the closest matches:"
                    : "Nothing in the library matches this yet. Try asking with different words."}
                </Text>
              )}
            </View>
          )}

          {!loading && result && result.kind === 'notCovered' && (
            <View style={styles.requestBox}>
              {requestState === 'sent' ? (
                <Text maxFontSizeMultiplier={1.35} style={styles.requestSent}>
                  ✓ Thanks! Your question was sent to EBP-SLP.
                </Text>
              ) : (
                <>
                  <Text maxFontSizeMultiplier={1.35} style={styles.requestLabel}>
                    Didn't answer your question? Send it to EBP-SLP and we'll try to add an article on it next month!
                  </Text>
                  <TextInput
                    style={styles.requestInput}
                    value={requestText}
                    onChangeText={setRequestText}
                    multiline
                    maxLength={500}
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel="Question to send"
                  />
                  <Text maxFontSizeMultiplier={1.35} style={styles.requestNote}>Please don't include names or other patient details.</Text>
                  <Pressable
                    style={[styles.requestBtn, (!requestText.trim() || requestState === 'sending') && { opacity: 0.5 }]}
                    onPress={sendRequest}
                    disabled={!requestText.trim() || requestState === 'sending'}
                    accessibilityRole="button"
                  >
                    <Text maxFontSizeMultiplier={1.35} style={styles.requestBtnText}>
                      {requestState === 'sending' ? 'Sending…' : '✉️  Send to EBP-SLP'}
                    </Text>
                  </Pressable>
                </>
              )}
            </View>
          )}

          {!loading && result && result.sources.length > 0 && (
            <View style={{ gap: 8 }}>
              <Text accessibilityRole="header" maxFontSizeMultiplier={1.35} style={styles.sectionLabel}>
                {result.kind === 'answer' ? 'SOURCES' : 'CLOSEST ARTICLES'}
              </Text>
              {result.sources.map((s, i) => {
                if (result.kind === 'answer' && !result.cited.includes(i + 1)) return null;
                const ev = EVIDENCE_COLORS[s.evidenceLevel as Article['evidenceLevel']];
                return (
                  <Pressable key={s.id} style={styles.source} onPress={() => openArticle(s)} accessibilityRole="button">
                    <Text maxFontSizeMultiplier={1.35} style={styles.sourceNum}>[{i + 1}]</Text>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text maxFontSizeMultiplier={1.35} style={styles.sourceTitle} numberOfLines={2}>{s.shortTitle}</Text>
                      <Text maxFontSizeMultiplier={1.35} style={styles.sourceMeta}>
                        {s.authorShort}, {s.year} · {s.peds ? 'Pediatric' : 'Adult'}
                      </Text>
                      {ev && (
                        <View style={[styles.evBadge, { backgroundColor: ev.bg }]}>
                          <Text maxFontSizeMultiplier={1.35} style={[styles.evText, { color: ev.text }]}>
                            {EVIDENCE_LABELS[s.evidenceLevel as Article['evidenceLevel']]}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text accessibilityElementsHidden importantForAccessibility="no" maxFontSizeMultiplier={1.35} style={styles.chev}>›</Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {!result && !loading && (
            <View style={{ gap: 8 }}>
              <Text accessibilityRole="header" maxFontSizeMultiplier={1.35} style={styles.sectionLabel}>TRY ASKING</Text>
              {examples.map((ex) => (
                <Pressable key={ex} style={styles.example} onPress={() => { setQuestion(ex); ask(ex); }} accessibilityRole="button">
                  <Text maxFontSizeMultiplier={1.35} style={styles.exampleText}>{ex}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  back: { fontFamily: 'Quicksand_600SemiBold', fontSize: 15, color: colors.primaryDark, width: 60 },
  title: { fontFamily: 'Quicksand_700Bold', fontSize: 17, color: colors.text },
  scroll: { padding: 16, gap: 14, paddingBottom: 48 },
  intro: { fontFamily: 'Quicksand_500Medium', fontSize: 14, lineHeight: 20, color: colors.textMuted },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  inputWrap: { flex: 1, justifyContent: 'center' },
  clearBtn: {
    position: 'absolute', right: 8, top: 12, width: 24, height: 24, borderRadius: 12,
    backgroundColor: colors.border, alignItems: 'center', justifyContent: 'center',
  },
  clearBtnText: { fontSize: 12, color: colors.text, fontFamily: 'Quicksand_700Bold' },
  requestBox: { backgroundColor: colors.pastelBlue, borderRadius: 16, padding: 14, gap: 8 },
  requestLabel: { fontFamily: 'Quicksand_700Bold', fontSize: 14, lineHeight: 19, color: colors.text },
  requestInput: {
    minHeight: 60, borderRadius: 12, backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 10,
    fontFamily: 'Quicksand_500Medium', fontSize: 14, color: colors.text, textAlignVertical: 'top',
  },
  requestNote: { fontFamily: 'Quicksand_500Medium', fontSize: 11, color: colors.textMuted },
  requestBtn: { backgroundColor: colors.primaryDark, borderRadius: 12, paddingVertical: 12, alignItems: 'center', minHeight: 44, justifyContent: 'center' },
  requestBtnText: { fontFamily: 'Quicksand_700Bold', fontSize: 14, color: '#fff' },
  requestSent: { fontFamily: 'Quicksand_700Bold', fontSize: 14, color: colors.text },
  input: {
    paddingRight: 40,
    minHeight: 48, maxHeight: 120, borderRadius: 14, borderWidth: 1.5, borderColor: colors.border,
    backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 12,
    fontFamily: 'Quicksand_500Medium', fontSize: 15, color: colors.text,
  },
  askBtn: { height: 48, paddingHorizontal: 18, borderRadius: 14, backgroundColor: colors.primaryDark, justifyContent: 'center' },
  askBtnText: { fontFamily: 'Quicksand_700Bold', fontSize: 15, color: '#fff' },
  quota: { fontFamily: 'Quicksand_600SemiBold', fontSize: 12, color: colors.textMuted, marginTop: -6 },
  loading: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 8 },
  loadingText: { fontFamily: 'Quicksand_600SemiBold', fontSize: 14, color: colors.textMuted },
  error: { fontFamily: 'Quicksand_600SemiBold', fontSize: 14, color: '#B91C1C' },
  card: { backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1.5, borderColor: colors.primaryLight, padding: 16, gap: 8 },
  qLabel: { fontFamily: 'Quicksand_700Bold', fontSize: 11, letterSpacing: 1, color: colors.primaryDark },
  qText: { fontFamily: 'Quicksand_700Bold', fontSize: 15, color: colors.text },
  answer: { fontFamily: 'Quicksand_500Medium', fontSize: 15, lineHeight: 22, color: colors.text },
  note: { fontFamily: 'Quicksand_500Medium', fontSize: 12, lineHeight: 17, color: colors.textMuted },
  sectionLabel: { fontFamily: 'Quicksand_700Bold', fontSize: 11, letterSpacing: 1, color: colors.textMuted },
  source: {
    flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: colors.surface,
    borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 12, minHeight: 44,
  },
  sourceNum: { fontFamily: 'Quicksand_700Bold', fontSize: 14, color: colors.primaryDark },
  sourceTitle: { fontFamily: 'Quicksand_700Bold', fontSize: 14, color: colors.text },
  sourceMeta: { fontFamily: 'Quicksand_500Medium', fontSize: 12, color: colors.textMuted },
  evBadge: { alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  evText: { fontFamily: 'Quicksand_700Bold', fontSize: 11 },
  chev: { fontSize: 22, color: colors.textMuted },
  example: { backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14, minHeight: 44 },
  exampleText: { fontFamily: 'Quicksand_600SemiBold', fontSize: 14, color: colors.primaryDeep },
});
