import { getOpportunities } from "../catalog";
import { clamp, roundTo } from "./scoring";
import { MAX_WEEKLY_HOURS, MIN_BUDGET_COVERAGE } from "./roadmap";
import type { SimulationInput, SimulationResult, TrackSwitch } from "./types";

/** D-12: every cost-bearing output carries this exact caveat. */
export const FINANCIAL_DISCLAIMER =
  "Not financial advice. Costs are indicative bands; verify current pricing with the provider.";

const TRACK_IDS: Record<Exclude<TrackSwitch, "no-switch">, string> = {
  job: "track-job-now-upskill",
  "mtech-ms": "track-gate-mtech-funded",
  freelance: "track-freelance-indie-studio",
};

const TRACK_READINESS_BONUS: Record<TrackSwitch, number> = {
  "no-switch": 0,
  job: 0.03,
  "mtech-ms": 0.05,
  freelance: 0.02,
};

/** Coarse, opt-in financial band; never an exact price. */
export function coarseFinancialBand(trackId: string): string {
  if (trackId === "track-ms-abroad-scholarship") return "High";
  if (trackId === "track-job-now-upskill" || trackId === "track-gate-mtech-funded") {
    return "Low";
  }
  if (trackId === "track-freelance-indie-studio") return "Medium";
  return "Medium";
}

/**
 * Deterministic What-If projection for extra hours, a changed deadline, or a
 * career-track switch, with opt-in coarse financial bands only.
 */
export function simulate(input: SimulationInput): SimulationResult {
  const baseline = input.baseline;
  const plusHours = Math.max(0, input.plusHours ?? 0);
  const hoursPerWeek = roundTo(Math.max(0, baseline.weeklyHours + plusHours));
  const weeks = Math.max(1, Math.trunc(input.targetWeeks ?? baseline.targetWeeks) || 1);
  const needed = Math.max(0, baseline.estimatedHoursNeeded);
  const requiredHoursPerWeek = roundTo(needed / weeks);
  const availableHoursTotal = hoursPerWeek * weeks;
  const coverage = availableHoursTotal / Math.max(1, needed);

  let effectiveWeeks = weeks;
  const alerts: string[] = [];
  if (hoursPerWeek > MAX_WEEKLY_HOURS) {
    alerts.push(
      `${hoursPerWeek} h/week breaches the ${MAX_WEEKLY_HOURS} h/week burnout guard.`,
    );
  }
  if (coverage < MIN_BUDGET_COVERAGE) {
    alerts.push(
      `Capacity covers only ${roundTo(coverage, 2)} of the work needed for this target.`,
    );
  }
  if (requiredHoursPerWeek > MAX_WEEKLY_HOURS) {
    effectiveWeeks = Math.max(1, Math.ceil(needed / MAX_WEEKLY_HOURS));
    alerts.push(`Deadline extended to ${effectiveWeeks} weeks to respect the guard.`);
  } else if (coverage < 1 && hoursPerWeek > 0) {
    effectiveWeeks = Math.max(weeks, Math.ceil(needed / hoursPerWeek));
  }

  const trackSwitch = input.trackSwitch ?? "no-switch";
  const trackId = trackSwitch === "no-switch" ? null : TRACK_IDS[trackSwitch];
  const track =
    trackId === null
      ? undefined
      : getOpportunities().careerTracks.find((candidate) => candidate.id === trackId);

  const readiness = roundTo(
    clamp(
      clamp(baseline.readiness, 0, 1) * clamp(Math.min(coverage, 1), 0, 1) +
        Math.min(0.1, plusHours * 0.005) +
        TRACK_READINESS_BONUS[trackSwitch],
      0,
      1,
    ),
    4,
  );
  const xpDelta = Math.round(plusHours * effectiveWeeks * 2 + (track ? 50 : 0));
  const financialBandOptIn = input.financialBandOptIn === true && track !== undefined;

  return {
    targetRoleId: baseline.targetRoleId,
    hoursPerWeek,
    effectiveWeeks,
    requiredHoursPerWeek,
    readiness,
    readinessDelta: roundTo(readiness - clamp(baseline.readiness, 0, 1), 4),
    projectedXp: baseline.placementXp + xpDelta,
    xpDelta,
    trackSwitch,
    trackName: track?.name ?? null,
    financialBand: financialBandOptIn ? coarseFinancialBand(track.id) : null,
    financialNote: financialBandOptIn ? track.financialConsideration : null,
    disclaimer: financialBandOptIn ? FINANCIAL_DISCLAIMER : null,
    alerts,
  };
}
