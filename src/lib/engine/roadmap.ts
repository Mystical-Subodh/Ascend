import {
  getProjects,
  getResourcesBySkillId,
  getRoleById,
  type Project,
  type RoleRequiredSkill,
} from "../catalog";
import { analyzeGaps } from "./gaps";
import { roundTo } from "./scoring";
import type { RoadmapInput, RoadmapPlan, RoadmapQuest, TimelineEvent } from "./types";

/** D-10: hard ceiling; the planner never silently compresses beyond it. */
export const MAX_WEEKLY_HOURS = 35;
/** D-10: a budget below this fraction of needed hours is flagged. */
export const MIN_BUDGET_COVERAGE = 0.7;
export const PHASE_QUEST_KINDS = ["Weekly", "Daily", "Main", "MiniProject"] as const;
const PHASE_XP = [40, 30, 120, 180] as const;

function projectForPhase(targetRoleId: string, phase: number): Project | undefined {
  const levels = ["beginner", "beginner", "intermediate", "advanced"] as const;
  const candidates = getProjects().filter(
    (project) =>
      project.roleIds.includes(targetRoleId) && project.level === levels[phase],
  );
  return candidates[0] ?? getProjects().find((p) => p.roleIds.includes(targetRoleId));
}

function phaseWindow(phase: number, weeks: number): { start: number; end: number } {
  const start = Math.floor((phase * weeks) / 4) + 1;
  const end = Math.max(start, Math.floor(((phase + 1) * weeks) / 4));
  return { start, end };
}

/**
 * D-08 + D-10: one Past-to-Future timeline and four phased quest types, with
 * capacity checks, a 35 h/week guard and an explicit scheduling assumption.
 */
export function generateRoadmap(input: RoadmapInput): RoadmapPlan {
  const role = getRoleById(input.targetRoleId);
  if (!role) throw new Error(`Unsupported roleId: ${input.targetRoleId}`);
  const requiredSkills: RoleRequiredSkill[] = role.requiredSkills;
  const multiplier = input.pacingMultiplier;
  const gaps = analyzeGaps({
    skillScores: input.skillScores,
    requiredSkills,
    pacingMultiplier: multiplier,
  });
  const weeklyHours = Math.max(0, input.weeklyHours);
  const requestedWeeks = Math.max(1, Math.trunc(input.targetWeeks) || 1);
  const estimatedHoursNeeded = gaps.totalHours;
  const availableHoursTotal = roundTo(weeklyHours * requestedWeeks);
  const requiredHoursPerWeek = roundTo(estimatedHoursNeeded / requestedWeeks);
  const alerts: string[] = [];

  let effectiveWeeks = requestedWeeks;
  let feasibilityStatus: RoadmapPlan["feasibilityStatus"] = "feasible";
  if (weeklyHours > MAX_WEEKLY_HOURS) {
    feasibilityStatus = "infeasible";
    alerts.push(
      `Weekly budget ${weeklyHours} h exceeds the ${MAX_WEEKLY_HOURS} h/week burnout guard; reduce it before following this plan.`,
    );
  }
  if (requiredHoursPerWeek > MAX_WEEKLY_HOURS) {
    feasibilityStatus = "infeasible";
    effectiveWeeks = Math.max(1, Math.ceil(estimatedHoursNeeded / MAX_WEEKLY_HOURS));
    alerts.push(
      `At ${weeklyHours} h/week the work needs more than ${MAX_WEEKLY_HOURS} h/week; plan extended to ${effectiveWeeks} weeks to stay under the guard.`,
    );
  } else if (availableHoursTotal < MIN_BUDGET_COVERAGE * estimatedHoursNeeded) {
    feasibilityStatus = "stretched";
    alerts.push(
      `Budget covers only ${roundTo(availableHoursTotal / Math.max(1, estimatedHoursNeeded), 2)} of the estimated hours; add time or extend weeks.`,
    );
  }

  const assumption = `At ${weeklyHours} h/week this takes ${Math.max(1, Math.ceil(estimatedHoursNeeded / Math.max(1, weeklyHours)))} weeks (target ${requestedWeeks} weeks).`;
  const items: RoadmapQuest[] = PHASE_QUEST_KINDS.map((kind, phase) => {
    const window = phaseWindow(phase, effectiveWeeks);
    const phaseGaps = gaps.gaps.filter((_, index) => index % 4 === phase);
    const skillIds = (phaseGaps.length
      ? phaseGaps
      : [gaps.gaps[phase], { skillId: requiredSkills[phase % requiredSkills.length]?.skillId }]
    )
      .map((gap) => gap?.skillId)
      .filter((id): id is string => Boolean(id));
    const resourceIds = skillIds.flatMap((skillId) =>
      getResourcesBySkillId(skillId).slice(0, 1).map((resource) => resource.id),
    );
    const project = projectForPhase(input.targetRoleId, phase);
    const descriptions = [
      `Establish the fundamentals needed for ${role.name}.`,
      `Practice short daily drills for ${skillIds.join(", ") || "core skills"}.`,
      `Work through the highest-weighted gaps for ${role.name}.`,
      `Ship a portfolio artifact that proves ${role.name} readiness.`,
    ];
    return {
      kind,
      phaseNumber: phase + 1,
      weekStart: window.start,
      weekEnd: window.end,
      title: `${kind} ${phase + 1}: ${role.name}`,
      description: descriptions[phase],
      questType: "curated-catalog",
      skillIds,
      resourceIds,
      projectId: project?.id ?? null,
      xpReward: phase === 3 ? (project?.xpReward ?? PHASE_XP[phase]) : PHASE_XP[phase],
    };
  });

  const futureEvents: TimelineEvent[] = items.map((item) => ({
    kind: "future",
    label: item.title,
    detail: item.description,
    skillIds: item.skillIds,
  }));
  const timeline = [
    ...(input.historicalEvents ?? []),
    ...(input.inferredEvents ?? []),
    ...futureEvents,
  ];
  const feasibilityNote = alerts.join(" ") || "Plan fits the stated weekly budget.";

  return {
    targetRoleId: input.targetRoleId,
    secondaryRoleId: input.secondaryRoleId ?? null,
    hobbyTrack: input.hobbyTrack ?? null,
    freelanceTrack: input.freelanceTrack ?? null,
    pacingMultiplier: multiplier,
    estimatedHoursNeeded,
    availableHoursTotal,
    requiredHoursPerWeek,
    requestedWeeks,
    effectiveWeeks,
    feasibilityStatus,
    feasibilityNote,
    alerts,
    assumption,
    summaryAi: `Roadmap for ${role.name}: ${gaps.gaps.length} skill gaps, ${estimatedHoursNeeded} estimated hours across four phases. ${assumption}`,
    timeline,
    items,
  };
}

/** Rebuild the remaining plan after skill scores change, preserving history. */
export function replanRemaining(
  plan: RoadmapPlan,
  updatedSkillScores: Record<string, number>,
  options?: { targetWeeks?: number; weeklyHours?: number },
): RoadmapPlan {
  return generateRoadmap({
    targetRoleId: plan.targetRoleId,
    secondaryRoleId: plan.secondaryRoleId,
    hobbyTrack: plan.hobbyTrack,
    freelanceTrack: plan.freelanceTrack,
    skillScores: updatedSkillScores,
    pacingMultiplier: plan.pacingMultiplier,
    weeklyHours: options?.weeklyHours ?? plan.availableHoursTotal / Math.max(1, plan.requestedWeeks),
    targetWeeks: options?.targetWeeks ?? plan.effectiveWeeks,
    historicalEvents: plan.timeline.filter((event) => event.kind === "past"),
    inferredEvents: plan.timeline.filter((event) => event.kind === "inferred"),
  });
}
