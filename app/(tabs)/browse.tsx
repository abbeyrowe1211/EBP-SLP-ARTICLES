import React from 'react';
import { BrowseScreen } from '@/screens/BrowseScreen';
import { PedsBrowseScreen } from '@/peds/screens/PedsBrowseScreen';
import { usePracticeMode } from '@/peds/practiceMode';
import { useBrowseAudience } from '@/peds/browseAudience';

export default function Browse() {
  // Pediatric mode: only the pediatric library. Both mode: an Adult | Pediatric
  // switch picks one library at a time. (usePracticeMode always reads 'adult'
  // when the peds flag is off, so the live app is unchanged.)
  const mode = usePracticeMode();
  const audience = useBrowseAudience();
  const both = mode === 'both';
  const peds = mode === 'pediatric' || (both && audience === 'pediatric');
  return peds
    ? <PedsBrowseScreen asTab showAudienceSwitch={both} />
    : <BrowseScreen showAudienceSwitch={both} />;
}
