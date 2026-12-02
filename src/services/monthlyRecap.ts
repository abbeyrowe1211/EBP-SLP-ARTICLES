// ─── Monthly recap + 1st-of-the-month notification ────────────────────────────
// "Your November in EBP-SLP": plans built, sessions logged, articles read in
// the previous month. Opened from the 📊 chip next to the streak on Home (with a
// dot until it's been viewed that month), and announced by one local
// notification on the 1st that also points to the month's new research drop.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { getSavedPlans } from './storage';
import { getAllSessionData } from './sessionDataStorage';
import { getArticlesReadInMonth, monthKey } from './activityLog';

const KEY_SEEN = 'ebp_slp_recap_seen_month_v1';
const KEY_NOTIF_SCHEDULED_FOR = 'ebp_slp_recap_notif_month_v1';

export interface MonthlyRecap {
  month: string;      // YYYY-MM of the month being recapped (last month)
  monthName: string;  // e.g. "November"
  plansSaved: number;
  sessionsLogged: number;
  articlesRead: number;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function previousMonth(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth() - 1, 1);
}

function inMonth(iso: string | undefined, month: string): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  return !isNaN(d.getTime()) && monthKey(d) === month;
}

/** Last month's recap, or null if there was no activity to recap. */
export async function getLastMonthRecap(now: Date = new Date()): Promise<MonthlyRecap | null> {
  try {
    const prev = previousMonth(now);
    const month = monthKey(prev);
    const [plans, sessions, articlesRead] = await Promise.all([
      getSavedPlans(),
      getAllSessionData(),
      getArticlesReadInMonth(month),
    ]);
    const recap: MonthlyRecap = {
      month,
      monthName: MONTH_NAMES[prev.getMonth()],
      plansSaved: plans.filter((p) => inMonth(p.savedAt, month)).length,
      sessionsLogged: sessions.filter((s) => inMonth(s.date, month)).length,
      articlesRead,
    };
    // Nothing to recap → no 📊 chip.
    if (recap.plansSaved + recap.sessionsLogged + recap.articlesRead === 0) return null;
    return recap;
  } catch {
    return null;
  }
}

/** True until the user opens this month's recap. */
export async function isRecapUnseen(month: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY_SEEN)) !== month;
  } catch {
    return false;
  }
}

export async function markRecapSeen(month: string): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY_SEEN, month);
  } catch {}
}

/**
 * Keeps exactly one "monthly recap" notification queued for 10am on the next
 * 1st. Call on app open. Only runs if the user already granted notification
 * permission elsewhere — never prompts from here.
 */
export async function scheduleNextRecapNotification(): Promise<void> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;

    const now = new Date();
    const fireAt = new Date(now.getFullYear(), now.getMonth() + 1, 1, 10, 0, 0);
    const target = monthKey(fireAt);
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const queued = scheduled.some((n) => (n.content.data as any)?.type === 'monthly-recap');
    if (queued && (await AsyncStorage.getItem(KEY_NOTIF_SCHEDULED_FOR)) === target) return;

    for (const n of scheduled) {
      if ((n.content.data as any)?.type === 'monthly-recap') {
        await Notifications.cancelScheduledNotificationAsync(n.identifier);
      }
    }

    const recapMonthName = MONTH_NAMES[now.getMonth()];
    const seconds = Math.floor((fireAt.getTime() - Date.now()) / 1000);
    if (seconds <= 0) return;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `📊 Your ${recapMonthName} in EBP-SLP`,
        body: "See your month in review — plus this month's new research is in.",
        data: { type: 'monthly-recap' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds,
        repeats: false,
      },
    });
    await AsyncStorage.setItem(KEY_NOTIF_SCHEDULED_FOR, target);
  } catch {
    // Never disrupt app launch over a notification.
  }
}
