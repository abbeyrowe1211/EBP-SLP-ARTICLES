// ─── Daily "1-minute research fact" notification ─────────────────────────────
// Off by default. When on, one notification a day at the user's chosen time,
// with the same fact the Home card shows that day (see researchFact.ts). The
// body is the article's finding word for word; tapping opens that article.

import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getArticles } from '@/context/ArticlesContext';
import { getPedsArticles } from '@/peds/pedsArticles';
import { getPracticeMode } from '@/peds/practiceMode';
import { requestNotifPermission } from '@/services/notificationService';
import { getFactsForDays, type FactArticle } from '@/services/researchFact';

const KEY_ENABLED = 'ebp_slp_fact_notif_enabled_v1';
const KEY_HOUR = 'ebp_slp_fact_notif_hour_v1';
const DAYS_AHEAD = 14;
export const FACT_NOTIF_TYPE = 'researchFact';

export async function getFactNotifEnabled(): Promise<boolean> {
  try { return (await AsyncStorage.getItem(KEY_ENABLED)) === 'true'; } catch { return false; }
}

export async function getFactHour(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(KEY_HOUR);
    return raw ? parseInt(raw, 10) : 8; // default 8 AM
  } catch { return 8; }
}

export async function setFactNotifEnabled(enabled: boolean): Promise<void> {
  if (enabled) {
    const granted = await requestNotifPermission();
    if (!granted) throw new Error('notification_permission_denied');
  }
  await AsyncStorage.setItem(KEY_ENABLED, enabled ? 'true' : 'false');
  if (enabled) await scheduleFactNotifications();
  else await cancelFactNotifications();
}

export async function setFactHour(hour: number): Promise<void> {
  await AsyncStorage.setItem(KEY_HOUR, String(hour));
  if (await getFactNotifEnabled()) await scheduleFactNotifications();
}

export async function cancelFactNotifications(): Promise<void> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const n of scheduled) {
      if ((n.content.data as any)?.type === FACT_NOTIF_TYPE) {
        await Notifications.cancelScheduledNotificationAsync(n.identifier);
      }
    }
  } catch {}
}

/** Replaces the queued facts with the next DAYS_AHEAD days for the current mode. */
export async function scheduleFactNotifications(): Promise<void> {
  await cancelFactNotifications();
  const hour = await getFactHour();
  const facts = await getFactsForDays(
    new Date(),
    DAYS_AHEAD,
    getPracticeMode(),
    getArticles() as unknown as FactArticle[],
    getPedsArticles() as unknown as FactArticle[],
  );
  for (const f of facts) {
    const [y, m, d] = f.date.split('-').map(Number);
    const fireAt = new Date(y, m - 1, d, hour, 0, 0, 0);
    const seconds = Math.floor((fireAt.getTime() - Date.now()) / 1000);
    if (seconds <= 60) continue;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `🧠 1-minute research · ${f.shortTitle}`,
        body: f.fact,
        data: { type: FACT_NOTIF_TYPE, articleId: f.articleId, peds: f.peds },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds,
        repeats: false,
      },
    });
  }
}

/** Call when Home loads or the practice mode / library changes. No-op when off. */
export async function refreshFactNotifications(): Promise<void> {
  try {
    if (!(await getFactNotifEnabled())) return;
    await scheduleFactNotifications();
  } catch {}
}
