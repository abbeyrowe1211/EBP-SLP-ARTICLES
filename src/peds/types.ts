// ─── Pediatric types ──────────────────────────────────────────────────────────
// Kept separate from the adult Article/AshaArea types on purpose: the adult
// app never imports anything from src/peds.

import type { EvidenceLevel } from '@/data/articles';

/** ASHA's "Big Nine" areas of practice, as pediatric SLPs name them. */
export type PedsArea =
  | 'Speech Sound Disorders'
  | 'Fluency'
  | 'Voice & Resonance'
  | 'Language'
  | 'Feeding & Swallowing'
  | 'Cognitive-Communication'
  | 'Social Communication'
  | 'AAC'
  | 'General Practice';

export type AgeRangeId =
  | 'birth-2'
  | 'preschool'
  | 'k-2'
  | 'grades-3-5'
  | 'middle'
  | 'high'
  | 'adult';

export type PracticeMode = 'adult' | 'pediatric' | 'both';

export type LanguageDomain = 'phonology' | 'semantics' | 'syntax' | 'morphology' | 'pragmatics' | 'narrative';

export interface PedsArticle {
  id: string;
  population: 'pediatric';
  title: string;
  shortTitle: string;
  authors: string;
  authorShort: string;
  journal: string;
  year: number;
  pmid?: string;
  url?: string;
  evidenceLevel: EvidenceLevel;
  evidenceType: string;
  areas: PedsArea[];
  /** Language domains the study targeted or measured, taken from the article. */
  languageDomains?: LanguageDomain[];
  /** Age bands the study's participants fall in. */
  ageRanges: AgeRangeId[];
  /** Optional settings the study was run in (e.g. "School pull-out"). */
  settings?: string[];
  tags: string[];
  summary: string;
  isFoundation: boolean;
  isTreatmentFocused?: boolean;
  /** 'asha' = full text is free to ASHA members (log in on pubs.asha.org); 'paywalled' = no free full text. Omitted = free full text for everyone. */
  access?: 'asha' | 'paywalled';
  researchFindings: string[];
  clinicalApplication: string;
  sessionStats: {
    frequency?: string;
    sessionLength?: string;
    dose?: string;
    bestFit?: string;
  };
  bestFitCriteria: string[];
  aowWeek?: string;
  addedMonth?: string;
}

export interface PedsGoal {
  text: string;
  /** Age bands this goal fits. Omit = fits every age. */
  ages?: AgeRangeId[];
}

export interface PedsSessionParams {
  sessionLength: string;
  ageRange: string;            // label, e.g. "3–5 yrs (Preschool)"
  severity: string;
  setting: string;
  serviceDelivery: string;
  diagnosisContext: string;
  activityStyle: string;
  cueingApproach: string;
  cueTypes: string[];
  functionalGoal: string;
  materials: string[];
}
