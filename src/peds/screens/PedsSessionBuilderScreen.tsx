// ─── Pediatric Session Builder ────────────────────────────────────────────────
// Pediatric twin of SessionBuilderScreen: age range filter (drives the goal
// list), pediatric settings + service delivery, activity style, cueing approach
// and pediatric cue types. Output is the same plan format as the adult app.

import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator, Alert,
  TextInput, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from '@/theme/colors';
import { text } from '@/theme/typography';
import { getPedsArticleById } from '../pedsArticles';
import { generatePedsSessionPlan } from '../pedsSessionPlan';
import {
  AGE_RANGES, PEDS_SESSION_LENGTHS, PEDS_SEVERITIES, PEDS_SETTINGS, SERVICE_DELIVERY,
  DEFAULT_DELIVERY_BY_SETTING, DIAGNOSIS_CONTEXTS, ACTIVITY_STYLES, CUEING_APPROACHES,
  PEDS_CUE_TYPES, DEFAULT_CUES_BY_AREA, PEDS_MATERIALS, getPedsGoals, ageLabel,
} from '../options';
import type { AgeRangeId } from '../types';

const PROFILE_TO_PEDS_SETTING: Record<string, string> = {
  School: 'School',
  'Private practice': 'Private practice',
  Outpatient: 'Outpatient clinic',
  'Home health': 'Home health',
  Telepractice: 'Telepractice',
};

const Pills: React.FC<{ options: string[]; selected: string; onSelect: (v: string) => void }> = ({ options, selected, onSelect }) => (
  <View style={styles.pillGroup}>
    {options.map((o) => (
      <Pressable key={o} style={[styles.pill, selected === o && styles.pillActive]} onPress={() => onSelect(o)}>
        <Text allowFontScaling={false} style={[styles.pillText, selected === o && styles.pillTextActive]}>{o}</Text>
      </Pressable>
    ))}
  </View>
);

const MultiPills: React.FC<{ options: string[]; selected: string[]; onToggle: (v: string) => void }> = ({ options, selected, onToggle }) => (
  <View style={styles.pillGroup}>
    {options.map((o) => {
      const on = selected.includes(o);
      return (
        <Pressable key={o} style={[styles.pill, on && styles.pillActive]} onPress={() => onToggle(o)}>
          <Text allowFontScaling={false} style={[styles.pillText, on && styles.pillTextActive]}>{o}</Text>
        </Pressable>
      );
    })}
  </View>
);

const CheckList: React.FC<{ options: { label: string; hint?: string }[]; selected: string[]; onToggle: (v: string) => void }> = ({ options, selected, onToggle }) => (
  <View style={styles.listWrap}>
    {options.map((o, i) => {
      const on = selected.includes(o.label);
      return (
        <Pressable
          key={o.label}
          style={[styles.listRow, on && styles.listRowActive, i === options.length - 1 && { borderBottomWidth: 0 }]}
          onPress={() => onToggle(o.label)}
        >
          <View style={[styles.checkBox, on && styles.checkBoxActive]}>
            {on && <Text allowFontScaling={false} style={styles.checkMark}>✓</Text>}
          </View>
          <View style={{ flex: 1 }}>
            <Text allowFontScaling={false} style={[styles.listText, on && styles.listTextActive]}>{o.label}</Text>
            {!!o.hint && <Text allowFontScaling={false} style={styles.listHint}>{o.hint}</Text>}
          </View>
        </Pressable>
      );
    })}
  </View>
);

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export const PedsSessionBuilderScreen: React.FC = () => {
  const router = useRouter();
  const { articleId } = useLocalSearchParams<{ articleId: string }>();
  const article = getPedsArticleById(articleId);
  const primaryArea = article?.areas[0] ?? 'Language';

  const [ageRange, setAgeRange] = useState<AgeRangeId>(article?.ageRanges[0] ?? 'preschool');
  const [sessionLength, setSessionLength] = useState('30 min');
  const [severity, setSeverity] = useState('Moderate');
  const [setting, setSetting] = useState('School');
  const [serviceDelivery, setServiceDelivery] = useState('Individual');
  const [diagnosisContext, setDiagnosisContext] = useState(DIAGNOSIS_CONTEXTS[0]);
  const [activityStyle, setActivityStyle] = useState('Play-based');
  const [cueingApproach, setCueingApproach] = useState(CUEING_APPROACHES[0]);
  const [cueTypes, setCueTypes] = useState<string[]>(DEFAULT_CUES_BY_AREA[primaryArea] ?? []);
  const [materials, setMaterials] = useState<string[]>(['Toys', 'Picture cards']);
  const [customMaterials, setCustomMaterials] = useState<string[]>([]);
  const [customInput, setCustomInput] = useState('');
  const [loading, setLoading] = useState(false);

  // Goals: union of every area the article covers, filtered by the age picked.
  const goals = useMemo(() => {
    if (!article) return [];
    const seen = new Set<string>();
    article.areas.forEach((a) => getPedsGoals(a, ageRange).forEach((g) => seen.add(g)));
    return [...seen];
  }, [article, ageRange]);
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  // Drop selections that no longer fit the new age range; pick the first one by default.
  useEffect(() => {
    setSelectedGoals((prev) => {
      const kept = prev.filter((g) => goals.includes(g));
      return kept.length ? kept : goals.slice(0, 1);
    });
  }, [goals]);

  // Age-sensible defaults for activity style.
  useEffect(() => {
    if (ageRange === 'birth-2') setActivityStyle('Routine-based (home)');
    else if (ageRange === 'preschool') setActivityStyle('Play-based');
    else if (ageRange === 'middle' || ageRange === 'high') setActivityStyle('Curriculum / classroom');
  }, [ageRange]);

  useEffect(() => {
    (async () => {
      try {
        const [settingsRaw, profileRaw] = await Promise.all([
          AsyncStorage.getItem('ebp_slp_settings_v1'),
          AsyncStorage.getItem('ebp_slp_profile_v1'),
        ]);
        if (settingsRaw) {
          const s = JSON.parse(settingsRaw);
          if (PEDS_SESSION_LENGTHS.includes(s.defaultSessionLength)) setSessionLength(s.defaultSessionLength);
        }
        if (profileRaw) {
          const mapped = PROFILE_TO_PEDS_SETTING[JSON.parse(profileRaw).setting];
          if (mapped) chooseSetting(mapped);
        }
      } catch {}
    })();
  }, []);

  const chooseSetting = (s: string) => {
    setSetting(s);
    const d = DEFAULT_DELIVERY_BY_SETTING[s];
    if (d) setServiceDelivery(d);
  };

  const addCustomMaterial = () => {
    const t = customInput.trim();
    if (!t) return;
    if (![...PEDS_MATERIALS, ...customMaterials].some((m) => m.toLowerCase() === t.toLowerCase())) {
      setCustomMaterials((p) => [...p, t]);
      setMaterials((p) => [...p, t]);
    }
    setCustomInput('');
  };

  const handleGenerate = async () => {
    if (!article) return;
    if (selectedGoals.length === 0) {
      Alert.alert('Select a goal', 'Please select at least one goal target.');
      return;
    }
    setLoading(true);
    try {
      const plan = await generatePedsSessionPlan(article, {
        sessionLength, ageRange: ageLabel(ageRange), severity, setting, serviceDelivery,
        diagnosisContext, activityStyle, cueingApproach, cueTypes,
        functionalGoal: selectedGoals.join(', '), materials,
      });
      router.push({ pathname: '/session/plan', params: { planJson: JSON.stringify(plan), articleId: article.id } });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      Alert.alert(
        message.startsWith('API_ERROR') ? 'Connection Error' : 'Error',
        message.startsWith('API_ERROR')
          ? 'Could not reach the server. Please check your network and try again.'
          : 'Something went wrong generating the plan. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  if (!article) {
    return (
      <SafeAreaView style={styles.container}>
        <Text allowFontScaling={false} style={{ padding: 24, color: colors.textMuted }}>Article not found.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()}>
          <Text allowFontScaling={false} style={styles.backText}>← Article</Text>
        </Pressable>
        <Text allowFontScaling={false} style={styles.screenTitle}>Build pediatric session</Text>
        <View style={{ width: 60 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={styles.citationBanner}>
            <Text allowFontScaling={false} style={styles.citationText}>
              <Text allowFontScaling={false} style={styles.citationLabel}>Built on: </Text>
              {article.shortTitle} · {article.authorShort} ({article.year})
            </Text>
          </View>

          <View style={styles.phiBanner}>
            <Text allowFontScaling={false} style={styles.phiIcon}>🛡</Text>
            <View style={{ flex: 1 }}>
              <Text allowFontScaling={false} style={styles.phiBold}>Do not enter student or patient information.</Text>
              <Text allowFontScaling={false} style={styles.phiBody}>
                No names, birthdays, student IDs or school names. EBP-SLP is a clinical reference tool, not an IEP or documentation system.
              </Text>
            </View>
          </View>

          <View style={styles.formGroup}>
            <Text allowFontScaling={false} style={styles.label}>Age range</Text>
            <View style={styles.pillGroup}>
              {AGE_RANGES.map((a) => {
                const on = ageRange === a.id;
                const inStudy = article.ageRanges.includes(a.id);
                return (
                  <Pressable key={a.id} style={[styles.pill, on && styles.pillActive]} onPress={() => setAgeRange(a.id)}>
                    <Text allowFontScaling={false} style={[styles.pillText, on && styles.pillTextActive]}>
                      {a.label}{inStudy ? '  ★' : ''}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text allowFontScaling={false} style={styles.helperText}>★ = ages studied in this article. Goals below update for the age you pick.</Text>
          </View>

          <View style={styles.formGroup}>
            <Text allowFontScaling={false} style={styles.label}>Goal targets</Text>
            {goals.length === 0 ? (
              <Text allowFontScaling={false} style={styles.helperText}>No suggested goals for this age in this area — try another age range.</Text>
            ) : (
              <CheckList options={goals.map((g) => ({ label: g }))} selected={selectedGoals} onToggle={(g) => setSelectedGoals((p) => toggle(p, g))} />
            )}
          </View>

          <View style={styles.formGroup}>
            <Text allowFontScaling={false} style={styles.label}>Setting</Text>
            <Pills options={PEDS_SETTINGS} selected={setting} onSelect={chooseSetting} />
          </View>

          <View style={styles.formGroup}>
            <Text allowFontScaling={false} style={styles.label}>Service delivery</Text>
            <Pills options={SERVICE_DELIVERY} selected={serviceDelivery} onSelect={setServiceDelivery} />
          </View>

          <View style={styles.formGroup}>
            <Text allowFontScaling={false} style={styles.label}>Session length</Text>
            <Pills options={PEDS_SESSION_LENGTHS} selected={sessionLength} onSelect={setSessionLength} />
          </View>

          <View style={styles.formGroup}>
            <Text allowFontScaling={false} style={styles.label}>Severity</Text>
            <Pills options={PEDS_SEVERITIES} selected={severity} onSelect={setSeverity} />
          </View>

          <View style={styles.formGroup}>
            <Text allowFontScaling={false} style={styles.label}>Clinical context</Text>
            <Pills options={DIAGNOSIS_CONTEXTS} selected={diagnosisContext} onSelect={setDiagnosisContext} />
          </View>

          <View style={styles.formGroup}>
            <Text allowFontScaling={false} style={styles.label}>Activity style</Text>
            <Pills options={ACTIVITY_STYLES} selected={activityStyle} onSelect={setActivityStyle} />
          </View>

          <View style={styles.formGroup}>
            <Text allowFontScaling={false} style={styles.label}>Cueing approach</Text>
            <Pills options={CUEING_APPROACHES} selected={cueingApproach} onSelect={setCueingApproach} />
          </View>

          <View style={styles.formGroup}>
            <Text allowFontScaling={false} style={styles.label}>Cue types to use</Text>
            <CheckList options={PEDS_CUE_TYPES} selected={cueTypes} onToggle={(c) => setCueTypes((p) => toggle(p, c))} />
            <Text allowFontScaling={false} style={styles.helperText}>The plan turns these into a cueing hierarchy and shows when to fade them.</Text>
          </View>

          <View style={styles.formGroup}>
            <Text allowFontScaling={false} style={styles.label}>Materials available</Text>
            <MultiPills options={[...PEDS_MATERIALS, ...customMaterials]} selected={materials} onToggle={(m) => setMaterials((p) => toggle(p, m))} />
            <View style={styles.customRow}>
              <TextInput allowFontScaling={false}
                style={styles.customInput}
                placeholder="Add your own (e.g. bubbles, Play-Doh)"
                placeholderTextColor={colors.textMuted}
                value={customInput}
                onChangeText={setCustomInput}
                onSubmitEditing={addCustomMaterial}
                returnKeyType="done"
              />
              <Pressable style={[styles.addBtn, !customInput.trim() && { backgroundColor: colors.border }]} onPress={addCustomMaterial} disabled={!customInput.trim()}>
                <Text allowFontScaling={false} style={styles.addBtnText}>+ Add</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.aiDisclaimer}>
            <Text allowFontScaling={false} style={{ fontSize: 16 }}>⚠️</Text>
            <Text allowFontScaling={false} style={styles.aiDisclaimerText}>
              AI can make mistakes. As the licensed SLP, you are responsible for all clinical decisions. Always review the generated plan before use.
            </Text>
          </View>

          <Pressable style={[styles.generateBtn, loading && { backgroundColor: colors.textMuted }]} onPress={handleGenerate} disabled={loading}>
            {loading ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <ActivityIndicator color={colors.surface} size="small" />
                <Text allowFontScaling={false} style={styles.generateBtnText}>Generating…</Text>
              </View>
            ) : (
              <Text allowFontScaling={false} style={styles.generateBtnText}>⚡  Generate session plan</Text>
            )}
          </Pressable>
          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10 },
  backText: { ...text.body, color: colors.primary, fontFamily: 'Quicksand_600SemiBold' },
  screenTitle: { ...text.h3, color: colors.text },
  scroll: { paddingHorizontal: 20 },
  citationBanner: { backgroundColor: colors.primaryLighter, borderRadius: 12, padding: 12, marginBottom: 12 },
  citationLabel: { fontFamily: 'Quicksand_700Bold', color: colors.primaryDeep },
  citationText: { ...text.bodySmall, color: colors.primaryDeep, lineHeight: 18 },
  phiBanner: { flexDirection: 'row', gap: 10, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#86EFAC', borderRadius: 12, padding: 12, marginBottom: 20, alignItems: 'flex-start' },
  phiIcon: { fontSize: 18 },
  phiBold: { ...text.bodySmall, fontFamily: 'Quicksand_700Bold', color: '#166534', marginBottom: 2 },
  phiBody: { ...text.bodySmall, color: '#166534', lineHeight: 17 },
  formGroup: { marginBottom: 24 },
  label: { ...text.label, color: colors.text, marginBottom: 10 },
  pillGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border },
  pillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillText: { ...text.bodySmall, color: colors.textMuted, fontFamily: 'Quicksand_600SemiBold' },
  pillTextActive: { color: colors.surface },
  listWrap: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 14, overflow: 'hidden' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  listRowActive: { backgroundColor: colors.primaryLighter },
  listText: { ...text.body, color: colors.textMuted },
  listTextActive: { color: colors.primaryDeep, fontFamily: 'Quicksand_600SemiBold' },
  listHint: { ...text.caption, color: colors.textMuted, marginTop: 2 },
  checkBox: { width: 20, height: 20, borderRadius: 5, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  checkBoxActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkMark: { color: colors.surface, fontSize: 12, fontFamily: 'Quicksand_700Bold', lineHeight: 16 },
  helperText: { ...text.caption, color: colors.textMuted, marginTop: 8, lineHeight: 16 },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  customInput: { flex: 1, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, color: colors.text, ...text.bodySmall, fontFamily: 'Quicksand_600SemiBold' },
  addBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.primary },
  addBtnText: { ...text.bodySmall, color: colors.surface, fontFamily: 'Quicksand_600SemiBold' },
  aiDisclaimer: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FCD34D', borderRadius: 12, padding: 12, marginTop: 4 },
  aiDisclaimerText: { flex: 1, ...text.caption, color: '#92400E', lineHeight: 18, fontFamily: 'Quicksand_500Medium' },
  generateBtn: { backgroundColor: colors.primaryDark, borderRadius: 16, paddingVertical: 18, alignItems: 'center', marginTop: 16 },
  generateBtnText: { ...text.h4, color: colors.surface },
});
