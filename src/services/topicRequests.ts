// ─── Research topic requests ──────────────────────────────────────────────────
// Clinicians can ask for research on a topic. Requests go to the ebpslp.app
// Netlify form "topic-request" (no account, no PHI — the UI asks for a topic,
// never patient details). Abbey gets them by email / in Netlify, and the
// monthly research search looks for them first.

import AsyncStorage from '@react-native-async-storage/async-storage';

const ENDPOINT = 'https://ebpslp.app/';
const KEY_LAST_SENT = 'ebp_slp_topic_request_last_v1';

export interface TopicRequest {
  topic: string;
  area?: string;
  setting?: string;
}

export async function submitTopicRequest(req: TopicRequest): Promise<boolean> {
  const fields: Record<string, string> = {
    'form-name': 'topic-request',
    topic: req.topic.trim().slice(0, 500),
    area: req.area ?? '',
    setting: (req.setting ?? '').trim().slice(0, 120),
    source: 'ios-app',
  };
  const body = Object.entries(fields)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) return false;
    await AsyncStorage.setItem(KEY_LAST_SENT, new Date().toISOString()).catch(() => {});
    return true;
  } catch {
    return false;
  }
}
