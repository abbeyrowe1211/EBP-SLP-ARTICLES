import React, { useState } from 'react';
import { Modal, View, Text, Pressable, StyleSheet, Linking } from 'react-native';
import { colors } from '@/theme/colors';
import { setFactNotifEnabled, getFactHour } from '@/services/factNotifications';
import { markNotifPromptShown, notifPermissionBlocked } from '@/services/notifPrompt';
import { hapticLight } from '@/utils/haptics';

function hourLabel(h: number): string {
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr} ${ampm}`;
}

export function NotifPromptModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [blocked, setBlocked] = useState(false);
  const [hour, setHour] = useState(8);

  React.useEffect(() => {
    if (!visible) return;
    notifPermissionBlocked().then(setBlocked);
    getFactHour().then(setHour);
  }, [visible]);

  const close = async () => { await markNotifPromptShown(); onClose(); };

  const turnOn = async () => {
    hapticLight();
    if (blocked) { await markNotifPromptShown(); onClose(); Linking.openSettings(); return; }
    try { await setFactNotifEnabled(true); } catch {}
    await close();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.emoji}>🧠</Text>
          <Text style={styles.title}>Want a 1-minute research fact each day?</Text>
          <Text style={styles.body}>
            One real finding from a study in your library, every day at {hourLabel(hour)}. Tap it to open the article.
            You can change the time or turn it off anytime in Profile.
          </Text>
          {blocked && (
            <Text style={styles.note}>Notifications are off for EBP-SLP. Tap below to open Settings and allow them.</Text>
          )}
          <Pressable style={styles.primary} onPress={turnOn} accessibilityRole="button">
            <Text style={styles.primaryText}>{blocked ? 'Open Settings' : 'Yes, turn it on'}</Text>
          </Pressable>
          <Pressable style={styles.secondary} onPress={close} accessibilityRole="button">
            <Text style={styles.secondaryText}>Not now</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(20,10,40,0.45)', justifyContent: 'center', padding: 28 },
  card: { backgroundColor: colors.surface, borderRadius: 24, padding: 24, alignItems: 'center', gap: 10 },
  emoji: { fontSize: 40 },
  title: { fontFamily: 'Quicksand_700Bold', fontSize: 20, color: colors.primaryDeep, textAlign: 'center' },
  body: { fontFamily: 'Quicksand_500Medium', fontSize: 15, lineHeight: 21, color: colors.textMuted, textAlign: 'center' },
  note: { fontFamily: 'Quicksand_600SemiBold', fontSize: 13, color: colors.textMuted, textAlign: 'center' },
  primary: { alignSelf: 'stretch', backgroundColor: colors.primary, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 6 },
  primaryText: { fontFamily: 'Quicksand_700Bold', fontSize: 16, color: colors.surface },
  secondary: { paddingVertical: 8 },
  secondaryText: { fontFamily: 'Quicksand_600SemiBold', fontSize: 15, color: colors.textMuted },
});
