import { getSkillById, type RoleRequiredSkill } from "../catalog";
import { clamp, roundTo } from "./scoring";
import type { GapAnalysis, GapSeverity, SkillGap } from "./types";

/** Weighted-deficit thresholds for the four severity bands. */
export const GAP_SEVERITY_THRESHOLDS = {
  critical: 12,
  high: 6,
  medium: 2,
} as const;

/** Map a weighted deficit onto a severity label. */
export function severityFromWeightedGap(weightedGap: number): GapSeverity {
  if (weightedGap >= GAP_SEVERITY_THRESHOLDS.critical) return "critical";
  if (weightedGap >= GAP_SEVERITY_THRESHOLDS.high) return "high";
  if (weightedGap >= GAP_SEVERITY_THRESHOLDS.medium) return "medium";
  return "low";
}

/** Hours to close one gap, scaled by the D-07 comprehension pacing multiplier. */
export function estimatedHoursForGap(
  deficitPoints: number,
  hoursPerPoint: number,
  pacingMultiplier: number,
): number {
  return roundTo(
    Math.max(0, deficitPoints) *
      Math.max(0, hoursPerPoint) *
      clamp(pacingMultiplier, 0.75, 1.25),
  );
}

export interface GapInput {
  skillScores: Record<string, number>;
  requiredSkills: RoleRequiredSkill[];
  pacingMultiplier: number;
}

/** Rank all remaining role gaps by weighted deficit, largest first. */
export function analyzeGaps(input: GapInput): GapAnalysis {
  const gaps: SkillGap[] = [];
  for (const required of input.requiredSkills) {
    const current = clamp(input.skillScores[required.skillId] ?? 0, 0, 100);
    const target = clamp(required.targetScore, 0, 100);
    const deficitPoints = roundTo(Math.max(0, target - current));
    if (deficitPoints <= 0) continue;
    const weight = Math.max(0, required.weight);
    const weightedGap = roundTo(weight * deficitPoints);
    gaps.push({
      skillId: required.skillId,
      current,
      target,
      weight,
      deficitPoints,
      weightedGap,
      severity: severityFromWeightedGap(weightedGap),
      estimatedHours: estimatedHoursForGap(
        deficitPoints,
        getSkillById(required.skillId)?.hoursPerPoint ?? 4,
        input.pacingMultiplier,
      ),
    });
  }
  gaps.sort(
    (a, b) => b.weightedGap - a.weightedGap || a.skillId.localeCompare(b.skillId),
  );
  const counts: Record<GapSeverity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };
  for (const gap of gaps) counts[gap.severity] += 1;
  return {
    gaps,
    totalHours: roundTo(gaps.reduce((sum, gap) => sum + gap.estimatedHours, 0)),
    counts,
  };
}
