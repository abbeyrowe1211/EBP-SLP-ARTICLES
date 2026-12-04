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

const KEY_LOG = 'ebp_slp_research_fact_log_v2'; // v2: stricter 'reads well alone' picks
const LOG_KEEP_DAYS = 30;

// Picking a finding (the finding itself is never changed):
// a good daily fact says WHAT was found about a NAMED approach or group, e.g.
// "EMT was more effective when implemented by caregivers than by therapists."
// Lines that only make sense with the rest of the abstract ("Both groups
// improved…", "…in the experimental group"), describe methods, or are mostly
// statistics are skipped.
const RESULT_WORDS = /\b(improv\w*|reduc\w*|increas\w*|decreas\w*|more effective|less effective|effective|better|worse|faster|slower|led to|associated with|predict\w*|outperform\w*|benefit\w*|did not|no (significant )?(difference|effect)|greater|fewer|lower|higher|gains?|maintained|sustained)\b/i;
const BAD_START = /^(both|all|neither|these|they|this|it|its|the authors|authors|participants|children|included|results|studies|there|no |most|of |a total|outcomes|primary|secondary|the review|the study|the trial|data|search|in |at |for |with |when |after |compared|versus|\d)/i;
const VAGUE = /\b(experimental group|control group|intervention group|treatment group|comparison group|the groups?|either group|both groups)\b/i;
const STATS = /(\bp\s*[=<>]|\bd\s*=|\bMD\b|95% CI|\bSD\b|\bSE\b|\bI2\b|\bF\s*\(|\bOR\s*=|\bES\s*=)/;
// Definitions, method descriptions and background, not results.
const NOT_A_RESULT = /\b(intended to|is defined|are defined|defined as|refers? to|embedded|prior stud\w*|previous stud\w*|previously|were included|was included|consists? of|involves?|aims? to|designed to|(is|are) (a|an|non-)\b)/i;
const MIN_LEN = 40;
const MAX_LEN = 200;

function topicWords(a: FactArticle & { tags?: string[] }): Set<string> {
  const words = new Set<string>();
  const add = (t: string) => t.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3).forEach((w) => words.add(w));
  (a.tags ?? []).forEach(add);
  add(a.shortTitle);
  ['the', 'and', 'for', 'with', 'kids', 'children', 'adults', 'review', 'systematic', 'trial', 'study', 'meta', 'analysis', 'what', 'how', 'does', 'from'].forEach((w) => words.delete(w));
  return words;
}

function scoreFinding(f: string, topic: Set<string>): number {
  if (typeof f !== 'string') return -1;
  const t = f.trim();
  if (t.length < MIN_LEN || t.length > MAX_LEN) return -1;
  if (!RESULT_WORDS.test(t) || BAD_START.test(t) || VAGUE.test(t) || STATS.test(t) || NOT_A_RESULT.test(t)) return -1;
  const words = t.toLowerCase().split(/[^a-z0-9]+/);
  const lead = words.slice(0, 6);
  let score = 1;
  if (lead.some((w) => topic.has(w))) score += 3;        // names the approach up front
  if (words.some((w) => topic.has(w))) score += 1;       // mentions the topic at all
  if (/\d/.test(t)) score -= 1;                           // numbers rarely read well alone
  return score;
}

/** The single best finding of an article, or none if no finding reads well alone. */
function bestFinding(a: FactArticle): string | null {
  const topic = topicWords(a as FactArticle & { tags?: string[] });
  let best: string | null = null;
  let bestScore = 3; // must name the approach/topic to qualify
  for (const f of a.researchFindings ?? []) {
    const sc = scoreFinding(f, topic);
    if (sc > bestScore) { best = f; bestScore = sc; }
  }
  return best;
}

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
  const f = bestFinding(a);
  return f ? [f] : [];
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
    if (!pick || !c || !c.findings.includes(pick.fact)) {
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
