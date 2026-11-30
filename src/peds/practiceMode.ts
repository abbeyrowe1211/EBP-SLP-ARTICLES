// ─── Practice mode: Adult / Pediatric / Both ──────────────────────────────────
// Stored per device. Always reads as 'adult' when PEDS_ENABLED is false, so the
// App Store build behaves exactly as it does today.

import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PEDS_ENABLED } from './flags';
import type { PracticeMode } from './types';

const KEY = 'ebp_slp_practice_mode_v1';
let current: PracticeMode = 'adult';
let hydrated = false;
const listeners = new Set<() => void>();

async function hydrate() {
  if (hydrated || !PEDS_ENABLED) return;
  hydrated = true;
  try {
    const v = await AsyncStorage.getItem(KEY);
    if (v === 'adult' || v === 'pediatric' || v === 'both') {
      current = v;
      listeners.forEach((l) => l());
    }
  } catch {}
}

export function getPracticeMode(): PracticeMode {
  return PEDS_ENABLED ? current : 'adult';
}

export async function setPracticeMode(mode: PracticeMode): Promise<void> {
  if (!PEDS_ENABLED) return;
  current = mode;
  listeners.forEach((l) => l());
  try { await AsyncStorage.setItem(KEY, mode); } catch {}
}

export function usePracticeMode(): PracticeMode {
  const [mode, setMode] = useState(getPracticeMode);
  useEffect(() => {
    const l = () => setMode(getPracticeMode());
    listeners.add(l);
    hydrate();
    return () => { listeners.delete(l); };
  }, []);
  return mode;
}

export const showsAdult = (m: PracticeMode) => m === 'adult' || m === 'both';
export const showsPeds = (m: PracticeMode) => m === 'pediatric' || m === 'both';
