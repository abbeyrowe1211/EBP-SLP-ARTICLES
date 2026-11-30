import React from 'react';
import { Redirect } from 'expo-router';
import { PEDS_ENABLED } from '@/peds/flags';
import { PedsBrowseScreen } from '@/peds/screens/PedsBrowseScreen';

export default function PedsBrowseRoute() {
  if (!PEDS_ENABLED) return <Redirect href="/(tabs)" />;
  return <PedsBrowseScreen />;
}
