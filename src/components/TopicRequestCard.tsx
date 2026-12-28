// ─── "Request a research topic" card + sheet ──────────────────────────────────

import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Modal,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from 'react-native';
import { colors } from '@/theme/colors';
import { text, fontFamily } from '@/theme/typography';
import { submitTopicRequest } from '@/services/topicRequests';

const AREAS = [
  'Swallowing',
  'Language',
  'Motor Speech',
  'Voice & Resonance',
  'Cognitive-Communication',
  'Social Communication',
  'AAC',
  'Fluency',
  'General Practice',
];

export const TopicRequestCard: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState('');
  const [area, setArea] = useState<string | undefined>();
  const [setting, setSetting] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  const close = () => {
    setOpen(false);
    if (state === 'sent') {
      setTopic(''); setArea(undefined); setSetting(''); setState('idle');
    }
  };

  const send = async () => {
    if (topic.trim().length < 3) return;
    setState('sending');
    const ok = await submitTopicRequest({ topic, area, setting });
    setState(ok ? 'sent' : 'error');
  };

  const emailFallback = () => {
    const subject = encodeURIComponent('EBP-SLP research topic request');
    const body = encodeURIComponent(`Topic: ${topic}\nArea: ${area ?? ''}\nSetting: ${setting}`);
    Linking.openURL(`mailto:info@ebpslpapp.com?subject=${subject}&body=${body}`).catch(() => {});
  };

  return (
    <>
      <Pressable accessibilityRole="button" style={styles.card} onPress={() => setOpen(true)}>
        <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.icon}>🔎</Text>
        <View style={{ flex: 1 }}>
          <Text maxFontSizeMultiplier={1.35} style={styles.title}>Request a research topic</Text>
          <Text maxFontSizeMultiplier={1.35} style={styles.sub}>
            Tell us what you want evidence on — we search for it in the next monthly update.
          </Text>
        </View>
        <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.arrow}>›</Text>
      </Pressable>

      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
        <KeyboardAvoidingView style={styles.sheet} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.sheetHeader}>
            <Text maxFontSizeMultiplier={1.35} style={styles.sheetTitle}>Request a topic</Text>
            <Pressable accessibilityRole="button" hitSlop={12} onPress={close}>
              <Text maxFontSizeMultiplier={1.35} style={styles.done}>{state === 'sent' ? 'Done' : 'Cancel'}</Text>
            </Pressable>
          </View>

          {state === 'sent' ? (
            <View style={styles.sentBox}>
              <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.sentEmoji}>💜</Text>
              <Text maxFontSizeMultiplier={1.35} style={styles.sentTitle}>Request received!</Text>
              <Text maxFontSizeMultiplier={1.35} style={styles.sentBody}>
                We'll look for strong research on this in the next monthly update. New articles land on the 1st.
              </Text>
            </View>
          ) : (
            <>
              <Text maxFontSizeMultiplier={1.35} style={styles.fieldLabel}>What do you want research on?</Text>
              <TextInput
                allowFontScaling={false}
                style={[styles.input, styles.inputTall]}
                value={topic}
                onChangeText={setTopic}
                placeholder="e.g. Treatment for dysphagia after head & neck radiation"
                placeholderTextColor={colors.textMuted}
                multiline
                maxLength={500}
              />
              <Text maxFontSizeMultiplier={1.35} style={styles.hint}>
                Please don't include any patient-identifying details.
              </Text>

              <Text maxFontSizeMultiplier={1.35} style={styles.fieldLabel}>Area (optional)</Text>
              <View style={styles.chips}>
                {AREAS.map((a) => (
                  <Pressable accessibilityState={{ selected: !!(area === a) }} accessibilityRole="button"
                    key={a}
                    onPress={() => setArea(area === a ? undefined : a)}
                    style={[styles.chip, area === a && styles.chipOn]}
                  >
                    <Text maxFontSizeMultiplier={1.35} style={[styles.chipText, area === a && styles.chipTextOn]}>{a}</Text>
                  </Pressable>
                ))}
              </View>

              <Text maxFontSizeMultiplier={1.35} style={styles.fieldLabel}>Your setting (optional)</Text>
              <TextInput
                allowFontScaling={false}
                style={styles.input}
                value={setting}
                onChangeText={setSetting}
                placeholder="e.g. Acute care, SNF, outpatient"
                placeholderTextColor={colors.textMuted}
                maxLength={120}
              />

              {state === 'error' && (
                <Text maxFontSizeMultiplier={1.35} style={styles.error}>
                  Couldn't send right now.{' '}
                  <Text style={styles.link} onPress={emailFallback}>Send by email instead</Text>
                </Text>
              )}

              <Pressable accessibilityRole="button"
                style={[styles.sendBtn, topic.trim().length < 3 && styles.sendBtnDisabled]}
                onPress={send}
                disabled={topic.trim().length < 3 || state === 'sending'}
              >
                {state === 'sending' ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text maxFontSizeMultiplier={1.35} style={styles.sendText}>Send request</Text>
                )}
              </Pressable>
            </>
          )}
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  card: {
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: 14,
  },
  icon: { fontSize: 22 },
  title: { ...text.h4, color: colors.text },
  sub: { ...text.caption, color: colors.textMuted, marginTop: 2, lineHeight: 15 },
  arrow: { fontFamily: fontFamily.bold, fontSize: 22, color: colors.textMuted },

  sheet: { flex: 1, backgroundColor: colors.bg, padding: 20 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sheetTitle: { ...text.h2, color: colors.text },
  done: { fontFamily: fontFamily.semibold, fontSize: 16, color: colors.primaryDark },
  fieldLabel: { ...text.label, color: colors.textMuted, marginTop: 18, marginBottom: 8 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fontFamily.medium,
    fontSize: 15,
    color: colors.text,
  },
  inputTall: { minHeight: 96, textAlignVertical: 'top' },
  hint: { ...text.caption, color: colors.textMuted, marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipOn: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
  chipText: { ...text.bodySmall, color: colors.textMuted },
  chipTextOn: { color: colors.primaryDeep },
  error: { ...text.bodySmall, color: '#B91C1C', marginTop: 16 },
  link: { textDecorationLine: 'underline', color: colors.primaryDark },
  sendBtn: {
    marginTop: 24,
    backgroundColor: colors.primaryDark,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
  },
  sendBtnDisabled: { opacity: 0.4 },
  sendText: { fontFamily: fontFamily.bold, fontSize: 16, color: '#fff' },
  sentBox: { alignItems: 'center', marginTop: 60, paddingHorizontal: 20 },
  sentEmoji: { fontSize: 44 },
  sentTitle: { ...text.h2, color: colors.text, marginTop: 12 },
  sentBody: { ...text.body, color: colors.textMuted, textAlign: 'center', marginTop: 8, lineHeight: 20 },
});
