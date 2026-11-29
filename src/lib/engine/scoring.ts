import { getSkillById } from "../catalog";
import type { Role } from "../catalog";
import { levelFromXp, rankFromLevel } from "./xp";
import type {
  Answer,
  CertificateEvidence,
  ComprehensionResult,
  CredibilityTier,
  HolisticRadar,
  HolisticRadarInput,
  LatentSignal,
  PastCourseLike,
  PlacementEvidence,
  PlacementResult,
  SkillScore,
  SkillScoreInput,
  TargetRoleRadar,
} from "./types";

/** Fixed reference year keeps historical decay deterministic across runs. */
export const REFERENCE_YEAR = 2026;
/** D-05: unverified self-report never exceeds this signal value. */
export const SELF_RATING_CAP = 40;
/** D-05: disagreement beyond this many points raises a Calibration Gap. */
export const CALIBRATION_GAP_THRESHOLD = 30;
/** D-05: self weight after a Calibration Gap. */
export const CALIBRATED_SELF_WEIGHT = 0.1;
export const DEFAULT_SELF_WEIGHT = 0.35;
export const ASSESSMENT_WEIGHT = 0.45;
export const EVIDENCE_WEIGHT = 0.2;
export const UNVERIFIED_SELF_WEIGHT = 0.7;
export const UNVERIFIED_EVIDENCE_WEIGHT = 0.3;
/** D-06 frozen tuning constant and invariant evidence cap. */
export const K_CERT = 12;
export const CERTIFICATE_EVIDENCE_CAP = 30;
/** D-07 hard response-time clamp. */
export const MIN_TIME_SEC = 3;
export const MAX_TIME_SEC = 120;
export const FAST_PACING_SEC = 45;
export const DELIBERATE_PACING_SEC = 75;
export const RECENCY_DECAY_LAMBDA = 0.12;
export const LATENT_DECAY_LAMBDA = 0.1;
/** D-11: neutral comprehension improvement on a learner's first attempt. */
export const FIRST_ATTEMPT_IMPROVEMENT_BASELINE = 50;

/** Clamp a finite number to an inclusive range. */
export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/** Round to a fixed number of decimals for stable, comparable outputs. */
export function roundTo(value: number, decimals = 1): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

/**
 * Build one skill's composite 0-100 signal: self-report is capped at 40,
 * disagreement beyond 30 points drops its weight to 0.10, and evidence is
 * discounted by assessment recency.
 */
export function scoreSkill(input: SkillScoreInput): SkillScore {
  const selfRating = clamp(input.selfRating, 0, 100);
  const assessmentScore =
    input.assessmentScore === null || input.assessmentScore === undefined
      ? null
      : clamp(input.assessmentScore, 0, 100);
  const certPoints = clamp(input.certPoints ?? 0, 0, CERTIFICATE_EVIDENCE_CAP);
  const years = Math.max(0, input.yearsSinceAssessment ?? 0);
  const effectiveSelfRating = Math.min(selfRating, SELF_RATING_CAP);
  const calibrationGap =
    assessmentScore === null ? 0 : roundTo(selfRating - assessmentScore);
  const calibrationWarning =
    assessmentScore !== null &&
    Math.abs(selfRating - assessmentScore) > CALIBRATION_GAP_THRESHOLD;
  const selfWeight = calibrationWarning
    ? CALIBRATED_SELF_WEIGHT
    : DEFAULT_SELF_WEIGHT;
  const evidenceScore = roundTo((certPoints / CERTIFICATE_EVIDENCE_CAP) * 100);
  const recencyScore =
    assessmentScore === null
      ? 0
      : roundTo(Math.exp(-RECENCY_DECAY_LAMBDA * years), 4);

  const composite = roundTo(
    assessmentScore === null
      ? effectiveSelfRating * UNVERIFIED_SELF_WEIGHT +
          evidenceScore * UNVERIFIED_EVIDENCE_WEIGHT
      : effectiveSelfRating * selfWeight +
          assessmentScore * recencyScore * ASSESSMENT_WEIGHT +
          evidenceScore * EVIDENCE_WEIGHT,
  );

  return {
    skillId: input.skillId,
    selfRating,
    effectiveSelfRating,
    assessmentScore,
    calibrationGap,
    calibrationWarning,
    selfWeight,
    evidenceScore,
    recencyScore,
    compositeScore: clamp(composite, 0, 100),
  };
}

/** Map an issuer/verification status to the D-06 credibility tier. */
export function resolveCredibilityTier(
  certificate: Pick<CertificateEvidence, "issuer" | "verificationStatus">,
): CredibilityTier {
  const issuer = certificate.issuer.toLowerCase();
  if (
    certificate.verificationStatus?.toLowerCase() === "self-declared" ||
    /workshop|self-declar|local club/i.test(issuer)
  ) {
    return 0.3;
  }
  if (
    /aws|amazon web services|google cloud|azure|microsoft|gcp|oracle|cisco|ibm|red hat|hashicorp|kubernetes|cloud provider/i.test(
      issuer,
    )
  ) {
    return 1;
  }
  if (
    /coursera|edx|udemy|nptel|udacity|pluralsight|linkedin learning|accredited|university/i.test(
      issuer,
    )
  ) {
    return 0.7;
  }
  return 0.3;
}

/** Credibility score stored beside each seeded certificate. */
export function credibilityScore(tier: CredibilityTier): number {
  return roundTo(tier * 100);
}

/**
 * D-06: deduplicate by title+issuer, drop expired credentials, then apply
 * logarithmic returns `min(30, round(12 * ln(1 + weighted_sum)))`.
 */
export function certificateEvidencePoints(
  certificates: CertificateEvidence[],
  currentYear = REFERENCE_YEAR,
): number {
  const seen = new Set<string>();
  let weightedSum = 0;
  for (const certificate of certificates) {
    if (
      certificate.expiryYear !== undefined &&
      certificate.expiryYear < currentYear
    ) {
      continue;
    }
    const key = `${certificate.title.trim().toLowerCase()}|${certificate.issuer.trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    weightedSum +=
      certificate.tier ?? resolveCredibilityTier(certificate);
  }
  return Math.min(
    CERTIFICATE_EVIDENCE_CAP,
    Math.round(K_CERT * Math.log1p(Math.max(0, weightedSum))),
  );
}

/** Time bonus decreases monotonically with clamped time and never aids guesses. */
export function answerSpeedBonus(answer: Answer): number {
  if (!answer.correct) return 0;
  const effectiveTime = clamp(answer.timeSec, MIN_TIME_SEC, MAX_TIME_SEC);
  const weight = clamp(answer.difficultyWeight ?? 1, 0, 2);
  return roundTo(
    10 * (1 - (effectiveTime - MIN_TIME_SEC) / (MAX_TIME_SEC - MIN_TIME_SEC)) * weight,
  );
}

/** Pacing multiplier from clamped average response time. */
export function pacingMultiplier(avgEffectiveTimeSec: number): number {
  if (avgEffectiveTimeSec < FAST_PACING_SEC) return 0.75;
  if (avgEffectiveTimeSec <= DELIBERATE_PACING_SEC) return 1;
  return 1.25;
}

/**
 * D-07: weighted accuracy plus a correct-only speed bonus, clamped times,
 * and the pacing multiplier applied to the bounded comprehension signal.
 */
export function computeComprehension(answers: Answer[]): ComprehensionResult {
  if (answers.length === 0) {
    return {
      totalAnswers: 0,
      correctAnswers: 0,
      comprehensionRate: 0,
      avgEffectiveTimeSec: 0,
      pacingMultiplier: 1,
      speedBonus: 0,
      comprehensionSignal: 0,
      firstAttemptBaseline: FIRST_ATTEMPT_IMPROVEMENT_BASELINE,
    };
  }

  let totalWeight = 0;
  let correctWeight = 0;
  let timeSum = 0;
  let bonusSum = 0;
  for (const answer of answers) {
    const weight = clamp(answer.difficultyWeight ?? 1, 0, 2);
    const effectiveTime = clamp(answer.timeSec, MIN_TIME_SEC, MAX_TIME_SEC);
    timeSum += effectiveTime;
    totalWeight += weight;
    if (answer.correct) correctWeight += weight;
    bonusSum += answerSpeedBonus({ ...answer, timeSec: effectiveTime });
  }

  const comprehensionRate = totalWeight === 0 ? 0 : correctWeight / totalWeight;
  const avgEffectiveTimeSec = roundTo(timeSum / answers.length);
  const multiplier = pacingMultiplier(avgEffectiveTimeSec);
  const rawSignal = clamp(comprehensionRate * 100 + bonusSum, 0, 100);
  return {
    totalAnswers: answers.length,
    correctAnswers: answers.filter((a) => a.correct).length,
    comprehensionRate: roundTo(comprehensionRate, 4),
    avgEffectiveTimeSec,
    pacingMultiplier: multiplier,
    speedBonus: roundTo(bonusSum),
    comprehensionSignal: roundTo(clamp(rawSignal * multiplier, 0, 100)),
    firstAttemptBaseline: FIRST_ATTEMPT_IMPROVEMENT_BASELINE,
  };
}

/** First attempt is neutral 50; later attempts move around that baseline. */
export function improvementSignal(
  previousRate: number | null,
  currentRate: number,
): number {
  if (previousRate === null) return FIRST_ATTEMPT_IMPROVEMENT_BASELINE;
  return roundTo(
    clamp(FIRST_ATTEMPT_IMPROVEMENT_BASELINE + (currentRate - previousRate) * 100, 0, 100),
  );
}

/**
 * D-11: map verified evidence to starting XP, then derive level and rank so
 * experienced learners never start at Level 1.
 */
export function initialPlacement(evidence: PlacementEvidence): PlacementResult {
  const scores = (evidence.assessmentScores ?? []).map((s) => clamp(s, 0, 100));
  const average = scores.length
    ? scores.reduce((sum, value) => sum + value, 0) / scores.length
    : 0;
  const verifiedScores = (evidence.verifiedSkillScores ?? []).map((score) =>
    clamp(score, 0, 100),
  );
  const verifiedSkillBonus = verifiedScores.reduce((sum, score) => sum + score, 0);
  const breadthBonus =
    verifiedScores.length >= 6 ? 650 : verifiedScores.length >= 3 ? 300 : 0;
  const placementXp = Math.round(
    average * 4 +
      clamp(evidence.certificatePoints ?? 0, 0, CERTIFICATE_EVIDENCE_CAP) * 8 +
      Math.max(0, evidence.completedProjects ?? 0) * 50 +
      Math.max(0, evidence.completedCourses ?? 0) * 20 +
      verifiedSkillBonus +
      breadthBonus,
  );
  const level = levelFromXp(placementXp);
  return { placementXp, level, rank: rankFromLevel(level) };
}

/**
 * D-03: 5-8 dynamic Target Role axes from the role's weighted competencies,
 * padded with generic competencies when a role has fewer than five.
 */
export function targetRoleRadar(
  skillScores: Record<string, number>,
  role: Pick<Role, "id" | "name" | "requiredSkills">,
): TargetRoleRadar {
  const sorted = [...role.requiredSkills].sort((a, b) => b.weight - a.weight);
  const chosen = sorted.slice(0, 8);
  let genericIndex = 0;
  const generics = [
    "git-collaboration",
    "product-thinking",
    "system-design",
    "data-analysis",
    "cloud-fundamentals",
  ];
  while (chosen.length < 5) {
    const fallback =
      generics[genericIndex++] ?? generics[generics.length - 1] ?? "git-collaboration";
    chosen.push({ skillId: fallback, weight: 0.01, targetScore: 70 });
  }
  return {
    mode: "target-role",
    roleId: role.id,
    roleName: role.name,
    axes: chosen.map((required) => ({
      id: required.skillId,
      label: getSkillById(required.skillId)?.name ?? required.skillId,
      student: roundTo(clamp(skillScores[required.skillId] ?? 0, 0, 100)),
      target: required.targetScore,
    })),
  };
}

/** D-03: exactly six fixed Holistic Career Readiness axes. */
export function holisticRadar(input: HolisticRadarInput): HolisticRadar {
  const values: Array<[string, string, number]> = [
    ["fundamentals", "Fundamentals", input.fundamentalsScore ?? 0],
    ["applied-practice", "Applied Practice", input.appliedPracticeScore ?? 0],
    ["evidence-portfolio", "Evidence / Portfolio", input.evidenceScore ?? 0],
    ["comprehension", "Comprehension", input.comprehensionSignal ?? 0],
    ["consistency", "Consistency", (input.streakDays ?? 0) * 10],
    [
      "career-readiness",
      "Career Readiness",
      input.careerReadinessScore ?? 0,
    ],
  ];
  return {
    mode: "holistic-career-readiness",
    axes: values.map(([id, label, value]) => ({
      id,
      label,
      student: roundTo(clamp(value, 0, 100)),
      target: 80,
    })),
  };
}

/** D-08: weak affinity mappings for old, unrelated courses. */
export const LATENT_SIGNAL_MAP = [
  {
    pattern: /drawing|sketch|art|visual/i,
    label: "Spatial / visual reasoning",
    targetAxis: "visual-reasoning",
    base: 28,
  },
  {
    pattern: /\bc\b|programming in c|embedded/i,
    label: "Procedural / structured thinking",
    targetAxis: "structured-thinking",
    base: 24,
  },
  {
    pattern: /typing|keyboard|word processing/i,
    label: "Fluency / throughput",
    targetAxis: "fluency-throughput",
    base: 20,
  },
] as const;

/** D-08: infer labelled, recency-decayed signals; never verified skill proof. */
export function latentAffinitySignals(
  courses: PastCourseLike[],
  currentYear = REFERENCE_YEAR,
): LatentSignal[] {
  const signals: LatentSignal[] = [];
  for (const course of courses) {
    const haystack = `${course.title} ${course.category ?? ""} ${course.notes ?? ""}`;
    const mapping = LATENT_SIGNAL_MAP.find((entry) => entry.pattern.test(haystack));
    if (!mapping) continue;
    const yearsAgo = Math.max(0, currentYear - course.yearTaken);
    signals.push({
      source: course.title,
      label: mapping.label,
      targetAxis: mapping.targetAxis,
      score: roundTo(
        mapping.base * Math.exp(-LATENT_DECAY_LAMBDA * yearsAgo),
      ),
      verified: false,
      note: "inferred, not verified",
    });
  }
  return signals;
}
