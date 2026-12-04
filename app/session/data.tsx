import React, { useEffect } from 'react';
import { useRouter, useLocalSearchParams, usePathname } from 'expo-router';
import { DataCollectionScreen } from '@/screens/DataCollectionScreen';
import { useIsPremium } from '@/hooks/useIsPremium';
import { usePlanAllowance, FREE_PLAN_LIMIT } from '@/config/freePlans';

export default function DataCollection() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useLocalSearchParams();
  // Pro, or a free user who has made a free session plan (data collection
  // comes with the free plans).
  const isPro = useIsPremium();
  const { remaining } = usePlanAllowance();
  const premium = isPro || remaining < FREE_PLAN_LIMIT;

  useEffect(() => {
    if (!premium) {
      // Preserve this screen's own path + params so the paywall can send the
      // user straight back into what they were trying to do after they
      // subscribe, instead of dumping them wherever they came from.
      const qs = new URLSearchParams(params as Record<string, string>).toString();
      const redirect = qs ? `${pathname}?${qs}` : pathname;
      router.replace({ pathname: '/paywall', params: { redirect } });
    }
  }, [premium]);

  if (!premium) return null;
  return <DataCollectionScreen />;
}
