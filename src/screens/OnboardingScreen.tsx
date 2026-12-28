import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Dimensions,
  FlatList,
  Alert,
  ActivityIndicator,
  Linking,
  type ViewToken,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from '@/theme/colors';
import { text } from '@/theme/typography';
import { LinearGradient } from 'expo-linear-gradient';
import { PEDS_ENABLED } from '@/peds/flags';
import { PracticeModePicker } from '@/peds/components/PracticeModePicker';
import {
  getMotivationNotifEnabled,
  setMotivationNotifEnabled,
  getNewArticleAlertsEnabled,
  setNewArticleAlertsEnabled,
} from '@/services/notificationService';
import { getFactNotifEnabled, setFactNotifEnabled } from '@/services/factNotifications';
import { getAowEnabled, setAowEnabled } from '@/services/articleOfWeekService';

export const ONBOARDING_DONE_KEY = 'ebp_slp_onboarding_done_v1';
const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── Slide data ───────────────────────────────────────────────────────────────


// ─── Individual slides ────────────────────────────────────────────────────────

const HOW_TO_STEPS: { icon: string; title: string; body: string }[] = [
  { icon: '🔍', title: 'Find research for your patient', body: "Tap My Patient on Home and describe who you're treating, or filter in Browse." },
  { icon: '💬', title: 'Ask the Library', body: 'Ask a clinical question. Answers come only from the studies in the app.' },
  { icon: '⚡', title: 'Build a session plan', body: 'Tap ⚡ on an article. Then collect data or make a home practice handout.' },
  { icon: '📁', title: 'Save and organize', body: 'Save articles and sort them into groups in My Articles.' },
];


const WelcomeSlide: React.FC = () => (
  <ScrollView contentContainerStyle={styles.slideScroll} showsVerticalScrollIndicator={false}>
    <LinearGradient
      colors={[colors.pastelLavender, colors.primaryLight]}
      style={styles.iconCircle}
    >
      <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.iconEmoji}>🧠</Text>
    </LinearGradient>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideTitle}>Welcome to EBP-SLP</Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideSubtitle}>
      {PEDS_ENABLED ? 'Research for adult and pediatric SLPs, ready for your next session' : 'Research for SLPs who work with adults, ready for your next session'}
    </Text>

    <View style={styles.tipList}>
      {HOW_TO_STEPS.map((step, i) => (
        <View key={step.title} style={styles.tipCard}>
          <Text allowFontScaling={false} style={styles.tipIcon}>{step.icon}</Text>
          <View style={{ flex: 1 }}>
            <Text maxFontSizeMultiplier={1.35} style={styles.tipTitle}>{i + 1}. {step.title}</Text>
            <Text maxFontSizeMultiplier={1.35} style={styles.tipBody}>{step.body}</Text>
          </View>
        </View>
      ))}
    </View>

    <Text maxFontSizeMultiplier={1.35} style={styles.slideFootnote}>
      Every article comes from peer-reviewed research. To see how articles are chosen and graded, go to Profile → About the articles.
    </Text>
  </ScrollView>
);

const PhiSlide: React.FC<{ acknowledged: boolean; onAcknowledge: () => void; onOpenDisclaimer: () => void }> = ({
  acknowledged,
  onAcknowledge,
  onOpenDisclaimer,
}) => (
  <ScrollView contentContainerStyle={styles.slideScroll} showsVerticalScrollIndicator={false}>
    <View style={styles.warningCircle}>
      <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.iconEmoji}>🛡</Text>
    </View>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideTitle}>Privacy & disclaimers</Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideSubtitle}>Please read carefully before using this app</Text>

    <View style={styles.alertBox}>
      <Text maxFontSizeMultiplier={1.35} style={styles.alertTitle}>This app is NOT HIPAA-compliant software</Text>
      <Text maxFontSizeMultiplier={1.35} style={styles.alertBody}>
        EBP-SLP does not meet the technical, administrative, or physical safeguard requirements of HIPAA. It is a clinical reference and session planning tool — not a medical record system or covered entity software.
      </Text>
    </View>

    <Text maxFontSizeMultiplier={1.35} style={styles.sectionHeading}>What this means for you</Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideBody}>
      You must never enter any Protected Health Information (PHI) into this app. This includes:
    </Text>

    <View style={styles.phiList}>
      {[
        'Patient full names',
        'Dates of birth or ages',
        'Medical record numbers',
        'Diagnosis codes or specific diagnoses tied to an individual',
        ...(PEDS_ENABLED ? ['Student names, student ID numbers, or school / classroom names'] : []),
        'Any information that could identify a specific patient',
      ].map((item) => (
        <View key={item} style={styles.phiRow}>
          <View style={styles.phiBullet} />
          <Text maxFontSizeMultiplier={1.35} style={styles.phiRowText}>{item}</Text>
        </View>
      ))}
    </View>

    <Text maxFontSizeMultiplier={1.35} style={styles.sectionHeading}>Your responsibility</Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideBody}>
      EBP-SLP is not responsible for any PHI inadvertently entered into the app. It is solely your responsibility as the clinician to ensure no patient-identifying information is entered at any time. If PHI is entered, it remains on your device only — but compliance and risk remain with you.
    </Text>

    <Text maxFontSizeMultiplier={1.35} style={styles.sectionHeading}>Naming your plans</Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideBody}>
      When saving a session plan, you will be asked to name it. Use a treatment approach, group name, or case code — do not use any patient identifiers. Keep any cross-reference between your plan labels and your actual patients in a separate, secure system.
    </Text>

    <Text maxFontSizeMultiplier={1.35} style={styles.sectionHeading}>What stays on your device</Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideBody}>
      Your saved articles, notes, plans and session data are stored only on this device. They aren't sent to us or backed up to the cloud. My Patient searches also run on your device.
    </Text>

    <Text maxFontSizeMultiplier={1.35} style={styles.sectionHeading}>What's sent to AI</Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideBody}>
      When you generate a session plan, SOAP note phrases or a home practice handout, or ask the library a question, what you entered and the related article information are sent securely to Anthropic's Claude AI to create the response. Never include patient-identifying information in anything you type.
    </Text>

    <Text maxFontSizeMultiplier={1.35} style={styles.sectionHeading}>Clinical disclaimer</Text>
    <View style={styles.aiDisclaimer}>
      <Text maxFontSizeMultiplier={1.35} style={styles.aiDisclaimerBody}>
        EBP-SLP is a professional reference and planning tool, not a medical device or a substitute for your clinical judgment. AI-generated content (session plans, SOAP note phrases, home handouts and Ask the Library answers) can contain mistakes. You are the licensed clinician: always review and adapt it before using it with a patient.
      </Text>
      <Pressable onPress={onOpenDisclaimer} accessibilityRole="link" hitSlop={8}>
        <Text maxFontSizeMultiplier={1.35} style={styles.disclaimerLink}>Read the full clinical disclaimer →</Text>
      </Pressable>
    </View>

    <Pressable accessibilityRole="button"
      style={[styles.acknowledgeBtn, acknowledged && styles.acknowledgeBtnDone]}
      onPress={onAcknowledge}
    >
      <Text maxFontSizeMultiplier={1.35} style={styles.acknowledgeBtnText}>
        {acknowledged ? '✓  I understand and agree' : 'Tap to acknowledge'}
      </Text>
    </Pressable>
  </ScrollView>
);

type NotifKey = 'fact' | 'nudge' | 'aow' | 'newArticles';
const NOTIF_OPTIONS: { value: NotifKey; icon: string; title: string; desc: string }[] = [
  { value: 'fact', icon: '🧠', title: '1-minute research fact', desc: 'One finding a day from a study, linked to the article.' },
  { value: 'nudge', icon: '💜', title: 'Daily nudge', desc: 'A quick daily reminder to check the evidence.' },
  { value: 'aow', icon: '📖', title: 'Article of the Week', desc: "A heads-up when the week's featured article changes." },
  { value: 'newArticles', icon: '📚', title: 'New articles added', desc: 'Only when new research lands in the app.' },
];

const AllSetSlide: React.FC<{
  value: Record<NotifKey, boolean>;
  saving: NotifKey | null;
  onToggle: (key: NotifKey) => void;
}> = ({ value, saving, onToggle }) => (
  <ScrollView contentContainerStyle={styles.slideScroll} showsVerticalScrollIndicator={false}>
    <LinearGradient
      colors={[colors.pastelBlue, colors.pastelMint]}
      style={styles.iconCircle}
    >
      <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.iconEmoji}>🚀</Text>
    </LinearGradient>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideTitle}>You're all set</Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideSubtitle}>
      Try it now: tap 🔍 My Patient on Home and describe someone on your caseload.
    </Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.sectionHeading}>Want reminders?</Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideBody}>Pick any you'd like. You can set times or change these anytime in Profile.</Text>

    <View style={styles.notifOptionList}>
      {NOTIF_OPTIONS.map((opt) => {
        const active = value[opt.value];
        return (
          <Pressable
            key={opt.value}
            style={[styles.notifOptionCard, active && styles.notifOptionCardActive]}
            onPress={() => onToggle(opt.value)}
            disabled={saving !== null}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: active }}
          >
            <Text allowFontScaling={false} style={styles.notifOptionIcon}>{opt.icon}</Text>
            <View style={styles.notifOptionTextWrap}>
              <Text maxFontSizeMultiplier={1.35} style={[styles.notifOptionTitle, active && styles.notifOptionTitleActive]}>{opt.title}</Text>
              <Text maxFontSizeMultiplier={1.35} style={styles.notifOptionDesc}>{opt.desc}</Text>
            </View>
            {saving === opt.value ? (
              <ActivityIndicator size="small" color={colors.primaryDark} />
            ) : (
              <View style={[styles.notifRadio, { borderRadius: 6 }, active && styles.notifRadioActive, active && { backgroundColor: colors.primary }]}>
                {active && <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={{ color: colors.surface, fontSize: 12, fontFamily: 'Quicksand_700Bold' }}>✓</Text>}
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  </ScrollView>
);

const PracticeModeSlide: React.FC = () => (
  <ScrollView contentContainerStyle={styles.slideScroll} showsVerticalScrollIndicator={false}>
    <LinearGradient colors={[colors.pastelYellow, colors.pastelPink]} style={styles.iconCircle}>
      <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.iconEmoji}>🔀</Text>
    </LinearGradient>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideTitle}>Adult, pediatric, or both?</Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideSubtitle}>Pick who you work with — you can change it anytime</Text>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideBody}>
      Adult mode covers medical and private-practice adult care. Pediatric mode covers birth to 21 — early intervention, preschool, schools, clinics and hospitals — with ASHA's Big Nine areas, age-range filters and pediatric cueing. Both shows everything side by side.
    </Text>
    <View style={{ width: '100%', marginTop: 16 }}>
      <PracticeModePicker />
    </View>
    <Text maxFontSizeMultiplier={1.35} style={styles.slideBody}>
      To switch later: Profile tab → "Who do you work with?"
    </Text>
  </ScrollView>
);

// ─── Onboarding Screen ────────────────────────────────────────────────────────

export const OnboardingScreen: React.FC = () => {
  const router = useRouter();
  const { review } = useLocalSearchParams<{ review?: string }>();
  const isReviewMode = review === 'true';

  const flatListRef = useRef<FlatList>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  // In review mode PHI is already acknowledged; don't gate the button
  const [phiAcknowledged, setPhiAcknowledged] = useState(isReviewMode);
  const [notifOn, setNotifOn] = useState<Record<NotifKey, boolean>>({ fact: false, nudge: false, aow: false, newArticles: false });
  const [notifSaving, setNotifSaving] = useState<NotifKey | null>(null);

  useEffect(() => {
    Promise.all([getFactNotifEnabled(), getMotivationNotifEnabled(), getAowEnabled(), getNewArticleAlertsEnabled()])
      .then(([fact, nudge, aow, newArticles]) => setNotifOn({ fact, nudge, aow, newArticles }))
      .catch(() => {});
  }, []);

  const handleToggleNotif = async (key: NotifKey) => {
    const next = !notifOn[key];
    setNotifSaving(key);
    try {
      if (key === 'fact') await setFactNotifEnabled(next);
      else if (key === 'nudge') await setMotivationNotifEnabled(next);
      else if (key === 'aow') await setAowEnabled(next);
      else await setNewArticleAlertsEnabled(next);
      setNotifOn((prev) => ({ ...prev, [key]: next }));
    } catch (e: any) {
      if (e?.message === 'notification_permission_denied') {
        // iOS only shows the system permission prompt once per install — if
        // it's already been denied, requesting again silently does nothing,
        // which otherwise looks like the button is broken. Send them
        // straight to Settings instead of just describing where to go.
        Alert.alert(
          'Notifications blocked',
          'Notifications are turned off for EBP-SLP. You can turn them on in Settings, or change this anytime in your Profile.',
          [
            { text: 'Not now', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings().catch(() => {}) },
          ]
        );
      } else {
        Alert.alert('Error', 'Could not save your notification preference. You can set this later in Profile.');
      }
    } finally {
      setNotifSaving(null);
    }
  };

  const slides = PEDS_ENABLED
    ? ['welcome', 'phi', 'mode', 'allset']
    : ['welcome', 'phi', 'allset'];
  const isLast = currentIndex === slides.length - 1;
  const isPhiSlide = slides[currentIndex] === 'phi';
  const canAdvance = !isPhiSlide || phiAcknowledged;

  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    if (viewableItems[0]) setCurrentIndex(viewableItems[0].index ?? 0);
  }).current;

  const goNext = async () => {
    if (isLast) {
      if (isReviewMode) {
        router.back();
      } else {
        await AsyncStorage.setItem(ONBOARDING_DONE_KEY, 'true');
        router.replace('/(tabs)');
      }
    } else {
      flatListRef.current?.scrollToIndex({ index: currentIndex + 1, animated: true });
    }
  };

  const renderSlide = ({ item }: { item: string }) => {
    const inner = (() => {
      switch (item) {
        case 'welcome':    return <WelcomeSlide />;
        case 'phi':        return <PhiSlide acknowledged={phiAcknowledged} onAcknowledge={() => setPhiAcknowledged(true)} onOpenDisclaimer={() => router.push('/disclaimer')} />;
        case 'mode':       return <PracticeModeSlide />;
        case 'allset': return (
          <AllSetSlide
            value={notifOn}
            saving={notifSaving}
            onToggle={handleToggleNotif}
          />
        );
        default: return null;
      }
    })();
    return <View style={styles.slide}>{inner}</View>;
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
      {/* Slides */}
      <FlatList
        ref={flatListRef}
        data={slides}
        renderItem={renderSlide}
        keyExtractor={(item) => item}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEnabled={isReviewMode} // allow free swiping in review mode
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ viewAreaCoveragePercentThreshold: 50 }}
      />

      {/* Bottom bar */}
      <View style={styles.bottomBar}>
        {/* Dots */}
        <View style={styles.dots}>
          {slides.map((_, i) => (
            <View key={i} style={[styles.dot, i === currentIndex && styles.dotActive]} />
          ))}
        </View>

        {/* Next / Done / Get started button */}
        <Pressable accessibilityRole="button"
          style={[styles.nextBtn, !canAdvance && styles.nextBtnDisabled]}
          onPress={canAdvance ? goNext : undefined}
        >
          <Text maxFontSizeMultiplier={1.35} style={styles.nextBtnText}>
            {isLast
              ? isReviewMode ? 'Done →' : 'Get started →'
              : isPhiSlide && !phiAcknowledged
              ? 'Acknowledge to continue'
              : 'Next →'}
          </Text>
        </Pressable>

        {/* Skip — only on non-PHI slides, not in review mode */}
        {!isReviewMode && !isPhiSlide && !isLast && (
          <Pressable accessibilityRole="button"
            onPress={async () => {
              await AsyncStorage.setItem(ONBOARDING_DONE_KEY, 'true');
              router.replace('/(tabs)');
            }}
          >
            <Text maxFontSizeMultiplier={1.35} style={styles.skipText}>Skip</Text>
          </Pressable>
        )}

        {/* Close — review mode header-less dismiss */}
        {isReviewMode && isLast && (
          <Pressable accessibilityRole="button" onPress={() => router.back()}>
            <Text maxFontSizeMultiplier={1.35} style={styles.skipText}>Close</Text>
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  slide: { width: SCREEN_WIDTH, flex: 1 },
  slideScroll: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 24 },

  // ── Icons ──
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 20,
  },
  warningCircle: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: '#FEF2F2',
    borderWidth: 2,
    borderColor: '#FCA5A5',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 20,
  },
  iconEmoji: { fontSize: 36 },

  // ── Text ──
  slideTitle: { ...text.h2, color: colors.text, textAlign: 'center', marginBottom: 6 },
  slideSubtitle: { ...text.body, color: colors.textMuted, textAlign: 'center', marginBottom: 20, lineHeight: 22 },
  slideFootnote: { ...text.caption, color: colors.textMuted, textAlign: 'center', marginTop: 16, lineHeight: 18 },
  disclaimerLink: { ...text.bodySmall, color: colors.primaryDark, fontFamily: 'Quicksand_700Bold', marginTop: 10 },
  slideBody: { ...text.bodySmall, color: colors.text, lineHeight: 21, marginBottom: 16 },
  sectionHeading: {
    ...text.label,
    color: colors.primaryDeep,
    marginBottom: 6,
    marginTop: 4,
    fontFamily: 'Quicksand_700Bold',
  },

  // ── Welcome features ──
  featureList: { gap: 12, marginTop: 4 },
  featureRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  featureIcon: { fontSize: 20, width: 28 },
  featureText: { ...text.bodySmall, color: colors.text, flex: 1, lineHeight: 20 },

  // ── PHI alert ──
  alertBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#FCA5A5',
    borderRadius: 14,
    padding: 16,
    marginBottom: 20,
  },
  alertTitle: {
    ...text.h4,
    color: '#B91C1C',
    marginBottom: 8,
    fontFamily: 'Quicksand_700Bold',
  },
  alertBody: { ...text.bodySmall, color: '#7F1D1D', lineHeight: 20 },
  phiList: { gap: 8, marginBottom: 16, paddingLeft: 4 },
  phiRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  phiBullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#DC2626',
    marginTop: 7,
    flexShrink: 0,
  },
  phiRowText: { ...text.bodySmall, color: colors.text, flex: 1, lineHeight: 20 },

  // ── Acknowledge button ──
  acknowledgeBtn: {
    backgroundColor: colors.primaryDark,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 4,
    borderWidth: 0,
  },
  acknowledgeBtnDone: {
    backgroundColor: '#16A34A',
  },
  acknowledgeBtnText: {
    ...text.h4,
    color: colors.surface,
    fontFamily: 'Quicksand_700Bold',
  },

  // ── Evidence levels ──







  // ── Get started tips ──
  tipList: { gap: 14, marginBottom: 20 },
  tipCard: {
    flexDirection: 'row',
    gap: 14,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 14,
    alignItems: 'flex-start',
  },
  tipIcon: { fontSize: 22, width: 30 },
  tipTitle: { ...text.bodySmall, color: colors.text, fontFamily: 'Quicksand_700Bold', marginBottom: 4 },
  tipBody: { ...text.caption, color: colors.textMuted, lineHeight: 17 },

  // ── Access note (Evidence slide) ──




  // ── AI disclaimer ──
  aiDisclaimer: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1.5,
    borderColor: '#FCD34D',
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
  },
  aiDisclaimerTitle: {
    ...text.bodySmall,
    color: '#92400E',
    fontFamily: 'Quicksand_700Bold',
    marginBottom: 6,
  },
  aiDisclaimerBody: {
    ...text.caption,
    color: '#78350F',
    lineHeight: 17,
  },

  // ── My patient slide ──
  exampleBlock: {
    backgroundColor: colors.primaryLighter,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    gap: 8,
  },
  exampleBlockLabel: {
    ...text.label,
    color: colors.primaryDeep,
    marginBottom: 4,
  },
  exampleRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
  },
  exampleDot: {
    ...text.body,
    color: colors.primary,
    fontFamily: 'Quicksand_700Bold',
    lineHeight: 20,
  },
  exampleText: {
    ...text.caption,
    color: colors.primaryDeep,
    flex: 1,
    lineHeight: 18,
    fontStyle: 'italic',
  },

  // ── Notifications slide ──
  notifOptionList: { gap: 12, marginTop: 8 },
  notifOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 14,
  },
  notifOptionCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLighter,
  },
  notifOptionIcon: { fontSize: 24, width: 30, textAlign: 'center' },
  notifOptionTextWrap: { flex: 1, gap: 2 },
  notifOptionTitle: { ...text.bodySmall, color: colors.text, fontFamily: 'Quicksand_700Bold' },
  notifOptionTitleActive: { color: colors.primaryDeep },
  notifOptionDesc: { ...text.caption, color: colors.textMuted, lineHeight: 16 },
  notifRadio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  notifRadioActive: { borderColor: colors.primary },
  notifRadioDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: colors.primary,
  },

  // ── Bottom bar ──
  bottomBar: {
    paddingHorizontal: 24,
    paddingBottom: 16,
    paddingTop: 12,
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  dots: { flexDirection: 'row', gap: 6 },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
  },
  dotActive: {
    width: 20,
    backgroundColor: colors.primary,
  },
  nextBtn: {
    backgroundColor: colors.primaryDark,
    borderRadius: 14,
    paddingVertical: 15,
    paddingHorizontal: 32,
    alignItems: 'center',
    width: '100%',
  },
  nextBtnDisabled: {
    backgroundColor: colors.border,
  },
  nextBtnText: { ...text.h4, color: colors.surface },
  skipText: { ...text.bodySmall, color: colors.textMuted, fontFamily: 'Quicksand_600SemiBold' },
});
