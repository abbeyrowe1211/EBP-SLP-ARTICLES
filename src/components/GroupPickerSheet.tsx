// ─── Group picker ─────────────────────────────────────────────────────────────
// Bottom sheet for putting one or more saved articles into groups. Used right
// after saving an article (optional — "Not now" closes it) and for bulk moves
// in My Articles. Articles can belong to several groups.

import React, { useEffect, useState } from 'react';
import { Modal, View, Text, Pressable, TextInput, ScrollView, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { colors } from '@/theme/colors';
import { getGroups, createGroup, setGroupArticles, subscribeGroups, type ArticleGroup } from '@/store/articleGroupsStore';
import { hapticLight } from '@/utils/haptics';

interface Props {
  visible: boolean;
  articleIds: string[];
  title?: string;
  onClose: () => void;
}

export const GroupPickerSheet: React.FC<Props> = ({ visible, articleIds, title, onClose }) => {
  const [groups, setGroups] = useState<ArticleGroup[]>([]);
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    const load = () => getGroups().then(setGroups).catch(() => {});
    load();
    return subscribeGroups(load);
  }, []);

  useEffect(() => { if (!visible) { setNewName(''); setAdding(false); } }, [visible]);

  // A group is "on" when every selected article is in it.
  const isOn = (g: ArticleGroup) => articleIds.length > 0 && articleIds.every((id) => g.articleIds.includes(id));

  const toggle = async (g: ArticleGroup) => {
    hapticLight();
    const next = isOn(g)
      ? g.articleIds.filter((id) => !articleIds.includes(id))
      : Array.from(new Set([...g.articleIds, ...articleIds]));
    await setGroupArticles(g.id, next);
  };

  const addGroup = async () => {
    const name = newName.trim();
    if (!name) return;
    const g = await createGroup(name);
    await setGroupArticles(g.id, [...articleIds]);
    setNewName('');
    setAdding(false);
  };

  const count = articleIds.length;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {/* Lift the sheet above the keyboard so the group name box stays visible */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable accessibilityRole="button" style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, adding && styles.sheetTyping]}>
        <View style={styles.handle} />
        <Text maxFontSizeMultiplier={1.35} style={styles.title}>
          {title ?? (count === 1 ? 'Add to a group?' : `Add ${count} articles to a group`)}
        </Text>
        <Text maxFontSizeMultiplier={1.35} style={styles.sub}>Optional. Groups help you organize by diagnosis, caseload or project.</Text>

        <ScrollView style={{ maxHeight: adding ? 150 : 300 }} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
          {groups.map((g) => {
            const on = isOn(g);
            return (
              <Pressable
                key={g.id}
                style={[styles.row, on && styles.rowOn]}
                onPress={() => toggle(g)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
              >
                <View style={[styles.check, on && styles.checkOn]}>
                  {on && <Text accessibilityElementsHidden importantForAccessibility="no" allowFontScaling={false} style={styles.checkMark}>✓</Text>}
                </View>
                <Text maxFontSizeMultiplier={1.35} style={styles.rowText} numberOfLines={1}>{g.name}</Text>
                <Text maxFontSizeMultiplier={1.35} style={styles.rowCount}>{g.articleIds.length}</Text>
              </Pressable>
            );
          })}
          {groups.length === 0 && !adding && (
            <Text maxFontSizeMultiplier={1.35} style={styles.empty}>You don't have any groups yet.</Text>
          )}
        </ScrollView>

        {adding ? (
          <View style={styles.addRow}>
            <TextInput
              style={styles.addInput}
              value={newName}
              onChangeText={setNewName}
              placeholder="Group name (e.g. Dysphagia caseload)"
              placeholderTextColor={colors.textMuted}
              autoFocus
              maxLength={40}
              returnKeyType="done"
              onSubmitEditing={addGroup}
            />
            <Pressable accessibilityRole="button" style={[styles.addBtn, !newName.trim() && { opacity: 0.5 }]} onPress={addGroup} disabled={!newName.trim()}>
              <Text maxFontSizeMultiplier={1.35} style={styles.addBtnText}>Add</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable style={styles.newBtn} onPress={() => setAdding(true)} accessibilityRole="button">
            <Text maxFontSizeMultiplier={1.35} style={styles.newBtnText}>＋ New group</Text>
          </Pressable>
        )}

        <Pressable style={styles.doneBtn} onPress={onClose} accessibilityRole="button">
          <Text maxFontSizeMultiplier={1.35} style={styles.doneText}>Done</Text>
        </Pressable>
      </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)' },
  sheet: {
    backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, paddingBottom: 36, gap: 12,
  },
  sheetTyping: { paddingBottom: 16 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 4 },
  title: { fontFamily: 'Quicksand_700Bold', fontSize: 18, color: colors.text },
  sub: { fontFamily: 'Quicksand_500Medium', fontSize: 13, color: colors.textMuted, marginTop: -6 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 14,
    borderRadius: 14, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface,
  },
  rowOn: { borderColor: colors.primary, backgroundColor: colors.primaryLighter },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkMark: { color: '#fff', fontSize: 13, fontFamily: 'Quicksand_700Bold' },
  rowText: { flex: 1, fontFamily: 'Quicksand_600SemiBold', fontSize: 15, color: colors.text },
  rowCount: { fontFamily: 'Quicksand_600SemiBold', fontSize: 13, color: colors.textMuted },
  empty: { fontFamily: 'Quicksand_500Medium', fontSize: 14, color: colors.textMuted, paddingVertical: 6 },
  addRow: { flexDirection: 'row', gap: 8 },
  addInput: {
    flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 12,
    fontFamily: 'Quicksand_500Medium', fontSize: 14, color: colors.text,
  },
  addBtn: { minHeight: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: colors.primaryDark, justifyContent: 'center' },
  addBtnText: { fontFamily: 'Quicksand_700Bold', fontSize: 14, color: '#fff' },
  newBtn: { minHeight: 44, justifyContent: 'center' },
  newBtnText: { fontFamily: 'Quicksand_700Bold', fontSize: 15, color: colors.primaryDark },
  doneBtn: { minHeight: 48, borderRadius: 14, backgroundColor: colors.primaryDark, alignItems: 'center', justifyContent: 'center' },
  doneText: { fontFamily: 'Quicksand_700Bold', fontSize: 16, color: '#fff' },
});
