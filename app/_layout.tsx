import React, { useEffect, useRef, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Quicksand_400Regular,
  Quicksand_500Medium,
  Quicksand_600SemiBold,
  Quicksand_700Bold,
} from '@expo-google-fonts/quicksand';
import { View, Text, TextInput, Image, Animated, StyleSheet } from 'react-native';

// ── Global: follow the iPhone's text size setting, capped at 135% so the
//    larger accessibility sizes don't break fixed layouts. Most Text elements
//    also set maxFontSizeMultiplier explicitly (React 19 ignores defaultProps on
//    function components), and icons/badges/the share card keep fixed sizes.
if ((Text as any).defaultProps == null) (Text as any).defaultProps = {};
(Text as any).defaultProps.allowFontScaling = true;
(Text as any).defaultProps.maxFontSizeMultiplier = 1.35;
if ((TextInput as any).defaultProps == null) (TextInput as any).defaultProps = {};
(TextInput as any).defaultProps.allowFontScaling = true;
(TextInput as any).defaultProps.maxFontSizeMultiplier = 1.35;

import AsyncStorage from '@react-native-async-storage/async-storage';
import Purchases from 'react-native-purchases';
import { colors } from '@/theme/colors';
import { ArticlesProvider } from '@/context/ArticlesContext';
import { refillMotivationNotifications, migrateNotificationSettings } from '@/services/notificationService';
import { refillAowNotifications } from '@/services/articleOfWeekService';
import { loadFreePlans } from '@/config/freePlans';
import { REVENUECAT_API_KEY, setCustomerInfo } from '@/config/premium';

SplashScreen.preventAutoHideAsync();

// ── Quote of the day (same pool as HomeScreen nudges) ─────────────────────────
const NUDGES = [
  'Evidence makes the difference.',
  'Your patients are lucky to have you.',
  'Great clinicians never stop learning.',
  'Research-backed. Patient-centered.',
  'Small consistent gains compound.',
  'You showed up. That already matters.',
  "EBP isn't a box to check — it's a habit.",
  'Every session is a chance to improve.',
  'The best SLPs stay curious.',
  'Trust the process. Trust the evidence.',
];

// ── Loading splash component ──────────────────────────────────────────────────
function LoadingSplash({ opacity }: { opacity: Animated.Value }) {
  const quote = NUDGES[new Date().getDate() % NUDGES.length];
  return (
    <Animated.View style={[styles.splash, { opacity }]}>
      <View style={styles.logoWrap}>
        <Image
          accessibilityLabel="EBP-SLP logo"
          source={require('../assets/icon.png')}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>
      <Text maxFontSizeMultiplier={1.35} style={styles.appName}>EBP-SLP</Text>
      <View style={styles.divider} />
      <Text maxFontSizeMultiplier={1.35} style={styles.quote}>{quote}</Text>
    </Animated.View>
  );
}

// ── Root layout ───────────────────────────────────────────────────────────────
export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Quicksand_400Regular,
    Quicksand_500Medium,
    Quicksand_600SemiBold,
    Quicksand_700Bold,
  });

  // showApp flips to true after the custom loading screen fades out
  const [showApp, setShowApp] = useState(false);
  const splashOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!fontsLoaded) return;

    // Hide the native OS splash now that fonts are ready
    SplashScreen.hideAsync();
    loadFreePlans();
    migrateNotificationSettings()
      .then(() => Promise.all([refillMotivationNotifications(), refillAowNotifications()]))
      .catch(() => {});

    // ── RevenueCat ────────────────────────────────────────────────────────────
    Purchases.configure({ apiKey: REVENUECAT_API_KEY });
    // Fetch latest entitlement status so isPremium() works synchronously
    Purchases.getCustomerInfo().then(setCustomerInfo).catch(() => {});
    // Keep status up to date whenever it changes (renewal, cancellation, etc.)
    Purchases.addCustomerInfoUpdateListener(setCustomerInfo);

    // Hold the custom loading screen for 1.2 s, then fade to app
    const hold = setTimeout(() => {
      Animated.timing(splashOpacity, {
        toValue: 0,
        duration: 380,
        useNativeDriver: true,
      }).start(() => setShowApp(true));
    }, 1200);

    return () => clearTimeout(hold);
  }, [fontsLoaded, splashOpacity]);

  // Show custom loading screen while fonts load OR while it's still fading out
  if (!fontsLoaded || !showApp) {
    return (
      <>
        <StatusBar style="light" />
        <LoadingSplash
          opacity={!fontsLoaded ? new Animated.Value(1) : splashOpacity}
        />
      </>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ArticlesProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="disclaimer" options={{ headerShown: false }} />
          <Stack.Screen name="about-articles" options={{ headerShown: false }} />
          <Stack.Screen name="paywall" options={{ headerShown: false, presentation: 'modal' }} />
        </Stack>
      </ArticlesProvider>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colors.primaryDeep, // matches native splash background
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  logoWrap: {
    width: 90,
    height: 90,
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: 20,
    // subtle shadow
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  logo: {
    width: 90,
    height: 90,
  },
  appName: {
    fontSize: 22,
    fontFamily: 'Quicksand_700Bold',
    color: '#FFFFFF',
    letterSpacing: 3,
    marginBottom: 20,
    opacity: 0.95,
  },
  divider: {
    width: 36,
    height: 1.5,
    backgroundColor: 'rgba(255,255,255,0.35)',
    marginBottom: 20,
  },
  quote: {
    fontSize: 15,
    fontFamily: 'Quicksand_500Medium',
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
    lineHeight: 22,
    fontStyle: 'italic',
  },
});
