// ─── Pediatric Session Builder ────────────────────────────────────────────────
// Same layout, components and styles as the adult SessionBuilderScreen (they
// are imported from it), plus the pediatric fields: age range (filters the goal
// list), service delivery, clinical context, activity style, cueing approach
// and pediatric cue types. Output is the same plan format as the adult app.

import { recordPlanGenerated } from '@/config/freePlans';
import { markNotifPromptEarned } from '@/services/notifPrompt';
import { FreePlanBanner } from '@/components/FreePlanBanner';
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, Alert, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from '@/theme/colors';
import {
  PillGroup, MultiPillGroup, DropdownSelect, CheckList, GeneratingBar, builderStyles as styles,
  SmartGoalBox, DropdownWithOther, CueTypePicker, resolveCueingApproach,
} from '@/screens/SessionBuilderScreen';
import { getPedsArticleById } from '../pedsArticles';
import { generatePedsSessionPlan } from '../pedsSessionPlan';
import {
  AGE_RANGES, PEDS_SESSION_LENGTHS, PEDS_SEVERITIES, PEDS_SETTINGS, SERVICE_DELIVERY,
  DEFAULT_DELIVERY_BY_SETTING, DIAGNOSIS_CONTEXTS, ACTIVITY_STYLES, CUEING_APPROACHES,
  PEDS_CUE_TYPES, DEFAULT_CUES_BY_AREA, PEDS_MATERIALS, getPedsGoals,
} from '../options';

const PROFILE_TO_PEDS_SETTING: Record<string, string> = {
  School: 'School',
  'Private practice': 'Private practice',
  Outpatient: 'Outpatient clinic',
  'Home health': 'Home health',
  Telepractice: 'Telepractice',
};

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export const PedsSessionBuilderScreen: React.FC = () => {
  const router = useRouter();
  const { articleId } = useLocalSearchParams<{ articleId: string }>();
  const article = getPedsArticleById(articleId);
  const primaryArea = article?.areas[0] ?? 'Language';

  const firstAge = AGE_RANGES.find((a) => article?.ageRanges.includes(a.id)) ?? AGE_RANGES[1];
  const [ageLabelSel, setAgeLabelSel] = useState(firstAge.label);
  const ageRange = AGE_RANGES.find((a) => a.label === ageLabelSel)!.id;

  const [sessionLength, setSessionLength] = useState('30 min');
  const [severity, setSeverity] = useState('Moderate');
  const [setting, setSetting] = useState('School');
  const [serviceDelivery, setServiceDelivery] = useState('Individual');
  const [diagnosisContext, setDiagnosisContext] = useState(DIAGNOSIS_CONTEXTS[0]);
  const [activityStyle, setActivityStyle] = useState('Play-based');
  const [cueingApproach, setCueingApproach] = useState(CUEING_APPROACHES[0]);
  const [otherApproach, setOtherApproach] = useState('');
  const [customCues, setCustomCues] = useState<string[]>([]);
  const [clinicianGoal, setClinicianGoal] = useState('');
  const [cueTypes, setCueTypes] = useState<string[]>(DEFAULT_CUES_BY_AREA[primaryArea] ?? []);
  const [materials, setMaterials] = useState<string[]>(['Toys', 'Picture cards']);
  const [customMaterials, setCustomMaterials] = useState<string[]>([]);
  const [customInput, setCustomInput] = useState('');
  const [loading, setLoading] = useState(false);

  // Goals: every area the article covers, filtered by the age picked.
  const goals = useMemo(() => {
    if (!article) return [];
    const seen = new Set<string>();
    article.areas.forEach((a) => getPedsGoals(a, ageRange).forEach((g) => seen.add(g)));
    return [...seen];
  }, [article, ageRange]);
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  useEffect(() => {
    setSelectedGoals((prev) => {
      const kept = prev.filter((g) => goals.includes(g));
      return kept.length ? kept : goals.slice(0, 1);
    });
  }, [goals]);

  // Age-sensible default activity style.
  useEffect(() => {
    if (ageRange === 'birth-2') setActivityStyle('Routine-based (home)');
    else if (ageRange === 'preschool') setActivityStyle('Play-based');
    else if (ageRange === 'middle' || ageRange === 'high' || ageRange === 'adult') setActivityStyle('Curriculum / classroom');
  }, [ageRange]);

  const chooseSetting = (v: string) => {
    setSetting(v);
    const d = DEFAULT_DELIVERY_BY_SETTING[v];
    if (d) setServiceDelivery(d);
  };

  useEffect(() => {
    (async () => {
      try {
        const [settingsRaw, profileRaw] = await Promise.all([
          AsyncStorage.getItem('ebp_slp_settings_v1'),
          AsyncStorage.getItem('ebp_slp_profile_v1'),
        ]);
        if (settingsRaw) {
          const st = JSON.parse(settingsRaw);
          if (PEDS_SESSION_LENGTHS.includes(st.defaultSessionLength)) setSessionLength(st.defaultSessionLength);
        }
        if (profileRaw) {
          const mapped = PROFILE_TO_PEDS_SETTING[JSON.parse(profileRaw).setting];
          if (mapped) chooseSetting(mapped);
        }
      } catch {}
    })();
  }, []);

  const addCustomMaterial = () => {
    const t = customInput.trim();
    if (!t) return;
    if (![...PEDS_MATERIALS, ...customMaterials].some((m) => m.toLowerCase() === t.toLowerCase())) {
      setCustomMaterials((p) => [...p, t]);
      setMaterials((p) => [...p, t]);
    }
    setCustomInput('');
  };

  const deleteCustomMaterial = (m: string) => {
    Alert.alert('Remove material?', `Remove "${m}" from your materials?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          setCustomMaterials((p) => p.filter((x) => x !== m));
          setMaterials((p) => p.filter((x) => x !== m));
        },
      },
    ]);
  };

  const handleGenerate = async () => {
    if (!article) return;
    if (selectedGoals.length === 0) {
      Alert.alert('Select a goal', 'Please select at least one functional goal target.');
      return;
    }
    const approach = resolveCueingApproach(cueingApproach, otherApproach);
    if (!approach) {
      Alert.alert('Cueing approach', 'Type your cueing approach under "Other", or pick one from the list.');
      return;
    }
    setLoading(true);
    try {
      const generated = await generatePedsSessionPlan(article, {
        sessionLength, ageRange: ageLabelSel, severity, setting, serviceDelivery,
        diagnosisContext, activityStyle, cueingApproach: approach, cueTypes,
        functionalGoal: selectedGoals.join(', '), materials,
      });
      markNotifPromptEarned();
      await recordPlanGenerated(); // counts toward the free plans (no-op for subscribers)
      // Clinician-only extras ride along with the plan (never sent to the AI).
      const plan = { ...generated, clinicianGoal: clinicianGoal.trim() || undefined, sessionCues: cueTypes };
      router.push({ pathname: '/session/plan', params: { planJson: JSON.stringify(plan), articleId: article.id } });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      if (message.startsWith('API_ERROR')) {
        Alert.alert('Connection Error', 'Could not reach the server. Please check your network and try again.');
      } else {
        Alert.alert('Error', 'Something went wrong generating the plan. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  if (!article) {
    return (
      <SafeAreaView style={styles.container}>
        <Text maxFontSizeMultiplier={1.35} style={{ padding: 24, color: colors.textMuted }}>Article not found.</Text>
      </SafeAreaView>
    );
  }

  const studiedAges = AGE_RANGES.filter((a) => article.ageRanges.includes(a.id)).map((a) => a.short).join(', ');

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" onPress={() => router.back()}>
          <Text maxFontSizeMultiplier={1.35} style={styles.backText}>← Article</Text>
        </Pressable>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.35} style={styles.screenTitle}>Build session</Text>
        <View style={{ width: 60 }} />
      </View>
      <FreePlanBanner />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}
      >
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        {/* Citation banner */}
        <View style={styles.citationBanner}>
          <Text maxFontSizeMultiplier={1.35} style={styles.citationText}>
            <Text maxFontSizeMultiplier={1.35} style={styles.citationLabel}>Built on: </Text>
            {article.shortTitle} · {article.authorShort} ({article.year})
          </Text>
        </View>

        {/* PHI warning */}
        <View style={styles.phiBanner}>
          <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.phiIcon}>🛡</Text>
          <View style={{ flex: 1 }}>
            <Text maxFontSizeMultiplier={1.35} style={styles.phiBold}>Do not enter patient information.</Text>
            <Text maxFontSizeMultiplier={1.35} style={styles.phiBody}>
              No names, dates of birth, student IDs, school names or other identifiers. EBP-SLP is a clinical reference tool, not a documentation system.
            </Text>
          </View>
        </View>

        {/* Session length */}
        <View style={styles.formGroup}>
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Session length</Text>
          <PillGroup options={PEDS_SESSION_LENGTHS} selected={sessionLength} onSelect={setSessionLength} />
        </View>

        {/* Severity */}
        <View style={styles.formGroup}>
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Patient severity</Text>
          <PillGroup options={PEDS_SEVERITIES} selected={severity} onSelect={setSeverity} />
        </View>

        {/* Setting */}
        <View style={styles.formGroup}>
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Setting</Text>
          <PillGroup options={PEDS_SETTINGS} selected={setting} onSelect={chooseSetting} />
        </View>

        {/* Service delivery */}
        <View style={styles.formGroup}>
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Service delivery</Text>
          <PillGroup options={SERVICE_DELIVERY} selected={serviceDelivery} onSelect={setServiceDelivery} />
        </View>

        {/* Age range */}
        <View style={styles.formGroup}>
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Age range</Text>
          <DropdownSelect options={AGE_RANGES.map((a) => a.label)} selected={ageLabelSel} onSelect={setAgeLabelSel} />
          {!!studiedAges && (
            <Text maxFontSizeMultiplier={1.35} style={styles.helperText}>Ages studied in this article: {studiedAges}</Text>
          )}
        </View>

        {/* Functional goal — multi-select, filtered by age */}
        <View style={styles.formGroup}>
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Your goal</Text>
          <SmartGoalBox
            value={clinicianGoal}
            onChange={setClinicianGoal}
            placeholder="e.g. Student will produce /s/ in initial position of words with 80% accuracy given min cues across 3 consecutive sessions by the end of the IEP period."
          />
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Functional goal targets</Text>
          <Text maxFontSizeMultiplier={1.35} style={[styles.helperText, { marginBottom: 10 }]}>
            Select one or more goal areas for this session. These shape the plan, and update for the age range you pick.
          </Text>
          {goals.length === 0 ? (
            <Text maxFontSizeMultiplier={1.35} style={styles.helperText}>No suggested goals for this age in this area — try another age range.</Text>
          ) : (
            <CheckList options={goals.map((g) => ({ label: g }))} selected={selectedGoals} onToggle={(g) => setSelectedGoals((p) => toggle(p, g))} />
          )}
        </View>

        {/* Clinical context (the pediatric counterpart of time post-onset) */}
        <View style={styles.formGroup}>
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Clinical context</Text>
          <DropdownSelect options={DIAGNOSIS_CONTEXTS} selected={diagnosisContext} onSelect={setDiagnosisContext} />
        </View>

        {/* Activity style */}
        <View style={styles.formGroup}>
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Activity style</Text>
          <PillGroup options={ACTIVITY_STYLES} selected={activityStyle} onSelect={setActivityStyle} />
        </View>

        {/* Cueing approach */}
        <View style={styles.formGroup}>
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Cueing approach</Text>
          <DropdownWithOther
            options={CUEING_APPROACHES}
            selected={cueingApproach}
            onSelect={setCueingApproach}
            otherText={otherApproach}
            onOtherText={setOtherApproach}
            otherPlaceholder="Describe your cueing approach"
          />
        </View>

        {/* Cue types */}
        <View style={styles.formGroup}>
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Cue types to use</Text>
          <Text maxFontSizeMultiplier={1.35} style={[styles.helperText, { marginBottom: 10 }]}>
            Pick the cues you want to use, or add your own. The plan orders them into a cueing hierarchy and shows when to fade them.
          </Text>
          <CueTypePicker
            options={PEDS_CUE_TYPES}
            selected={cueTypes}
            onChange={setCueTypes}
            custom={customCues}
            onCustomChange={setCustomCues}
            placeholder="Add your own cue (e.g. visual timer)"
          />
        </View>

        {/* Materials */}
        <View style={styles.formGroup}>
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Materials available</Text>
          <MultiPillGroup
            options={[...PEDS_MATERIALS, ...customMaterials]}
            selected={materials}
            onToggle={(m) => setMaterials((p) => toggle(p, m))}
            deletable={customMaterials}
            onDelete={deleteCustomMaterial}
          />
          <Text maxFontSizeMultiplier={1.35} style={styles.helperText}>Press and hold a material you typed in to remove it.</Text>
          <View style={styles.customMaterialRow}>
            <TextInput maxFontSizeMultiplier={1.35}
              style={styles.customMaterialInput}
              placeholder="Add your own (e.g. bubbles, Play-Doh)"
              placeholderTextColor={colors.textMuted}
              value={customInput}
              onChangeText={setCustomInput}
              onSubmitEditing={addCustomMaterial}
              returnKeyType="done"
            />
            <Pressable accessibilityRole="button"
              style={[styles.addMaterialButton, !customInput.trim() && styles.addMaterialButtonDisabled]}
              onPress={addCustomMaterial}
              disabled={!customInput.trim()}
            >
              <Text maxFontSizeMultiplier={1.35} style={styles.addMaterialButtonText}>+ Add</Text>
            </Pressable>
          </View>
        </View>

        {/* AI disclaimer */}
        <View style={styles.aiDisclaimerBanner}>
          <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.aiDisclaimerIcon}>⚠️</Text>
          <Text maxFontSizeMultiplier={1.35} style={styles.aiDisclaimerText}>
            AI can make mistakes. As the licensed SLP, you are responsible for all clinical decisions. Always review the generated plan before use.
          </Text>
        </View>

        {/* Generate button */}
        <Pressable accessibilityRole="button" style={[styles.generateBtn, loading && styles.generateBtnDisabled]} onPress={handleGenerate} disabled={loading}>
          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={colors.surface} size="small" />
              <Text maxFontSizeMultiplier={1.35} style={styles.generateBtnText}>Generating…</Text>
            </View>
          ) : (
            <Text maxFontSizeMultiplier={1.35} style={styles.generateBtnText}>⚡  Generate session plan</Text>
          )}
        </Pressable>

        <GeneratingBar visible={loading} />

        <View style={{ height: 40 }} />
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};
