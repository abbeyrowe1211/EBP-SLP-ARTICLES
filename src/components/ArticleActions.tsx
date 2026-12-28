// ─── Share card + Copy citation ──────────────────────────────────────────────
//
// Used on both the adult and pediatric article screens. "Share card" renders a
// branded image of the article (off-screen), captures it and opens the iOS
// share sheet. "Copy citation" copies an APA 7 reference to the clipboard.

import React, { useRef, useState } from 'react';
import { View, Text, Image, Pressable, StyleSheet, Alert, ActivityIndicator, Linking } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import { colors } from '@/theme/colors';
import { text } from '@/theme/typography';
import { EVIDENCE_COLORS, EVIDENCE_LABELS } from '@/data/articles';
import { buildApaCitation } from '@/utils/citation';
import { hapticLight } from '@/utils/haptics';

export interface ShareableArticle {
  title: string;
  shortTitle?: string;
  authors: string;
  authorShort: string;
  year: number | string;
  journal: string;
  pmid?: string;
  url?: string;
  summary: string;
  evidenceLevel: keyof typeof EVIDENCE_LABELS;
}

const CARD_W = 360;
const CARD_H = 450; // 4:5, captured at 3x → 1080×1350 (Instagram portrait)

const ShareCard = React.forwardRef<View, { article: ShareableArticle }>(({ article }, ref) => {
  const ev = EVIDENCE_COLORS[article.evidenceLevel];
  return (
    <View ref={ref} collapsable={false} style={styles.card}>
      <LinearGradient colors={['#F5EEFF', '#E9D5FF']} style={StyleSheet.absoluteFill} />
      <View style={styles.cardHeader}>
        <Image accessibilityIgnoresInvertColors accessible={false} source={require('../../assets/icon.png')} style={styles.cardLogo} />
        <Text allowFontScaling={false} style={styles.cardBrand}>EBP-SLP</Text>
        <View style={[styles.cardBadge, { backgroundColor: ev.bg }]}>
          <Text allowFontScaling={false} style={[styles.cardBadgeText, { color: ev.text }]}>
            {EVIDENCE_LABELS[article.evidenceLevel]}
          </Text>
        </View>
      </View>

      <Text allowFontScaling={false} style={styles.cardTitle} numberOfLines={3}>
        {article.shortTitle || article.title}
      </Text>
      <Text allowFontScaling={false} style={styles.cardMeta} numberOfLines={2}>
        {article.authorShort} ({article.year}) · {article.journal}
      </Text>

      <View style={styles.cardPanel}>
        <Text allowFontScaling={false} style={styles.cardPanelTitle}>What the research found</Text>
        <Text allowFontScaling={false} style={styles.cardBody} numberOfLines={9} ellipsizeMode="tail">
          {article.summary}
        </Text>
      </View>

      <Text allowFontScaling={false} style={styles.cardFooter}>
        Evidence-based practice for SLPs · ebpslp.app
      </Text>
    </View>
  );
});

export const ArticleActions: React.FC<{ article: ShareableArticle }> = ({ article }) => {
  const cardRef = useRef<View>(null);
  const [busy, setBusy] = useState<'share' | 'cite' | null>(null);

  const shareCard = async () => {
    hapticLight();
    setBusy('share');
    try {
      const uri = await captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile', width: 1080, height: 1350 });
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('Sharing unavailable', 'Sharing isn’t available on this device.');
        return;
      }
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share article card' });
    } catch {
      Alert.alert('Couldn’t create the card', 'Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const copyCitation = async () => {
    hapticLight();
    setBusy('cite');
    try {
      const citation = await buildApaCitation(article);
      await Clipboard.setStringAsync(citation);
      Alert.alert(
        'Citation copied (APA 7)',
        `${citation}\n\nItalicize the journal name and volume when you paste it into a document.`,
      );
    } catch {
      Alert.alert('Couldn’t copy the citation', 'Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const reportIssue = () => {
    hapticLight();
    const subject = encodeURIComponent(`Article issue: ${article.authorShort} (${article.year})`);
    const body = encodeURIComponent(
      `Article: ${article.title}\n${article.authorShort} (${article.year}), ${article.journal}` +
      `${article.pmid ? `\nPMID: ${article.pmid}` : ''}` +
      `\n\nWhat looks wrong (and where in the paper, if you know):\n\n`,
    );
    Linking.openURL(`mailto:info@ebpslpapp.com?subject=${subject}&body=${body}`).catch(() => {
      Alert.alert('Couldn’t open Mail', 'Please email info@ebpslpapp.com with the article name and what looks wrong.');
    });
  };

  return (
    <>
      <View style={styles.row}>
        <Pressable style={styles.btn} onPress={shareCard} disabled={busy !== null} accessibilityRole="button">
          {busy === 'share' ? <ActivityIndicator size="small" color={colors.primaryDark} /> : (
            <Text style={styles.btnText} maxFontSizeMultiplier={1.4}>📤  Share card</Text>
          )}
        </Pressable>
        <Pressable style={styles.btn} onPress={copyCitation} disabled={busy !== null} accessibilityRole="button">
          {busy === 'cite' ? <ActivityIndicator size="small" color={colors.primaryDark} /> : (
            <Text style={styles.btnText} maxFontSizeMultiplier={1.4}>📋  Copy citation</Text>
          )}
        </Pressable>
      </View>
      <Pressable onPress={reportIssue} hitSlop={8} accessibilityRole="button" style={styles.reportBtn}>
        <Text style={styles.reportText} maxFontSizeMultiplier={1.4}>⚠️  Report an issue with this summary</Text>
      </Pressable>
      {/* Off-screen, fixed-size card used only for the image */}
      <View style={styles.offscreen} pointerEvents="none">
        <ShareCard ref={cardRef} article={article} />
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  btn: {
    flexGrow: 1, minHeight: 40, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
    borderWidth: 1.5, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center',
  },
  btnText: { ...text.bodySmall, color: colors.primaryDark, fontFamily: 'Quicksand_600SemiBold' },
  reportBtn: { alignSelf: 'center', paddingVertical: 10 },
  reportText: { ...text.caption, color: colors.textMuted, textDecorationLine: 'underline' },
  offscreen: { position: 'absolute', left: -10000, top: 0 },

  card: { width: CARD_W, height: CARD_H, padding: 22, overflow: 'hidden', backgroundColor: '#F5EEFF' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 18 },
  cardLogo: { width: 28, height: 28, borderRadius: 7 },
  cardBrand: { fontFamily: 'Quicksand_700Bold', fontSize: 15, color: colors.primaryDeep, flex: 1 },
  cardBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  cardBadgeText: { fontFamily: 'Quicksand_700Bold', fontSize: 11 },
  cardTitle: { fontFamily: 'Quicksand_700Bold', fontSize: 21, lineHeight: 26, color: colors.text, marginBottom: 6 },
  cardMeta: { fontFamily: 'Quicksand_500Medium', fontSize: 11, color: colors.textMuted, marginBottom: 14 },
  cardPanel: { flex: 1, backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: 16, padding: 14 },
  cardPanelTitle: { fontFamily: 'Quicksand_700Bold', fontSize: 12, color: colors.primaryDeep, marginBottom: 6 },
  cardBody: { fontFamily: 'Quicksand_500Medium', fontSize: 13, lineHeight: 19, color: colors.text },
  cardFooter: { fontFamily: 'Quicksand_600SemiBold', fontSize: 10.5, color: colors.primaryDeep, textAlign: 'center', marginTop: 12 },
});
