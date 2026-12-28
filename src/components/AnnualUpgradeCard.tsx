// ─── Annual upgrade nudge ─────────────────────────────────────────────────────
// For people on the MONTHLY plan who have stuck around ~2 months: a gentle
// "switch to annual and save" card. Annual subscribers decide once a year
// instead of twelve times, so they churn far less.
//
// In the "EBP SLP Pro" subscription group, Monthly is level 1 and Annual is
// level 2, so Apple treats monthly → annual as a change that takes effect at
// the next renewal date: no double charge, no refund math for the user.

import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Purchases, { type PurchasesPackage } from 'react-native-purchases';
import { colors } from '@/theme/colors';
import { text, fontFamily } from '@/theme/typography';
import {
  ENTITLEMENT_ID,
  getCustomerInfoCached,
  setCustomerInfo,
  subscribePremium,
} from '@/config/premium';

const MONTHLY_PRODUCT_ID = 'com.abbeyrowe.ebpslp.monthly';
const MIN_DAYS_SUBSCRIBED = 55;     // ~2 billing cycles
const SNOOZE_DAYS = 30;
const KEY_SNOOZED_UNTIL = 'ebp_slp_annual_nudge_snoozed_until_v1';

function eligibleNow(): { months: number } | null {
  const info = getCustomerInfoCached();
  const ent = info?.entitlements.active[ENTITLEMENT_ID];
  if (!ent) return null;
  if (ent.productIdentifier !== MONTHLY_PRODUCT_ID) return null; // already annual
  if (ent.periodType !== 'NORMAL') return null;                 // skip trials/intro
  if (!ent.willRenew) return null;                              // already cancelling
  const start = new Date(ent.originalPurchaseDate);
  if (isNaN(start.getTime())) return null;
  const days = (Date.now() - start.getTime()) / 86_400_000;
  if (days < MIN_DAYS_SUBSCRIBED) return null;
  return { months: Math.max(2, Math.round(days / 30.4)) };
}

export const AnnualUpgradeCard: React.FC = () => {
  const [eligible, setEligible] = useState<{ months: number } | null>(null);
  const [snoozed, setSnoozed] = useState(true);
  const [annualPkg, setAnnualPkg] = useState<PurchasesPackage | null>(null);
  const [savingsPct, setSavingsPct] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => setEligible(eligibleNow()), []);

  useEffect(() => {
    refresh();
    const unsub = subscribePremium(refresh);
    AsyncStorage.getItem(KEY_SNOOZED_UNTIL)
      .then((v) => setSnoozed(!!v && Number(v) > Date.now()))
      .catch(() => setSnoozed(false));
    return unsub;
  }, [refresh]);

  useEffect(() => {
    if (!eligible || snoozed) return;
    Purchases.getOfferings()
      .then((o) => {
        const pkgs = o.current?.availablePackages ?? [];
        const annual = pkgs.find((p) => p.packageType === 'ANNUAL') ?? null;
        const monthly = pkgs.find((p) => p.packageType === 'MONTHLY') ?? null;
        setAnnualPkg(annual);
        if (annual && monthly && monthly.product.price > 0) {
          setSavingsPct(Math.round((1 - annual.product.price / (monthly.product.price * 12)) * 100));
        }
      })
      .catch(() => {});
  }, [eligible, snoozed]);

  if (!eligible || snoozed || !annualPkg) return null;

  const snooze = async () => {
    setSnoozed(true);
    try {
      await AsyncStorage.setItem(KEY_SNOOZED_UNTIL, String(Date.now() + SNOOZE_DAYS * 86_400_000));
    } catch {}
  };

  const switchToAnnual = async () => {
    setBusy(true);
    try {
      const { customerInfo } = await Purchases.purchasePackage(annualPkg);
      setCustomerInfo(customerInfo);
      await snooze();
      Alert.alert(
        "You're all set 💜",
        'Your plan will switch to annual at your next renewal date.'
      );
    } catch (e: any) {
      if (!e?.userCancelled) {
        Alert.alert('Something went wrong', 'Your plan was not changed. Please try again later.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text maxFontSizeMultiplier={1.35} style={styles.label}>💜  THANKS FOR {eligible.months} MONTHS</Text>
        <Pressable accessibilityRole="button" hitSlop={12} onPress={snooze} accessibilityLabel="Not now">
          <Text accessibilityElementsHidden importantForAccessibility="no" maxFontSizeMultiplier={1.35} style={styles.close}>✕</Text>
        </Pressable>
      </View>
      <Text maxFontSizeMultiplier={1.35} style={styles.title}>
        Switch to annual{savingsPct && savingsPct > 0 ? ` and save ${savingsPct}%` : ''}
      </Text>
      <Text maxFontSizeMultiplier={1.35} style={styles.body}>
        {annualPkg.product.priceString}/year for everything in Pro. The change takes effect at your next
        renewal, so you won't be charged twice.
      </Text>
      <View style={styles.btnRow}>
        <Pressable accessibilityRole="button" style={styles.primaryBtn} onPress={switchToAnnual} disabled={busy}>
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text maxFontSizeMultiplier={1.35} style={styles.primaryText}>Switch to annual</Text>
          )}
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.secondaryBtn} onPress={snooze} disabled={busy}>
          <Text maxFontSizeMultiplier={1.35} style={styles.secondaryText}>Not now</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    marginTop: 24,
    backgroundColor: colors.primaryLighter,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.primaryLight,
    padding: 16,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { ...text.label, color: colors.primaryDark },
  close: { fontFamily: fontFamily.bold, fontSize: 14, color: colors.textMuted },
  title: { ...text.h3, color: colors.text, marginTop: 8 },
  body: { ...text.bodySmall, color: colors.textMuted, marginTop: 4, lineHeight: 18 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  primaryBtn: {
    flex: 1,
    backgroundColor: colors.primaryDark,
    borderRadius: 999,
    paddingVertical: 11,
    alignItems: 'center',
  },
  primaryText: { fontFamily: fontFamily.bold, fontSize: 14, color: '#fff' },
  secondaryBtn: { paddingVertical: 11, paddingHorizontal: 16, alignItems: 'center' },
  secondaryText: { fontFamily: fontFamily.semibold, fontSize: 14, color: colors.textMuted },
});
