import {
  getOpportunities,
  getPersonaById,
  getProjectById,
  getProjects,
  getQuestionBank,
  getResourceById,
  getResourcesBySkillId,
  getRoleById,
  getRoles,
  getSkillById,
  getSkills,
  type Project,
  type Question,
  type Role,
} from "../catalog";
import { FINANCIAL_DISCLAIMER } from "../engine/simulator";
import type { GapSeverity } from "../engine/types";
import {
  FinancialBandSchema,
  GapSeveritySchema,
  type CareerInsight,
  type CareerInsightInput,
  type DiagnosticQuestionsInput,
  type DiagnosticQuestionSet,
  type GapCommentary,
  type GapCommentaryInput,
  type InterviewPrepInput,
  type InterviewPrepSet,
  type MentorReply,
  type MentorReplyInput,
  type RoadmapEnrichment,
  type RoadmapEnrichmentInput,
  type SimulatorNarrative,
  type SimulatorNarrativeInput,
} from "./schemas";

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function hash(value: string): number {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function seedOf(value: unknown): string {
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value ?? {});
  } catch {
    return String(value);
  }
}

function unique<T>(items: T[]): T[] {
  return Array.from(new Set(items));
}

function ranked<T extends { id: string }>(items: T[], seed: string): T[] {
  return [...items].sort(
    (left, right) =>
      hash(`${seed}:${left.id}`) - hash(`${seed}:${right.id}`) ||
      left.id.localeCompare(right.id),
  );
}

function validSkillIds(scores?: Record<string, number>): string[] {
  return Object.entries(scores ?? {})
    .filter(
      (entry): entry is [string, number] =>
        typeof entry[1] === "number" && Number.isFinite(entry[1]),
    )
    .filter(([id]) => Boolean(getSkillById(id)))
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .map(([id]) => id);
}

function resolveRole(
  preferredId: string | null | undefined,
  interests: string[] | undefined,
  seed: string,
): Role {
  const preferred = preferredId ? getRoleById(preferredId) : undefined;
  if (preferred) return preferred;
  const terms = (interests ?? []).map((interest) => interest.trim().toLowerCase()).filter(Boolean);
  const scored = getRoles()
    .map((role) => {
      const haystack = `${role.name} ${role.archetype} ${role.summary} ${role.marketDemand}`.toLowerCase();
      const matchScore = terms.reduce(
        (sum, term) => sum + (haystack.includes(term) ? 3 : 0),
        0,
      );
      return { role, score: matchScore + (hash(`${seed}:${role.id}`) % 5) };
    })
    .sort(
      (left, right) =>
        right.score - left.score || left.role.id.localeCompare(right.role.id),
    );
  return scored[0]?.role ?? getRoles()[0];
}

function skillName(id: string): string {
  return getSkillById(id)?.name ?? id;
}

function resourcesFor(skillIds: string[], count: number, seed: string): string[] {
  const candidates = unique(skillIds.flatMap((id) => getResourcesBySkillId(id)));
  const pool = candidates.length ? candidates : getResourcesBySkillId(getSkills()[0].id);
  return ranked(pool, seed).slice(0, count).map((resource) => resource.id);
}

function projectFor(roleId: string, skillIds: string[], seed: string): string | null {
  const roleProjects = getProjects().filter((project) => project.roleIds.includes(roleId));
  const skillProjects = getProjects().filter((project) =>
    project.skillIds.some((id) => skillIds.includes(id)),
  );
  const pool = roleProjects.length
    ? roleProjects
    : skillProjects.length
      ? skillProjects
      : getProjects();
  return ranked<Project>(pool, seed)[0]?.id ?? null;
}

function questionsFor(skillIds: string[], count: number, seed: string): Question[] {
  const bank = getQuestionBank();
  const candidates = skillIds.flatMap((id) => bank.filter((question) => question.skillId === id));
  const pool = candidates.length ? candidates : bank;
  return ranked(pool, seed).slice(0, count);
}

function severityForDeficit(current: number, target: number): GapSeverity {
  const deficit = Math.max(0, target - current);
  if (deficit >= 30) return "critical";
  if (deficit >= 18) return "high";
  if (deficit >= 8) return "medium";
  return "low";
}

function safeSeverity(value: string | undefined): GapSeverity | null {
  const parsed = GapSeveritySchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function safeFinancialBand(value: string | null | undefined) {
  const parsed = FinancialBandSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function fallbackDiagnosticQuestions(
  input: DiagnosticQuestionsInput,
): DiagnosticQuestionSet {
  const seed = seedOf(input);
  const role = resolveRole(input.targetRoleId, input.interests, seed);
  const scores = validSkillIds(input.skillScores);
  const focus = unique([...scores, ...role.requiredSkills.map((item) => item.skillId)]).slice(0, 8);
  const count = clamp(Math.trunc(input.count ?? 4) || 4, 1, 8);
  const selected = questionsFor(focus, count, seed);
  return {
    aiMode: "simulated",
    summary: `Simulated diagnostic set for ${role.name}. These questions use only catalog question IDs and focus on the skills that currently carry the most weight for this target.`,
    questions: selected.map((question) => ({
      questionId: question.id,
      focusSkillId: question.skillId,
      difficulty: question.difficulty,
      question: question.question.slice(0, 300),
      rationale: `Catalog-grounded check for ${skillName(question.skillId)} at ${question.difficulty} difficulty; it separates recall from applied understanding.`,
    })),
  };
}

export function fallbackCareerInsight(input: CareerInsightInput): CareerInsight {
  const seed = seedOf(input);
  const role = resolveRole(input.targetRoleId, input.interests, seed);
  const scores = validSkillIds(input.skillScores);
  const focus = unique([...scores, ...role.requiredSkills.map((item) => item.skillId)]).slice(0, 6);
  const related = getRoles()
    .filter(
      (candidate) =>
        candidate.id !== role.id &&
        candidate.requiredSkills.some((item) => focus.includes(item.skillId)),
    )
    .slice(0, 3)
    .map((candidate) => candidate.id);
  const persona = input.personaId ? getPersonaById(input.personaId) : undefined;
  const personaNote = persona
    ? ` The ${persona.name} pattern matches this fit because ${persona.primaryGoal.toLowerCase()} is close to the selected direction.`
    : "";
  return {
    aiMode: "simulated",
    headline: `Simulated fit read: ${role.name} is a grounded starting direction`,
    summary: `This simulated insight points toward ${role.name} because the profile emphasizes ${focus.slice(0, 3).map(skillName).join(", ") || "the role's core competencies"}. ${role.hiringRealityNote}${personaNote}`,
    recommendedRoleIds: unique([role.id, ...related]).slice(0, 4),
    focusSkillIds: focus.length ? focus : role.requiredSkills.slice(0, 3).map((item) => item.skillId),
    evidenceNote: `Directional alignment is only a signal; skill readiness still depends on verified evidence for each catalog skill. Observed strength appears in ${focus[0] ? skillName(focus[0]) : "the core skill set"}.`,
    nextAction: `Choose one focus skill above and finish a catalog resource or project for it before expanding scope. You can switch direction at any time.`,
  };
}

export function fallbackGapCommentary(input: GapCommentaryInput): GapCommentary {
  const seed = seedOf(input);
  const role = resolveRole(input.targetRoleId, [], seed);
  const scoreRecord = input.skillScores ?? {};
  const rows = (input.gaps ?? [])
    .filter((gap) => Boolean(getSkillById(gap.skillId)))
    .map((gap) => {
      const current = clamp(gap.current ?? scoreRecord[gap.skillId] ?? 0, 0, 100);
      const target = clamp(gap.target ?? 100, 0, 100);
      return {
        skillId: gap.skillId,
        current,
        target,
        weightedGap: gap.weightedGap ?? Math.max(0, target - current),
        severity: safeSeverity(gap.severity) ?? severityForDeficit(current, target),
        estimatedHours: gap.estimatedHours,
      };
    });

  const derived = rows.length
    ? rows
    : role.requiredSkills.map((required) => {
        const current = clamp(scoreRecord[required.skillId] ?? 0, 0, 100);
        const target = clamp(required.targetScore, 0, 100);
        return {
          skillId: required.skillId,
          current,
          target,
          weightedGap: required.weight * Math.max(0, target - current),
          severity: severityForDeficit(current, target),
          estimatedHours: undefined,
        };
      });

  const ordered = [...derived]
    .sort(
      (left, right) =>
        right.weightedGap - left.weightedGap || left.skillId.localeCompare(right.skillId),
    )
    .slice(0, 8);
  const commentaries = ordered.map((row) => {
    const name = skillName(row.skillId);
    const hours = row.estimatedHours ? ` Estimated effort: ${row.estimatedHours} hours.` : "";
    return {
      skillId: row.skillId,
      severity: row.severity,
      message: `${name} has a ${row.severity} evidence gap: current signal ${Math.round(row.current)} against a ${Math.round(row.target)} target. This labels the gap, not the person.${hours}`,
      action: `Complete one catalog resource for ${name}, then add a small project artifact that demonstrates the skill.`,
    };
  });

  return {
    aiMode: "simulated",
    summary: `Simulated gap review for ${role.name}: ${ordered.length} catalog skill${ordered.length === 1 ? "" : "s"} need evidence. The plan prioritizes weighted deficits and keeps each next step small and verifiable.`,
    commentaries,
  };
}

export function fallbackRoadmapEnrichment(input: RoadmapEnrichmentInput): RoadmapEnrichment {
  const seed = seedOf(input);
  const role = resolveRole(input.plan?.targetRoleId ?? input.targetRoleId, [], seed);
  const scores = validSkillIds(input.skillScores);
  const fallbackSkills = unique([...scores, ...role.requiredSkills.map((item) => item.skillId)]).slice(
    0,
    8,
  );
  const items = (input.plan?.items ?? []).slice(0, 4);
  const source: Array<{
    phaseNumber?: number;
    title?: string;
    description?: string;
    skillIds?: string[];
    resourceIds?: string[];
    projectId?: string | null;
  }> = items.length
    ? items
    : [0, 1, 2, 3].map((index) => ({ phaseNumber: index + 1 }));
  const phases = source.map((item, index) => {
    const itemSkills = (item.skillIds ?? []).filter((id) => Boolean(getSkillById(id)));
    const skillIds = unique(itemSkills.length ? itemSkills : fallbackSkills).slice(0, 4);
    const preferredResources = (item.resourceIds ?? []).filter((id) => Boolean(getResourceById(id)));
    const resourceIds = preferredResources.length
      ? preferredResources.slice(0, 3)
      : resourcesFor(skillIds, 2, `${seed}:${index}`);
    const preferredProject = item.projectId && getProjectById(item.projectId) ? item.projectId : null;
    const projectId = preferredProject ?? projectFor(role.id, skillIds, `${seed}:${index}`);
    const title = item.title?.trim() || `Phase ${index + 1}: ${role.name}`;
    const description = item.description?.trim() || `Build verified evidence for ${role.name}.`;
    return {
      phaseNumber: clamp(item.phaseNumber ?? index + 1, 1, 4),
      title: title.slice(0, 140),
      note: `${description.slice(0, 180)} Simulated enrichment uses only catalog resources${resourceIds.length ? ` (${resourceIds.join(", ")})` : ""}${projectId ? ` and project ${projectId}` : ""}.`,
      resourceIds,
      projectId,
    };
  });
  const assumption = input.plan?.assumption?.trim();
  const alerts = input.plan?.alerts ?? [];
  const alertNote = alerts.length ? ` Planning alerts: ${alerts.join(" ")}` : "";
  return {
    aiMode: "simulated",
    summary: `Simulated roadmap enrichment for ${role.name} across ${phases.length} phase${phases.length === 1 ? "" : "s"}. ${assumption ? assumption.slice(0, 180) : "The sequence follows the deterministic capacity plan."}${alertNote}`.slice(
      0,
      700,
    ),
    phases,
  };
}

export function fallbackSimulatorNarrative(
  input: SimulatorNarrativeInput,
): SimulatorNarrative {
  const seed = seedOf(input);
  const role = resolveRole(input.targetRoleId, [], seed);
  const readiness = clamp(input.readiness ?? 0, 0, 1);
  const delta = clamp(input.readinessDelta ?? 0, -1, 1);
  const hours = Math.max(0, input.hoursPerWeek ?? 0);
  const weeks = Math.max(1, input.effectiveWeeks ?? 1);
  const plusHours = Math.max(0, input.plusHours ?? 0);
  const alerts = (input.alerts ?? []).filter((alert) => alert.trim().length > 0);
  const band = safeFinancialBand(input.financialBand);
  const direction = delta >= 0 ? "raises" : "lowers";
  const alertText = alerts.length ? ` Planning alerts: ${alerts.join(" ")}` : "";
  const narrative = `Simulated what-if for ${role.name}: readiness is ${Math.round(readiness * 100)}% at ${hours} h/week over ${weeks} weeks. Adding ${plusHours} h/week ${direction} the projected readiness by ${Math.abs(Math.round(delta * 100))} points.${alertText}`.slice(
    0,
    700,
  );
  return {
    aiMode: "simulated",
    headline: `Simulated projection: ${Math.round(readiness * 100)}% readiness for ${role.name}`,
    narrative,
    tradeOff: `The trade-off is time and recovery, not identity. Extra hours can shorten the horizon, but the 35 h/week burnout guard stays in force and missed days remain neutral data.`.slice(
      0,
      420,
    ),
    nextAction: `Keep ${hours} h/week if it is sustainable, or reduce scope and extend the deadline; the choice is yours.`.slice(
      0,
      320,
    ),
    ...(band
      ? { financialBand: band, disclaimer: input.disclaimer?.trim() || FINANCIAL_DISCLAIMER }
      : {}),
  };
}

export function fallbackInterviewPrep(input: InterviewPrepInput): InterviewPrepSet {
  const seed = seedOf(input);
  const role = resolveRole(input.roleId ?? input.targetRoleId, [], seed);
  const requested = (input.skillIds ?? [])
    .filter((id) => Boolean(getSkillById(id)))
    .slice(0, 6);
  const focus = unique(
    requested.length ? requested : role.requiredSkills.slice(0, 6).map((item) => item.skillId),
  );
  const count = clamp(Math.trunc(input.count ?? 4) || 4, 1, 6);
  const selected = questionsFor(focus, count, `${seed}:${role.id}`);
  const level = input.experienceLevel?.trim() || "early-career";
  return {
    aiMode: "simulated",
    roleId: role.id,
    headline: `Simulated ${level} interview prep for ${role.name}`,
    questions: selected.map((question) => ({
      questionId: question.id,
      focusSkillId: question.skillId,
      question: question.question.slice(0, 320),
      whyItMatters: `${skillName(question.skillId)} appears in the ${role.name} competency map, so a clear answer here gives verifiable evidence rather than self-report.`.slice(
        0,
        320,
      ),
      answerHint: `Structure the answer around one concrete example: context, decision, result, and what you would change next time for ${skillName(question.skillId)}.`.slice(
        0,
        420,
      ),
    })),
  };
}

export function fallbackMentorReply(input: MentorReplyInput): MentorReply {
  const seed = seedOf(input);
  const role = resolveRole(input.targetRoleId, [], seed);
  const persona = input.personaId ? getPersonaById(input.personaId) : undefined;
  const gapIds = (input.gapSkillIds ?? []).filter((id) => Boolean(getSkillById(id)));
  const statedIds = (input.skillIds ?? []).filter((id) => Boolean(getSkillById(id)));
  const focus = unique([
    ...gapIds,
    ...statedIds,
    ...role.requiredSkills.slice(0, 3).map((item) => item.skillId),
  ]).slice(0, 5);
  const resourceIds = resourcesFor(focus, 2, seed);
  const projectId = projectFor(role.id, focus, seed);
  const opportunities = getOpportunities();
  const relevantJob = opportunities.jobs.find((job) =>
    job.requiredSkillIds.some((id) => focus.includes(id)),
  );
  const relevantTrack = input.financialBandOptIn
    ? opportunities.careerTracks.find((track) =>
        track.recommendedFor.some((term) =>
          `${role.name} ${role.summary}`.toLowerCase().includes(term.toLowerCase()),
        ),
      )
    : undefined;
  const suggestions: MentorReply["suggestions"] = [];
  if (resourceIds[0]) {
    suggestions.push({
      label: `Study ${skillName(focus[0] ?? role.requiredSkills[0].skillId)}`,
      detail: `Use catalog resource ${resourceIds[0]} for a short, bounded study block, then summarize one concept in your own words.`,
      resourceId: resourceIds[0],
      skillId: focus[0] ?? role.requiredSkills[0].skillId,
    });
  }
  if (projectId) {
    suggestions.push({
      label: "Ship a small proof artifact",
      detail: `Catalog project ${projectId} turns practice into evidence you can show without inventing external links or costs.`,
      projectId,
      roleId: role.id,
    });
  }
  if (relevantTrack) {
    suggestions.push({
      label: `Review ${relevantTrack.name}`,
      detail: `${relevantTrack.summary} Financial framing is an opt-in coarse band only. ${FINANCIAL_DISCLAIMER}`,
      trackId: relevantTrack.id,
    });
  } else if (relevantJob) {
    suggestions.push({
      label: `Compare with ${relevantJob.title}`,
      detail: `This sample listing is marked as a sample in the catalog; use it to identify skill language, not as live hiring advice.`,
      jobId: relevantJob.id,
    });
  } else {
    suggestions.push({
      label: `Recheck ${role.name} direction`,
      detail: `Review the role's catalog requirements and choose whether to keep this direction or try a different grounded role.`,
      roleId: role.id,
    });
  }
  const personaNote = persona ? ` Your ${persona.name} profile suggests ${persona.primaryGoal.toLowerCase()} as the current anchor. ` : " ";
  const intensity =
    input.voiceIntensity === "hardcore"
      ? "Keep the scope tight and finish the next artifact."
      : input.voiceIntensity === "gentle"
        ? "Take this one small step when you are ready."
        : "Pick the smallest useful next step.";
  return {
    aiMode: "simulated",
    message: `Simulated mentor reply:${personaNote}${intensity} The current gap is in ${focus.slice(0, 2).map(skillName).join(" and ") || "the role's core skills"}, which is a training target, not a judgment about you. Muting System voice or changing direction is always available.`.slice(
      0,
      900,
    ),
    suggestions,
    followUpQuestion: `Would you rather work on ${focus[0] ? skillName(focus[0]) : "a core skill"} first, or switch to a different catalog role?`.slice(
      0,
      260,
    ),
  };
}

export const FALLBACKS = {
  diagnosticQuestions: fallbackDiagnosticQuestions,
  careerInsight: fallbackCareerInsight,
  gapCommentary: fallbackGapCommentary,
  roadmapEnrichment: fallbackRoadmapEnrichment,
  simulatorNarrative: fallbackSimulatorNarrative,
  interviewPrep: fallbackInterviewPrep,
  mentorReply: fallbackMentorReply,
} as const;
