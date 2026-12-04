// ─── Free session plans ───────────────────────────────────────────────────────
// Non-subscribers can generate FREE_PLAN_LIMIT session plans so they see the
// generator's value before the paywall. Subscribers are never counted.
//
// Kept on-device (AsyncStorage). A reinstall resets it, which is acceptable
// for a 2-plan taste.

import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isPremium, subscribePremium } from '@/config/premium';

export const FREE_PLAN_LIMIT = 2;
const KEY = 'ebp_slp_free_plans_used_v1';

let _used = 0;
let _loaded = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export async function loadFreePlans(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    _used = raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
  } catch {}
  _loaded = true;
  notify();
}

export function freePlansRemaining(): number {
  return Math.max(0, FREE_PLAN_LIMIT - _used);
}

/** True for subscribers, or anyone with a free plan left. */
export function canBuildPlan(): boolean {
  return isPremium() || freePlansRemaining() > 0;
}

/** Call once after a plan is successfully generated. No-op for subscribers. */
export async function recordPlanGenerated(): Promise<void> {
  if (isPremium()) return;
  _used += 1;
  notify();
  try { await AsyncStorage.setItem(KEY, String(_used)); } catch {}
}

/** Reactive { canBuild, remaining, premium } for screens. */
export function usePlanAllowance() {
  const read = () => ({ canBuild: canBuildPlan(), remaining: freePlansRemaining(), premium: isPremium(), loaded: _loaded });
  const [state, setState] = useState(read);
  useEffect(() => {
    const update = () => setState(read());
    listeners.add(update);
    const unsub = subscribePremium(update);
    if (!_loaded) loadFreePlans();
    update();
    return () => { listeners.delete(update); unsub(); };
  }, []);
  return state;
}
