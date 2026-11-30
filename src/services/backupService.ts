import AsyncStorage from '@react-native-async-storage/async-storage';
// SDK 54 split expo-file-system into a new File/Directory API plus a
// "legacy" module that keeps the simple string-based API this file uses
// (cacheDirectory, writeAsStringAsync, readAsStringAsync, EncodingType).
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import Constants from 'expo-constants';

// ─── Backup / Restore service ──────────────────────────────────────────────
//
// EBP-SLP stores everything locally on-device (AsyncStorage) — saved
// articles, article groups, session data, saved plans, notes, the CEU log,
// profile info, and settings. There are no accounts and nothing synced to a
// server, so losing the phone or reinstalling the app means losing all of
// it. This service lets a clinician export a single JSON snapshot of their
// own data (shared via the native share sheet — Files, iCloud Drive, email,
// AirDrop, whatever they choose) and restore from that file later.
//
// Design notes:
// - We back up every AsyncStorage key under the app's own "ebp_" prefix,
//   except a small excludelist of pure caches that are re-fetched
//   automatically and would only bloat the file or restore stale content.
//   This means a newly-added feature's storage key is automatically
//   included in backups without this file needing to change.
// - Restore is intentionally dumb: it writes back exactly the key/value
//   pairs found in the file via multiSet, keeping this service decoupled
//   from the shape of any individual screen's data.

const BACKUP_SCHEMA_VERSION = 1;
const APP_KEY_PREFIX = 'ebp_';

// Keys we deliberately never include in a backup — pure caches that are
// re-fetched or regenerated automatically, so restoring a stale copy could
// only cause confusion (e.g. showing out-of-date remote article content).
const EXCLUDED_KEYS = new Set<string>(['ebp_slp_remote_articles_v3']);

export interface BackupFile {
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  data: Record<string, string>;
}

export interface BackupSummary {
  fileName: string;
  keyCount: number;
}

export interface RestoreSummary {
  keyCount: number;
  exportedAt: string;
}

async function collectBackupData(): Promise<Record<string, string>> {
  const allKeys = await AsyncStorage.getAllKeys();
  const keysToBackup = allKeys.filter(
    (k) => k.startsWith(APP_KEY_PREFIX) && !EXCLUDED_KEYS.has(k),
  );
  if (keysToBackup.length === 0) return {};

  const pairs = await AsyncStorage.multiGet(keysToBackup);
  const data: Record<string, string> = {};
  for (const [key, value] of pairs) {
    if (value !== null) data[key] = value;
  }
  return data;
}

/**
 * Builds a backup JSON file and opens the native share sheet so the user can
 * save it wherever they like (Files, iCloud Drive, email to themselves,
 * AirDrop, etc). Throws 'sharing_unavailable' if the share sheet can't be
 * opened on this device.
 */
export async function exportBackup(): Promise<BackupSummary> {
  const data = await collectBackupData();

  const backup: BackupFile = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    appVersion: Constants.expoConfig?.version ?? 'unknown',
    exportedAt: new Date().toISOString(),
    data,
  };

  const dateStamp = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  const fileName = `EBP-SLP-backup-${dateStamp}.json`;
  const fileUri = `${FileSystem.cacheDirectory}${fileName}`;

  await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(backup, null, 2), {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('sharing_unavailable');
  }

  await Sharing.shareAsync(fileUri, {
    mimeType: 'application/json',
    dialogTitle: 'Save your EBP-SLP backup',
    UTI: 'public.json',
  });

  return { fileName, keyCount: Object.keys(data).length };
}

/**
 * Lets the user pick a previously-exported backup JSON file and restores it,
 * overwriting any current values for the keys found inside. Returns null if
 * the user cancelled the picker (not an error). Throws 'invalid_file' if the
 * picked file isn't a recognizable EBP-SLP backup, or 'empty_backup' if it
 * parses but contains no restorable data.
 */
export async function importBackup(): Promise<RestoreSummary | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'public.json', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const fileUri = result.assets[0].uri;
  const raw = await FileSystem.readAsStringAsync(fileUri, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  let parsed: BackupFile;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('invalid_file');
  }

  if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
    throw new Error('invalid_file');
  }

  const entries = Object.entries(parsed.data).filter(
    (entry): entry is [string, string] =>
      typeof entry[0] === 'string' && entry[0].startsWith(APP_KEY_PREFIX) && typeof entry[1] === 'string',
  );

  if (entries.length === 0) {
    throw new Error('empty_backup');
  }

  await AsyncStorage.multiSet(entries);

  return {
    keyCount: entries.length,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : 'unknown',
  };
}
