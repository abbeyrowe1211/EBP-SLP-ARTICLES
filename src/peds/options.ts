// ─── Pediatric session-builder options ────────────────────────────────────────
// Everything a pediatric/school SLP picks from when building a session.
// Kept apart from src/data/sessionOptions.ts (adult) on purpose.

import { colors } from '@/theme/colors';
import type { AgeRangeId, PedsArea, PedsGoal } from './types';

// ─── Areas (ASHA Big Nine) ────────────────────────────────────────────────────
export interface PedsAreaMeta {
  area: PedsArea;
  label: string;      // shown on cards
  chip: string;       // short label for filter chips
  emoji: string;
  bg: string;
  fg: string;
}

export const PEDS_AREAS: PedsAreaMeta[] = [
  { area: 'Speech Sound Disorders',  label: 'Speech Sounds',        chip: 'Speech Sounds', emoji: '🗣️', bg: colors.pastelPink,     fg: colors.pastelPinkDeep },
  { area: 'Language',                label: 'Language & Literacy',  chip: 'Language',      emoji: '📚', bg: colors.pastelBlue,     fg: colors.pastelBlueDeep },
  { area: 'Fluency',                 label: 'Fluency',              chip: 'Fluency',       emoji: '🌊', bg: colors.pastelSky,      fg: colors.pastelSkyDeep },
  { area: 'Voice & Resonance',       label: 'Voice & Resonance',    chip: 'Voice',         emoji: '🎵', bg: colors.pastelPeach,    fg: colors.pastelPeachDeep },
  { area: 'Social Communication',    label: 'Social Communication', chip: 'Social Comm',   emoji: '🤝', bg: colors.pastelYellow,   fg: colors.pastelYellowDeep },
  { area: 'AAC',                     label: 'AAC',                  chip: 'AAC',           emoji: '💬', bg: colors.pastelLavender, fg: colors.pastelLavenderDeep },
  { area: 'Feeding & Swallowing',    label: 'Feeding & Swallowing', chip: 'Feeding',       emoji: '🥄', bg: colors.pastelMint,     fg: colors.pastelMintDeep },
  { area: 'Cognitive-Communication', label: 'Cognitive-Comm',       chip: 'Cognitive',     emoji: '🧩', bg: colors.pastelIndigo,   fg: colors.pastelIndigoDeep },
  { area: 'Hearing',                 label: 'Hearing & Listening',  chip: 'Hearing',       emoji: '👂', bg: colors.pastelTeal,     fg: colors.pastelTealDeep },
  { area: 'General Practice',        label: 'General Practice',     chip: 'General',       emoji: '📋', bg: colors.pastelIndigo,   fg: colors.pastelIndigoDeep },
];

export function pedsAreaMeta(area: PedsArea): PedsAreaMeta {
  return PEDS_AREAS.find((a) => a.area === area) ?? PEDS_AREAS[1];
}

// ─── Age ranges ───────────────────────────────────────────────────────────────
export const AGE_RANGES: { id: AgeRangeId; label: string; short: string }[] = [
  { id: 'birth-2',    label: '0–2 yrs · Early Intervention', short: '0–2' },
  { id: 'preschool',  label: '3–5 yrs · Preschool',          short: '3–5' },
  { id: 'k-2',        label: '5–8 yrs · K–2nd grade',        short: 'K–2' },
  { id: 'grades-3-5', label: '8–11 yrs · 3rd–5th grade',     short: '3–5th' },
  { id: 'middle',     label: '11–14 yrs · Middle school',    short: 'Middle' },
  { id: 'high',       label: '14–21 yrs · High school / transition', short: 'High' },
  { id: 'adult',      label: '21+ yrs · Adults',             short: '21+' },
];

export function ageLabel(id: AgeRangeId): string {
  return AGE_RANGES.find((a) => a.id === id)?.label ?? id;
}

// ─── Session parameters ───────────────────────────────────────────────────────
export const PEDS_SESSION_LENGTHS = ['20 min', '30 min', '45 min', '60 min'];
export const PEDS_SEVERITIES = ['Mild', 'Moderate', 'Severe'];

export const PEDS_SETTINGS = [
  'Early Intervention',
  'Preschool',
  'School',
  'Outpatient clinic',
  'Private practice',
  'Hospital / NICU',
  'Home health',
  'Telepractice',
];

export const SERVICE_DELIVERY = [
  'Individual',
  'Small group (2–3)',
  'Large group (4+)',
  'Push-in / classroom',
  'Caregiver coaching',
];

/** Sensible service-delivery default for each setting. */
export const DEFAULT_DELIVERY_BY_SETTING: Record<string, string> = {
  'Early Intervention': 'Caregiver coaching',
  Preschool: 'Small group (2–3)',
  School: 'Small group (2–3)',
};

export const DIAGNOSIS_CONTEXTS = [
  'Developmental',
  'Autistic / neurodivergent',
  'Genetic syndrome (e.g. Down syndrome)',
  'Hearing loss / deaf',
  'Acquired (TBI, stroke, tumor)',
  'Medical / post-surgical (cleft, trach, NICU)',
];

export const ACTIVITY_STYLES = [
  'Play-based',
  'Drill-play',
  'Book-based',
  'Game-based',
  'Curriculum / classroom',
  'Routine-based (home)',
];

export const CUEING_APPROACHES = [
  'Least-to-most (build independence)',
  'Most-to-least (errorless, new skill)',
  'Let the plan decide',
];

// ─── Pediatric cue types ──────────────────────────────────────────────────────
export const PEDS_CUE_TYPES: { label: string; hint: string }[] = [
  { label: 'Wait time / expectant pause', hint: 'Pause and look expectantly before helping' },
  { label: 'Visual (pictures, print, video)', hint: 'Picture cues, written words, visual schedules' },
  { label: 'Gesture / sign', hint: 'Pointing, natural gesture, manual signs' },
  { label: 'Verbal model', hint: 'Child imitates your model' },
  { label: 'Phonemic / first-sound cue', hint: '"It starts with /b/…"' },
  { label: 'Semantic cue', hint: 'Category, function or description clue' },
  { label: 'Tactile-kinesthetic', hint: 'Touch cues for placement and movement' },
  { label: 'Forced choice', hint: '"Is it ___ or ___?"' },
  { label: 'Cloze / sentence completion', hint: '"Ready, set, ___"' },
  { label: 'Recast & expansion', hint: 'Repeat the child\'s words back, corrected or expanded' },
  { label: 'Communication temptations', hint: 'Set up a reason to communicate (out of reach, sabotage)' },
  { label: 'Aided language modeling (AAC)', hint: 'Model on the child\'s AAC while you talk' },
  { label: 'Metalinguistic / self-monitoring', hint: 'Talk about the rule; child judges own accuracy' },
];

export const DEFAULT_CUES_BY_AREA: Record<PedsArea, string[]> = {
  'Speech Sound Disorders': ['Verbal model', 'Tactile-kinesthetic', 'Metalinguistic / self-monitoring'],
  Language: ['Wait time / expectant pause', 'Recast & expansion', 'Forced choice', 'Visual (pictures, print, video)'],
  Fluency: ['Verbal model', 'Metalinguistic / self-monitoring'],
  'Voice & Resonance': ['Verbal model', 'Visual (pictures, print, video)', 'Metalinguistic / self-monitoring'],
  'Social Communication': ['Wait time / expectant pause', 'Visual (pictures, print, video)', 'Communication temptations'],
  AAC: ['Aided language modeling (AAC)', 'Wait time / expectant pause', 'Communication temptations'],
  'Feeding & Swallowing': ['Verbal model', 'Visual (pictures, print, video)'],
  'Cognitive-Communication': ['Visual (pictures, print, video)', 'Metalinguistic / self-monitoring', 'Semantic cue'],
  Hearing: ['Wait time / expectant pause', 'Visual (pictures, print, video)', 'Verbal model'],
  'General Practice': ['Wait time / expectant pause', 'Visual (pictures, print, video)', 'Verbal model'],
};

export const PEDS_MATERIALS = [
  'Toys',
  'Picture books',
  'Picture cards',
  'Board / card games',
  'iPad / tablet',
  'Visual schedule',
  'Token board',
  'AAC device / board',
  'Mirror',
  'Sensory bin',
  'Worksheets',
  'Classroom materials',
  'Food / snack items',
];

// ─── Goals (filtered by the age range picked in the builder) ─────────────────
const ALL_AGES: AgeRangeId[] = ['birth-2', 'preschool', 'k-2', 'grades-3-5', 'middle', 'high', 'adult'];
const from = (start: AgeRangeId, end: AgeRangeId = 'adult'): AgeRangeId[] =>
  ALL_AGES.slice(ALL_AGES.indexOf(start), ALL_AGES.indexOf(end) + 1);

export const PEDS_GOALS_BY_AREA: Record<PedsArea, PedsGoal[]> = {
  'Speech Sound Disorders': [
    { text: 'Produce early-developing sounds (e.g. /p, b, m, t, d, n/) in words during play', ages: from('birth-2', 'preschool') },
    { text: 'Reduce a phonological pattern (e.g. fronting, final consonant deletion, cluster reduction)', ages: from('preschool', 'k-2') },
    { text: 'Produce target sound in isolation and syllables with accurate placement', ages: from('preschool', 'grades-3-5') },
    { text: 'Produce target sound in words in all word positions', ages: from('preschool', 'middle') },
    { text: 'Produce target sound in phrases and sentences', ages: from('k-2') },
    { text: 'Carry target sound over into conversation and classroom talk', ages: from('k-2') },
    { text: 'Self-monitor and self-correct target sound in reading and conversation', ages: from('grades-3-5') },
    { text: 'Accurate, consistent multisyllabic words (motor planning, e.g. CAS)', ages: from('preschool', 'grades-3-5') },
    { text: 'Improve intelligibility to unfamiliar listeners' },
  ],
  Language: [
    { text: 'Increase words, signs or gestures for requesting and commenting in routines', ages: ['birth-2'] },
    { text: 'Combine two words (e.g. "more juice", "car go")', ages: from('birth-2', 'preschool') },
    { text: 'Caregiver use of language strategies (modeling, expansion, responsive interaction)', ages: from('birth-2', 'preschool') },
    { text: 'Follow directions with basic concepts (spatial, temporal, quantity)', ages: from('preschool', 'k-2') },
    { text: 'Answer and ask wh- questions', ages: from('preschool', 'k-2') },
    { text: 'Use grammatical morphemes (e.g. -ing, plurals, past tense, pronouns)', ages: from('preschool', 'k-2') },
    { text: 'Phonological awareness (rhyming, blending, segmenting sounds)', ages: from('preschool', 'k-2') },
    { text: 'Retell a story using story grammar elements', ages: from('k-2', 'grades-3-5') },
    { text: 'Learn tier 2 curriculum vocabulary and word-learning strategies', ages: from('grades-3-5') },
    { text: 'Use complex sentences (conjunctions, relative clauses) in speaking and writing', ages: from('grades-3-5') },
    { text: 'Figurative language and making inferences', ages: from('grades-3-5') },
    { text: 'Comprehend and summarize expository / persuasive texts', ages: from('middle') },
  ],
  Fluency: [
    { text: 'Caregiver strategies that support fluency (slower rate, reduced demands, turn-taking)', ages: from('birth-2', 'preschool') },
    { text: 'Fluency-shaping (smooth, easy speech) in structured speaking tasks', ages: from('preschool') },
    { text: 'Stuttering modification (pull-outs, cancellations) in conversation', ages: from('grades-3-5') },
    { text: 'Reduce physical tension and secondary behaviors during stuttering', ages: from('k-2') },
    { text: 'Build communication confidence and positive attitudes about talking', ages: from('k-2') },
    { text: 'Self-advocacy: explain stuttering to peers and teachers', ages: from('grades-3-5') },
    { text: 'Respond to teasing or bullying about stuttering', ages: from('k-2', 'middle') },
  ],
  'Voice & Resonance': [
    { text: 'Vocal hygiene and reducing phonotraumatic behaviors (e.g. yelling)', ages: from('preschool') },
    { text: 'Easy, resonant voice in structured speaking tasks', ages: from('k-2') },
    { text: 'Carry healthy voice over to recess, sports, choir and class', ages: from('k-2') },
    { text: 'Oral airflow and correct placement to replace compensatory errors (cleft palate)', ages: from('preschool', 'grades-3-5') },
    { text: 'Voicing with a speaking valve (tracheostomy)' },
  ],
  'Social Communication': [
    { text: 'Joint attention and shared play with a caregiver, in the child\'s own way', ages: from('birth-2', 'preschool') },
    { text: 'Initiate interactions with peers around shared interests', ages: from('preschool', 'middle') },
    { text: 'Self-advocacy: communicate needs, preferences and sensory needs', ages: from('k-2') },
    { text: 'Repair conversation breakdowns and clarify misunderstandings', ages: from('k-2') },
    { text: 'Understand others\' perspectives in stories and real situations, and share own', ages: from('k-2') },
    { text: 'Communication partner / peer training (mutual understanding)', ages: from('preschool') },
    { text: 'Participate in group work and classroom discussion', ages: from('grades-3-5') },
    { text: 'Transition skills: job interviews, workplace and community communication', ages: ['high', 'adult'] },
  ],
  AAC: [
    { text: 'Request preferred items and activities with AAC', ages: from('birth-2', 'k-2') },
    { text: 'Use core vocabulary beyond requesting (comment, protest, ask questions)', ages: from('preschool') },
    { text: 'Combine 2+ symbols to communicate', ages: from('preschool', 'grades-3-5') },
    { text: 'Aided language input by caregivers and staff across routines' },
    { text: 'Navigate AAC system and pages independently', ages: from('k-2') },
    { text: 'Participate in classroom activities with AAC (morning meeting, literacy)', ages: from('preschool') },
    { text: 'Literacy for AAC users (letter-sound knowledge, spelling to communicate)', ages: from('k-2') },
  ],
  'Feeding & Swallowing': [
    { text: 'Suck-swallow-breathe coordination with pacing and flow rate', ages: ['birth-2'] },
    { text: 'Responsive feeding: caregiver reads hunger and fullness cues', ages: from('birth-2', 'preschool') },
    { text: 'Transition from purees to mixed and soft solid textures', ages: from('birth-2', 'preschool') },
    { text: 'Oral-motor skills for chewing and bolus control', ages: from('birth-2', 'k-2') },
    { text: 'Cup and straw drinking with controlled sip size', ages: from('birth-2', 'k-2') },
    { text: 'Expand accepted foods through food exploration (no forced feeding)', ages: from('birth-2', 'grades-3-5') },
    { text: 'Caregiver training on positioning, pacing and mealtime routines' },
  ],
  'Cognitive-Communication': [
    { text: 'Attention and task persistence during structured activities', ages: from('preschool', 'grades-3-5') },
    { text: 'Memory strategies for classroom information', ages: from('k-2') },
    { text: 'Problem-solving and reasoning in everyday scenarios', ages: from('k-2') },
    { text: 'Executive function: plan and organize multi-step tasks and assignments', ages: from('grades-3-5') },
    { text: 'Self-monitoring and self-regulation strategies', ages: from('grades-3-5') },
    { text: 'Return-to-learn communication supports after concussion / TBI', ages: from('k-2') },
  ],
  'General Practice': [
    { text: 'Coach caregivers to carry strategies into daily routines' },
    { text: 'Collaborate with teachers on classroom communication supports', ages: from('preschool', 'high') },
    { text: 'Write measurable, functional IFSP / IEP goals', ages: from('birth-2', 'high') },
    { text: 'Dynamic assessment to tell a language difference from a disorder (multilingual learners)' },
    { text: 'Progress monitoring and data collection across settings' },
    { text: 'Plan transition supports (preschool → school, school → adult services)', ages: ['preschool', 'high', 'adult'] },
  ],
  Hearing: [
    { text: 'Spoken language development through listening (auditory-verbal)', ages: from('birth-2', 'preschool') },
    { text: 'Consistent device use and care (hearing aids / cochlear implants) with family', ages: from('birth-2', 'k-2') },
    { text: 'Auditory detection, discrimination and identification of speech sounds', ages: from('birth-2', 'k-2') },
    { text: 'Listening in noise and classroom listening strategies', ages: from('k-2') },
    { text: 'Speechreading and communication repair strategies', ages: from('k-2') },
    { text: 'Self-advocacy: manage hearing technology and request accommodations', ages: from('grades-3-5') },
  ],
};

export function getPedsGoals(area: PedsArea, age: AgeRangeId | null): string[] {
  const goals = PEDS_GOALS_BY_AREA[area] ?? PEDS_GOALS_BY_AREA.Language;
  return goals.filter((g) => !age || !g.ages || g.ages.includes(age)).map((g) => g.text);
}
