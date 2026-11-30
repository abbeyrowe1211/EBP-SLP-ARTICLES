// ─── Latest monthly research drop ─────────────────────────────────────────────
// Articles are stamped with `addedMonth` (YYYY-MM) by the monthly launch.
// The "latest drop" is the newest addedMonth, as long as it's this month or
// last month (so it stays visible until the next drop lands).

import { type Article } from './articles';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function monthKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function monthsBetween(a: string, b: string): number {
  const [ay, am] = a.split('-').map(Number);
  const [by, bm] = b.split('-').map(Number);
  return (by - ay) * 12 + (bm - am);
}

export interface LatestDrop {
  month: string;      // YYYY-MM
  monthName: string;  // "December"
  isCurrent: boolean; // dropped this calendar month
  heading: string;    // "New this month" | "New in December"
  articles: Article[];
}

export function getLatestDrop(articles: Article[]): LatestDrop | null {
  const months = articles
    .map((a) => a.addedMonth)
    .filter((m): m is string => !!m && /^\d{4}-\d{2}$/.test(m))
    .sort();
  const latest = months[months.length - 1];
  if (!latest) return null;
  const current = monthKey();
  const age = monthsBetween(latest, current);
  if (age < 0 || age > 1) return null;
  const monthName = MONTH_NAMES[Number(latest.split('-')[1]) - 1];
  const isCurrent = latest === current;
  return {
    month: latest,
    monthName,
    isCurrent,
    heading: isCurrent ? 'New this month' : `New in ${monthName}`,
    articles: articles.filter((a) => a.addedMonth === latest),
  };
}
