import React from 'react';
import { BrowseScreen } from '@/screens/BrowseScreen';
import { PedsBrowseScreen } from '@/peds/screens/PedsBrowseScreen';
import { usePracticeMode } from '@/peds/practiceMode';

export default function Browse() {
  // Pediatric mode: the Browse tab shows only the pediatric library.
  // (usePracticeMode always reads 'adult' when the peds flag is off.)
  const mode = usePracticeMode();
  return mode === 'pediatric' ? <PedsBrowseScreen asTab /> : <BrowseScreen />;
}
