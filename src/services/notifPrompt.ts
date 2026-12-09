// One-time "turn on notifications?" prompt. It's earned the first time someone
// gets value from the app (saves an article or generates a session plan), then
// shown once on Home. If daily research facts are already on, it never shows.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { getFactNotifEnabled } from './factNotifications';

const KEY_EARNED = 'ebp_slp_notif_prompt_earned_v1';
const KEY_SHOWN = 'ebp_slp_notif_prompt_shown_v1';

/** Call after a first save or a generated session plan. Cheap to call repeatedly. */
export async function markNotifPromptEarned(): Promise<void> {
  try { await AsyncStorage.setItem(KEY_EARNED, 'true'); } catch {}
}

export async function shouldShowNotifPrompt(): Promise<boolean> {
  try {
    const [earned, shown] = await Promise.all([AsyncStorage.getItem(KEY_EARNED), AsyncStorage.getItem(KEY_SHOWN)]);
    if (earned !== 'true' || shown === 'true') return false;
    return !(await getFactNotifEnabled());
  } catch { return false; }
}

export async function markNotifPromptShown(): Promise<void> {
  try { await AsyncStorage.setItem(KEY_SHOWN, 'true'); } catch {}
}

/** True when iOS won't show the system permission dialog again (user said no before). */
export async function notifPermissionBlocked(): Promise<boolean> {
  try {
    const p = await Notifications.getPermissionsAsync();
    return p.status === 'denied' && p.canAskAgain === false;
  } catch { return false; }
}
