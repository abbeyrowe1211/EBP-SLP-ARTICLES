// ─── APA 7 citations ──────────────────────────────────────────────────────────
//
// Volume, issue, pages and DOI aren't stored on our article cards, so when a
// card has a PMID we look them up from PubMed (and the author list too, since
// some older cards store authors as "Smith AB, Jones C"). Results are cached on
// the device. If PubMed can't be reached we still build the best citation we
// can from the card itself.

import AsyncStorage from '@react-native-async-storage/async-storage';

export interface CitableArticle {
  authors: string;
  year: number | string;
  title: string;
  journal: string;
  pmid?: string;
  url?: string;
}

interface PubmedMeta {
  authors: string[]; // already APA-formatted, e.g. "Smith, A. B."
  volume: string;
  issue: string;
  pages: string;
  doi: string;
}

const CACHE_PREFIX = 'ebp_slp_cite_v1_';

/** "Smith AB" → "Smith, A. B."; collective names are returned unchanged. */
function vancouverToApa(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name.trim();
  const last = parts[parts.length - 1];
  if (!/^[A-Z]{1,4}$/.test(last)) return name.trim();
  return `${parts.slice(0, -1).join(' ')}, ${last.split('').map((c) => `${c}.`).join(' ')}`;
}

/** Joins a list of APA-formatted names using APA 7 rules (up to 20 names). */
function joinAuthors(names: string[]): string {
  const n = names.filter(Boolean);
  if (n.length === 0) return '';
  if (n.length === 1) return n[0];
  if (n.length <= 20) return `${n.slice(0, -1).join(', ')}, & ${n[n.length - 1]}`;
  return `${n.slice(0, 19).join(', ')}, . . . ${n[n.length - 1]}`;
}

/** Best effort for cards whose authors field is in "Smith AB, Jones C" style. */
function authorsFromCard(raw: string): string {
  const s = raw.trim();
  // Already APA-style ("Smith, A. B., & Jones, C.") or a group author: keep.
  if (/,\s*[A-Z]\.(\s|,|$)/.test(s) || !/^[^,]+\s[A-Z]{1,4}(,|$)/.test(s)) return s;
  return joinAuthors(s.split(/\s*,\s*/).map(vancouverToApa));
}

async function fetchPubmedMeta(pmid: string): Promise<PubmedMeta | null> {
  try {
    const cached = await AsyncStorage.getItem(CACHE_PREFIX + pmid);
    if (cached) return JSON.parse(cached);
  } catch {}
  try {
    const res = await fetch(
      `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=${pmid}`,
    );
    if (!res.ok) return null;
    const json = await res.json();
    const r = json?.result?.[pmid];
    if (!r) return null;
    const authors: string[] = (r.authors ?? [])
      .filter((a: any) => a?.name)
      .map((a: any) => (a.authtype === 'CollectiveName' ? a.name : vancouverToApa(a.name)));
    const doi =
      (r.articleids ?? []).find((x: any) => x.idtype === 'doi')?.value ??
      (String(r.elocationid ?? '').match(/doi:\s*(\S+)/)?.[1] ?? '');
    const meta: PubmedMeta = {
      authors,
      volume: String(r.volume ?? ''),
      issue: String(r.issue ?? ''),
      pages: String(r.pages ?? ''),
      doi: String(doi).replace(/\.$/, ''),
    };
    AsyncStorage.setItem(CACHE_PREFIX + pmid, JSON.stringify(meta)).catch(() => {});
    return meta;
  } catch {
    return null;
  }
}

/** MEDLINE abbreviates page ranges ("123-30"); APA wants "123–130". */
function expandPages(p: string): string {
  const m = p.trim().match(/^([A-Za-z]*)(\d+)-([A-Za-z]*)(\d+)$/);
  if (!m) return p.trim();
  const [, pre1, a, pre2, b] = m;
  const full = b.length < a.length ? a.slice(0, a.length - b.length) + b : b;
  return `${pre1}${a}–${pre2 || pre1}${full}`;
}

function endWithPeriod(s: string): string {
  const t = s.trim();
  return /[.?!]$/.test(t) ? t : `${t}.`;
}

/** Builds a plain-text APA 7 reference (no italics in plain text). */
export async function buildApaCitation(a: CitableArticle): Promise<string> {
  const meta = a.pmid ? await fetchPubmedMeta(a.pmid) : null;
  const authors = meta && meta.authors.length > 0 ? joinAuthors(meta.authors) : authorsFromCard(a.authors);

  let source = a.journal.trim();
  if (meta?.volume) {
    source += `, ${meta.volume}`;
    if (meta.issue) source += `(${meta.issue})`;
  }
  if (meta?.pages) source += `, ${expandPages(meta.pages)}`;

  const link = meta?.doi
    ? `https://doi.org/${meta.doi}`
    : a.url || (a.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${a.pmid}/` : '');

  return [
    authors ? `${endWithPeriod(authors)} ` : '',
    `(${a.year}). `,
    `${endWithPeriod(a.title)} `,
    `${endWithPeriod(source)}`,
    link ? ` ${link}` : '',
  ].join('');
}
