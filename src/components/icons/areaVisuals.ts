// ─── One look per practice area ───────────────────────────────────────────────
// Single source of truth for each area's icon, colors and emoji, shared by the
// adult and pediatric screens so the same area always looks the same.

import type React from 'react';
import { colors } from '@/theme/colors';
import {
  FluencyIcon, VoiceResonanceIcon, LanguageIcon, SwallowingIcon, CogCommIcon,
  AacIcon, MotorSpeechIcon, GeneralPracticeIcon, SocialCommIcon,
} from './AreaIcons';

export interface AreaVisual {
  Icon: React.FC<{ color?: string; size?: number }>;
  bg: string;
  fg: string;
  /** Used where only text can be shown (chips, search suggestions). */
  emoji: string;
}

const V = {
  fluency:  { Icon: FluencyIcon,         bg: colors.pastelPink,     fg: colors.pastelPinkDeep,     emoji: '🌊' },
  voice:    { Icon: VoiceResonanceIcon,  bg: colors.pastelPeach,    fg: colors.pastelPeachDeep,    emoji: '🎙️' },
  language: { Icon: LanguageIcon,        bg: colors.pastelLavender, fg: colors.pastelLavenderDeep, emoji: '💬' },
  swallow:  { Icon: SwallowingIcon,      bg: colors.pastelBlue,     fg: colors.pastelBlueDeep,     emoji: '🥄' },
  cog:      { Icon: CogCommIcon,         bg: colors.pastelYellow,   fg: colors.pastelYellowDeep,   emoji: '🧠' },
  aac:      { Icon: AacIcon,             bg: colors.pastelMint,     fg: colors.pastelMintDeep,     emoji: '📱' },
  speech:   { Icon: MotorSpeechIcon,     bg: colors.pastelTeal,     fg: colors.pastelTealDeep,     emoji: '🗣️' },
  general:  { Icon: GeneralPracticeIcon, bg: colors.pastelIndigo,   fg: colors.pastelIndigoDeep,   emoji: '📋' },
  social:   { Icon: SocialCommIcon,      bg: colors.pastelSky,      fg: colors.pastelSkyDeep,      emoji: '🤝' },
};

export const AREA_VISUALS: Record<string, AreaVisual> = {
  // shared by adult and pediatric
  'Fluency': V.fluency,
  'Voice & Resonance': V.voice,
  'Language': V.language,
  'Cognitive-Communication': V.cog,
  'AAC': V.aac,
  'General Practice': V.general,
  'Social Communication': V.social,
  // adult name / pediatric name for the same kind of area
  'Swallowing': V.swallow,
  'Feeding & Swallowing': V.swallow,
  'Motor Speech': V.speech,
  'Speech Sound Disorders': V.speech,
};

export const areaVisual = (area: string): AreaVisual => AREA_VISUALS[area] ?? V.general;
export const areaEmoji = (area: string): string => areaVisual(area).emoji;
