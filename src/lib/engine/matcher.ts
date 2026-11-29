import { getOpportunities, getSkillById } from "../catalog";
import type {
  ArchetypeClass,
  DiscoveryInput,
  DiscoveryResult,
  DiscoveredTrack,
  InterestSplit,
  InterestSplitInput,
  RoleMatch,
  RoleMatchInput,
} from "./types";
import { clamp, roundTo } from "./scoring";

const clamp01 = (value: number): number => clamp(value, 0, 1);

/** D-04: direction below this gate cannot claim full readiness. */
export const ALIGNMENT_GATE = 0.6;
/** D-04: below this magnitude the UI must say "aligned, but unproven". */
export const MAGNITUDE_THRESHOLD = 0.6;
export const ROLE_SCORE_WEIGHTS = {
  interest: 0.35,
  skillReadiness: 0.25,
  aspiration: 0.15,
  marketDemand: 0.1,
  feasibility: 0.1,
  personalityFit: 0.05,
} as const;
export const INTEREST_SPLIT_DEFAULT = { primary: 0.7, secondary: 0.3 } as const;
export const FREELANCE_MODIFIER = 0.1;

/** Unit-length cosine orientation; zero vectors have no direction. */
export function cosineSimilarity(a: number[], b: number[]): number {
  const length = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let index = 0; index < length; index += 1) {
    dot += a[index] * b[index];
    normA += a[index] * a[index];
    normB += b[index] * b[index];
  }
  if (normA === 0 || normB === 0) return 0;
  return clamp01(dot / (Math.sqrt(normA) * Math.sqrt(normB)));
}

/** D-04: scale-invariant direction only, never a readiness percentage. */
export function directionalAlignment(input: RoleMatchInput): number {
  const profile = input.requiredSkills.map(
    (required) => input.skillScores[required.skillId] ?? 0,
  );
  const requirements = input.requiredSkills.map((required) => required.targetScore);
  return roundTo(cosineSimilarity(profile, requirements), 4);
}

/** D-04: scale-sensitive proof of work, capped per axis at one. */
export function magnitudeReadiness(input: RoleMatchInput): number {
  let numerator = 0;
  let denominator = 0;
  for (const required of input.requiredSkills) {
    const weight = Math.max(0, required.weight);
    const target = Math.max(1, required.targetScore);
    const score = Math.max(0, input.skillScores[required.skillId] ?? 0);
    numerator += weight * Math.min(score / target, 1);
    denominator += weight;
  }
  return denominator === 0 ? 0 : roundTo(clamp01(numerator / denominator), 4);
}

/** Readiness follows magnitude, is gated by direction, and is capped if unproven. */
export function gatedReadiness(direction: number, magnitude: number): number {
  const gate = Math.min(1, clamp01(direction) / ALIGNMENT_GATE);
  const readiness = clamp01(magnitude) * gate;
  return roundTo(
    magnitude < MAGNITUDE_THRESHOLD ? Math.min(readiness, 0.5) : readiness,
    4,
  );
}

/** Map coarse market-demand labels onto a comparable 0-1 signal. */
export function marketDemandScore(label: string): number {
  const value = label.trim().toLowerCase();
  if (value === "very high") return 1;
  if (value === "high") return 0.85;
  if (value === "medium-high") return 0.7;
  if (value === "growing") return 0.6;
  if (value === "medium") return 0.5;
  return 0.4;
}

/** Interest overlap with role name, archetype and competency domains. */
export function interestAffinity(interests: string[], input: RoleMatchInput): number {
  if (interests.length === 0) return 0;
  const skillText = input.requiredSkills
    .map((required) => {
      const skill = getSkillById(required.skillId);
      return skill ? `${skill.name} ${skill.domain} ${skill.category}` : required.skillId;
    })
    .join(" ");
  const haystack = `${input.roleName} ${input.archetype} ${skillText}`.toLowerCase();
  const matches = interests.filter((interest) =>
    interest
      .toLowerCase()
      .split(/[^a-z0-9/]+/i)
      .filter((token) => token.length >= 3)
      .some((token) => haystack.includes(token)),
  ).length;
  return roundTo(matches / interests.length, 4);
}

/** D-04 + weighted role score from the frozen D-09 component weights. */
export function scoreRole(input: RoleMatchInput): RoleMatch {
  const direction = directionalAlignment(input);
  const magnitude = magnitudeReadiness(input);
  const readiness = gatedReadiness(direction, magnitude);
  const weightedScore = roundTo(
    ROLE_SCORE_WEIGHTS.interest * interestAffinity(input.interests, input) +
      ROLE_SCORE_WEIGHTS.skillReadiness * readiness +
      ROLE_SCORE_WEIGHTS.aspiration * clamp01(input.aspiration) +
      ROLE_SCORE_WEIGHTS.marketDemand * marketDemandScore(input.marketDemand) +
      ROLE_SCORE_WEIGHTS.feasibility * clamp01(input.feasibility) +
      ROLE_SCORE_WEIGHTS.personalityFit * clamp01(input.personalityFit),
    4,
  );
  return {
    roleId: input.roleId,
    roleName: input.roleName,
    archetype: input.archetype,
    archetypeClass: classifyArchetype(input.archetype),
    direction,
    magnitude,
    readiness,
    readinessLabel:
      magnitude < MAGNITUDE_THRESHOLD ? "aligned, but unproven" : "proven",
    weightedScore,
  };
}

/** Stable archetype family used for labels and discovery explanations. */
export function classifyArchetype(archetype: string): ArchetypeClass {
  const value = archetype.toLowerCase();
  if (/reliability|operations|platform|devops/.test(value)) return "Operator";
  if (/builder|engineer|developer|maker/.test(value)) return "Builder";
  if (/analyst|insight|data/.test(value)) return "Analyst";
  if (/designer|interface|human-centered/.test(value)) return "Designer";
  if (/strategist|product manager|planner/.test(value)) return "Strategist";
  return "Specialist";
}

/** Rank role matches deterministically by weighted score, then role id. */
export function rankRoles(matches: RoleMatch[]): RoleMatch[] {
  return [...matches].sort(
    (a, b) => b.weightedScore - a.weightedScore || a.roleId.localeCompare(b.roleId),
  );
}

/** True only for explicit uncertainty; low clarity alone never invents a role. */
export function shouldUseDiscovery(input: DiscoveryInput): boolean {
  return (
    input.interests.some((interest) =>
      /^not sure|unsure|undecided|exploring$/i.test(interest.trim()),
    ) || input.goalClarity.toLowerCase() === "low"
  );
}

/** D-09: no target role is guessed; return the three best-fit career tracks. */
export function discoveryMode(input: DiscoveryInput): DiscoveryResult {
  const haystack = input.interests.join(" ").toLowerCase();
  const baseByType: Record<string, number> = {
    employment: 0.35,
    "higher-studies": 0.2,
    independent: 0.15,
  };
  const tracks: DiscoveredTrack[] = getOpportunities().careerTracks.map((track) => {
    const overlap = track.fitSignals.filter((signal) =>
      signal
        .toLowerCase()
        .split(/[^a-z0-9]+/i)
        .filter((token) => token.length >= 3)
        .some((token) => haystack.includes(token)),
    ).length / track.fitSignals.length;
    return {
      trackId: track.id,
      name: track.name,
      type: track.type,
      fitScore: roundTo(
        clamp01(overlap * 0.5 + (baseByType[track.type] ?? 0.1) + 0.05),
        4,
      ),
    };
  });
  tracks.sort(
    (a, b) => b.fitScore - a.fitScore || a.trackId.localeCompare(b.trackId),
  );
  return {
    mode: "not-sure",
    targetRoleId: null,
    tracks: tracks.slice(0, 3),
  };
}

/** D-09: primary 70 / secondary 30, with an opt-in 10 point freelance modifier. */
export function splitInterests(input: InterestSplitInput): InterestSplit {
  const custom =
    input.primaryWeight !== undefined || input.secondaryWeight !== undefined;
  let primary = custom ? clamp(input.primaryWeight ?? 0.7, 0, 1) : 0.7;
  let secondary = custom ? clamp(input.secondaryWeight ?? 0.3, 0, 1) : 0.3;
  const sum = primary + secondary || 1;
  primary /= sum;
  secondary /= sum;
  let freelanceModifier = 0;
  if (input.freelanceOptIn) {
    freelanceModifier = FREELANCE_MODIFIER;
    if (custom) {
      primary *= 1 - freelanceModifier;
      secondary *= 1 - freelanceModifier;
    } else {
      primary = 0.7;
      secondary = 0.2;
    }
  }
  return {
    primary: input.primary,
    secondary: input.secondary ?? null,
    primaryWeight: roundTo(primary, 4),
    secondaryWeight: roundTo(secondary, 4),
    freelanceModifier: roundTo(freelanceModifier, 4),
    totalWeight: roundTo(primary + secondary + freelanceModifier, 4),
  };
}

/** Weights are editable but must always total 100%. */
export function validateInterestWeights(split: InterestSplit): boolean {
  return Math.abs(split.totalWeight - 1) < 0.0001;
}
