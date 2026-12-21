// ─── Free session plans ───────────────────────────────────────────────────────
// Non-subscribers can generate FREE_PLAN_LIMIT session plans so they see the
// generator's value before the paywall. Subscribers are never counted.
//
// Kept on-device. Counts are mirrored into the iOS keychain (expo-secure-store),
// which survives deleting and reinstalling the app, so free tries don't reset on
// a reinstall. Only the numbers are stored: no account, name or password.

import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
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

const useKeychain = Platform.OS === 'ios' || Platform.OS === 'android';
const KEYCHAIN_OPTS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };

const parseCount = (raw: string | null) => (raw ? Math.max(0, parseInt(raw, 10) || 0) : 0);

// Reads a count from app storage and the keychain and keeps the higher one,
// so a reinstall (which clears app storage) can't reset it.
async function readCount(key: string): Promise<number> {
  let local = 0;
  let kept = 0;
  try { local = parseCount(await AsyncStorage.getItem(key)); } catch {}
  if (useKeychain) {
    try { kept = parseCount(await SecureStore.getItemAsync(key, KEYCHAIN_OPTS)); } catch {}
  }
  const n = Math.max(local, kept);
  if (n > 0 && (n !== local || (useKeychain && n !== kept))) await writeCount(key, n);
  return n;
}

async function writeCount(key: string, n: number): Promise<void> {
  try { await AsyncStorage.setItem(key, String(n)); } catch {}
  if (useKeychain) {
    try { await SecureStore.setItemAsync(key, String(n), KEYCHAIN_OPTS); } catch {}
  }
}

export async function loadFreePlans(): Promise<void> {
  _used = await readCount(KEY);
  _patientUsed = await readCount(KEY_PATIENT);
  _askUsed = await readCount(KEY_ASK);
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
  await writeCount(KEY, _used);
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
  await writeCount(KEY_PATIENT, _patientUsed);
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
  await writeCount(KEY_ASK, _askUsed);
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
