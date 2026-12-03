// ─── 1-minute research fact ───────────────────────────────────────────────────
// One fact a day, shown on Home and (optionally) sent as a daily notification.
//
// RULE: the fact is ALWAYS one of the article's own researchFindings strings,
// shown word for word. Nothing here writes, rewords or shortens a finding. The
// article's short title is shown alongside it for context, and tapping it
// opens that article.
//
// The pick is deterministic per calendar day, and every pick is logged by date,
// so the Home card and a notification scheduled days earlier always agree,
// even if articles are added in between.

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PracticeMode } from '@/peds/types';

export type FactArticle = {
  id: string;
  shortTitle: string;
  authorShort: string;
  year: number;
  researchFindings: string[];
};

export type ResearchFact = {
  date: string;        // YYYY-MM-DD (local)
  articleId: string;
  peds: boolean;
  shortTitle: string;
  authorShort: string;
  year: number;
  fact: string;        // verbatim researchFindings entry
};

type LoggedPick = { articleId: string; peds: boolean; fact: string };

const KEY_LOG = 'ebp_slp_research_fact_log_v1';
const LOG_KEEP_DAYS = 30;

// Findings that report an outcome read best as a standalone fact; ones that
// only describe methods (sample, dose) are skipped. Matching is only used to
// CHOOSE a finding, never to change it.
const RESULT_WORDS = /(improv|better|more (likely|effective)|reduc|increas|decreas|no (significant )?(difference|effect)|effective|outperform|associated with|predict|gains?\b|faster|higher|lower|did not|benefit|worse|fewer|greater)/i;
const MAX_LEN = 240;

export function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dayNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

function qualifyingFindings(a: FactArticle): string[] {
  return (a.researchFindings ?? []).filter((f) => typeof f === 'string' && f.length <= MAX_LEN && RESULT_WORDS.test(f));
}

type Candidate = { a: FactArticle; peds: boolean; findings: string[] };

function buildPool(mode: PracticeMode, adult: FactArticle[], peds: FactArticle[]): Candidate[] {
  const pool: Candidate[] = [];
  if (mode !== 'pediatric') {
    for (const a of adult) { const f = qualifyingFindings(a); if (f.length) pool.push({ a, peds: false, findings: f }); }
  }
  if (mode !== 'adult') {
    for (const a of peds) { const f = qualifyingFindings(a); if (f.length) pool.push({ a, peds: true, findings: f }); }
  }
  // Stable order so the same day maps to the same pick on every device.
  return pool.sort((x, y) => (x.peds === y.peds ? x.a.id.localeCompare(y.a.id) : x.peds ? 1 : -1));
}

function pickFromPool(pool: Candidate[], dateKey: string): LoggedPick | null {
  if (!pool.length) return null;
  const n = dayNumber(dateKey);
  // A large prime step spreads consecutive days across the library.
  const c = pool[(((n * 7919) % pool.length) + pool.length) % pool.length];
  const fact = c.findings[((Math.floor(n / pool.length) % c.findings.length) + c.findings.length) % c.findings.length];
  return { articleId: c.a.id, peds: c.peds, fact };
}

async function readLog(): Promise<Record<string, LoggedPick>> {
  try {
    const raw = await AsyncStorage.getItem(KEY_LOG);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

async function writeLog(log: Record<string, LoggedPick>): Promise<void> {
  try {
    const cutoff = localDateKey(new Date(Date.now() - LOG_KEEP_DAYS * 86400000));
    const kept: Record<string, LoggedPick> = {};
    for (const [k, v] of Object.entries(log)) if (k >= cutoff) kept[k] = v;
    await AsyncStorage.setItem(KEY_LOG, JSON.stringify(kept));
  } catch {}
}

/**
 * Facts for `days` consecutive days starting at `start`. Reuses a logged pick
 * when it still matches a real finding of the same article (and fits the
 * current mode); otherwise picks fresh and logs it.
 */
export async function getFactsForDays(
  start: Date,
  days: number,
  mode: PracticeMode,
  adult: FactArticle[],
  peds: FactArticle[],
): Promise<ResearchFact[]> {
  const pool = buildPool(mode, adult, peds);
  if (!pool.length) return [];
  const byKey = new Map(pool.map((c) => [`${c.peds ? 'p' : 'a'}:${c.a.id}`, c]));
  const log = await readLog();
  const out: ResearchFact[] = [];
  let changed = false;

  for (let i = 0; i < days; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const key = localDateKey(d);
    let pick: LoggedPick | null = log[key] ?? null;
    const c = pick ? byKey.get(`${pick.peds ? 'p' : 'a'}:${pick.articleId}`) : undefined;
    if (!pick || !c || !c.a.researchFindings.includes(pick.fact)) {
      pick = pickFromPool(pool, key);
      if (!pick) continue;
      log[key] = pick;
      changed = true;
    }
    const src = byKey.get(`${pick.peds ? 'p' : 'a'}:${pick.articleId}`);
    if (!src) continue;
    out.push({
      date: key,
      articleId: src.a.id,
      peds: src.peds,
      shortTitle: src.a.shortTitle,
      authorShort: src.a.authorShort,
      year: src.a.year,
      fact: pick.fact,
    });
  }
  if (changed) await writeLog(log);
  return out;
}

export async function getTodaysFact(
  mode: PracticeMode,
  adult: FactArticle[],
  peds: FactArticle[],
): Promise<ResearchFact | null> {
  const [f] = await getFactsForDays(new Date(), 1, mode, adult, peds);
  return f ?? null;
}
