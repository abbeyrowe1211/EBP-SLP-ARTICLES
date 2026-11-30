// ─── Pediatric session-plan generator ─────────────────────────────────────────
// Same proxy, model and output shape as the adult generator (so the existing
// plan screen, saving and data collection all work), but a pediatric prompt:
// age, setting/service delivery, activity style, chosen cue types and cueing
// approach all shape the plan.

import { callClaude, extractJson, normalizePlan, type GeneratedPlan } from '@/services/claude';
import type { PedsArticle, PedsSessionParams } from './types';

const PEDIATRIC_PRINCIPLES = `
MANDATORY PEDIATRIC PRINCIPLES (apply to every plan):

Developmental fit
- Match task demands, language load, materials and activity length to the child's age. Young children (0–5) need short activities (roughly 3–7 minutes each) with movement and novelty; older students can sustain longer tasks.
- Under 3: plans are play- and routine-based and family-centered. Use a caregiver-coaching model — the caregiver practices strategies with the child while the SLP coaches, models and gives feedback. Write steps from that perspective.

Dose and practice
- Every step states a target number of practice opportunities (trials, productions, turns or communication opportunities). Keep the child talking/practicing most of the session; minimize clinician talk and set-up time.
- For speech sound and motor speech goals, apply motor learning principles (Maas et al., 2008): high numbers of productions, blocked → random practice as accuracy rises, feedback faded from frequent to intermittent, knowledge of performance early and knowledge of results later.
- In groups, give each child their own targets and estimate the opportunities per child; never let one child wait long between turns.

Cueing
- Use ONLY the cue types the clinician selected, arranged into a clear hierarchy that follows the selected cueing approach (least-to-most to build independence; most-to-least / errorless when teaching a brand-new skill). State how and when cues fade within the session.
- Always offer wait time before adding support.

Engagement and reinforcement
- Use the selected activity style. Prefer natural reinforcers (the activity itself, social praise, the result of communicating). Use tokens or tangibles only if the plan calls for them, and never withhold a child's AAC or comfort items as a consequence.

Respect and inclusion
- Neurodiversity-affirming: never target eye contact, "whole body listening", masking, or suppressing stimming. Honor every communication mode (speech, sign, gesture, AAC). AAC stays available all session.
- Culturally and linguistically responsive: distinguish dialect features and second-language patterns from disorder; never target a dialect feature as an error.

School settings
- Tie the session to educational relevance: classroom vocabulary, curriculum materials and the student's IEP goal. Mention a simple way to collect data for IEP progress monitoring. For push-in sessions, describe how the activity fits the ongoing classroom lesson and how the teacher can support it.

Feeding and swallowing (when relevant)
- Responsive, child-led feeding only — no forced bites, holding, or hiding food. Diet and liquid textures follow the medical team and any instrumental assessment; do not recommend texture changes on your own. Include signs of distress or aspiration risk that mean stop.

Carryover
- The home/classroom program is short (5–10 minutes or embedded in routines), written in plain language for a caregiver or teacher, and matched to the child's age.
`.trim();

function buildPedsPrompt(article: PedsArticle, p: PedsSessionParams): string {
  const minutes = parseInt(p.sessionLength) || 30;
  const targetSteps = minutes <= 20 ? 3 : minutes <= 30 ? 4 : minutes <= 45 ? 5 : 6;
  const cues = p.cueTypes.length ? p.cueTypes.join('; ') : 'clinician did not specify — choose developmentally appropriate cues';
  const materials = p.materials.length ? p.materials.join(', ') : 'none specified';

  return `You are generating a clinical session plan for a pediatric speech-language pathologist.

${PEDIATRIC_PRINCIPLES}

---

TREATMENT PROTOCOL:
Title: ${article.title}
Authors: ${article.authors} (${article.year})
Evidence level: ${article.evidenceLevel}
Areas: ${article.areas.join(', ')}

Protocol description:
${article.clinicalApplication}

Research findings:
${article.researchFindings.map((f, i) => `${i + 1}. ${f}`).join('\n')}

CHILD & SESSION PARAMETERS:
- Age range: ${p.ageRange}
- Session length: ${p.sessionLength} (generate exactly ${targetSteps} steps that sum to this duration)
- Severity: ${p.severity}
- Setting: ${p.setting}
- Service delivery: ${p.serviceDelivery}
- Clinical context: ${p.diagnosisContext}
- Activity style: ${p.activityStyle}
- Cueing approach: ${p.cueingApproach}
- Cue types to use: ${cues}
- Goal target(s): ${p.functionalGoal}
- Materials available: ${materials}

INSTRUCTIONS:
1. Stay faithful to the protocol — only use techniques described in the evidence above, adapted to this age and setting.
2. If the goal does not perfectly match the protocol, adapt the goal to fit the protocol's scope rather than inventing techniques.
3. Step minutes must add up to exactly ${minutes}.
4. Use ONLY the listed materials.
5. Every step names its activity (what the child actually does), the target opportunity count, and the cues to use.
6. The final step is a functional carryover activity tied to the goal (play routine, classroom task or real conversation).

CRITICAL: Your entire response must be ONLY the JSON object below — no other text, no markdown, no code fences.

{
  "sessionTitle": "3-6 word title describing this specific session",
  "totalDuration": "${p.sessionLength}",
  "protocolFidelityNote": "One sentence: which protocol, how adapted for this age/setting",
  "steps": [
    {
      "number": 1,
      "title": "Step title",
      "duration": "X min",
      "instructions": "Clinician-facing instructions: the activity, target opportunities, cues and how they fade.",
      "whyNote": "One sentence evidence rationale"
    }
  ],
  "cueingHierarchy": "The selected cue types ordered as a hierarchy for this child, and when to fade",
  "homeProgram": "Home and/or classroom carryover in 1-2 plain-language sentences for a caregiver or teacher",
  "clinicianNotes": "Notes specific to ${p.ageRange}, ${p.setting} (${p.serviceDelivery}), ${p.severity} severity, including how to take data"
}`;
}

export async function generatePedsSessionPlan(
  article: PedsArticle,
  params: PedsSessionParams
): Promise<GeneratedPlan> {
  const prompt = buildPedsPrompt(article, params);
  let lastError: Error | null = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const raw = await callClaude(prompt);
      const plan = normalizePlan(JSON.parse(extractJson(raw)), params);
      if (plan.steps.length === 0) throw new Error('EMPTY_STEPS');
      return plan;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error('UNKNOWN');
      if (lastError.message.startsWith('API_ERROR')) break;
    }
  }
  throw lastError ?? new Error('PARSE_ERROR');
}
