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

// My Patient: a few free searches, then Pro.
export const FREE_PATIENT_SEARCH_LIMIT = 3;
const KEY_PATIENT = 'ebp_slp_free_patient_searches_used_v1';
let _patientUsed = 0;

// Ask the Library: a few free questions, then Pro (each one is an AI call).
export const FREE_ASK_LIMIT = 3;
const KEY_ASK = 'ebp_slp_free_library_questions_used_v1';
let _askUsed = 0;

let _used = 0;
let _loaded = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export async function loadFreePlans(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    _used = raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
    const rawP = await AsyncStorage.getItem(KEY_PATIENT);
    _patientUsed = rawP ? Math.max(0, parseInt(rawP, 10) || 0) : 0;
    const rawA = await AsyncStorage.getItem(KEY_ASK);
    _askUsed = rawA ? Math.max(0, parseInt(rawA, 10) || 0) : 0;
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

export function freePatientSearchesRemaining(): number {
  return Math.max(0, FREE_PATIENT_SEARCH_LIMIT - _patientUsed);
}

/** True for subscribers, or anyone with a free My Patient search left. */
export function canSearchPatient(): boolean {
  return isPremium() || freePatientSearchesRemaining() > 0;
}

/** Call when the user runs a My Patient search. No-op for subscribers. */
export async function recordPatientSearch(): Promise<void> {
  if (isPremium()) return;
  _patientUsed += 1;
  notify();
  try { await AsyncStorage.setItem(KEY_PATIENT, String(_patientUsed)); } catch {}
}

export function freeAsksRemaining(): number {
  return Math.max(0, FREE_ASK_LIMIT - _askUsed);
}

export function canAskLibrary(): boolean {
  return isPremium() || freeAsksRemaining() > 0;
}

/** Call after a question is answered. No-op for subscribers. */
export async function recordLibraryQuestion(): Promise<void> {
  if (isPremium()) return;
  _askUsed += 1;
  notify();
  try { await AsyncStorage.setItem(KEY_ASK, String(_askUsed)); } catch {}
}

/** Reactive { canBuild, remaining, premium } for screens. */
export function usePlanAllowance() {
  const read = () => ({
    canBuild: canBuildPlan(),
    remaining: freePlansRemaining(),
    canSearchPatient: canSearchPatient(),
    patientSearchesRemaining: freePatientSearchesRemaining(),
    canAsk: canAskLibrary(),
    asksRemaining: freeAsksRemaining(),
    premium: isPremium(),
    loaded: _loaded,
  });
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
