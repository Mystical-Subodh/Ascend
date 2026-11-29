import { describe, expect, it } from "vitest";

import { getOpportunities, getPersonas, getRoleById, getSkillById } from "../src/lib/catalog";
import {
  ALIGNMENT_GATE,
  CERTIFICATE_EVIDENCE_CAP,
  DAILY_MICRO_TASK_CAP,
  FINANCIAL_DISCLAIMER,
  SELF_RATING_CAP,
  analyzeGaps,
  answerSpeedBonus,
  applyDailyMicroTaskCap,
  certificateEvidencePoints,
  classifyArchetype,
  coarseFinancialBand,
  computeComprehension,
  directionalAlignment,
  discoveryMode,
  estimatedHoursForGap,
  evaluateBadges,
  filterNewXpEvents,
  gatedReadiness,
  generateRoadmap,
  interestAffinity,
  holisticRadar,
  improvementSignal,
  initialPlacement,
  latentAffinitySignals,
  levelFromXp,
  magnitudeReadiness,
  marketDemandScore,
  pacingMultiplier,
  rankFromLevel,
  replanRemaining,
  resolveCredibilityTier,
  scoreRole,
  scoreSkill,
  severityFromWeightedGap,
  shouldUseDiscovery,
  simulate,
  splitInterests,
  targetRoleRadar,
  totalXpFromEvents,
  validateInterestWeights,
  xpThreshold,
  cosineSimilarity,
  type RoleMatchInput,
} from "../src/lib/engine";

const fullstack = getRoleById("fullstack-developer")!;
const aiMl = getRoleById("ai-ml-engineer")!;

function roleInput(overrides: Partial<RoleMatchInput> = {}): RoleMatchInput {
  return {
    roleId: fullstack.id,
    roleName: fullstack.name,
    archetype: fullstack.archetype,
    marketDemand: fullstack.marketDemand,
    interests: ["Full-stack development", "AI applications"],
    skillScores: Object.fromEntries(
      fullstack.requiredSkills.map((skill) => [skill.skillId, skill.targetScore]),
    ),
    requiredSkills: fullstack.requiredSkills,
    aspiration: 0.9,
    feasibility: 0.75,
    personalityFit: 0.6,
    ...overrides,
  };
}

describe("D-05 skill scoring", () => {
  it("caps unverified self-rating at 40", () => {
    const score = scoreSkill({
      skillId: "python",
      selfRating: 95,
      assessmentScore: null,
    });
    expect(score.effectiveSelfRating).toBe(SELF_RATING_CAP);
    expect(score.compositeScore).toBe(28);
    expect(score.calibrationWarning).toBe(false);
  });

  it("flags calibration gaps above 30 and drops self weight to 0.10", () => {
    const flagged = scoreSkill({
      skillId: "python",
      selfRating: 90,
      assessmentScore: 50,
    });
    expect(flagged.calibrationGap).toBe(40);
    expect(flagged.calibrationWarning).toBe(true);
    expect(flagged.selfWeight).toBe(0.1);

    const boundary = scoreSkill({
      skillId: "python",
      selfRating: 80,
      assessmentScore: 50,
    });
    expect(boundary.calibrationWarning).toBe(false);
    expect(boundary.selfWeight).toBe(0.35);
  });

  it("applies recency decay to verified assessment evidence", () => {
    const recent = scoreSkill({
      skillId: "python",
      selfRating: 70,
      assessmentScore: 80,
      yearsSinceAssessment: 0,
    });
    const old = scoreSkill({
      skillId: "python",
      selfRating: 70,
      assessmentScore: 80,
      yearsSinceAssessment: 10,
    });
    expect(recent.recencyScore).toBe(1);
    expect(old.recencyScore).toBeLessThan(recent.recencyScore);
    expect(old.compositeScore).toBeLessThan(recent.compositeScore);
  });
});

describe("D-06 certificates", () => {
  const cert = (title: string, issuer: string, verificationStatus?: string) => ({
    title,
    issuer,
    yearEarned: 2025,
    verificationStatus,
  });

  it("resolves the three credibility tiers", () => {
    expect(resolveCredibilityTier(cert("Cloud", "AWS"))).toBe(1);
    expect(resolveCredibilityTier(cert("UX", "Coursera"))).toBe(0.7);
    expect(resolveCredibilityTier(cert("Workshop", "Local Club"))).toBe(0.3);
    expect(resolveCredibilityTier(cert("Cloud", "AWS", "self-declared"))).toBe(0.3);
  });

  it("uses logarithmic returns with diminishing increments and a 30-point cap", () => {
    const points = Array.from({ length: 30 }, (_, index) =>
      certificateEvidencePoints(
        Array.from({ length: index + 1 }, (_, n) => cert(`Cert ${n}`, "AWS")),
      ),
    );
    expect(points[0]).toBe(8);
    expect(points[1]).toBe(13);
    const raw = Array.from({ length: 30 }, (_, index) => 12 * Math.log1p(index + 1));
    for (let index = 1; index < raw.length; index += 1) {
      expect(raw[index] - raw[index - 1]).toBeLessThanOrEqual(
        raw[index - 1] - (raw[index - 2] ?? 0),
      );
    }
    for (let index = 1; index < points.length; index += 1) {
      expect(points[index]).toBeGreaterThanOrEqual(points[index - 1]);
    }
    expect(points[points.length - 1]).toBe(CERTIFICATE_EVIDENCE_CAP);
    expect(points.at(-1)).toBe(points.at(-2));
  });

  it("deduplicates and excludes expired certificates", () => {
    expect(
      certificateEvidencePoints([
        cert("Same", "AWS"),
        cert("Same", "AWS"),
      ]),
    ).toBe(8);
    expect(
      certificateEvidencePoints([{ ...cert("Old", "AWS"), expiryYear: 2020 }]),
    ).toBe(0);
  });
});

describe("D-07 comprehension and pacing", () => {
  it("clamps times to 3-120 seconds and only rewards correct speed", () => {
    expect(answerSpeedBonus({ correct: true, timeSec: 1 })).toBe(10);
    expect(answerSpeedBonus({ correct: true, timeSec: 999 })).toBe(0);
    expect(answerSpeedBonus({ correct: false, timeSec: 1 })).toBe(0);

    const result = computeComprehension([
      { correct: true, timeSec: 1 },
      { correct: false, timeSec: 999 },
    ]);
    expect(result.avgEffectiveTimeSec).toBe(61.5);
    expect(result.pacingMultiplier).toBe(1);
    expect(result.speedBonus).toBeGreaterThan(0);
  });

  it("never gives a speed-guessing exploit bonus", () => {
    const fastGuess = computeComprehension([
      { correct: true, timeSec: 20 },
      { correct: false, timeSec: 20 },
    ]);
    const slowGuess = computeComprehension([
      { correct: true, timeSec: 20 },
      { correct: false, timeSec: 30 },
    ]);
    expect(fastGuess.speedBonus).toBe(slowGuess.speedBonus);
    expect(fastGuess.comprehensionSignal).toBe(slowGuess.comprehensionSignal);
    expect(fastGuess.comprehensionRate).toBe(0.5);
  });

  it("uses the 0.75 / 1.0 / 1.25 pacing multipliers", () => {
    expect(pacingMultiplier(44)).toBe(0.75);
    expect(pacingMultiplier(45)).toBe(1);
    expect(pacingMultiplier(75)).toBe(1);
    expect(pacingMultiplier(76)).toBe(1.25);
  });

  it("uses a neutral 50 baseline on the first attempt", () => {
    expect(improvementSignal(null, 0.3)).toBe(50);
    expect(improvementSignal(0.5, 0.6)).toBe(60);
    expect(computeComprehension([]).firstAttemptBaseline).toBe(50);
  });
});

describe("D-11 placement and XP", () => {
  it("starts beginners at level 1 and experienced learners above it", () => {
    const beginner = initialPlacement({});
    const expert = initialPlacement({
      assessmentScores: [85, 80],
      certificatePoints: 30,
      completedProjects: 2,
      completedCourses: 2,
    });
    expect(beginner).toMatchObject({ placementXp: 0, level: 1, rank: "E" });
    expect(expert.placementXp).toBe(710);
    expect(expert.level).toBeGreaterThan(1);
    expect(["E", "D", "C", "B", "A", "S"]).toContain(expert.rank);
  });

  it("uses the cumulative threshold round(100 * (n-1)^1.6)", () => {
    expect(xpThreshold(1)).toBe(0);
    expect(xpThreshold(2)).toBe(100);
    expect(xpThreshold(3)).toBe(Math.round(100 * Math.pow(2, 1.6)));
    expect(xpThreshold(4)).toBe(Math.round(100 * Math.pow(3, 1.6)));
    expect(levelFromXp(99)).toBe(1);
    expect(levelFromXp(100)).toBe(2);
    expect(levelFromXp(xpThreshold(8))).toBe(8);
    expect(levelFromXp(xpThreshold(8) + 1)).toBeGreaterThanOrEqual(8);
  });

  it("maps ranks E through S to level bands", () => {
    expect(rankFromLevel(1)).toBe("E");
    expect(rankFromLevel(5)).toBe("D");
    expect(rankFromLevel(10)).toBe("C");
    expect(rankFromLevel(16)).toBe("B");
    expect(rankFromLevel(25)).toBe("A");
    expect(rankFromLevel(35)).toBe("S");
  });

  it("filters duplicate and replayed XP events idempotently", () => {
    const fresh = filterNewXpEvents(["seen"], [
      { eventKey: "seen", eventType: "quiz", baseXp: 50 },
      { eventKey: "new", eventType: "quiz", baseXp: 50 },
      { eventKey: "new", eventType: "quiz", baseXp: 50 },
    ]);
    expect(fresh.map((event) => event.eventKey)).toEqual(["new"]);
  });

  it("caps micro-task XP at 300 per day and resets daily", () => {
    const capped = applyDailyMicroTaskCap(
      [1, 2, 3, 4].map((index) => ({
        eventKey: `micro-${index}`,
        eventType: "micro-task",
        baseXp: 100,
        day: "2026-01-07",
      })),
    );
    expect(capped.map((event) => event.finalXp)).toEqual([
      100, 100, 100, 0,
    ]);
    expect(capped[3].droppedXp).toBe(100);
    expect(
      totalXpFromEvents([
        ...[1, 2, 3, 4].map((index) => ({
          eventKey: `a-${index}`,
          eventType: "micro-task",
          baseXp: 100,
          day: "2026-01-07",
        })),
        { eventKey: "b", eventType: "micro-task", baseXp: 100, day: "2026-01-08" },
        { eventKey: "assessment", eventType: "assessment", baseXp: 500, day: "2026-01-07" },
      ]),
    ).toBe(DAILY_MICRO_TASK_CAP + 100 + 500);
  });

  it("evaluates deterministic badges", () => {
    const unlocked = evaluateBadges({
      level: 25,
      streakDays: 10,
      comprehensionRate: 0.85,
      certificateCount: 2,
      completedProjects: 1,
      rolesEvaluated: 3,
      holisticScore: 75,
    });
    expect(unlocked.map((badge) => badge.badgeKey)).toEqual([
      "first-steps",
      "evidence-collector",
      "quiz-scholar",
      "consistent-7",
      "project-shipper",
      "role-explorer",
      "all-rounder",
      "rank-a",
    ]);
    expect(
      evaluateBadges({
        level: 1,
        streakDays: 0,
        comprehensionRate: 0,
        certificateCount: 0,
        completedProjects: 0,
        rolesEvaluated: 0,
        holisticScore: 0,
      }),
    ).toEqual([]);
  });
});

describe("D-03 dual-mode radar", () => {
  it("builds 5-8 dynamic target-role axes", () => {
    const radar = targetRoleRadar({}, aiMl);
    expect(radar.mode).toBe("target-role");
    expect(radar.axes.length).toBeGreaterThanOrEqual(5);
    expect(radar.axes.length).toBeLessThanOrEqual(8);
    expect(radar.axes[0].target).toBeGreaterThan(0);
  });

  it("builds exactly six fixed holistic axes", () => {
    const radar = holisticRadar({ streakDays: 7, comprehensionSignal: 70 });
    expect(radar.mode).toBe("holistic-career-readiness");
    expect(radar.axes.map((axis) => axis.id)).toEqual([
      "fundamentals",
      "applied-practice",
      "evidence-portfolio",
      "comprehension",
      "consistency",
      "career-readiness",
    ]);
    expect(radar.axes.find((axis) => axis.id === "consistency")?.student).toBe(70);
  });
});

describe("D-04 matcher", () => {
  it("keeps cosine orientation scale-invariant and separate from readiness", () => {
    expect(cosineSimilarity([2, 4, 6], [1, 2, 3])).toBeCloseTo(1, 6);
    const small = roleInput({
      skillScores: Object.fromEntries(
        fullstack.requiredSkills.map((skill) => [skill.skillId, skill.targetScore / 50]),
      ),
    });
    const large = roleInput();
    expect(directionalAlignment(small)).toBeCloseTo(directionalAlignment(large), 4);
    expect(magnitudeReadiness(small)).toBeLessThan(magnitudeReadiness(large));
    expect(magnitudeReadiness(large)).toBeCloseTo(1, 4);
  });

  it("gates readiness by direction so alignment alone is never full readiness", () => {
    expect(gatedReadiness(0.1, 1)).toBeLessThan(1);
    expect(gatedReadiness(ALIGNMENT_GATE, 1)).toBe(1);
    expect(gatedReadiness(1, 0.1)).toBeLessThan(0.6);
  });

  it("applies the exact weighted role score", () => {
    const input = roleInput();
    const match = scoreRole(input);
    const interest = interestAffinity(input.interests, input);
    const expected =
      0.35 * interest +
      0.25 * match.readiness +
      0.15 * input.aspiration +
      0.1 * marketDemandScore(input.marketDemand) +
      0.1 * input.feasibility +
      0.05 * input.personalityFit;
    expect(match.weightedScore).toBeCloseTo(expected, 4);
    expect(match.readinessLabel).toBe("proven");
  });

  it("classifies archetypes and coarse market demand", () => {
    expect(classifyArchetype("Applied AI Builder")).toBe("Builder");
    expect(classifyArchetype("Insight & Model Specialist")).toBe("Analyst");
    expect(classifyArchetype("Human-Centered Designer")).toBe("Designer");
    expect(classifyArchetype("Technical Product Strategist")).toBe("Strategist");
    expect(classifyArchetype("Reliability & Platform Engineer")).toBe("Operator");
    expect(classifyArchetype("Unknown")).toBe("Specialist");
    expect(marketDemandScore("Very High")).toBe(1);
    expect(marketDemandScore("Medium-High")).toBe(0.7);
  });

  it("returns exactly three discovery tracks without guessing a role", () => {
    expect(
      shouldUseDiscovery({ goalClarity: "low", interests: ["AI/ML"] }),
    ).toBe(true);
    const discovery = discoveryMode({
      goalClarity: "low",
      interests: ["AI/ML", "Python"],
    });
    expect(discovery.mode).toBe("not-sure");
    expect(discovery.targetRoleId).toBeNull();
    expect(discovery.tracks).toHaveLength(3);
    expect(new Set(discovery.tracks.map((track) => track.trackId)).size).toBe(3);
    expect(
      discovery.tracks.every((track) =>
        getOpportunities().careerTracks.some((candidate) => candidate.id === track.trackId),
      ),
    ).toBe(true);
  });

  it("splits interests 70/30 with an opt-in freelance modifier", () => {
    const base = splitInterests({
      primary: "UI/UX Design",
      secondary: "Product thinking",
    });
    expect(base).toMatchObject({ primaryWeight: 0.7, secondaryWeight: 0.3, freelanceModifier: 0 });
    expect(validateInterestWeights(base)).toBe(true);

    const freelance = splitInterests({
      primary: "UI/UX Design",
      secondary: "Product thinking",
      freelanceOptIn: true,
    });
    expect(freelance).toMatchObject({
      primaryWeight: 0.7,
      secondaryWeight: 0.2,
      freelanceModifier: 0.1,
      totalWeight: 1,
    });
  });
});

describe("gaps and pacing", () => {
  it("ranks weighted gaps and estimates hours with pacing multipliers", () => {
    const analysis = analyzeGaps({
      skillScores: {
        "javascript-typescript": 50,
        "react-nextjs": 40,
        "nodejs-apis": 20,
      },
      requiredSkills: fullstack.requiredSkills,
      pacingMultiplier: 1,
    });
    expect(analysis.gaps.length).toBeGreaterThan(0);
    for (let index = 1; index < analysis.gaps.length; index += 1) {
      expect(analysis.gaps[index - 1].weightedGap).toBeGreaterThanOrEqual(
        analysis.gaps[index].weightedGap,
      );
    }
    expect(analysis.totalHours).toBeGreaterThan(0);
    expect(estimatedHoursForGap(20, 4, 0.75)).toBe(60);
    expect(estimatedHoursForGap(20, 4, 1)).toBe(80);
    expect(estimatedHoursForGap(20, 4, 1.25)).toBe(100);
  });

  it("maps weighted deficits onto four severity bands", () => {
    expect(severityFromWeightedGap(12)).toBe("critical");
    expect(severityFromWeightedGap(6)).toBe("high");
    expect(severityFromWeightedGap(2)).toBe("medium");
    expect(severityFromWeightedGap(1)).toBe("low");
  });

  it("maps unrelated courses to recency-decayed latent signals", () => {
    const signals = latentAffinitySignals([
      { title: "Grade 8 Drawing", yearTaken: 2018 },
      { title: "C Programming", yearTaken: 2020 },
      { title: "Typing Practice", yearTaken: 2024 },
    ]);
    expect(signals.map((signal) => signal.targetAxis)).toEqual([
      "visual-reasoning",
      "structured-thinking",
      "fluency-throughput",
    ]);
    expect(signals.every((signal) => signal.verified === false)).toBe(true);
    expect(signals.every((signal) => signal.note === "inferred, not verified")).toBe(true);
    expect(signals[0].score).toBeLessThan(signals[2].score);
  });
});

describe("D-10 roadmap", () => {
  const basePlan = () =>
    generateRoadmap({
      targetRoleId: "uiux-designer",
      skillScores: Object.fromEntries(
        getRoleById("uiux-designer")!.requiredSkills.map((skill) => [
          skill.skillId,
          skill.targetScore,
        ]),
      ),
      pacingMultiplier: 1,
      weeklyHours: 10,
      targetWeeks: 8,
    });

  it("emits four phased quest types grounded in catalog IDs", () => {
    const plan = basePlan();
    expect(plan.items.map((item) => item.kind)).toEqual([
      "Weekly",
      "Daily",
      "Main",
      "MiniProject",
    ]);
    expect(plan.items.every((item) => item.weekStart >= 1 && item.weekEnd <= plan.effectiveWeeks)).toBe(true);
    expect(plan.timeline.some((event) => event.kind === "future")).toBe(true);
    expect(plan.assumption).toContain("h/week");
  });

  it("warns when the budget covers under 70 percent of needed hours", () => {
    const scores = Object.fromEntries(
      getRoleById("uiux-designer")!.requiredSkills.map((skill) => [
        skill.skillId,
        skill.targetScore,
      ]),
    );
    scores["figma-prototyping"] = 85;
    const plan = generateRoadmap({
      targetRoleId: "uiux-designer",
      skillScores: scores,
      pacingMultiplier: 1,
      weeklyHours: 1,
      targetWeeks: 9,
    });
    expect(plan.feasibilityStatus).toBe("stretched");
    expect(plan.alerts.join(" ")).toContain("covers only");
  });

  it("warns for unrealistic timelines and weekly hours above 35", () => {
    const unrealistic = generateRoadmap({
      targetRoleId: "fullstack-developer",
      skillScores: {},
      pacingMultiplier: 1,
      weeklyHours: 2,
      targetWeeks: 4,
    });
    expect(unrealistic.feasibilityStatus).toBe("infeasible");
    expect(unrealistic.alerts.join(" ")).toContain("35 h/week");
    expect(unrealistic.alerts.join(" ")).toContain("plan extended");

    const burnedOut = generateRoadmap({
      targetRoleId: "uiux-designer",
      skillScores: {},
      pacingMultiplier: 1,
      weeklyHours: 40,
      targetWeeks: 10,
    });
    expect(burnedOut.alerts.join(" ")).toContain("burnout guard");
  });

  it("replans remaining work after skills improve", () => {
    const initial = generateRoadmap({
      targetRoleId: "fullstack-developer",
      skillScores: {},
      pacingMultiplier: 1,
      weeklyHours: 12,
      targetWeeks: 10,
    });
    const improved = Object.fromEntries(
      fullstack.requiredSkills.map((skill) => [skill.skillId, skill.targetScore]),
    );
    const replanned = replanRemaining(initial, improved);
    expect(replanned.estimatedHoursNeeded).toBeLessThan(initial.estimatedHoursNeeded);
    expect(replanned.items).toHaveLength(4);
  });
});

describe("D-12 simulator", () => {
  const baseline = () => ({
    targetRoleId: fullstack.id,
    readiness: 0.6,
    estimatedHoursNeeded: 80,
    weeklyHours: 10,
    targetWeeks: 8,
    placementXp: 500,
  });

  it("projects extra hours and changed deadlines deterministically", () => {
    const baselinePlan = baseline();
    const withHours = simulate({ baseline: baselinePlan, plusHours: 5 });
    expect(withHours.hoursPerWeek).toBe(15);
    expect(withHours.readiness).toBeGreaterThan(baselinePlan.readiness);
    expect(withHours.xpDelta).toBeGreaterThan(0);
    expect(simulate({ baseline: baselinePlan, plusHours: 5 })).toEqual(withHours);

    const shortDeadline = simulate({ baseline: baselinePlan, targetWeeks: 4 });
    expect(shortDeadline.alerts.join(" ")).toContain("Capacity covers only");
    expect(shortDeadline.effectiveWeeks).toBeGreaterThan(4);
  });

  it("supports Job, MTech/MS and Freelance switches with opt-in bands", () => {
    const job = simulate({
      baseline: baseline(),
      trackSwitch: "job",
      financialBandOptIn: true,
    });
    expect(job.trackName).toBe("Job Now + Upskill");
    expect(job.financialBand).toBe("Low");
    expect(job.financialNote).toBeTruthy();
    expect(job.disclaimer).toBe(FINANCIAL_DISCLAIMER);

    const mtech = simulate({
      baseline: baseline(),
      trackSwitch: "mtech-ms",
      financialBandOptIn: true,
    });
    expect(mtech.financialBand).toBe(coarseFinancialBand("track-gate-mtech-funded"));

    const freelance = simulate({
      baseline: baseline(),
      trackSwitch: "freelance",
      financialBandOptIn: true,
    });
    expect(freelance.trackName).toBe("Freelance / Indie Studio");
    expect(freelance.financialBand).toBe("Medium");

    const optedOut = simulate({ baseline: baseline(), trackSwitch: "job" });
    expect(optedOut.financialBand).toBeNull();
    expect(optedOut.disclaimer).toBeNull();
  });
});

describe("all three demo personas", () => {
  for (const persona of getPersonas()) {
    it(`produces a complete engine result for ${persona.name}`, () => {
      const role = getRoleById(persona.suggestedRoleIds[0]);
      expect(role).toBeDefined();
      expect(persona.topSkillIds.every((id) => getSkillById(id) !== undefined)).toBe(true);

      const skillScores = Object.fromEntries(
        persona.topSkillIds.map((skillId, index) => [
          skillId,
          scoreSkill({
            skillId,
            selfRating: 45 + index * 10,
            assessmentScore: 40 + index * 5,
            certPoints: index === 0 ? 8 : 0,
          }).compositeScore,
        ]),
      );
      const gaps = analyzeGaps({
        skillScores,
        requiredSkills: role!.requiredSkills,
        pacingMultiplier: 1,
      });
      expect(gaps.totalHours).toBeGreaterThan(0);

      const plan = generateRoadmap({
        targetRoleId: role!.id,
        skillScores,
        pacingMultiplier: 1,
        weeklyHours: 10,
        targetWeeks: 12,
        hobbyTrack: persona.interests[1],
        freelanceTrack: persona.id === "meera-design" ? "track-freelance-indie-studio" : null,
      });
      expect(plan.items).toHaveLength(4);
      expect(plan.summaryAi).toContain(role!.name);
      expect(plan.feasibilityNote.length).toBeGreaterThan(0);
      expect(targetRoleRadar(skillScores, role!).axes.length).toBeGreaterThanOrEqual(5);
      expect(holisticRadar({}).axes).toHaveLength(6);

      const split = splitInterests({
        primary: persona.interests[0],
        secondary: persona.interests[1],
        freelanceOptIn: persona.id === "meera-design",
      });
      expect(validateInterestWeights(split)).toBe(true);

      const placement = initialPlacement({
        assessmentScores: [80, 70],
        certificatePoints: 8,
        completedProjects: 1,
        completedCourses: 2,
      });
      expect(placement.level).toBeGreaterThan(1);

      const projection = simulate({
        baseline: {
          targetRoleId: role!.id,
          readiness: 0.5,
          estimatedHoursNeeded: gaps.totalHours,
          weeklyHours: 10,
          targetWeeks: 12,
          placementXp: placement.placementXp,
        },
        plusHours: 2,
      });
      expect(projection.targetRoleId).toBe(role!.id);
      expect(projection.alerts).toBeInstanceOf(Array);

      const discovery = discoveryMode({
        goalClarity: persona.goalClarity,
        interests: persona.interests,
      });
      expect(discovery.tracks).toHaveLength(3);
      expect(
        persona.recommendedTrackIds.every((trackId) =>
          getOpportunities().careerTracks.some((track) => track.id === trackId),
        ),
      ).toBe(true);
    });
  }
});
