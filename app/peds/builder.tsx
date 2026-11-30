import React, { useEffect } from 'react';
import { Redirect, useRouter, useLocalSearchParams, usePathname } from 'expo-router';
import { PEDS_ENABLED } from '@/peds/flags';
import { PedsSessionBuilderScreen } from '@/peds/screens/PedsSessionBuilderScreen';
import { useIsPremium } from '@/hooks/useIsPremium';

export default function PedsBuilderRoute() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useLocalSearchParams();
  const premium = useIsPremium();

  useEffect(() => {
    if (PEDS_ENABLED && !premium) {
      const qs = new URLSearchParams(params as Record<string, string>).toString();
      router.replace({ pathname: '/paywall', params: { redirect: qs ? `${pathname}?${qs}` : pathname } });
    }
  }, [premium]);

  if (!PEDS_ENABLED) return <Redirect href="/(tabs)" />;
  if (!premium) return null;
  return <PedsSessionBuilderScreen />;
}
