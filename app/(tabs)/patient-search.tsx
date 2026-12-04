import React, { useEffect } from 'react';
import { useRouter, useLocalSearchParams, usePathname } from 'expo-router';
import { PatientScenarioScreen } from '@/screens/PatientScenarioScreen';
import { usePlanAllowance } from '@/config/freePlans';

export default function PatientSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useLocalSearchParams();
  // Pro, or free searches left. The screen itself sends users to the paywall
  // when they run a search after their free ones are used.
  const { canSearchPatient: premium } = usePlanAllowance();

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
  return <PatientScenarioScreen />;
}
