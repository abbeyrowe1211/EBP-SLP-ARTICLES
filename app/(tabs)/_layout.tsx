import React, { useState, useEffect } from 'react';
import { Tabs, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { View, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  HomeIcon,
  BrowseIcon,
  LibraryIcon,
  ProfileIcon,
  SavedIcon,
} from '@/components/icons/NavIcons';
import { colors } from '@/theme/colors';
import { NEW_ARTICLES_SEEN_KEY, getPendingNewArticleIds } from '@/data/newArticles';

const styles = StyleSheet.create({
  newDot: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#DC2626',
    borderWidth: 1.5,
    borderColor: 'white',
  },
});

// Tapping a notification opens the matching screen instead of wherever the
// app happened to be: new-article alerts open New research; Article of the
// Week and the daily research fact open their article (Home if a notification
// covers both libraries).
const NOTIF_ROUTES: Record<string, string> = {
  newArticles: '/new-research',
  'article-reminder': '/new-research',
  'monthly-recap': '/(tabs)',
  articleOfWeek: '/(tabs)',
  researchFact: '/(tabs)',
};
const KEY_LAST_HANDLED_NOTIF = 'ebp_slp_last_handled_notif_v1';

function useOpenNewResearchFromNotifications() {
  const router = useRouter();
  const last = Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (!last) return;
    const req = last.notification.request;
    const data = (req.content.data as any) ?? {};
    const route = NOTIF_ROUTES[data.type];
    if (!route) return;
    (async () => {
      try {
        // Only handle each tap once (the last response survives restarts).
        if ((await AsyncStorage.getItem(KEY_LAST_HANDLED_NOTIF)) === req.identifier) return;
        await AsyncStorage.setItem(KEY_LAST_HANDLED_NOTIF, req.identifier);
        if (typeof data.articleId === 'string' && data.articleId) {
          if (data.peds) router.push({ pathname: '/peds/article/[id]', params: { id: data.articleId } });
          else router.push({ pathname: '/article/[id]', params: { id: data.articleId } });
          return;
        }
        router.navigate(route as any);
      } catch {}
    })();
  }, [last, router]);
}

export default function TabLayout() {
  useOpenNewResearchFromNotifications();
  const [hasNewArticles, setHasNewArticles] = useState(false);

  useEffect(() => {
    const check = async () => {
      try {
        const [seenRaw, pendingIds] = await Promise.all([
          AsyncStorage.getItem(NEW_ARTICLES_SEEN_KEY),
          getPendingNewArticleIds(),
        ]);
        const seen: string[] = seenRaw ? JSON.parse(seenRaw) : [];
        setHasNewArticles(pendingIds.some((id) => !seen.includes(id)));
      } catch {}
    };
    check();
    // Re-check every 30s to pick up when user views the new articles panel
    const interval = setInterval(check, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primaryDark,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarHideOnKeyboard: false,
        // Tab bar height is fixed, so its labels stay at their designed size.
        tabBarAllowFontScaling: false,
        tabBarLabelStyle: {
          fontFamily: 'Quicksand_600SemiBold',
          fontSize: 10,
          marginTop: 2,
        },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          height: 84,
          paddingTop: 8,
          paddingBottom: 28,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => <HomeIcon color={color} size={22} />,
        }}
      />
      <Tabs.Screen
        name="browse"
        options={{
          title: 'Browse',
          tabBarIcon: ({ color }) => (
            <View>
              <BrowseIcon color={color} size={22} />
              {hasNewArticles && (
                <View style={styles.newDot} />
              )}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="sessions"
        options={{ href: null }}
      />
      {/* My Patient lives inside the tabs (hidden from the bar) so the bottom
          Home / Browse / My Articles / Plans / Profile bar stays visible. */}
      <Tabs.Screen
        name="patient-search"
        options={{ href: null }}
      />
      <Tabs.Screen
        name="saved"
        options={{
          title: 'My Articles',
          tabBarIcon: ({ color, focused }) => <SavedIcon color={color} size={22} filled={focused} />,
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Plans',
          tabBarIcon: ({ color }) => <LibraryIcon color={color} size={22} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => <ProfileIcon color={color} size={22} />,
        }}
      />
    </Tabs>
  );
}
