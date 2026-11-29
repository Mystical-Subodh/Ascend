import path from "node:path";
import { PrismaClient } from "@prisma/client";

import { getPersonas, getQuestionsByDomain } from "../src/lib/catalog";
import {
  applyDailyMicroTaskCap,
  certificateEvidencePoints,
  computeComprehension,
  credibilityScore,
  discoveryMode,
  evaluateBadges,
  filterNewXpEvents,
  holisticRadar,
  initialPlacement,
  latentAffinitySignals,
  levelFromXp,
  rankFromLevel,
  REFERENCE_YEAR,
  scoreSkill,
  shouldUseDiscovery,
  simulate,
  splitInterests,
  totalXpFromEvents,
  generateRoadmap,
  type Answer,
  type CertificateEvidence,
  type XpEventInput,
} from "../src/lib/engine";

const configuredUrl = process.env.DATABASE_URL ?? "file:./dev.db";
const fileUrl = configuredUrl.startsWith("file:") ? configuredUrl.slice(5) : null;
const datasourceUrl =
  fileUrl && !path.isAbsolute(fileUrl)
    ? `file:${path.resolve(process.cwd(), "prisma", path.basename(fileUrl))}`
    : configuredUrl;
const prisma = new PrismaClient({ datasourceUrl });

interface DemoConfig {
  educationLevel: string;
  degree: string;
  yearOfStudy: number;
  careerGoal: string;
  preferredTrackId: string;
  weeklyHours: number;
  targetWeeks: number;
  learningStyle: string;
  financialBand: string;
  riskTolerance: string;
  locationPref: string;
  remotePref: boolean;
  motivationIntensity: string;
  streakDays: number;
  domain: "python_ai" | "fullstack_web" | "data_math" | "uiux_design" | "cs_systems" | "cloud_devops";
  selfRatings: Record<string, number>;
  assessmentScores: Record<string, number>;
  certificates: Array<
    CertificateEvidence & { url: string; skillsJson: string; xpAwarded: number }
  >;
  pastCourses: Array<{ title: string; category: string; stageLabel: string; yearTaken: number; notes: string }>;
  interestSecondary: string;
  freelanceOptIn: boolean;
}

const DEMOS: Record<string, DemoConfig> = {
  "aarav-ai": {
    educationLevel: "undergraduate",
    degree: "B.Tech CSE",
    yearOfStudy: 2,
    careerGoal: "Explore AI/ML foundations and choose a direction with evidence",
    preferredTrackId: "track-internship-to-ppo",
    weeklyHours: 8,
    targetWeeks: 16,
    learningStyle: "structured",
    financialBand: "Low",
    riskTolerance: "medium",
    locationPref: "India",
    remotePref: true,
    motivationIntensity: "Gentle",
    streakDays: 3,
    domain: "python_ai",
    selfRatings: {
      python: 62,
      "machine-learning": 75,
      "llm-rag-agents": 45,
      "data-structures-algorithms": 52,
      "sql-databases": 45,
      "git-collaboration": 40,
    },
    assessmentScores: { python: 66, "machine-learning": 40 },
    certificates: [
      {
        title: "Python Foundations Workshop",
        issuer: "Self-declared Workshop",
        yearEarned: 2024,
        verificationStatus: "self-declared",
        url: "",
        xpAwarded: 20,
        skillsJson: JSON.stringify(["python"]),
      },
      {
        title: "Cloud Foundations",
        issuer: "AWS",
        yearEarned: 2025,
        verificationStatus: "verified",
        url: "",
        xpAwarded: 40,
        skillsJson: JSON.stringify(["cloud-fundamentals"]),
      },
    ],
    pastCourses: [
      { title: "Grade 8 Drawing & Art", category: "Arts", stageLabel: "School", yearTaken: 2018, notes: "Strong visual ability" },
      { title: "Post-10th C Programming", category: "Programming", stageLabel: "School", yearTaken: 2020, notes: "Introductory procedural code" },
      { title: "Typing Practice", category: "Productivity", stageLabel: "School", yearTaken: 2020, notes: "Keyboard fluency" },
    ],
    interestSecondary: "Visual design",
    freelanceOptIn: false,
  },
  "meera-design": {
    educationLevel: "early-career",
    degree: "B.Des Communication Design",
    yearOfStudy: 4,
    careerGoal: "Grow into UI/UX design with product and freelance options",
    preferredTrackId: "track-freelance-indie-studio",
    weeklyHours: 12,
    targetWeeks: 14,
    learningStyle: "portfolio-driven",
    financialBand: "Medium",
    riskTolerance: "high",
    locationPref: "India / Remote",
    remotePref: true,
    motivationIntensity: "Standard",
    streakDays: 11,
    domain: "uiux_design",
    selfRatings: {
      "uiux-design": 80,
      "figma-prototyping": 74,
      "product-thinking": 66,
      "react-nextjs": 45,
      "data-visualization": 55,
      "git-collaboration": 40,
    },
    assessmentScores: {
      "uiux-design": 78,
      "figma-prototyping": 70,
      "product-thinking": 60,
    },
    certificates: [
      {
        title: "UX Design Professional Certificate",
        issuer: "Coursera",
        yearEarned: 2025,
        verificationStatus: "verified",
        url: "",
        xpAwarded: 30,
        skillsJson: JSON.stringify(["uiux-design"]),
      },
      {
        title: "Cloud UX Specialization",
        issuer: "Google Cloud",
        yearEarned: 2025,
        verificationStatus: "verified",
        url: "",
        xpAwarded: 40,
        skillsJson: JSON.stringify(["figma-prototyping"]),
      },
    ],
    pastCourses: [
      { title: "Visual Design Basics", category: "Design", stageLabel: "College", yearTaken: 2021, notes: "Drawing and composition" },
      { title: "Typography & Layout", category: "Design", stageLabel: "College", yearTaken: 2023, notes: "Portfolio foundations" },
    ],
    interestSecondary: "Frontend development",
    freelanceOptIn: true,
  },
  "rohan-ece": {
    educationLevel: "undergraduate",
    degree: "B.Tech ECE",
    yearOfStudy: 4,
    careerGoal: "Pivot from ECE into full-stack/AI with practical employability",
    preferredTrackId: "track-job-now-upskill",
    weeklyHours: 18,
    targetWeeks: 12,
    learningStyle: "project-first",
    financialBand: "Low",
    riskTolerance: "low",
    locationPref: "India",
    remotePref: true,
    motivationIntensity: "Hardcore",
    streakDays: 21,
    domain: "fullstack_web",
    selfRatings: {
      "javascript-typescript": 78,
      "react-nextjs": 72,
      python: 68,
      "llm-rag-agents": 60,
      "sql-databases": 70,
      "nodejs-apis": 62,
      "git-collaboration": 66,
    },
    assessmentScores: {
      "javascript-typescript": 75,
      "react-nextjs": 70,
      python: 65,
      "llm-rag-agents": 55,
      "sql-databases": 68,
      "nodejs-apis": 58,
      "git-collaboration": 64,
    },
    certificates: [
      {
        title: "Cloud Practitioner",
        issuer: "AWS",
        yearEarned: 2025,
        verificationStatus: "verified",
        url: "",
        xpAwarded: 40,
        skillsJson: JSON.stringify(["cloud-fundamentals"]),
      },
      {
        title: "Cloud Practitioner",
        issuer: "AWS",
        yearEarned: 2025,
        verificationStatus: "verified",
        url: "",
        xpAwarded: 0,
        skillsJson: JSON.stringify(["cloud-fundamentals"]),
      },
      {
        title: "Full-Stack Developer Professional",
        issuer: "Coursera",
        yearEarned: 2025,
        verificationStatus: "verified",
        url: "",
        xpAwarded: 30,
        skillsJson: JSON.stringify(["javascript-typescript"]),
      },
    ],
    pastCourses: [
      { title: "ECE Core Circuits", category: "Engineering", stageLabel: "College", yearTaken: 2021, notes: "Core hardware fundamentals" },
      { title: "Embedded C", category: "Programming", stageLabel: "College", yearTaken: 2022, notes: "Structured procedural thinking" },
    ],
    interestSecondary: "Higher studies preparation",
    freelanceOptIn: false,
  },
};

/** Remove only the three demo personas so re-seeding is clean and idempotent. */
async function cleanDemoData(): Promise<void> {
  const personaKeys = Object.keys(DEMOS);
  const existing = await prisma.userProfile.findMany({
    where: { personaKey: { in: personaKeys } },
    select: { id: true },
  });
  const userIds = existing.map((user) => user.id);
  if (userIds.length === 0) return;

  const roadmapIds = (
    await prisma.roadmap.findMany({
      where: { userId: { in: userIds } },
      select: { id: true },
    })
  ).map((roadmap) => roadmap.id);

  await prisma.userBadge.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.xpEvent.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.savedHackathon.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.savedProject.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.roadmapItem.deleteMany({ where: { roadmapId: { in: roadmapIds } } });
  await prisma.roadmap.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.assessmentAttempt.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.userSkill.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.certificate.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.pastCourse.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.mentorMessage.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.userProfile.deleteMany({ where: { id: { in: userIds } } });
}

function buildAnswers(personaId: string, domain: DemoConfig["domain"]): Answer[] {
  const questions = getQuestionsByDomain(domain).slice(0, 8);
  return questions.map((question, index) => ({
    correct: (index + personaId.length) % 5 !== 0,
    timeSec: question.targetTimeSec + (index % 3) * 9,
    difficultyWeight: question.difficulty === "hard" ? 1.5 : 1,
  }));
}

/** Seed one persona using only engine output for scores, plans, XP and badges. */
async function seedPersona(
  personaId: string,
  config: DemoConfig,
): Promise<void> {
  const persona = getPersonas().find((candidate) => candidate.id === personaId);
  if (!persona) throw new Error(`Unknown persona: ${personaId}`);

  const certPoints = certificateEvidencePoints(config.certificates);
  const certSkillIds = new Set(
    config.certificates.flatMap((certificate) =>
      JSON.parse(certificate.skillsJson) as string[],
    ),
  );
  const roleId = persona.suggestedRoleIds[0];
  const skillIds = Array.from(
    new Set([
      ...persona.topSkillIds,
      "git-collaboration",
      "product-thinking",
      ...config.certificates.flatMap((cert) => cert.skillsJson ? JSON.parse(cert.skillsJson) as string[] : []),
    ]),
  );
  const skillScores = skillIds.map((skillId) =>
    scoreSkill({
      skillId,
      selfRating: config.selfRatings[skillId] ?? 45,
      assessmentScore: config.assessmentScores[skillId] ?? null,
      certPoints: certSkillIds.has(skillId) ? certPoints : 0,
      verified: config.assessmentScores[skillId] !== undefined,
      yearsSinceAssessment: 0.5,
    }),
  );
  const scoreBySkill = Object.fromEntries(
    skillScores.map((score) => [score.skillId, score.compositeScore]),
  );

  const answers = buildAnswers(personaId, config.domain);
  const comprehension = computeComprehension(answers);
  const placement = initialPlacement({
    assessmentScores: Object.values(config.assessmentScores),
    certificatePoints: certPoints,
    completedProjects: 1,
    completedCourses: config.pastCourses.length,
  });

  const interestSplit = splitInterests({
    primary: persona.interests[0],
    secondary: config.interestSecondary,
    freelanceOptIn: config.freelanceOptIn,
  });
  const discovery = shouldUseDiscovery({
    goalClarity: persona.goalClarity,
    interests: persona.interests,
  })
    ? discoveryMode({
        goalClarity: persona.goalClarity,
        interests: persona.interests,
      })
    : null;

  const plan = generateRoadmap({
    targetRoleId: roleId,
    secondaryRoleId: persona.suggestedRoleIds[1] ?? null,
    hobbyTrack: interestSplit.secondary,
    freelanceTrack: config.freelanceOptIn ? "track-freelance-indie-studio" : null,
    skillScores: scoreBySkill,
    pacingMultiplier: comprehension.pacingMultiplier,
    weeklyHours: config.weeklyHours,
    targetWeeks: config.targetWeeks,
    historicalEvents: config.pastCourses.map((course) => ({
      kind: "past" as const,
      label: course.title,
      detail: course.notes,
      year: course.yearTaken,
      skillIds: [],
    })),
    inferredEvents: latentAffinitySignals(config.pastCourses).map((signal) => ({
      kind: "inferred" as const,
      label: signal.label,
      detail: `${signal.note} (${signal.source})`,
      skillIds: [signal.targetAxis],
    })),
  });
  const summaryAi = discovery
    ? `${plan.summaryAi} Discovery tracks: ${discovery.tracks
        .map((track) => track.name)
        .join(", ")}.`
    : plan.summaryAi;

  const user = await prisma.userProfile.create({
    data: {
      name: persona.name,
      email: `${persona.id}@demo.ascend.local`,
      educationLevel: config.educationLevel,
      degree: config.degree,
      yearOfStudy: config.yearOfStudy,
      careerGoal: config.careerGoal,
      interestsJson: JSON.stringify(persona.interests),
      preferredTrack: config.preferredTrackId,
      weeklyHours: config.weeklyHours,
      targetWeeks: config.targetWeeks,
      learningStyle: config.learningStyle,
      financialBand: config.financialBand,
      riskTolerance: config.riskTolerance,
      locationPref: config.locationPref,
      remotePref: config.remotePref,
      motivationIntensity: config.motivationIntensity,
      comprehensionRate: comprehension.comprehensionRate,
      level: 1,
      xp: 0,
      rank: "E",
      isDemoPersona: true,
      personaKey: persona.id,
    },
  });

  await prisma.pastCourse.createMany({
    data: config.pastCourses.map((course) => ({
      userId: user.id,
      ...course,
      latentSkillsJson: JSON.stringify(
        latentAffinitySignals([course]).map((signal) => ({
          axis: signal.targetAxis,
          weight: signal.score,
          verified: signal.verified,
        })),
      ),
    })),
  });

  await prisma.certificate.createMany({
    data: config.certificates.map((certificate) => {
      const tier = certificate.tier ?? 0.3;
      return {
        userId: user.id,
        title: certificate.title,
        issuer: certificate.issuer,
        yearEarned: certificate.yearEarned,
        url: certificate.url,
        credibilityTier: tier,
        credibilityScore: credibilityScore(tier),
        skillsJson: certificate.skillsJson,
        verificationStatus: certificate.verificationStatus ?? "verified",
        xpAwarded: certificate.xpAwarded,
      };
    }),
  });

  await prisma.userSkill.createMany({
    data: skillScores.map((score, index) => ({
      userId: user.id,
      skillId: score.skillId,
      selfRating: score.selfRating,
      assessmentScore: score.assessmentScore ?? 0,
      evidenceScore: score.evidenceScore,
      recencyScore: score.recencyScore,
      compositeScore: score.compositeScore,
      calibrationGap: score.calibrationGap,
      lastAssessedAt:
        config.assessmentScores[score.skillId] !== undefined
          ? new Date(Date.UTC(REFERENCE_YEAR, 0, 15 - (index % 5)))
          : null,
    })),
  });

  await prisma.assessmentAttempt.create({
    data: {
      userId: user.id,
      domain: config.domain,
      difficultyMix: "easy,medium,hard",
      totalQuestions: answers.length,
      correctCount: comprehension.correctAnswers,
      avgTimeSec: comprehension.avgEffectiveTimeSec,
      accuracyWeighted: comprehension.comprehensionRate,
      comprehensionRate: comprehension.comprehensionRate,
      answersJson: JSON.stringify(
        answers.map((answer, index) => ({
          questionId: getQuestionsByDomain(config.domain)[index]?.id,
          ...answer,
        })),
      ),
    },
  });

  const savedRoadmap = await prisma.roadmap.create({
    data: {
      userId: user.id,
      targetRoleId: plan.targetRoleId,
      secondaryRoleId: plan.secondaryRoleId,
      hobbyTrack: plan.hobbyTrack,
      freelanceTrack: plan.freelanceTrack,
      pacingMultiplier: plan.pacingMultiplier,
      feasibilityStatus: plan.feasibilityStatus,
      feasibilityNote: plan.feasibilityNote,
      estimatedHoursNeeded: plan.estimatedHoursNeeded,
      availableHoursTotal: plan.availableHoursTotal,
      summaryAi,
    },
  });

  await prisma.roadmapItem.createMany({
    data: plan.items.map((item) => ({
      roadmapId: savedRoadmap.id,
      kind: item.kind,
      phaseNumber: item.phaseNumber,
      weekStart: item.weekStart,
      weekEnd: item.weekEnd,
      title: item.title,
      description: item.description,
      questType: item.questType,
      skillIdsJson: JSON.stringify(item.skillIds),
      resourceIdsJson: JSON.stringify(item.resourceIds),
      projectId: item.projectId,
      xpReward: item.xpReward,
    })),
  });

  const miniProject = plan.items.find((item) => item.kind === "MiniProject");
  if (miniProject?.projectId) {
    await prisma.savedProject.create({
      data: {
        userId: user.id,
        projectId: miniProject.projectId,
        status: "planned",
        xpAwarded: 0,
      },
    });
  }

  const events: XpEventInput[] = [
    {
      eventKey: `placement:${persona.id}`,
      eventType: "placement",
      baseXp: placement.placementXp,
      details: `Initial placement for ${roleId}`,
      day: "2026-01-01",
    },
    {
      eventKey: `assessment:${persona.id}:${config.domain}`,
      eventType: "assessment",
      baseXp: Math.round(comprehension.comprehensionRate * 100),
      details: `Comprehension ${comprehension.comprehensionRate}`,
      day: "2026-01-05",
    },
    ...config.certificates.map((certificate, index) => ({
      eventKey: `certificate:${persona.id}:${index}`,
      eventType: "certificate",
      baseXp: certificate.xpAwarded,
      details: certificate.title,
      day: "2026-01-06",
    })),
    ...[1, 2, 3, 4].map((index) => ({
      eventKey: `micro:${persona.id}:${index}`,
      eventType: "micro-task",
      baseXp: 100,
      details: `Daily micro-task ${index}`,
      day: "2026-01-07",
    })),
    ...(miniProject
      ? [
          {
            eventKey: `project:${persona.id}:${miniProject.projectId ?? "none"}`,
            eventType: "project",
            baseXp: miniProject.xpReward,
            details: miniProject.title,
            day: "2026-01-08",
          },
        ]
      : []),
  ];
  const cappedEvents = applyDailyMicroTaskCap(filterNewXpEvents([], events));
  await prisma.xpEvent.createMany({
    data: cappedEvents.map((event) => ({
      userId: user.id,
      eventKey: event.eventKey,
      eventType: event.eventType,
      baseXp: event.baseXp,
      finalXp: event.finalXp,
      details: event.details ?? "",
      createdAt: new Date(`${event.day}T00:00:00Z`),
    })),
  });

  const totalXp = totalXpFromEvents(events);
  const level = levelFromXp(totalXp);
  const holistic = holisticRadar({
    fundamentalsScore: scoreBySkill.python ?? scoreBySkill["uiux-design"] ?? 0,
    appliedPracticeScore: miniProject ? 60 : 30,
    evidenceScore: (certPoints / 30) * 100,
    comprehensionSignal: comprehension.comprehensionSignal,
    streakDays: config.streakDays,
    careerReadinessScore: Math.round(
      (1 - Math.min(1, plan.requiredHoursPerWeek / Math.max(1, config.weeklyHours))) * 100,
    ),
  });
  const holisticScore = Math.round(
    holistic.axes.reduce((sum, axis) => sum + axis.student, 0) / holistic.axes.length,
  );

  await prisma.userProfile.update({
    where: { id: user.id },
    data: {
      xp: totalXp,
      level,
      rank: rankFromLevel(level),
    },
  });

  const badges = evaluateBadges({
    level,
    streakDays: config.streakDays,
    comprehensionRate: comprehension.comprehensionRate,
    certificateCount: config.certificates.length,
    completedProjects: miniProject ? 1 : 0,
    rolesEvaluated: persona.suggestedRoleIds.length,
    holisticScore,
  });
  await prisma.userBadge.createMany({
    data: badges.map((badge) => ({ userId: user.id, ...badge })),
  });

  const projection = simulate({
    baseline: {
      targetRoleId: roleId,
      readiness: plan.estimatedHoursNeeded === 0 ? 1 : 0.5,
      estimatedHoursNeeded: plan.estimatedHoursNeeded,
      weeklyHours: config.weeklyHours,
      targetWeeks: config.targetWeeks,
      placementXp: totalXp,
    },
    plusHours: 4,
    financialBandOptIn: config.financialBand !== "Low",
  });

  console.log(
    `${persona.name}: level ${level} (${rankFromLevel(level)}), ${totalXp} XP, ` +
      `${plan.items.length} quests, ${plan.feasibilityStatus}, ` +
      `pacing ${plan.pacingMultiplier}x, projection ${projection.effectiveWeeks} weeks`,
  );
}

async function main(): Promise<void> {
  await cleanDemoData();
  for (const persona of getPersonas()) {
    const config = DEMOS[persona.id];
    if (!config) throw new Error(`Missing demo config for ${persona.id}`);
    await seedPersona(persona.id, config);
  }
  console.log(`Seeded ${getPersonas().length} demo personas.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
