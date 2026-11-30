// ─── App Store rating prompt ──────────────────────────────────────────────────
// Asks for an App Store rating once, right after the clinician saves their
// 3rd session plan — a moment when they've clearly gotten value from the app.
//
// Uses Apple's native prompt (expo-store-review → SKStoreReviewController).
// Apple requires the native prompt (no custom "do you love this app?" gates)
// and decides on its own whether to actually show it (max ~3x/year per user),
// so this is a request, not a guarantee. Never call it on first launch, mid-
// session, or right after the paywall.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';

const KEY_PLANS_SAVED = 'ebp_slp_plans_saved_count_v1';
const KEY_REVIEW_ASKED = 'ebp_slp_review_prompted_v1';
const ASK_AFTER_SAVED_PLANS = 3;

/** Call after a session plan is successfully saved. Never throws. */
export async function recordPlanSavedAndMaybeAskForReview(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(KEY_PLANS_SAVED);
    const count = (parseInt(raw ?? '0', 10) || 0) + 1;
    await AsyncStorage.setItem(KEY_PLANS_SAVED, String(count));

    if (count < ASK_AFTER_SAVED_PLANS) return;
    if ((await AsyncStorage.getItem(KEY_REVIEW_ASKED)) === 'true') return;
    if (!(await StoreReview.hasAction())) return;

    await AsyncStorage.setItem(KEY_REVIEW_ASKED, 'true');
    // Small delay so the "Saved" confirmation lands before the system sheet.
    setTimeout(() => {
      StoreReview.requestReview().catch(() => {});
    }, 1200);
  } catch {
    // A rating prompt must never break saving a plan.
  }
}
