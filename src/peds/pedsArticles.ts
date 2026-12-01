// ─── Pediatric article library ────────────────────────────────────────────────
// Completely separate from the adult library:
//   • bundled fallback: src/peds/data/articles-peds.json
//   • live copy:        peds/articles-peds.json on GitHub main
//     (the adult app only ever reads articles.json, so nothing in peds/ can
//      reach adult users)
// Nothing here runs unless PEDS_ENABLED is true.

import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PEDS_ENABLED } from './flags';
import type { PedsArticle } from './types';
import { registerExtraArticleLookup, type Article } from '@/data/articles';

const REMOTE_URL =
  'https://raw.githubusercontent.com/abbeyrowe1211/EBP-SLP-ARTICLES/main/peds/articles-peds.json';
const CACHE_KEY = 'ebp_slp_peds_articles_v1';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const BUNDLED: PedsArticle[] = require('./data/articles-peds.json') as PedsArticle[];

let cache: PedsArticle[] = BUNDLED;
let loaded = false;
const listeners = new Set<() => void>();

function isValid(a: any): a is PedsArticle {
  return (
    a && typeof a.id === 'string' && typeof a.title === 'string' &&
    Array.isArray(a.areas) && Array.isArray(a.ageRanges) &&
    Array.isArray(a.researchFindings) && typeof a.clinicalApplication === 'string'
  );
}

function setCache(list: PedsArticle[]) {
  cache = list.filter(isValid).map((a) => ({ ...a, population: 'pediatric' as const }));
  listeners.forEach((l) => l());
}

export async function loadPedsArticles(): Promise<void> {
  if (!PEDS_ENABLED || loaded) return;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (raw) setCache(JSON.parse(raw));
  } catch {}
  try {
    const res = await fetch(`${REMOTE_URL}?t=${Date.now()}`);
    if (!res.ok) return; // file not published yet — keep bundled/cached list
    const data = await res.json();
    if (Array.isArray(data)) {
      setCache(data);
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(data));
    }
  } catch {}
}

const EMPTY: PedsArticle[] = [];
export function getPedsArticles(): PedsArticle[] {
  return PEDS_ENABLED ? cache : EMPTY;
}

export function getPedsArticleById(id: string | undefined): PedsArticle | undefined {
  if (!PEDS_ENABLED || !id) return undefined;
  return cache.find((a) => a.id === id);
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  loadPedsArticles();
  return () => { listeners.delete(l); };
}

export function usePedsArticles(): PedsArticle[] {
  return useSyncExternalStore(subscribe, getPedsArticles, getPedsArticles);
}

// Let shared screens (plan, data collection) resolve pediatric article ids.
// Pediatric articles carry the same fields those screens read (id, shortTitle,
// authorShort, year, evidenceLevel, areas as display strings).
if (PEDS_ENABLED) {
  registerExtraArticleLookup((id: string) => getPedsArticleById(id) as unknown as Article | undefined);
}
