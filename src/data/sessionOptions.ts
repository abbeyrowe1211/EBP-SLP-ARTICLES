import { type AshaArea } from './articles';

export const SESSION_LENGTHS = ['30 min', '45 min', '60 min', '90 min'];
export const SEVERITIES = ['Mild', 'Moderate', 'Severe'];
export const SETTINGS = ['Acute', 'IPR', 'SNF', 'Home health', 'Outpatient', 'Private practice', 'Day program', 'Telepractice'];

// The fixed list of options on the Profile screen's "Primary work setting"
// picker (plus an 'Other' chip there that lets someone type their own).
export const PROFILE_WORK_SETTINGS = [
  'Acute care',
  'Inpatient rehab',
  'Skilled nursing',
  'Home health',
  'Outpatient',
  'School',
  'Private practice',
  'Day program',
  'Telepractice',
];

// Maps the profile "Primary work setting" value to the closest session builder setting.
const PROFILE_SETTING_MAP: Record<string, string> = {
  'Acute care':        'Acute',
  'Inpatient rehab':   'IPR',
  'Skilled nursing':   'SNF',
  'Home health':       'Home health',
  'Outpatient':        'Outpatient',
  'Private practice':  'Private practice',
  'Day program':       'Day program',
  'Telepractice':      'Telepractice',
};

/** Convert a profile work-setting label to a session-builder SETTINGS value. */
export function profileSettingToBuilderSetting(profileSetting: string | undefined): string | null {
  if (!profileSetting) return null;
  return PROFILE_SETTING_MAP[profileSetting] ?? null;
}

/**
 * True when the profile's work setting is something the clinician typed in
 * themselves via the "Other" option (not one of the fixed Profile choices).
 * Those should show up as their own selectable option in the session
 * builder's Setting picker, since there's nothing sensible to map them to.
 */
export function isCustomWorkSetting(profileSetting: string | undefined): boolean {
  return !!profileSetting && !PROFILE_WORK_SETTINGS.includes(profileSetting);
}
export const TIME_POST_ONSET = ['Acute (<1 mo)', 'Subacute (1–6 mo)', 'Chronic (>6 mo)', 'Lifelong / developmental'];
export const MATERIALS = [
  'Whiteboard',
  'Picture cards',
  'iPad/tablet',
  'Worksheets',
  'Communication book',
  'Mirror',
  'Audio recorder',
];

// Goal options scoped to each ASHA area
export const GOALS_BY_AREA: Record<AshaArea, string[]> = {
  Language: [
    'Conversational verb retrieval — daily routines',
    'Conversational verb retrieval — community contexts',
    'Sentence-level production for ordering / requesting',
    'Sentence-level production for narrative recall',
    'Discourse-level connected speech',
    'Word retrieval for functional nouns',
    'Reading comprehension for daily materials',
    'Family-facing communication tasks',
  ],
  'Motor Speech': [
    'Functional phrase production in structured contexts',
    'Conversational intelligibility in quiet environments',
    'Intelligibility during daily routine communication',
    'Self-monitoring of speech accuracy',
    'Carryover of target sounds to conversation',
    'Prosody and rate for natural-sounding speech',
  ],
  'Voice & Resonance': [
    'Voice quality for professional / work contexts',
    'Vocal endurance for extended conversation',
    'Reducing vocal hyperfunction behaviors',
    'Voice use during daily communication tasks',
    'Resonance balance for functional communication',
    'Post-surgical voice restoration',
  ],
  Swallowing: [
    'Safe oral intake of regular diet with modified technique',
    'Transition from modified to regular diet texture',
    'Laryngeal elevation and airway protection',
    'Caregiver / patient education on safe swallowing',
    'Reduced aspiration risk during meals',
    'Improved swallowing efficiency for adequate nutrition',
  ],
  'Cognitive-Communication': [
    'Memory strategy use in daily activities',
    'Executive function support for work / school tasks',
    'Social communication in familiar contexts',
    'Organized verbal expression in structured tasks',
    'Attention and concentration for functional tasks',
    'Problem-solving for daily living activities',
  ],
  AAC: [
    'Core vocabulary access for daily communication',
    'AAC use for wants and needs in familiar settings',
    'Multi-modal communication across partners',
    'Aided language stimulation with communication partner',
    'AAC use for novel utterances in community settings',
    'Communication partner training for AAC support',
  ],
  'Social Communication': [
    'Self-advocacy: explaining communication needs and preferences',
    'Conversation repair when a breakdown happens',
    'Workplace / community communication (e.g. interviews, appointments)',
    'Interpreting tone, intent and indirect language in context',
    'Communication partner training for family, staff or coworkers',
    'Initiating and maintaining topics of personal interest',
  ],
  Fluency: [
    'Fluency-enhancing techniques in structured conversation',
    'Voluntary stuttering for desensitization',
    'Speech naturalness with fluency techniques',
    'Stuttering modification in conversation',
    'Self-advocacy and disclosure in social settings',
  ],
  'General Practice': [
    'Functional communication for daily needs',
    'Caregiver / staff education on communication strategies',
    'Cognitive-communication screening and monitoring',
    'Safe swallowing precautions and diet adherence',
    'Compensatory strategy use across settings',
    'Patient / family education on plan of care',
  ],
};

export function getGoalsForAreas(areas: AshaArea[]): string[] {
  const primaryArea = areas[0];
  return GOALS_BY_AREA[primaryArea] ?? GOALS_BY_AREA['Language'];
}

// ─── Cue types (adult) ────────────────────────────────────────────────────────
// Clinician picks which cues the plan may use; the plan orders them into a
// hierarchy for the patient's severity.
// ─── Cueing approach (adult + pediatric) ──────────────────────────────────────
export const CUEING_APPROACHES = [
  'Least-to-most (build independence)',
  'Most-to-least (errorless, new skill)',
  'Let the plan decide',
];
export const OTHER_OPTION = 'Other';

export const CUE_TYPES: { label: string; hint: string }[] = [
  { label: 'Wait time / pause', hint: 'Give processing time before helping' },
  { label: 'Written / orthographic cue', hint: 'Printed word, first letter, written choices' },
  { label: 'Visual / picture cue', hint: 'Pictures, visual aids, demonstration' },
  { label: 'Gestural cue', hint: 'Pointing, iconic gesture, tapping' },
  { label: 'Phonemic cue', hint: 'First sound or syllable of the target' },
  { label: 'Semantic cue', hint: 'Category, function or description' },
  { label: 'Sentence completion (cloze)', hint: '"You brush your ___"' },
  { label: 'Choice of two', hint: '"Is it a ___ or a ___?"' },
  { label: 'Verbal model / repetition', hint: 'Patient repeats your model' },
  { label: 'Integral stimulation', hint: '"Watch me, listen to me, say it with me"' },
  { label: 'Tactile / proprioceptive', hint: 'Touch cues for placement, posture or swallow' },
  { label: 'Rate / pacing cue', hint: 'Pacing board, finger tapping, metronome' },
  { label: 'Compensatory strategy reminder', hint: 'e.g. chin tuck, small sips, slow rate' },
  { label: 'Self-cueing strategy', hint: 'Patient uses own strategy (e.g. circumlocution)' },
  { label: 'Metacognitive / self-monitoring', hint: 'Patient judges and corrects own performance' },
  { label: 'Aided modeling (AAC)', hint: 'Model on the AAC system while you talk' },
];

const DEFAULT_CUES_BY_AREA: Partial<Record<AshaArea, string[]>> = {
  'Motor Speech': ['Integral stimulation', 'Rate / pacing cue', 'Tactile / proprioceptive'],
  'Voice & Resonance': ['Verbal model / repetition', 'Tactile / proprioceptive', 'Metacognitive / self-monitoring'],
  Language: ['Semantic cue', 'Phonemic cue', 'Written / orthographic cue'],
  Swallowing: ['Compensatory strategy reminder', 'Visual / picture cue', 'Verbal model / repetition'],
  'Cognitive-Communication': ['Written / orthographic cue', 'Self-cueing strategy', 'Metacognitive / self-monitoring'],
  AAC: ['Wait time / pause', 'Aided modeling (AAC)', 'Gestural cue'],
  Fluency: ['Verbal model / repetition', 'Rate / pacing cue', 'Metacognitive / self-monitoring'],
  'General Practice': ['Wait time / pause', 'Visual / picture cue', 'Verbal model / repetition'],
  'Social Communication': ['Wait time / pause', 'Visual / picture cue', 'Metacognitive / self-monitoring'],
};

export function getDefaultCuesForAreas(areas: AshaArea[]): string[] {
  return DEFAULT_CUES_BY_AREA[areas[0]] ?? DEFAULT_CUES_BY_AREA['General Practice']!;
}
