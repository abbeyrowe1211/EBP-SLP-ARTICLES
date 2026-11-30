// ─── Activity log ─────────────────────────────────────────────────────────────
// Lightweight per-month record of which articles the clinician opened, so the
// monthly recap can say "you read 12 articles in November". Stored on-device
// only (AsyncStorage, `ebp_` prefix so it's included in data backups).
// Saved plans and session data already carry their own timestamps, so they're
// counted straight from their own stores — nothing duplicated here.

import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'ebp_slp_activity_by_month_v1';
const MAX_MONTHS = 14; // keep a little over a year

type ActivityLog = Record<string, { articles: string[] }>; // key: YYYY-MM

export function monthKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

async function load(): Promise<ActivityLog> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as ActivityLog) : {};
  } catch {
    return {};
  }
}

/** Records that an article was opened this month. Never throws. */
export async function logArticleRead(articleId: string): Promise<void> {
  try {
    const log = await load();
    const m = monthKey();
    const entry = log[m] ?? { articles: [] };
    if (!entry.articles.includes(articleId)) entry.articles.push(articleId);
    log[m] = entry;
    const months = Object.keys(log).sort();
    while (months.length > MAX_MONTHS) delete log[months.shift() as string];
    await AsyncStorage.setItem(KEY, JSON.stringify(log));
  } catch {
    // Never let logging break opening an article.
  }
}

export async function getArticlesReadInMonth(month: string): Promise<number> {
  const log = await load();
  return log[month]?.articles.length ?? 0;
}
