import { recordPlanGenerated } from '@/config/freePlans';
import { markNotifPromptEarned } from '@/services/notifPrompt';
import { FreePlanBanner } from '@/components/FreePlanBanner';
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Animated,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from '@/theme/colors';
import { text } from '@/theme/typography';
import { getArticleById } from '@/data/articles';
import {
  SESSION_LENGTHS,
  SEVERITIES,
  SETTINGS,
  TIME_POST_ONSET,
  MATERIALS,
  CUE_TYPES,
  CUEING_APPROACHES,
  getDefaultCuesForAreas,
  getGoalsForAreas,
  profileSettingToBuilderSetting,
  isCustomWorkSetting,
} from '@/data/sessionOptions';
import { generateSessionPlan, type SessionParams } from '@/services/claude';

// ─── Pill selector (single) ───────────────────────────────────────────────────
export const PillGroup: React.FC<{
  options: string[];
  selected: string;
  onSelect: (v: string) => void;
}> = ({ options, selected, onSelect }) => (
  <View style={styles.pillGroup}>
    {options.map((opt) => (
      <Pressable accessibilityState={{ selected: !!(selected === opt) }} accessibilityRole="button"
        key={opt}
        style={[styles.pill, selected === opt && styles.pillActive]}
        onPress={() => onSelect(opt)}
      >
        <Text maxFontSizeMultiplier={1.35} style={[styles.pillText, selected === opt && styles.pillTextActive]}>
          {opt}
        </Text>
      </Pressable>
    ))}
  </View>
);

// ─── Multi-select pill group ──────────────────────────────────────────────────
export const MultiPillGroup: React.FC<{
  options: string[];
  selected: string[];
  onToggle: (v: string) => void;
  deletable?: string[];
  onDelete?: (v: string) => void;
}> = ({ options, selected, onToggle, deletable, onDelete }) => (
  <View style={styles.pillGroup}>
    {options.map((opt) => {
      const active = selected.includes(opt);
      const canDelete = !!deletable?.includes(opt);
      return (
        <Pressable accessibilityState={{ selected: !!(active) }} accessibilityRole="button"
          key={opt}
          style={[styles.pill, active && styles.pillActive]}
          onPress={() => onToggle(opt)}
          onLongPress={canDelete ? () => onDelete?.(opt) : undefined}
          delayLongPress={400}
        >
          <Text maxFontSizeMultiplier={1.35} style={[styles.pillText, active && styles.pillTextActive]}>{opt}</Text>
        </Pressable>
      );
    })}
  </View>
);

// ─── Dropdown (simple scroll list) ───────────────────────────────────────────
export const DropdownSelect: React.FC<{
  options: string[];
  selected: string;
  onSelect: (v: string) => void;
}> = ({ options, selected, onSelect }) => (
  <View style={styles.dropdownWrap}>
    {options.map((opt) => (
      <Pressable accessibilityState={{ selected: !!(selected === opt) }} accessibilityRole="button"
        key={opt}
        style={[styles.dropdownRow, selected === opt && styles.dropdownRowActive]}
        onPress={() => onSelect(opt)}
      >
        <View style={[styles.radioCircle, selected === opt && styles.radioCircleActive]}>
          {selected === opt && <View style={styles.radioDot} />}
        </View>
        <Text allowFontScaling={false} style={[styles.dropdownText, selected === opt && styles.dropdownTextActive]}>
          {opt}
        </Text>
      </Pressable>
    ))}
  </View>
);

// ─── Checklist (multi-select rows, optional hint line) ───────────────────────
export const CheckList: React.FC<{
  options: { label: string; hint?: string }[];
  selected: string[];
  onToggle: (v: string) => void;
}> = ({ options, selected, onToggle }) => (
  <View style={styles.dropdownWrap}>
    {options.map((o, i) => {
      const active = selected.includes(o.label);
      return (
        <Pressable accessibilityState={{ selected: !!(active) }} accessibilityRole="button"
          key={o.label}
          style={[styles.dropdownRow, active && styles.dropdownRowActive, i === options.length - 1 && { borderBottomWidth: 0 }]}
          onPress={() => onToggle(o.label)}
        >
          <View style={[styles.checkBox, active && styles.checkBoxActive]}>
            {active && <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.checkMark}>✓</Text>}
          </View>
          <View style={{ flex: 1 }}>
            <Text allowFontScaling={false} style={[styles.dropdownText, active && styles.dropdownTextActive]}>{o.label}</Text>
            {!!o.hint && <Text maxFontSizeMultiplier={1.35} style={styles.checkHint}>{o.hint}</Text>}
          </View>
        </Pressable>
      );
    })}
  </View>
);

// ─── Your own SMART goal (kept with the plan, never sent to the AI) ──────────
export const ASHA_SMART_GOALS_URL =
  'https://www.asha.org/practice/reimbursement/medicaid/medicaid-toolkit/preparing-for-potential-audits/writing-smart-goals/';

const SMART_LETTERS: [string, string][] = [
  ['S', 'Specific'],
  ['M', 'Measurable'],
  ['A', 'Achievable'],
  ['R', 'Relevant to documented deficit'],
  ['T', 'Timely'],
];

export const SmartGoalBox: React.FC<{
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}> = ({ value, onChange, placeholder }) => (
  <View style={styles.smartBox}>
    <Text maxFontSizeMultiplier={1.35} style={styles.smartTitle}>Write it as a SMART goal</Text>
    <View style={styles.smartRow}>
      {SMART_LETTERS.map(([l, w]) => (
        <View key={l} style={styles.smartItem}>
          <Text maxFontSizeMultiplier={1.35} style={styles.smartLetter}>{l}</Text>
          <Text maxFontSizeMultiplier={1.35} style={styles.smartWord}>{w}</Text>
        </View>
      ))}
    </View>
    <Pressable accessibilityRole="button" onPress={() => Linking.openURL(ASHA_SMART_GOALS_URL)} hitSlop={6}>
      <Text maxFontSizeMultiplier={1.35} style={styles.smartLink}>ASHA: Writing SMART goals ↗</Text>
    </Pressable>
    <TextInput maxFontSizeMultiplier={1.35}
      style={styles.smartInput}
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={colors.textMuted}
      multiline
      textAlignVertical="top"
      // A goal is one paragraph: Done closes the keyboard instead of adding a new line.
      returnKeyType="done"
      submitBehavior="blurAndSubmit"
    />
    <Text maxFontSizeMultiplier={1.35} style={styles.helperText}>
      Optional. Saved with this plan for your reference only. It isn't used to generate the plan. Don't include names or other identifiers.
    </Text>
  </View>
);

// ─── Single-select list with an "Other" that takes typed text ────────────────
export const DropdownWithOther: React.FC<{
  options: string[];
  selected: string;              // one of options, or 'Other'
  onSelect: (v: string) => void;
  otherText: string;
  onOtherText: (v: string) => void;
  otherPlaceholder: string;
}> = ({ options, selected, onSelect, otherText, onOtherText, otherPlaceholder }) => (
  <>
    <DropdownSelect options={[...options, 'Other']} selected={selected} onSelect={onSelect} />
    {selected === 'Other' && (
      <TextInput maxFontSizeMultiplier={1.35}
        style={[styles.customMaterialInput, { flex: 0, marginTop: 10 }]}
        value={otherText}
        onChangeText={onOtherText}
        placeholder={otherPlaceholder}
        placeholderTextColor={colors.textMuted}
        returnKeyType="done"
      />
    )}
  </>
);

// ─── Cue checklist + "add your own cue" ──────────────────────────────────────
export const CueTypePicker: React.FC<{
  options: { label: string; hint?: string }[];
  selected: string[];
  onChange: (next: string[]) => void;
  custom: string[];
  onCustomChange: (next: string[]) => void;
  placeholder: string;
}> = ({ options, selected, onChange, custom, onCustomChange, placeholder }) => {
  const [input, setInput] = useState('');
  const all = [...options, ...custom.map((c) => ({ label: c, hint: 'Your cue · press and hold to remove' }))];
  const add = () => {
    const t = input.trim();
    setInput('');
    if (!t) return;
    const existing = all.find((o) => o.label.toLowerCase() === t.toLowerCase());
    if (existing) {
      if (!selected.includes(existing.label)) onChange([...selected, existing.label]);
      return;
    }
    onCustomChange([...custom, t]);
    onChange([...selected, t]);
  };
  const remove = (c: string) => {
    Alert.alert('Remove cue?', `Remove "${c}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          onCustomChange(custom.filter((x) => x !== c));
          onChange(selected.filter((x) => x !== c));
        },
      },
    ]);
  };
  return (
    <>
      <View style={styles.dropdownWrap}>
        {all.map((o, i) => {
          const active = selected.includes(o.label);
          const isCustom = custom.includes(o.label);
          return (
            <Pressable accessibilityState={{ selected: !!(active) }} accessibilityRole="button"
              key={o.label}
              style={[styles.dropdownRow, active && styles.dropdownRowActive, i === all.length - 1 && { borderBottomWidth: 0 }]}
              onPress={() => onChange(active ? selected.filter((x) => x !== o.label) : [...selected, o.label])}
              onLongPress={isCustom ? () => remove(o.label) : undefined}
              delayLongPress={400}
            >
              <View style={[styles.checkBox, active && styles.checkBoxActive]}>
                {active && <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.checkMark}>✓</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text allowFontScaling={false} style={[styles.dropdownText, active && styles.dropdownTextActive]}>{o.label}</Text>
                {!!o.hint && <Text maxFontSizeMultiplier={1.35} style={styles.checkHint}>{o.hint}</Text>}
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.customMaterialRow}>
        <TextInput maxFontSizeMultiplier={1.35}
          style={styles.customMaterialInput}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          value={input}
          onChangeText={setInput}
          onSubmitEditing={add}
          returnKeyType="done"
        />
        <Pressable accessibilityRole="button"
          style={[styles.addMaterialButton, !input.trim() && styles.addMaterialButtonDisabled]}
          onPress={add}
          disabled={!input.trim()}
        >
          <Text maxFontSizeMultiplier={1.35} style={styles.addMaterialButtonText}>+ Add</Text>
        </Pressable>
      </View>
      <Text maxFontSizeMultiplier={1.35} style={styles.helperText}>
        The cues you check here become your cue buttons in data collection, along with Independent and Dependent.
      </Text>
    </>
  );
};

/** The cueing approach to send to the plan generator ('' when Other is blank). */
export function resolveCueingApproach(selected: string, otherText: string): string {
  return selected === 'Other' ? otherText.trim() : selected;
}

// ─── Progress bar (fake animated) ────────────────────────────────────────────

const LOADING_MESSAGES = [
  'Reviewing the research…',
  'Tailoring to your settings…',
  'Building your session steps…',
  'Applying evidence-based protocol…',
  'Almost there…',
];

export const GeneratingBar: React.FC<{ visible: boolean }> = ({ visible }) => {
  const progress = useRef(new Animated.Value(0)).current;
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    if (!visible) {
      progress.setValue(0);
      setMsgIndex(0);
      return;
    }
    // Animate to ~85% over 14s, leaving room for the real finish
    Animated.timing(progress, {
      toValue: 0.85,
      duration: 14000,
      useNativeDriver: false,
    }).start();

    // Rotate messages every ~3s
    const interval = setInterval(() => {
      setMsgIndex((i) => (i + 1) % LOADING_MESSAGES.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [visible]);

  if (!visible) return null;

  return (
    <View style={styles.progressWrapper}>
      <Text maxFontSizeMultiplier={1.35} style={styles.progressMsg}>{LOADING_MESSAGES[msgIndex]}</Text>
      <View style={styles.progressTrack}>
        <Animated.View
          style={[
            styles.progressFill,
            {
              width: progress.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              }),
            },
          ]}
        />
      </View>
    </View>
  );
};

// ─── Session Builder Screen ───────────────────────────────────────────────────
export const SessionBuilderScreen: React.FC = () => {
  const router = useRouter();
  const { articleId } = useLocalSearchParams<{ articleId: string }>();
  const article = getArticleById(articleId);

  const goals = article ? getGoalsForAreas(article.areas) : [];

  const [sessionLength, setSessionLength] = useState('45 min');
  const [severity, setSeverity] = useState('Moderate');
  const [setting, setSetting] = useState('Outpatient');
  const [selectedGoals, setSelectedGoals] = useState<string[]>(goals[0] ? [goals[0]] : []);
  const [timePostOnset, setTimePostOnset] = useState('Chronic (>6 mo)');
  const [materials, setMaterials] = useState<string[]>(['Picture cards', 'Worksheets']);
  const [cueTypes, setCueTypes] = useState<string[]>(article ? getDefaultCuesForAreas(article.areas) : []);
  const [customMaterials, setCustomMaterials] = useState<string[]>([]);
  const [customMaterialInput, setCustomMaterialInput] = useState('');
  const [customSetting, setCustomSetting] = useState<string | null>(null);
  const [clinicianGoal, setClinicianGoal] = useState('');
  const [cueingApproach, setCueingApproach] = useState('Let the plan decide');
  const [otherApproach, setOtherApproach] = useState('');
  const [customCues, setCustomCues] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  // Pull default session length + clinical setting from stored preferences / profile
  useEffect(() => {
    const loadDefaults = async () => {
      try {
        const [settingsRaw, profileRaw] = await Promise.all([
          AsyncStorage.getItem('ebp_slp_settings_v1'),
          AsyncStorage.getItem('ebp_slp_profile_v1'),
        ]);

        if (settingsRaw) {
          const s = JSON.parse(settingsRaw);
          if (s.defaultSessionLength) setSessionLength(s.defaultSessionLength);
        }

        if (profileRaw) {
          const p = JSON.parse(profileRaw);
          const mapped = profileSettingToBuilderSetting(p.setting);
          if (mapped) {
            setSetting(mapped);
          } else if (p.setting && isCustomWorkSetting(p.setting)) {
            // Clinician typed their own work setting via "Other" on Profile —
            // show it as its own Setting option here and select it by default.
            setCustomSetting(p.setting);
            setSetting(p.setting);
          }
        }
      } catch {}
    };
    loadDefaults();
  }, []);

  const toggleMaterial = (m: string) => {
    setMaterials((prev) =>
      prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
    );
  };

  const addCustomMaterial = () => {
    const trimmed = customMaterialInput.trim();
    if (!trimmed) return;
    const alreadyExists = [...MATERIALS, ...customMaterials].some(
      (m) => m.toLowerCase() === trimmed.toLowerCase()
    );
    if (alreadyExists) {
      setCustomMaterialInput('');
      return;
    }
    setCustomMaterials((prev) => [...prev, trimmed]);
    setMaterials((prev) => [...prev, trimmed]);
    setCustomMaterialInput('');
  };

  const deleteCustomMaterial = (m: string) => {
    Alert.alert(
      'Remove material?',
      `Remove "${m}" from your materials?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            setCustomMaterials((prev) => prev.filter((x) => x !== m));
            setMaterials((prev) => prev.filter((x) => x !== m));
          },
        },
      ]
    );
  };

  const toggleGoal = (g: string) => {
    setSelectedGoals((prev) =>
      prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]
    );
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

    const params: SessionParams = {
      sessionLength,
      severity,
      setting,
      functionalGoal: selectedGoals.join(', '),
      timePostOnset,
      materials,
      cueTypes,
      cueingApproach: approach,
    };

    setLoading(true);
    try {
      const generated = await generateSessionPlan(article, params);
      markNotifPromptEarned();
      await recordPlanGenerated(); // counts toward the free plans (no-op for subscribers)
      // Clinician-only extras ride along with the plan (never sent to the AI).
      const plan = { ...generated, clinicianGoal: clinicianGoal.trim() || undefined, sessionCues: cueTypes };
      router.push({
        pathname: '/session/plan',
        params: {
          planJson: JSON.stringify(plan),
          articleId: article.id,
        },
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown error';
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

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      {/* Header */}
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
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >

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
              No names, dates of birth, MRNs, or identifiers. EBP-SLP is a clinical reference tool, not a documentation system.
            </Text>
          </View>
        </View>

        {/* Session length */}
        <View style={styles.formGroup}>
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Session length</Text>
          <PillGroup
            options={SESSION_LENGTHS}
            selected={sessionLength}
            onSelect={setSessionLength}
          />
        </View>

        {/* Severity */}
        <View style={styles.formGroup}>
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Patient severity</Text>
          <PillGroup options={SEVERITIES} selected={severity} onSelect={setSeverity} />
        </View>

        {/* Setting */}
        <View style={styles.formGroup}>
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Setting</Text>
          <PillGroup
            options={customSetting && !SETTINGS.includes(customSetting) ? [...SETTINGS, customSetting] : SETTINGS}
            selected={setting}
            onSelect={setSetting}
          />
        </View>

        {/* Functional goal — multi-select */}
        <View style={styles.formGroup}>
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Your goal</Text>
          <SmartGoalBox
            value={clinicianGoal}
            onChange={setClinicianGoal}
            placeholder="e.g. Patient will name 8/10 functional items with min verbal cues across 3 consecutive sessions within 8 weeks."
          />
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Functional goal targets</Text>
          <Text maxFontSizeMultiplier={1.35} style={[styles.helperText, { marginBottom: 10 }]}>
            Select one or more goal areas for this session. These shape the plan.
          </Text>
          <View style={styles.dropdownWrap}>
            {goals.map((g, i) => {
              const active = selectedGoals.includes(g);
              return (
                <Pressable accessibilityRole="button"
                  key={g}
                  style={[
                    styles.dropdownRow,
                    active && styles.dropdownRowActive,
                    i === goals.length - 1 && { borderBottomWidth: 0 },
                  ]}
                  onPress={() => toggleGoal(g)}
                >
                  <View style={[styles.checkBox, active && styles.checkBoxActive]}>
                    {active && <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.checkMark}>✓</Text>}
                  </View>
                  <Text allowFontScaling={false} style={[styles.dropdownText, active && styles.dropdownTextActive]}>
                    {g}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Time post-onset */}
        <View style={styles.formGroup}>
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Time post-onset</Text>
          <DropdownSelect
            options={TIME_POST_ONSET}
            selected={timePostOnset}
            onSelect={setTimePostOnset}
          />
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
            options={CUE_TYPES}
            selected={cueTypes}
            onChange={setCueTypes}
            custom={customCues}
            onCustomChange={setCustomCues}
            placeholder="Add your own cue (e.g. mirror feedback)"
          />
        </View>

        {/* Materials */}
        <View style={styles.formGroup}>
          <Text maxFontSizeMultiplier={1.35} style={styles.label}>Materials available</Text>
          <MultiPillGroup
            options={[...MATERIALS, ...customMaterials]}
            selected={materials}
            onToggle={toggleMaterial}
            deletable={customMaterials}
            onDelete={deleteCustomMaterial}
          />
          <Text maxFontSizeMultiplier={1.35} style={styles.helperText}>Press and hold a material you typed in to remove it.</Text>
          <View style={styles.customMaterialRow}>
            <TextInput maxFontSizeMultiplier={1.35}
              style={styles.customMaterialInput}
              placeholder="Add your own (e.g. kitchen utensils)"
              placeholderTextColor={colors.textMuted}
              value={customMaterialInput}
              onChangeText={setCustomMaterialInput}
              onSubmitEditing={addCustomMaterial}
              returnKeyType="done"
            />
            <Pressable accessibilityRole="button"
              style={[styles.addMaterialButton, !customMaterialInput.trim() && styles.addMaterialButtonDisabled]}
              onPress={addCustomMaterial}
              disabled={!customMaterialInput.trim()}
            >
              <Text maxFontSizeMultiplier={1.35} style={styles.addMaterialButtonText}>+ Add</Text>
            </Pressable>
          </View>
        </View>

        {/* AI disclaimer — always visible */}
        <View style={styles.aiDisclaimerBanner}>
          <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.aiDisclaimerIcon}>⚠️</Text>
          <Text maxFontSizeMultiplier={1.35} style={styles.aiDisclaimerText}>
            AI can make mistakes. As the licensed SLP, you are responsible for all clinical decisions. Always review the generated plan before use.
          </Text>
        </View>

        {/* Generate button */}
        <Pressable accessibilityRole="button"
          style={[styles.generateBtn, loading && styles.generateBtnDisabled]}
          onPress={handleGenerate}
          disabled={loading}
        >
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

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  checkHint: { ...text.caption, color: colors.textMuted, marginTop: 2 },
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  backText: { ...text.body, color: colors.primary, fontFamily: 'Quicksand_600SemiBold' },
  screenTitle: { ...text.h3, color: colors.text },
  scroll: { paddingHorizontal: 20 },
  citationBanner: {
    backgroundColor: colors.primaryLighter,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  citationLabel: { fontFamily: 'Quicksand_700Bold', color: colors.primaryDeep },
  citationText: { ...text.bodySmall, color: colors.primaryDeep, lineHeight: 18 },
  phiBanner: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 20,
    alignItems: 'flex-start',
  },
  phiIcon: { fontSize: 18 },
  phiBold: { ...text.bodySmall, fontFamily: 'Quicksand_700Bold', color: '#166534', marginBottom: 2 },
  phiBody: { ...text.bodySmall, color: '#166534', lineHeight: 17 },
  formGroup: { marginBottom: 24 },
  label: { ...text.label, color: colors.text, marginBottom: 10 },
  pillGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  pillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillText: { ...text.bodySmall, color: colors.textMuted, fontFamily: 'Quicksand_600SemiBold' },
  pillTextActive: { color: colors.surface },
  customMaterialRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  customMaterialInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    color: colors.text,
    ...text.bodySmall,
    fontFamily: 'Quicksand_600SemiBold',
  },
  addMaterialButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  addMaterialButtonDisabled: { backgroundColor: colors.border },
  addMaterialButtonText: { ...text.bodySmall, color: colors.surface, fontFamily: 'Quicksand_600SemiBold' },
  dropdownWrap: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 14,
    overflow: 'hidden',
  },
  dropdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  dropdownRowActive: { backgroundColor: colors.primaryLighter },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleActive: { borderColor: colors.primary },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  checkBox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkBoxActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  checkMark: {
    color: colors.surface,
    fontSize: 12,
    fontFamily: 'Quicksand_700Bold',
    lineHeight: 16,
  },
  dropdownText: { ...text.body, color: colors.textMuted, flex: 1 },
  dropdownTextActive: { color: colors.primaryDeep, fontFamily: 'Quicksand_600SemiBold' },
  helperText: { ...text.caption, color: colors.textMuted, marginTop: 8, lineHeight: 16 },
  smartBox: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  smartTitle: { ...text.bodySmall, color: colors.text, fontFamily: 'Quicksand_700Bold' },
  smartRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  smartItem: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: colors.primaryLighter, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4,
  },
  smartLetter: { fontFamily: 'Quicksand_700Bold', fontSize: 13, color: colors.primaryDeep },
  smartWord: { ...text.caption, color: colors.primaryDeep },
  smartLink: { ...text.caption, color: colors.primary, fontFamily: 'Quicksand_700Bold', marginTop: 10 },
  smartInput: {
    minHeight: 84,
    marginTop: 10,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 10,
    color: colors.text,
    ...text.body,
  },
  generateBtn: {
    backgroundColor: colors.primaryDark,
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
    marginTop: 8,
  },
  generateBtnDisabled: { backgroundColor: colors.textMuted },
  generateBtnText: { ...text.h4, color: colors.surface },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  aiDisclaimerBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
  },
  aiDisclaimerIcon: { fontSize: 16, marginTop: 1 },
  aiDisclaimerText: {
    flex: 1,
    ...text.caption,
    color: '#92400E',
    lineHeight: 18,
    fontFamily: 'Quicksand_500Medium',
  },

  // ── Progress bar ──
  progressWrapper: {
    marginTop: 16,
    gap: 8,
  },
  progressMsg: {
    ...text.bodySmall,
    color: colors.primaryDeep,
    fontFamily: 'Quicksand_600SemiBold',
    textAlign: 'center',
  },
  progressTrack: {
    height: 6,
    backgroundColor: colors.primaryLighter,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 999,
  },
});


// Shared with the pediatric builder so both look identical.
export const builderStyles = styles;
