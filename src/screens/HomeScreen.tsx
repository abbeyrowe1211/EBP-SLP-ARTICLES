import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  StyleSheet,
  Pressable,
  Modal,
  Image,
  Animated,
  PanResponder,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from '@/theme/colors';
import { text } from '@/theme/typography';
// Logo image (the new branded PNG)
import { BellIcon, SearchIcon } from '@/components/icons/NavIcons';
import { AreaCard } from '@/components/AreaCard';
import { ResumeCard } from '@/components/ResumeCard';
import { FoundationsCard } from '@/components/FoundationsCard';
import { type AshaArea, getArticleById, type Article, EVIDENCE_LABELS, EVIDENCE_COLORS } from '@/data/articles';
import { useArticles } from '@/context/ArticlesContext';
import { setBrowseArea, setBrowseQuery } from '@/store/browseStore';
import { loadLastReadEntry } from '@/store/lastReadStore';
import { loadRecentlyViewed, subscribeRecentlyViewed } from '@/store/recentlyViewedStore';
import { NEW_ARTICLES_SEEN_KEY, getPendingNewArticleIds } from '@/data/newArticles';
import { getArticleOfWeek } from '@/services/articleOfWeekService';
import { getDraft, type SessionDraft } from '@/services/sessionDraftStorage';
import { hapticMedium } from '@/utils/haptics';
import { MonthlyRecapModal } from '@/components/MonthlyRecapCard';
import { getTodaysFact, type ResearchFact, type FactArticle } from '@/services/researchFact';
import { syncWidgetFacts } from '@/services/widgetSync';
import { refreshFactNotifications } from '@/services/factNotifications';
import { refreshAowNotifications } from '@/services/articleOfWeekService';
import { canSearchPatient } from '@/config/freePlans';
import { NotifPromptModal } from '@/components/NotifPromptModal';
import { shouldShowNotifPrompt } from '@/services/notifPrompt';
import { NewThisMonthSection } from '@/components/NewThisMonthSection';
import { AnnualUpgradeCard } from '@/components/AnnualUpgradeCard';
import { TopicRequestCard } from '@/components/TopicRequestCard';
import { getLastMonthRecap, isRecapUnseen, markRecapSeen, type MonthlyRecap } from '@/services/monthlyRecap';
import { PedsHomeSection } from '@/peds/components/PedsHomeSection';
import { usePracticeMode, showsAdult, showsPeds } from '@/peds/practiceMode';
import { usePedsArticles } from '@/peds/pedsArticles';
import { areaVisual } from '@/components/icons/areaVisuals';

const AREA_AUDIENCE_KEY = 'ebp_slp_home_area_audience_v1';

const ADULT_AREAS: { area: AshaArea; title: string }[] = [
  { area: 'Fluency', title: 'Fluency' },
  { area: 'Voice & Resonance', title: 'Voice & Resonance' },
  { area: 'Language', title: 'Language' },
  { area: 'Swallowing', title: 'Swallowing' },
  { area: 'Cognitive-Communication', title: 'Cognitive-Comm' },
  { area: 'AAC', title: 'AAC' },
  { area: 'Motor Speech', title: 'Motor Speech' },
  { area: 'General Practice', title: 'General Practice' },
  { area: 'Social Communication' as AshaArea, title: 'Social Communication' },
];

const KEY_PROFILE    = 'ebp_slp_profile_v1';
const KEY_DAYS       = 'ebp_slp_days_active_v1';
const KEY_NOTES      = 'ebp_article_notes_v1';

// ─── Days-active streak ───────────────────────────────────────────────────────

interface StreakRecord {
  streak: number;        // current streak count
  last: string;           // last active date (YYYY-MM-DD)
  streakStart: string;    // date the current streak began
  longest: number;        // longest streak ever recorded
  longestStart: string;   // start date of the longest streak
  longestEnd: string;     // end date (last day) of the longest streak
}

export interface LongestStreakInfo {
  longest: number;
  longestStart: string;
  longestEnd: string;
}

async function trackAndGetStreak(): Promise<number> {
  const today = new Date().toISOString().slice(0, 10);
  const raw   = await AsyncStorage.getItem(KEY_DAYS);
  if (!raw) {
    const record: StreakRecord = {
      streak: 1, last: today, streakStart: today,
      longest: 1, longestStart: today, longestEnd: today,
    };
    await AsyncStorage.setItem(KEY_DAYS, JSON.stringify(record));
    return 1;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<StreakRecord>;
    const streak = parsed.streak ?? 1;
    const last = parsed.last ?? today;
    const streakStart = parsed.streakStart ?? last;
    let longest = parsed.longest ?? streak;
    let longestStart = parsed.longestStart ?? streakStart;
    let longestEnd = parsed.longestEnd ?? last;

    if (last === today) return streak;

    const prev = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    const continuing = last === prev;
    const nextStreak = continuing ? streak + 1 : 1;
    const nextStreakStart = continuing ? streakStart : today;

    if (nextStreak > longest) {
      longest = nextStreak;
      longestStart = nextStreakStart;
      longestEnd = today;
    }

    const record: StreakRecord = {
      streak: nextStreak, last: today, streakStart: nextStreakStart,
      longest, longestStart, longestEnd,
    };
    await AsyncStorage.setItem(KEY_DAYS, JSON.stringify(record));
    return nextStreak;
  } catch {
    // Corrupted data — reset the streak rather than let this throw and
    // break the rest of Home screen's load().
    const record: StreakRecord = {
      streak: 1, last: today, streakStart: today,
      longest: 1, longestStart: today, longestEnd: today,
    };
    await AsyncStorage.setItem(KEY_DAYS, JSON.stringify(record));
    return 1;
  }
}

async function getLongestStreakInfo(): Promise<LongestStreakInfo | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY_DAYS);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StreakRecord>;
    if (!parsed.longest) return null;
    return {
      longest: parsed.longest,
      longestStart: parsed.longestStart ?? parsed.last ?? '',
      longestEnd: parsed.longestEnd ?? parsed.last ?? '',
    };
  } catch {
    return null;
  }
}

function formatStreakDate(iso: string): string {
  try {
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return iso;
  }
}

// ─── Article of the week ──────────────────────────────────────────────────────
// Picked by the shared getArticleOfWeek() in articleOfWeekService, so the
// Home screen card always matches whatever the weekly notification announced.

// Article counts are computed inside the component using live articles

// Rotating motivational nudges
const NUDGES = [
  'Evidence makes the difference.',
  'Your patients are lucky to have you.',
  'Great clinicians never stop learning.',
  'Research-backed. Patient-centered.',
  'Small consistent gains compound.',
  'You showed up. That already matters.',
  'EBP isn\'t a box to check — it\'s a habit.',
  'Every session is a chance to improve.',
  'The best SLPs stay curious.',
  'Trust the process. Trust the evidence.',
];
const todayNudge = NUDGES[new Date().getDate() % NUDGES.length];

// ─── Swipeable article row ────────────────────────────────────────────────────

const SWIPE_THRESHOLD = -44;

const SwipeableArticleRow: React.FC<{
  article: Article;
  onPress: () => void;
  onDismiss: () => void;
}> = ({ article, onPress, onDismiss }) => {
  const evColor = EVIDENCE_COLORS[article.evidenceLevel];
  const translateX = useRef(new Animated.Value(0)).current;

  // Always-current ref so the stale-closure bug can't affect the PanResponder
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const snapBack = () =>
    Animated.spring(translateX, {
      toValue: 0,
      useNativeDriver: true,
      tension: 130,
      friction: 12,
    }).start();

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gs) =>
        gs.dx < -5 && Math.abs(gs.dx) > Math.abs(gs.dy),
      onPanResponderMove: (_, gs) => {
        if (gs.dx < 0) translateX.setValue(gs.dx);
      },
      onPanResponderRelease: (_, gs) => {
        if (gs.dx < SWIPE_THRESHOLD) {
          hapticMedium();
          // Slide row off to the left, then call dismiss so the row unmounts cleanly
          Animated.timing(translateX, {
            toValue: -500,
            duration: 220,
            useNativeDriver: true,
          }).start(() => {
            onDismissRef.current();
          });
        } else {
          snapBack();
        }
      },
      onPanResponderTerminate: () => snapBack(),
    })
  ).current;

  const actionOpacity = translateX.interpolate({
    inputRange: [-120, -20, 0],
    outputRange: [1, 0.3, 0],
    extrapolate: 'clamp',
  });

  return (
    <View style={{ overflow: 'hidden' }}>
      {/* Green reveal — only visible once swiping starts */}
      <Animated.View style={[styles.swipeActionBg, { opacity: actionOpacity }]}>
        <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.swipeActionIcon}>✓</Text>
        <Text maxFontSizeMultiplier={1.35} style={styles.swipeActionLabel}>Done</Text>
      </Animated.View>

      <Animated.View
        style={[styles.articleRow, { transform: [{ translateX }] }]}
        {...panResponder.panHandlers}
      >
        <Pressable accessibilityRole="button" style={styles.articleRowInner} onPress={onPress}>
          <View style={styles.unreadArticleDot} />
          <View style={[styles.evBadge, { backgroundColor: evColor.bg }]}>
            <Text allowFontScaling={false} style={[styles.evBadgeText, { color: evColor.text }]}>
              {EVIDENCE_LABELS[article.evidenceLevel]}
            </Text>
          </View>
          <View style={styles.articleRowBody}>
            <Text maxFontSizeMultiplier={1.35} style={styles.articleRowTitle} numberOfLines={2}>
              {article.shortTitle}
            </Text>
            <Text maxFontSizeMultiplier={1.35} style={styles.articleRowMeta}>
              {article.authorShort} · {article.year} · {article.areas[0]}
            </Text>
          </View>
          <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.articleRowArrow}>›</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
};

// ─── New Articles Panel ───────────────────────────────────────────────────────

const NewArticlesPanel: React.FC<{
  visible: boolean;
  onClose: () => void;
  onPressArticle: (id: string) => void;
  onDismiss: (id: string) => void;
  onClearAll: () => void;
  seenIds: Set<string>;
  newArticleIds: string[];
}> = ({ visible, onClose, onPressArticle, onDismiss, onClearAll, seenIds, newArticleIds }) => {
  const { articles } = useArticles();
  // Only show articles that haven't been dismissed yet
  const visibleArticles = newArticleIds
    .map((id) => articles.find((a) => a.id === id))
    .filter((a): a is Article => !!a && !seenIds.has(a.id));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable accessibilityRole="button" accessibilityLabel="Close" style={styles.modalBackdrop} onPress={onClose} />
      <View style={styles.panel}>
        <View style={styles.panelHandle} />
        <View style={styles.panelHeader}>
          <Text maxFontSizeMultiplier={1.35} style={styles.panelTitle}>Recently added</Text>
          <View style={styles.panelHeaderRight}>
            {visibleArticles.length > 0 && (
              <Pressable accessibilityRole="button" onPress={onClearAll} hitSlop={8}>
                <Text maxFontSizeMultiplier={1.35} style={styles.panelClearAll}>Clear all</Text>
              </Pressable>
            )}
            {visibleArticles.length > 0 && (
              <Text maxFontSizeMultiplier={1.35} style={styles.panelCount}>{visibleArticles.length} new</Text>
            )}
          </View>
        </View>

        {visibleArticles.length === 0 ? (
          <View style={styles.panelEmpty}>
            <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.panelEmptyIcon}>✓</Text>
            <Text maxFontSizeMultiplier={1.35} style={styles.panelEmptyText}>All caught up!</Text>
          </View>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false} style={styles.panelScroll}>
            {visibleArticles.map((article) => (
              <SwipeableArticleRow
                key={article.id}
                article={article}
                onPress={() => { onClose(); onPressArticle(article.id); }}
                onDismiss={() => onDismiss(article.id)}
              />
            ))}
            <View style={{ height: 32 }} />
          </ScrollView>
        )}
      </View>
    </Modal>
  );
};

// ─── Home Screen ──────────────────────────────────────────────────────────────

export const HomeScreen = () => {
  const router = useRouter();
  const { articles } = useArticles();
  const areaCount = (area: AshaArea) => articles.filter((a) => a.areas.includes(area)).length;
  const adultAreaRows = (() => {
    const list = ADULT_AREAS.filter((m) => m.area !== 'Social Communication' || areaCount(m.area) > 0);
    const rows: typeof list[] = [];
    for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2));
    return rows;
  })();
  const practiceMode = usePracticeMode(); // always 'adult' unless the pediatric build flag is on
  const pedsArticles = usePedsArticles(); // [] when the peds flag is off
  const weekPedsArticle = React.useMemo(() => getArticleOfWeek(pedsArticles), [pedsArticles]);

  // Both mode: which grid "Browse by area" shows. Remembered between launches.
  const [areaAudience, setAreaAudience] = useState<'adult' | 'pediatric'>('adult');
  useEffect(() => {
    AsyncStorage.getItem(AREA_AUDIENCE_KEY)
      .then((v) => { if (v === 'adult' || v === 'pediatric') setAreaAudience(v); })
      .catch(() => {});
  }, []);
  const chooseAreaAudience = (v: 'adult' | 'pediatric') => {
    setAreaAudience(v);
    AsyncStorage.setItem(AREA_AUDIENCE_KEY, v).catch(() => {});
  };
  const [lastArticle, setLastArticle]       = useState<Article | null>(null);
  const [lastOpenedAt, setLastOpenedAt]     = useState<number | undefined>(undefined);
  const [recentIds, setRecentIds]           = useState<string[]>([]);
  const [panelVisible, setPanelVisible]     = useState(false);
  const [hasUnseen, setHasUnseen]           = useState(false);
  const [seenIds, setSeenIds]               = useState<Set<string>>(new Set());
  const [newArticleIds, setNewArticleIds]   = useState<string[]>([]);
  const [profileName, setProfileName]       = useState('');
  const [searchText, setSearchText]         = useState('');
  const [daysActive, setDaysActive]         = useState(0);
  const [weekArticle, setWeekArticle]       = useState<Article | null>(null);
  const [notedArticles, setNotedArticles]   = useState<{ article: Article; note: string }[]>([]);
  const [draftSession, setDraftSession]     = useState<SessionDraft | null>(null);
  const [recap, setRecap]                   = useState<MonthlyRecap | null>(null);
  const [recapUnseen, setRecapUnseen]       = useState(false);
  const [recapOpen, setRecapOpen]           = useState(false);

  const load = useCallback(async () => {
    const [lastEntry, seenRaw, profileRaw, recentlyViewedIds, notesRaw, streak, pendingNewIds, draft] = await Promise.all([
      loadLastReadEntry(),
      AsyncStorage.getItem(NEW_ARTICLES_SEEN_KEY),
      AsyncStorage.getItem(KEY_PROFILE),
      loadRecentlyViewed(),
      AsyncStorage.getItem(KEY_NOTES),
      trackAndGetStreak(),
      getPendingNewArticleIds(),
      getDraft(),
    ]);
    setLastArticle(lastEntry ? (getArticleById(lastEntry.id) ?? null) : null);
    setLastOpenedAt(lastEntry?.ts);
    setRecentIds(recentlyViewedIds);
    setDaysActive(streak);
    setNewArticleIds(pendingNewIds);
    setDraftSession(draft && draft.trials.length > 0 ? draft : null);

    const lastRecap = await getLastMonthRecap();
    setRecap(lastRecap);
    setRecapUnseen(lastRecap ? await isRecapUnseen(lastRecap.month) : false);

    try {
      const seen: string[] = seenRaw ? JSON.parse(seenRaw) : [];
      const seenSet = new Set(seen);
      setSeenIds(seenSet);
      setHasUnseen(pendingNewIds.some((id) => !seenSet.has(id)));
    } catch {
      setSeenIds(new Set());
      setHasUnseen(pendingNewIds.length > 0);
    }

    try {
      if (profileRaw) {
        const p = JSON.parse(profileRaw);
        setProfileName(p.name ?? '');
      }
    } catch {}

    try {
      if (notesRaw) {
        const notes = JSON.parse(notesRaw) as Record<string, string>;
        const noted = Object.entries(notes)
          .filter(([, n]) => n.trim())
          .map(([id, n]) => ({ article: getArticleById(id), note: n }))
          .filter((x): x is { article: Article; note: string } => !!x.article);
        setNotedArticles(noted);
      } else {
        setNotedArticles([]);
      }
    } catch {
      setNotedArticles([]);
    }
  }, []);

  useEffect(() => {
    const unsub = subscribeRecentlyViewed((ids) => setRecentIds(ids));
    return unsub;
  }, []);

  useFocusEffect(useCallback(() => { load().catch(() => {}); }, [load]));

  // One-time notification prompt, earned by a first save or session plan.
  const [notifPromptOpen, setNotifPromptOpen] = useState(false);
  useFocusEffect(useCallback(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      shouldShowNotifPrompt().then((show) => { if (show && !cancelled) setNotifPromptOpen(true); });
    }, 600);
    return () => { cancelled = true; clearTimeout(t); };
  }, []));

  // Today's 1-minute research fact (a verbatim finding from one article in
  // the user's library), plus keeping the fact / Article of the Week
  // notification queues in step with the current mode and library.
  const [todaysFact, setTodaysFact] = useState<ResearchFact | null>(null);
  useEffect(() => {
    let cancelled = false;
    getTodaysFact(practiceMode, articles as unknown as FactArticle[], pedsArticles as unknown as FactArticle[])
      .then((f) => { if (!cancelled) setTodaysFact(f); })
      .catch(() => {});
    refreshFactNotifications();
    refreshAowNotifications();
    syncWidgetFacts(practiceMode, articles as unknown as FactArticle[], pedsArticles as unknown as FactArticle[]);
    return () => { cancelled = true; };
  }, [practiceMode, articles.length, pedsArticles.length]);

  // Recompute article of the week whenever articles load
  useEffect(() => {
    if (articles.length > 0) setWeekArticle(getArticleOfWeek(articles));
  }, [articles]);

  const openPanel = () => {
    setPanelVisible(true);
  };

  const handleStreakPress = async () => {
    const info = await getLongestStreakInfo();
    if (!info || info.longest <= 1) {
      Alert.alert('🔥 Daily streak', `You're on a ${daysActive}-day streak. Keep opening EBP-SLP daily to build your longest streak!`);
      return;
    }
    const isCurrent = info.longest === daysActive;
    const range = info.longestStart === info.longestEnd
      ? formatStreakDate(info.longestStart)
      : `${formatStreakDate(info.longestStart)} – ${formatStreakDate(info.longestEnd)}`;
    Alert.alert(
      '🔥 Longest streak recorded',
      isCurrent
        ? `You're on your best streak yet — ${info.longest} days straight, from ${range}!`
        : `Your longest streak is ${info.longest} days, from ${range}. You're currently on a ${daysActive}-day streak — keep going!`,
    );
  };

  const persistSeen = async (next: Set<string>) => {
    setSeenIds(next);
    await AsyncStorage.setItem(NEW_ARTICLES_SEEN_KEY, JSON.stringify([...next]));
    setHasUnseen(newArticleIds.some((nid) => !next.has(nid)));
  };

  const markArticleSeen = async (id: string) => {
    const next = new Set(seenIds);
    next.add(id);
    await persistSeen(next);
    router.push({ pathname: '/article/[id]', params: { id } });
  };

  const markArticleRead = async (id: string) => {
    const next = new Set(seenIds);
    next.add(id);
    await persistSeen(next);
  };

  const markAllRead = async () => {
    await persistSeen(new Set(newArticleIds));
  };

  const goToBrowse = (area?: AshaArea) => {
    setBrowseArea(area ?? 'All');
    router.push('/(tabs)/browse');
  };

  const handleSearch = () => {
    if (!searchText.trim()) return;
    setBrowseArea('All');
    setBrowseQuery(searchText.trim());
    setSearchText('');
    router.push('/(tabs)/browse');
  };

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <MonthlyRecapModal recap={recap} visible={recapOpen} onClose={() => setRecapOpen(false)} />
      <NotifPromptModal visible={notifPromptOpen && !recapOpen} onClose={() => setNotifPromptOpen(false)} />

      {/* App bar */}
      <View style={styles.appBar}>
        <View style={styles.brandInline}>
          <Image
            accessibilityLabel="EBP-SLP logo"
            source={require('../../assets/ebp-slp-logo.png')}
            style={styles.logoImg}
          />
          <View style={styles.greetWrap}>
            <Text maxFontSizeMultiplier={1.35} style={styles.greetTitle} numberOfLines={1}>Hi{profileName ? `, ${profileName.split(' ')[0]}` : ''}</Text>
            <Text maxFontSizeMultiplier={1.35} style={styles.greetSub} numberOfLines={2}>{todayNudge}</Text>
          </View>
        </View>

        <View style={styles.appBarRight}>
          {recap && (
            <Pressable
              style={styles.recapChip}
              onPress={() => { setRecapOpen(true); setRecapUnseen(false); markRecapSeen(recap.month); }}
              hitSlop={6}
              accessibilityLabel={`Your ${recap.monthName} recap`}
              accessibilityRole="button"
            >
              <Text accessibilityElementsHidden importantForAccessibility="no" maxFontSizeMultiplier={1.35} style={styles.recapText}>📊</Text>
              {recapUnseen && <View style={[styles.unreadDot, styles.recapDot]} />}
            </Pressable>
          )}
          {daysActive > 0 && (
            <Pressable accessibilityRole="button" style={styles.streakChip} onPress={handleStreakPress} hitSlop={6}>
              <Text maxFontSizeMultiplier={1.35} style={styles.streakText}>🔥 {daysActive}</Text>
            </Pressable>
          )}
          {/* Bell with unseen dot */}
          <Pressable
            style={styles.iconBtn}
            onPress={openPanel}
            accessibilityLabel="View new articles"
            accessibilityRole="button"
          >
            <BellIcon color={colors.primaryDark} size={18} />
            {hasUnseen && <View style={styles.unreadDot} />}
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Search */}
        <Pressable accessibilityRole="search" accessibilityLabel="Search the library" style={styles.searchBar} onPress={() => searchText.trim() && handleSearch()}>
          <SearchIcon color={colors.textMuted} size={18} />
          <TextInput maxFontSizeMultiplier={1.35}
            placeholder="Search treatments, conditions, authors…"
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            value={searchText}
            onChangeText={setSearchText}
            returnKeyType="search"
            onSubmitEditing={handleSearch}
            autoCapitalize="none"
          />
        </Pressable>

        {/* Unsaved data-collection session */}
        {draftSession && (
          <Pressable accessibilityRole="button"
            style={styles.draftBanner}
            onPress={() => router.push({
              pathname: '/session/data',
              params: {
                planJson: draftSession.planJson,
                articleId: draftSession.articleId,
                savedPlanId: draftSession.savedPlanId,
                patientLabel: draftSession.patientLabel,
              },
            })}
          >
            <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.draftBannerIcon}>💾</Text>
            <View style={styles.draftBannerBody}>
              <Text maxFontSizeMultiplier={1.35} style={styles.draftBannerTitle}>Unsaved session — tap to resume</Text>
              <Text maxFontSizeMultiplier={1.35} style={styles.draftBannerSub}>
                {draftSession.trials.length} trial{draftSession.trials.length !== 1 ? 's' : ''} for "{draftSession.patientLabel}" wasn't saved
              </Text>
            </View>
            <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.draftBannerArrow}>›</Text>
          </Pressable>
        )}

        {/* Quick tools: find research for a patient, or ask the library */}
        <View style={styles.toolRow}>
          <Pressable
            style={styles.toolCard}
            onPress={() => {
              if (!canSearchPatient()) { router.push('/paywall'); return; }
              router.push('/patient-search');
            }}
            accessibilityRole="button"
            accessibilityLabel="My Patient: find research for a patient"
          >
            <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.toolEmoji}>🔍</Text>
            <Text maxFontSizeMultiplier={1.35} style={styles.toolTitle}>My Patient</Text>
            <Text maxFontSizeMultiplier={1.35} style={styles.toolDesc}>Describe a patient, get matching research</Text>
          </Pressable>
          <Pressable
            style={styles.toolCard}
            onPress={() => router.push('/ask-library')}
            accessibilityRole="button"
            accessibilityLabel="Ask the Library: ask a clinical question"
          >
            <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.toolEmoji}>💬</Text>
            <Text maxFontSizeMultiplier={1.35} style={styles.toolTitle}>Ask the Library</Text>
            <Text maxFontSizeMultiplier={1.35} style={styles.toolDesc}>Ask a question, get answers with sources</Text>
          </Pressable>
        </View>

        {/* Article of the week — one card per library. Adult mode shows the
            adult card, Pediatric mode the pediatric card, Both stacks the two. */}
        {([
          showsAdult(practiceMode) && weekArticle
            ? { key: 'adult', label: 'ARTICLE OF THE WEEK · ADULTS', a: weekArticle,
                go: () => router.push({ pathname: '/article/[id]', params: { id: weekArticle.id } }) }
            : null,
          showsPeds(practiceMode) && weekPedsArticle
            ? { key: 'peds', label: 'ARTICLE OF THE WEEK · PEDIATRICS', a: weekPedsArticle,
                go: () => router.push({ pathname: '/peds/article/[id]', params: { id: weekPedsArticle.id } }) }
            : null,
        ].filter(Boolean) as { key: string; label: string; a: { id: string; evidenceLevel: Article['evidenceLevel']; shortTitle: string; authorShort: string; year: number; areas: readonly string[] }; go: () => void }[])
          .map(({ key, label, a, go }) => {
            const evColor = EVIDENCE_COLORS[a.evidenceLevel];
            return (
              <Pressable accessibilityRole="button" key={key} onPress={go} style={styles.weekCard}>
                <LinearGradient
                  colors={key === 'peds' ? [colors.pastelMint, '#e0f7ef'] : [colors.primaryLighter, '#ede9fe']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.weekGradient}
                >
                  <Text maxFontSizeMultiplier={1.35} style={styles.weekLabel}>⭐  {label}</Text>
                  <View style={[styles.weekEvBadge, { backgroundColor: evColor.bg }]}>
                    <Text maxFontSizeMultiplier={1.35} style={[styles.weekEvText, { color: evColor.text }]}>
                      {EVIDENCE_LABELS[a.evidenceLevel]}
                    </Text>
                  </View>
                  <Text maxFontSizeMultiplier={1.35} style={styles.weekTitle} numberOfLines={2}>{a.shortTitle}</Text>
                  <Text maxFontSizeMultiplier={1.35} style={styles.weekMeta}>
                    {a.authorShort} · {a.year} · {a.areas[0]}
                  </Text>
                  <View style={styles.weekReadBtn}>
                    <Text maxFontSizeMultiplier={1.35} style={styles.weekReadText}>Read article →</Text>
                  </View>
                </LinearGradient>
              </Pressable>
            );
          })}

        {/* 1-minute research fact: one finding, word for word, from one article */}
        {todaysFact && (
          <Pressable
            style={styles.factCard}
            onPress={() => todaysFact.peds
              ? router.push({ pathname: '/peds/article/[id]', params: { id: todaysFact.articleId } })
              : router.push({ pathname: '/article/[id]', params: { id: todaysFact.articleId } })}
            accessibilityRole="button"
            accessibilityLabel={`1-minute research fact from ${todaysFact.shortTitle}. Opens the article.`}
          >
            <Text maxFontSizeMultiplier={1.35} style={styles.factLabel}>🧠  1-MINUTE RESEARCH</Text>
            <Text maxFontSizeMultiplier={1.35} style={styles.factText}>{todaysFact.fact}</Text>
            <Text maxFontSizeMultiplier={1.35} style={styles.factSource} numberOfLines={2}>
              From: {todaysFact.shortTitle} · {todaysFact.authorShort}, {todaysFact.year}
            </Text>
            <Text maxFontSizeMultiplier={1.35} style={styles.factLink}>Read the article →</Text>
          </Pressable>
        )}

        {/* Latest monthly research drop */}
        <NewThisMonthSection
          articles={articles}
          pedsArticles={pedsArticles}
          showAdult={showsAdult(practiceMode)}
          showPeds={showsPeds(practiceMode)}
        />

        {/* Continue reading */}
        {lastArticle && (
          <>
            <View style={styles.sectionLabel}>
              <Text accessibilityRole="header" maxFontSizeMultiplier={1.35} style={styles.sectionLabelText}>Continue reading</Text>
            </View>
            <ResumeCard
              label="Last opened"
              title={lastArticle.shortTitle}
              authors={`${lastArticle.authorShort} · ${lastArticle.year}`}
              lastOpenedAt={lastOpenedAt}
              onPress={() => router.push({ pathname: '/article/[id]', params: { id: lastArticle.id } })}
            />
          </>
        )}

        {/* Recently viewed */}
        {recentIds.length > 1 && (
          <>
            <View style={styles.sectionLabel}>
              <Text accessibilityRole="header" maxFontSizeMultiplier={1.35} style={styles.sectionLabelText}>Recently viewed</Text>
              <Pressable accessibilityRole="button" onPress={() => goToBrowse()}>
                <Text maxFontSizeMultiplier={1.35} style={styles.sectionLink}>Browse all</Text>
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.recentScroll}
            >
              {recentIds.map((id) => {
                const a = getArticleById(id);
                if (!a) return null;
                const evColor = EVIDENCE_COLORS[a.evidenceLevel];
                return (
                  <Pressable accessibilityRole="button"
                    key={id}
                    style={styles.recentCard}
                    onPress={() => router.push({ pathname: '/article/[id]', params: { id } })}
                  >
                    <View style={[styles.recentBadge, { backgroundColor: evColor.bg }]}>
                      <Text allowFontScaling={false} style={[styles.recentBadgeText, { color: evColor.text }]}>
                        {EVIDENCE_LABELS[a.evidenceLevel]}
                      </Text>
                    </View>
                    {/* Full article title, never cut off (tester feedback) */}
                    <Text maxFontSizeMultiplier={1.35} style={styles.recentTitle}>{a.title || a.shortTitle}</Text>
                    <Text maxFontSizeMultiplier={1.35} style={styles.recentMeta}>{a.authorShort} · {a.year}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        )}

        {/* Monthly → annual nudge (only for long-time monthly subscribers) */}
        <AnnualUpgradeCard />

        {/* Browse by area — one section. In Both mode an Adult/Pediatric switch
            swaps the grid in place, so the two sets never stack. Icons and
            colors come from the shared area visuals, so an area looks the same
            in either grid. */}
        {(showsAdult(practiceMode) || showsPeds(practiceMode)) && (() => {
          const both = showsAdult(practiceMode) && showsPeds(practiceMode);
          const showPedsGrid = showsPeds(practiceMode) && (!both || areaAudience === 'pediatric');
          return (
            <>
              <View style={styles.sectionLabel}>
                <Text accessibilityRole="header" maxFontSizeMultiplier={1.35} style={styles.sectionLabelText}>Browse by area</Text>
                <Pressable accessibilityRole="button" onPress={() => (showPedsGrid ? router.push('/peds/browse') : goToBrowse())}>
                  <Text maxFontSizeMultiplier={1.35} style={styles.sectionLink}>See all</Text>
                </Pressable>
              </View>
              {both && (
                <View style={styles.audienceSwitch}>
                  {(['adult', 'pediatric'] as const).map((opt) => (
                    <Pressable accessibilityState={{ selected: !!(areaAudience === opt) }} accessibilityRole="button"
                      key={opt}
                      style={[styles.audienceOption, areaAudience === opt && styles.audienceOptionOn]}
                      onPress={() => chooseAreaAudience(opt)}
                    >
                      <Text maxFontSizeMultiplier={1.35} style={[styles.audienceText, areaAudience === opt && styles.audienceTextOn]}>
                        {opt === 'adult' ? 'Adult' : 'Pediatric'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
              {showPedsGrid ? (
                <PedsHomeSection embedded />
              ) : (
                <View style={styles.areaGrid}>
                  {adultAreaRows.map((row) => (
                    <View key={row[0].area} style={styles.areaRow}>
                      {row.map((m, i) => {
                        const v = areaVisual(m.area);
                        return (
                          <React.Fragment key={m.area}>
                            {i > 0 && <View style={{ width: 10 }} />}
                            <AreaCard
                              title={m.title}
                              subtitle={`${areaCount(m.area)} articles`}
                              iconBg={v.bg}
                              iconColor={v.fg}
                              Icon={v.Icon}
                              onPress={() => goToBrowse(m.area)}
                            />
                          </React.Fragment>
                        );
                      })}
                      {row.length === 1 && (<><View style={{ width: 10 }} /><View style={{ flex: 1 }} /></>)}
                    </View>
                  ))}
                </View>
              )}
            </>
          );
        })()}

        {/* My notes summary */}
        {notedArticles.length > 0 && (
          <>
            <View style={styles.sectionLabel}>
              <Text accessibilityRole="header" maxFontSizeMultiplier={1.35} style={styles.sectionLabelText}>My notes</Text>
              <Text maxFontSizeMultiplier={1.35} style={styles.sectionLink}>{notedArticles.length} annotated</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.recentScroll}
            >
              {notedArticles.map(({ article: a, note }) => (
                <Pressable accessibilityRole="button"
                  key={a.id}
                  style={styles.noteCard}
                  onPress={() => router.push({ pathname: '/article/[id]', params: { id: a.id } })}
                >
                  <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.noteCardEmoji}>📝</Text>
                  <Text maxFontSizeMultiplier={1.35} style={styles.noteCardTitle} numberOfLines={2}>{a.shortTitle}</Text>
                  <Text maxFontSizeMultiplier={1.35} style={styles.noteCardPreview} numberOfLines={3}>{note}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </>
        )}

        {/* Foundations */}
        {/* Ask for research on a topic */}
        <TopicRequestCard />

        {/* Foundations: adult only for now. The pediatric pillars come back once
            Abbey has user feedback on which articles belong there. */}
        {showsAdult(practiceMode) && (
          <>
            <View style={styles.sectionLabel}>
              <Text accessibilityRole="header" maxFontSizeMultiplier={1.35} style={styles.sectionLabelText}>Foundations of practice</Text>
            </View>
            <FoundationsCard
              onPressArticle={(id) => router.push({ pathname: '/article/[id]', params: { id } })}
            />
          </>
        )}

        <View style={{ height: 24 }} />
      </ScrollView>

      {/* New articles panel */}
      <NewArticlesPanel
        visible={panelVisible}
        onClose={() => setPanelVisible(false)}
        onPressArticle={markArticleSeen}
        onDismiss={markArticleRead}
        onClearAll={markAllRead}
        seenIds={seenIds}
        newArticleIds={newArticleIds}
      />
    </SafeAreaView>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  appBar: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  // brandInline shrinks (greeting wraps) so the right-hand buttons always
  // stay fully on screen with breathing room from the edge.
  brandInline: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0, marginRight: 10 },
  greetWrap: { flex: 1, minWidth: 0 },
  appBarRight: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0, paddingRight: 4 },
  streakChip: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1.5,
    borderColor: '#FED7AA',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  recapChip: {
    backgroundColor: colors.pastelLavender,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  recapText: {
    fontSize: 13,
  },
  recapDot: { top: -2, right: -2 },
  streakText: {
    fontFamily: 'Quicksand_700Bold',
    fontSize: 13,
    color: '#C2410C',
  },
  logoImg: {
    width: 40,
    height: 40,
    borderRadius: 10,
  },

  // ── Unsaved session banner ──
  draftBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    marginBottom: 4,
    backgroundColor: '#FFFBEB',
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  draftBannerIcon: { fontSize: 20 },
  draftBannerBody: { flex: 1 },
  draftBannerTitle: {
    ...text.bodySmall,
    color: '#92400E',
    fontFamily: 'Quicksand_700Bold',
    marginBottom: 2,
  },
  draftBannerSub: {
    ...text.caption,
    color: '#92400E',
    opacity: 0.85,
  },
  draftBannerArrow: { ...text.h3, color: '#92400E', opacity: 0.6 },

  // ── Article of the week ──
  toolRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  toolCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.primaryLight,
    padding: 14,
    gap: 4,
    minHeight: 44,
  },
  toolEmoji: { fontSize: 22 },
  toolTitle: { fontFamily: 'Quicksand_700Bold', fontSize: 15, color: colors.primaryDeep },
  toolDesc: { fontFamily: 'Quicksand_500Medium', fontSize: 12, lineHeight: 16, color: colors.textMuted },
  factCard: {
    marginTop: 14,
    marginBottom: 4,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.pastelBlue,
    backgroundColor: colors.surface,
    padding: 16,
    gap: 8,
  },
  factLabel: {
    fontFamily: 'Quicksand_700Bold',
    fontSize: 11,
    letterSpacing: 1,
    color: colors.pastelBlueDeep,
  },
  factText: {
    fontFamily: 'Quicksand_600SemiBold',
    fontSize: 15,
    lineHeight: 21,
    color: colors.text,
  },
  factSource: {
    fontFamily: 'Quicksand_500Medium',
    fontSize: 12,
    color: colors.textMuted,
  },
  factLink: {
    fontFamily: 'Quicksand_700Bold',
    fontSize: 13,
    color: colors.primaryDark,
  },
  weekCard: {
    marginTop: 14,
    marginBottom: 4,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: colors.primaryLight,
  },
  weekGradient: {
    padding: 16,
  },
  weekLabel: {
    fontFamily: 'Quicksand_700Bold',
    fontSize: 10,
    letterSpacing: 1.2,
    color: colors.primaryDeep,
    marginBottom: 10,
  },
  weekEvBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 8,
  },
  weekEvText: { fontFamily: 'Quicksand_700Bold', fontSize: 10, letterSpacing: 0.3 },
  weekTitle: {
    ...text.h3,
    color: colors.primaryDeep,
    lineHeight: 22,
    marginBottom: 5,
  },
  weekMeta: {
    ...text.caption,
    color: colors.primaryDeep,
    opacity: 0.75,
    marginBottom: 14,
  },
  weekReadBtn: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryDark,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
  },
  weekReadText: {
    fontFamily: 'Quicksand_700Bold',
    fontSize: 13,
    color: colors.surface,
  },

  // ── My notes cards ──
  noteCard: {
    width: 170,
    backgroundColor: '#FFFBEB',
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    borderRadius: 14,
    padding: 12,
  },
  noteCardEmoji: { fontSize: 18, marginBottom: 6 },
  noteCardTitle: {
    ...text.bodySmall,
    color: colors.text,
    fontFamily: 'Quicksand_700Bold',
    lineHeight: 17,
    marginBottom: 5,
  },
  noteCardPreview: {
    ...text.caption,
    color: '#92400E',
    lineHeight: 15,
    fontStyle: 'italic',
  },
  greetTitle: { ...text.h2, color: colors.text },
  greetSub: { ...text.bodySmall, color: colors.textMuted, fontSize: 13 },
  iconBtn: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#DC2626',
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  scroll: { paddingHorizontal: 20, paddingBottom: 120 },
  searchBar: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    marginBottom: 4,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'Quicksand_500Medium',
    fontSize: 14,
    color: colors.text,
    padding: 0,
  },
  sectionLabel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 10,
  },
  sectionLabelText: { ...text.label, color: colors.textMuted },
  sectionLink: {
    ...text.caption,
    color: colors.primaryDark,
    fontFamily: 'Quicksand_600SemiBold',
    fontSize: 12,
  },
  areaGrid: { gap: 10 },
  audienceSwitch: {
    flexDirection: 'row',
    backgroundColor: colors.border,
    borderRadius: 12,
    padding: 3,
    marginBottom: 12,
  },
  audienceOption: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  audienceOptionOn: { backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  audienceText: { ...text.bodySmall, color: colors.textMuted, fontFamily: 'Quicksand_600SemiBold' },
  audienceTextOn: { color: colors.text },
  areaRow: { flexDirection: 'row' },

  // ── Recently viewed ──
  recentScroll: {
    gap: 10,
    paddingVertical: 4,
    paddingRight: 4,
  },
  recentCard: {
    width: 230,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 12,
  },
  recentBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 8,
  },
  recentBadgeText: {
    fontSize: 10,
    fontFamily: 'Quicksand_700Bold',
    letterSpacing: 0.2,
  },
  recentTitle: {
    ...text.bodySmall,
    color: colors.text,
    fontFamily: 'Quicksand_600SemiBold',
    lineHeight: 18,
    marginBottom: 5,
  },
  recentMeta: {
    ...text.caption,
    color: colors.textMuted,
  },

  // ── Modal / Panel ──
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  panel: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 12,
    paddingHorizontal: 20,
    maxHeight: '80%',
  },
  panelHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: 16,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  panelTitle: { ...text.h2, color: colors.text },
  panelHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  panelClearAll: {
    ...text.caption,
    color: colors.primary,
    fontFamily: 'Quicksand_700Bold',
  },
  panelCount: {
    ...text.caption,
    color: colors.surface,
    fontFamily: 'Quicksand_600SemiBold',
    backgroundColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  panelScroll: { flex: 1 },
  panelEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 40,
    gap: 8,
  },
  panelEmptyIcon: {
    fontSize: 36,
    color: '#16A34A',
  },
  panelEmptyText: {
    ...text.body,
    color: colors.textMuted,
    fontFamily: 'Quicksand_600SemiBold',
  },

  // ── Article row ──
  articleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  evBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    flexShrink: 0,
  },
  evBadgeText: { ...text.badge, fontSize: 10 },
  articleRowBody: { flex: 1 },
  articleRowTitle: { ...text.bodySmall, color: colors.text, fontFamily: 'Quicksand_600SemiBold', lineHeight: 18 },
  articleRowMeta: { ...text.caption, color: colors.textMuted, marginTop: 2 },
  articleRowArrow: { ...text.h3, color: colors.textMuted, opacity: 0.5 },
  articleRowInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  articleRowUnread: { backgroundColor: colors.primaryLighter + '55' },
  unreadArticleDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: colors.primary,
    flexShrink: 0,
  },

  // ── Swipe-to-clear ──
  swipeActionBg: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 80,
    backgroundColor: '#16A34A',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 2,
  },
  swipeActionIcon: { fontSize: 18, color: 'white' },
  swipeActionLabel: {
    fontSize: 10,
    color: 'white',
    fontFamily: 'Quicksand_700Bold',
    letterSpacing: 0.3,
  },
});
