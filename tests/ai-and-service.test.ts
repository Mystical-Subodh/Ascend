import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { AI_SCHEMAS, FALLBACKS } from "../src/lib/ai";
import { getQuestionBank, getRoles } from "../src/lib/catalog";
import { FINANCIAL_DISCLAIMER } from "../src/lib/engine";
import type * as ProfileService from "../src/lib/profileService";

const dbFileName = "test-vitest.db";
const dbPath = path.resolve(process.cwd(), "prisma", dbFileName);
process.env.DATABASE_URL = `file:${dbPath}`;

let prisma: PrismaClient;
let service: typeof ProfileService;

function onboardingInput(overrides: Partial<ProfileService.OnboardingInput> = {}): ProfileService.OnboardingInput {
  return {
    name: "Test Learner",
    email: `learner-${Date.now()}-${Math.random().toString(36).slice(2)}@example.test`,
    educationLevel: "undergraduate",
    degree: "B.Tech CSE",
    yearOfStudy: 2,
    careerGoal: "Build verified AI engineering skills",
    interests: ["AI/ML", "Python"],
    preferredTrackId: "track-internship-to-ppo",
    weeklyHours: 10,
    targetWeeks: 12,
    learningStyle: "structured",
    financialBand: "Low",
    riskTolerance: "medium",
    locationPref: "India / Remote",
    remotePref: true,
    motivationIntensity: "Standard",
    selfRatings: {
      python: 60,
      "machine-learning": 55,
      "llm-rag-agents": 50,
      "git-collaboration": 45,
    },
    assessmentScores: { python: 70, "machine-learning": 60 },
    certificates: [
      {
        title: "Cloud Foundations",
        issuer: "AWS",
        yearEarned: 2025,
        skills: ["cloud-fundamentals"],
        verificationStatus: "verified",
      },
    ],
    pastCourses: [
      {
        title: "Grade 8 Drawing & Art",
        category: "Arts",
        stageLabel: "School",
        yearTaken: 2018,
        notes: "Strong visual ability",
      },
    ],
    ...overrides,
  };
}

async function deleteNonDemoProfiles(): Promise<void> {
  const profiles = await prisma.userProfile.findMany({
    where: { isDemoPersona: false },
    select: { id: true },
  });
  for (const profile of profiles) {
    await service.deleteUserProfile(profile.id, prisma);
  }
}

beforeAll(async () => {
  if (fs.existsSync(dbPath)) fs.rmSync(dbPath);
  execFileSync(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["prisma", "db", "push", "--skip-generate", "--accept-data-loss"],
    {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: `file:./${dbFileName}` },
      stdio: "pipe",
      shell: process.platform === "win32",
    },
  );
  const { PrismaClient } = await import("@prisma/client");
  prisma = new PrismaClient({ datasourceUrl: `file:${dbPath}` });
  service = await import("../src/lib/profileService");
});

beforeEach(async () => {
  await deleteNonDemoProfiles();
});

afterAll(async () => {
  if (prisma) await prisma.$disconnect();
  if (fs.existsSync(dbPath)) fs.rmSync(dbPath, { force: true });
});

describe("AI fallback Zod validation", () => {
  it("returns schema-valid, catalog-grounded fallback output for every operation", () => {
    const inputs = {
      diagnosticQuestions: { targetRoleId: "ai-ml-engineer", count: 6 },
      careerInsight: {
        targetRoleId: "ai-ml-engineer",
        interests: ["AI/ML"],
        skillScores: { python: 60 },
      },
      gapCommentary: {
        targetRoleId: "ai-ml-engineer",
        gaps: [
          {
            skillId: "python",
            current: 40,
            target: 80,
            severity: "high" as const,
            weightedGap: 12,
            estimatedHours: 30,
          },
        ],
      },
      roadmapEnrichment: {
        targetRoleId: "ai-ml-engineer",
        plan: { targetRoleId: "ai-ml-engineer", assumption: "At 10 h/week this takes 12 weeks." },
      },
      simulatorNarrative: {
        targetRoleId: "ai-ml-engineer",
        financialBand: "Low",
        disclaimer: FINANCIAL_DISCLAIMER,
      },
      interviewPrep: { roleId: "ai-ml-engineer", count: 4 },
      mentorReply: { message: "Help me plan", targetRoleId: "ai-ml-engineer" },
    } as const;
    for (const operation of Object.keys(AI_SCHEMAS) as Array<keyof typeof AI_SCHEMAS>) {
      const fallback = FALLBACKS[operation];
      const output = fallback(inputs[operation] as never);
      expect(() => AI_SCHEMAS[operation].parse(output)).not.toThrow();
    }
  });

  it("rejects ungrounded IDs and missing financial disclaimers", () => {
    const diagnostics = AI_SCHEMAS.diagnosticQuestions.safeParse({
      aiMode: "live",
      summary: "A sufficiently long simulated diagnostic summary for validation.",
      questions: [
        {
          questionId: "not-a-real-question",
          focusSkillId: "python",
          difficulty: "easy",
          question: "A valid question text",
          rationale: "A sufficiently long rationale for this validation case.",
        },
      ],
    });
    expect(diagnostics.success).toBe(false);
    const narrative = AI_SCHEMAS.simulatorNarrative.safeParse({
      aiMode: "live",
      headline: "Projection headline",
      narrative: "A sufficiently long narrative for this validation case with enough detail.",
      tradeOff: "A sufficiently long trade-off note for this validation case.",
      nextAction: "A clear next action for this validation case.",
      financialBand: "Low",
      disclaimer: null,
    });
    expect(narrative.success).toBe(false);
  });
});

describe("profile hydration and demo auto-seed", () => {
  it("seeds demo personas once and hydrates the complete dashboard", async () => {
    await service.ensureDemoData(prisma);
    expect(await service.ensureDemoData(prisma)).toBe(false);
    const personas = await service.listDemoProfiles(prisma);
    expect(personas).toHaveLength(3);
    const hydrated = await service.getHydratedProfile({ personaKey: "rohan-ece", client: prisma });
    expect(hydrated).not.toBeNull();
    if (!hydrated) return;
    expect(hydrated.radar.targetRole?.axes.length).toBeGreaterThanOrEqual(5);
    expect(hydrated.radar.targetRole?.axes.length).toBeLessThanOrEqual(8);
    expect(hydrated.radar.holistic.axes).toHaveLength(6);
    expect(hydrated.career.matches).toHaveLength(getRoles().length);
    expect(hydrated.career.interestSplit.primaryWeight).toBe(0.7);
    expect(hydrated.career.weightsValid).toBe(true);
    expect(hydrated.skillGaps.gaps.length).toBeGreaterThan(0);
    expect(hydrated.timeline.some((event) => event.kind === "past")).toBe(true);
    expect(hydrated.timeline.some((event) => event.kind === "inferred")).toBe(true);
    expect(hydrated.timeline.some((event) => event.kind === "future")).toBe(true);
    expect(hydrated.quests).toHaveLength(4);
    expect(hydrated.opportunities.jobs.length).toBeGreaterThan(0);
    expect(hydrated.opportunities.hackathons.length).toBeGreaterThan(0);
    expect(hydrated.opportunities.projects.length).toBeGreaterThan(0);
    expect(hydrated.progress.level).toBeGreaterThan(1);
    expect(hydrated.progress.rank).toBeTruthy();

    const levels = new Map<string, number>();
    for (const persona of personas) {
      const profile = await service.getHydratedProfile({ personaKey: persona.personaKey!, client: prisma });
      levels.set(persona.personaKey!, profile?.progress.level ?? 0);
    }
    expect(new Set(levels.values()).size).toBe(3);
    expect(levels.get("aarav-ai")).toBeLessThan(levels.get("meera-design")!);
    expect(levels.get("meera-design")).toBeLessThan(levels.get("rohan-ece")!);
  });
});

describe("onboarding flow", () => {
  it("creates skills, latent courses, certificates, matches, and an initial roadmap", async () => {
    const hydrated = await service.createProfileFromOnboarding(onboardingInput(), prisma);
    expect(hydrated.profile.name).toBe("Test Learner");
    expect(hydrated.skillScores.length).toBeGreaterThanOrEqual(4);
    expect(hydrated.evidence.certificates).toHaveLength(1);
    expect(hydrated.evidence.pastCourses).toHaveLength(1);
    expect(hydrated.latentSignals.map((signal) => signal.axis)).toContain("visual-reasoning");
    expect(hydrated.career.matches).toHaveLength(getRoles().length);
    expect(hydrated.roadmap?.items).toHaveLength(4);
    expect(hydrated.roadmap?.feasibilityNote.length).toBeGreaterThan(0);
    expect(hydrated.progress.xp).toBeGreaterThan(0);

    const discovery = await service.createProfileFromOnboarding(
      onboardingInput({
        name: "Undecided Learner",
        email: `undecided-${Date.now()}@example.test`,
        interests: ["Not sure"],
      }),
      prisma,
    );
    expect(discovery.career.discovery?.mode).toBe("not-sure");
    expect(discovery.career.discovery?.tracks).toHaveLength(3);
    // A target role may be auto-suggested for routing, but discovery state remains explicit.
    expect(discovery.career.primaryRoleId).toBeTruthy();
    expect(discovery.radar.targetRole).not.toBeNull();
  });
});

describe("assessment submit", () => {
  it("clamps response time, computes comprehension, updates calibration, and replans", async () => {
    const profile = await service.createProfileFromOnboarding(onboardingInput(), prisma);
    const started = await service.startAssessment(
      {
        userId: profile.profile.id,
        domain: "python_ai",
        count: 6,
        targetRoleId: profile.career.primaryRoleId,
      },
      prisma,
    );
    expect(started.questions).toHaveLength(6);
    expect(started.questions.every((question) => question.options.length === 4)).toBe(true);
    expect(started.questions.every((question) => !("correctIndex" in question))).toBe(true);
    const bank = new Map(getQuestionBank().map((question) => [question.id, question]));
    const result = await service.submitAssessment(
      {
        userId: profile.profile.id,
        answers: started.questions.map((question) => ({
          questionId: question.questionId,
          selectedIndex: bank.get(question.questionId)!.correctIndex,
          timeSec: 40,
        })),
      },
      prisma,
    );
    expect(result.comprehension.comprehensionRate).toBe(1);
    expect(result.comprehension.avgEffectiveTimeSec).toBe(40);
    expect(result.hydrated.profile.comprehensionRate).toBe(1);
    expect(result.hydrated.roadmap?.items).toHaveLength(4);
    expect(result.hydrated.progress.xpEvents.some((event) => event.eventType === "assessment")).toBe(true);
    const pythonSkill = await prisma.userSkill.findUniqueOrThrow({
      where: { userId_skillId: { userId: profile.profile.id, skillId: "python" } },
    });
    expect(pythonSkill.assessmentScore).toBe(100);
    expect(pythonSkill.calibrationGap).toBeCloseTo(pythonSkill.selfRating - 100, 1);
  });
});

describe("quest completion XP caps", () => {
  it("caps daily quest XP, ignores replayed completions, and caps large quest rewards", async () => {
    const profile = await service.createProfileFromOnboarding(onboardingInput(), prisma);
    const roadmap = await prisma.roadmap.findFirstOrThrow({
      where: { userId: profile.profile.id },
    });
    const dailyItems: string[] = [];
    for (let index = 0; index < 4; index += 1) {
      const item = await prisma.roadmapItem.create({
        data: {
          roadmapId: roadmap.id,
          kind: "Daily",
          phaseNumber: 1,
          weekStart: 1,
          weekEnd: 2,
          title: `Daily cap test ${index}`,
          description: "Cap verification",
          questType: "test",
          skillIdsJson: JSON.stringify(["python"]),
          resourceIdsJson: JSON.stringify([]),
          xpReward: 100,
        },
      });
      dailyItems.push(item.id);
    }
    const initialXp = (await prisma.userProfile.findUniqueOrThrow({ where: { id: profile.profile.id } })).xp;
    const awards: number[] = [];
    for (const itemId of dailyItems) {
      awards.push((await service.completeRoadmapQuest(profile.profile.id, itemId, prisma))!.awardedXp);
    }
    expect(awards).toEqual([100, 100, 100, 0]);
    const afterCap = (await prisma.userProfile.findUniqueOrThrow({ where: { id: profile.profile.id } })).xp;
    const replay = await service.completeRoadmapQuest(profile.profile.id, dailyItems[0], prisma);
    expect(replay?.alreadyCompleted).toBe(true);
    expect(replay?.awardedXp).toBe(0);
    expect((await prisma.userProfile.findUniqueOrThrow({ where: { id: profile.profile.id } })).xp).toBe(afterCap);

    const largeItem = await prisma.roadmapItem.create({
      data: {
        roadmapId: roadmap.id,
        kind: "Main",
        phaseNumber: 2,
        weekStart: 3,
        weekEnd: 4,
        title: "Large reward cap test",
        description: "Cap verification",
        questType: "test",
        skillIdsJson: JSON.stringify(["python"]),
        resourceIdsJson: JSON.stringify([]),
        xpReward: 900,
      },
    });
    const large = await service.completeRoadmapQuest(profile.profile.id, largeItem.id, prisma);
    expect(large?.awardedXp).toBe(service.QUEST_XP_CAP);
    const finalProfile = await prisma.userProfile.findUniqueOrThrow({ where: { id: profile.profile.id } });
    expect(finalProfile.xp).toBeGreaterThan(initialXp);
    const levelUp = await prisma.xpEvent.findMany({
      where: { userId: profile.profile.id, eventType: "level-up" },
    });
    expect(levelUp.length).toBeGreaterThan(0);
  });
});
