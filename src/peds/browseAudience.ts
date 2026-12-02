// ─── Browse tab audience (Both mode only) ─────────────────────────────────────
// Which library the Browse tab shows when the practice mode is Both: the adult
// library or the pediatric one. The two never mix, so an area name such as
// "Voice & Resonance" is never listed twice. Stored per device.

import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type BrowseAudience = 'adult' | 'pediatric';

const KEY = 'ebp_slp_browse_audience_v1';
let current: BrowseAudience = 'adult';
let hydrated = false;
const listeners = new Set<() => void>();

async function hydrate() {
  if (hydrated) return;
  hydrated = true;
  try {
    const v = await AsyncStorage.getItem(KEY);
    if (v === 'adult' || v === 'pediatric') {
      current = v;
      listeners.forEach((l) => l());
    }
  } catch {}
}

export async function setBrowseAudience(a: BrowseAudience): Promise<void> {
  current = a;
  listeners.forEach((l) => l());
  try { await AsyncStorage.setItem(KEY, a); } catch {}
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  hydrate();
  return () => { listeners.delete(l); };
}

const get = () => current;
export function useBrowseAudience(): BrowseAudience {
  return useSyncExternalStore(subscribe, get, get);
}
