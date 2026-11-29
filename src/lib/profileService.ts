import type {
  AssessmentAttempt,
  Certificate,
  MentorMessage,
  PastCourse,
  PrismaClient,
  Roadmap,
  RoadmapItem,
  SavedHackathon,
  SavedProject,
  UserBadge,
  UserProfile,
  UserSkill,
  XpEvent,
} from "@prisma/client";

import {
  getHackathonById,
  getHackathons,
  getOpportunities,
  getPersonaById,
  getPersonas,
  getProjectById,
  getProjects,
  getQuestionBank,
  getQuestionsByDomain,
  getResources,
  getResourcesBySkillId,
  getRoleById,
  getRoles,
  getSkillById,
  type Question,
} from "./catalog";
import { prisma as defaultClient } from "./db";
import {
  generateDiagnosticQuestions,
  generateInterviewPrep,
  generateMentorReply,
  generateSimulatorNarrative,
} from "./ai";
import {
  CERTIFICATE_EVIDENCE_CAP,
  REFERENCE_YEAR,
  analyzeGaps,
  applyDailyMicroTaskCap,
  certificateEvidencePoints,
  clamp,
  computeComprehension,
  credibilityScore,
  discoveryMode,
  evaluateBadges,
  filterNewXpEvents,
  generateRoadmap,
  holisticRadar,
  initialPlacement,
  latentAffinitySignals,
  levelFromXp,
  pacingMultiplier,
  rankFromLevel,
  resolveCredibilityTier,
  roundTo,
  scoreRole,
  scoreSkill,
  shouldUseDiscovery,
  simulate,
  splitInterests,
  targetRoleRadar,
  totalXpFromEvents,
  validateInterestWeights,
  xpThreshold,
  type Answer,
  type Badge,
  type CertificateEvidence,
  type ComprehensionResult,
  type DiscoveryResult,
  type GapAnalysis,
  type HolisticRadar,
  type InterestSplit,
  type Rank,
  type RoadmapPlan,
  type SimulationBaseline,
  type TargetRoleRadar,
  type TimelineEvent,
} from "./engine";

export const QUEST_XP_CAP = 500;
export const SKILL_BOOST_PER_QUEST = 3;
export const ASSESSMENT_MIN_QUESTIONS = 5;
export const ASSESSMENT_MAX_QUESTIONS = 8;

interface DemoBootstrapConfig {
  selfRatings: Record<string, number>;
  assessmentScores: Record<string, number>;
  pastCourses: Array<{
    title: string;
    category: string;
    stageLabel: string;
    yearTaken: number;
    notes: string;
  }>;
  certificates: Array<CertificateEvidence & { skills: string[] }>;
}

const DEMO_BOOTSTRAP_CONFIGS: Record<string, DemoBootstrapConfig> = {
  "aarav-ai": {
    selfRatings: {
      python: 62,
      "machine-learning": 75,
      "llm-rag-agents": 45,
      "data-structures-algorithms": 52,
      "sql-databases": 45,
      "git-collaboration": 40,
    },
    assessmentScores: { python: 66, "machine-learning": 40 },
    pastCourses: [
      { title: "Grade 8 Drawing & Art", category: "Arts", stageLabel: "School", yearTaken: 2018, notes: "Strong visual ability" },
      { title: "C course", category: "Programming", stageLabel: "School", yearTaken: 2020, notes: "Introductory procedural code" },
      { title: "Typing Practice", category: "Productivity", stageLabel: "School", yearTaken: 2020, notes: "Keyboard fluency" },
    ],
    certificates: [
      { title: "Python Foundations Workshop", issuer: "Self-declared Workshop", yearEarned: 2024, verificationStatus: "self-declared", skills: ["python"] },
      { title: "Cloud Foundations", issuer: "AWS", yearEarned: 2025, verificationStatus: "verified", skills: ["cloud-fundamentals"] },
    ],
  },
  "meera-design": {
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
    pastCourses: [
      { title: "Visual Design Basics", category: "Design", stageLabel: "College", yearTaken: 2021, notes: "Drawing and composition" },
      { title: "Typography & Layout", category: "Design", stageLabel: "College", yearTaken: 2023, notes: "Portfolio foundations" },
    ],
    certificates: [
      { title: "UX Design Professional Certificate", issuer: "Coursera", yearEarned: 2025, verificationStatus: "verified", skills: ["uiux-design"] },
      { title: "Cloud UX Specialization", issuer: "Google Cloud", yearEarned: 2025, verificationStatus: "verified", skills: ["figma-prototyping"] },
    ],
  },
  "rohan-ece": {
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
    pastCourses: [
      { title: "ECE Core Circuits", category: "Engineering", stageLabel: "College", yearTaken: 2021, notes: "Core hardware fundamentals" },
      { title: "Embedded C", category: "Programming", stageLabel: "College", yearTaken: 2022, notes: "Structured procedural thinking" },
    ],
    certificates: [
      { title: "Cloud Practitioner", issuer: "AWS", yearEarned: 2025, verificationStatus: "verified", skills: ["cloud-fundamentals"] },
      { title: "Cloud Practitioner", issuer: "AWS", yearEarned: 2025, verificationStatus: "verified", skills: ["cloud-fundamentals"] },
      { title: "Full-Stack Developer Professional", issuer: "Coursera", yearEarned: 2025, verificationStatus: "verified", skills: ["javascript-typescript"] },
    ],
  },
};

export interface ProfileRelations {
  profile: UserProfile;
  pastCourses: PastCourse[];
  certificates: Certificate[];
  skills: UserSkill[];
  assessmentAttempts: AssessmentAttempt[];
  roadmaps: Roadmap[];
  roadmapItems: RoadmapItem[];
  savedProjects: SavedProject[];
  savedHackathons: SavedHackathon[];
  xpEvents: XpEvent[];
  badges: UserBadge[];
  mentorMessages: MentorMessage[];
}

export interface PublicProfile {
  id: string;
  name: string;
  email: string | null;
  educationLevel: string;
  degree: string;
  yearOfStudy: number;
  careerGoal: string;
  interests: string[];
  preferredTrack: string;
  weeklyHours: number;
  targetWeeks: number;
  learningStyle: string;
  financialBand: string;
  riskTolerance: string;
  locationPref: string;
  remotePref: boolean;
  motivationIntensity: string;
  notificationsMuted: boolean;
  level: number;
  xp: number;
  rank: Rank;
  streakDays: number;
  comprehensionRate: number;
  isDemoPersona: boolean;
  personaKey: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HydratedProfile {
  profile: PublicProfile;
  persona: ReturnType<typeof getPersonaById> | null;
  scoreBySkill: Record<string, number>;
  skillScores: Array<UserSkill & { name: string; calibrationWarning: boolean }>;
  radar: { targetRole: TargetRoleRadar | null; holistic: HolisticRadar };
  career: {
    targetRoleId: string | null;
    primaryRoleId: string | null;
    matches: ReturnType<typeof scoreRole>[];
    discovery: DiscoveryResult | null;
    interestSplit: InterestSplit;
    weightsValid: boolean;
  };
  skillGaps: GapAnalysis & { targetRoleId: string | null };
  timeline: TimelineEvent[];
  latentSignals: Array<{ axis: string; weight: number; verified: boolean; source: string }>;
  roadmap: (Omit<RoadmapPlan, "items"> & { id: string; items: RoadmapItem[] }) | null;
  quests: Array<RoadmapItem>;
  progress: {
    level: number;
    xp: number;
    rank: Rank;
    nextLevelXp: number;
    xpToNextLevel: number;
    levelProgress: number;
    completedQuests: number;
    totalQuests: number;
    badges: Badge[];
    xpEvents: Array<{ id: string; eventKey: string; eventType: string; baseXp: number; finalXp: number; details: string; createdAt: string }>;
  };
  evidence: {
    certificates: Certificate[];
    pastCourses: PastCourse[];
    assessmentAttempts: AssessmentAttempt[];
    savedProjects: SavedProject[];
    savedHackathons: SavedHackathon[];
  };
  opportunities: {
    jobs: ReturnType<typeof getOpportunities>["jobs"];
    careerTracks: ReturnType<typeof getOpportunities>["careerTracks"];
    hackathons: ReturnType<typeof getHackathons>;
    projects: ReturnType<typeof getProjects>;
    resources: ReturnType<typeof getResources>;
  };
  simulationBaseline: SimulationBaseline;
  mentorMessages: MentorMessage[];
}

export interface OnboardingInput {
  name: string;
  email?: string | null;
  educationLevel: string;
  degree: string;
  yearOfStudy: number;
  careerGoal: string;
  interests: string[];
  preferredTrackId: string;
  weeklyHours: number;
  targetWeeks: number;
  learningStyle: string;
  financialBand: string;
  riskTolerance: string;
  locationPref: string;
  remotePref: boolean;
  motivationIntensity: string;
  secondaryInterest?: string | null;
  freelanceOptIn?: boolean;
  targetRoleId?: string | null;
  selfRatings: Record<string, number>;
  assessmentScores?: Record<string, number>;
  certificates?: Array<{
    title: string;
    issuer: string;
    yearEarned: number;
    url?: string;
    skills: string[];
    verificationStatus?: string;
  }>;
  pastCourses?: Array<{
    title: string;
    category: string;
    stageLabel: string;
    yearTaken: number;
    notes: string;
  }>;
}

export interface AssessmentStartInput {
  userId: string;
  domain: Question["domain"];
  count?: number;
  targetRoleId?: string | null;
}

export interface AssessmentQuestionPayload {
  questionId: string;
  focusSkillId: string;
  difficulty: "easy" | "medium" | "hard";
  question: string;
  options: string[];
  targetTimeSec: number;
  rationale: string;
}

export interface AssessmentStartResult {
  userId: string;
  domain: Question["domain"];
  aiMode: "simulated" | "live";
  summary: string;
  difficultyMix: string;
  questions: AssessmentQuestionPayload[];
}

export interface AssessmentSubmitInput {
  userId: string;
  answers: Array<{ questionId: string; selectedIndex: number; timeSec: number }>;
}

export interface QuestCompletionResult {
  item: RoadmapItem;
  alreadyCompleted: boolean;
  awardedXp: number;
  droppedXp: number;
  finalXp: number;
  levelUp: { from: number; to: number; rank: Rank } | null;
  skillBoosts: Array<{ skillId: string; before: number; after: number }>;
}

export interface XpAwardResult {
  awardedXp: number;
  droppedXp: number;
  totalXp: number;
  level: number;
  previousLevel: number;
  rank: Rank;
  leveledUp: boolean;
}

let bootstrapPromise: Promise<boolean> | null = null;

function nowDay(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function parseJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

function toPublicProfile(profile: UserProfile): PublicProfile {
  return {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    educationLevel: profile.educationLevel,
    degree: profile.degree,
    yearOfStudy: profile.yearOfStudy,
    careerGoal: profile.careerGoal,
    interests: parseJson<string[]>(profile.interestsJson, []),
    preferredTrack: profile.preferredTrack,
    weeklyHours: profile.weeklyHours,
    targetWeeks: profile.targetWeeks,
    learningStyle: profile.learningStyle,
    financialBand: profile.financialBand,
    riskTolerance: profile.riskTolerance,
    locationPref: profile.locationPref,
    remotePref: profile.remotePref,
    motivationIntensity: profile.motivationIntensity,
    notificationsMuted: profile.notificationsMuted,
    level: profile.level,
    xp: profile.xp,
    rank: profile.rank as Rank,
    streakDays: profile.streakDays,
    comprehensionRate: profile.comprehensionRate,
    isDemoPersona: profile.isDemoPersona,
    personaKey: profile.personaKey,
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
}

function comprehensionFromAttempt(attempt: AssessmentAttempt | undefined): ComprehensionResult {
  if (!attempt) return computeComprehension([]);
  const answers = parseJson<Answer[]>(attempt.answersJson, []);
  if (answers.length === 0) return computeComprehension([]);
  return computeComprehension(answers);
}

async function loadRelations(
  client: PrismaClient,
  userId: string,
): Promise<ProfileRelations | null> {
  const profile = await client.userProfile.findUnique({ where: { id: userId } });
  if (!profile) return null;
  const [pastCourses, certificates, skills, assessmentAttempts, roadmaps, savedProjects, savedHackathons, xpEvents, badges, mentorMessages] =
    await Promise.all([
      client.pastCourse.findMany({ where: { userId }, orderBy: { yearTaken: "asc" } }),
      client.certificate.findMany({ where: { userId }, orderBy: { yearEarned: "desc" } }),
      client.userSkill.findMany({ where: { userId }, orderBy: { skillId: "asc" } }),
      client.assessmentAttempt.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }),
      client.roadmap.findMany({ where: { userId }, orderBy: { createdAt: "desc" } }),
      client.savedProject.findMany({ where: { userId }, orderBy: { updatedAt: "desc" } }),
      client.savedHackathon.findMany({ where: { userId }, orderBy: { updatedAt: "desc" } }),
      client.xpEvent.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
      client.userBadge.findMany({ where: { userId }, orderBy: { unlockedAt: "asc" } }),
      client.mentorMessage.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    ]);
  const roadmapIds = roadmaps.map((roadmap) => roadmap.id);
  const roadmapItems = roadmapIds.length
    ? await client.roadmapItem.findMany({
        where: { roadmapId: { in: roadmapIds } },
        orderBy: [{ phaseNumber: "asc" }, { weekStart: "asc" }],
      })
    : [];
  return {
    profile,
    pastCourses,
    certificates,
    skills,
    assessmentAttempts,
    roadmaps,
    roadmapItems,
    savedProjects,
    savedHackathons,
    xpEvents,
    badges,
    mentorMessages,
  };
}

function skillScoreRecord(skills: UserSkill[]): Record<string, number> {
  return Object.fromEntries(skills.map((skill) => [skill.skillId, skill.compositeScore]));
}

function curatedItems(scoreBySkill: Record<string, number>, roleId: string | null, interests: string[]) {
  const focus = Object.entries(scoreBySkill)
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, 6)
    .map(([id]) => id);
  const interestText = `${interests.join(" ")} ${roleId ?? ""}`.toLowerCase();
  const overlap = (values: string[]) =>
    values.filter((value) => interestText.includes(value.toLowerCase()) || focus.includes(value)).length;
  const jobs = [...getOpportunities().jobs]
    .map((job) => ({
      job,
      score: overlap(job.requiredSkillIds) + overlap([job.title]) * 0.5,
    }))
    .sort((left, right) => right.score - left.score || left.job.id.localeCompare(right.job.id))
    .slice(0, 4)
    .map((entry) => entry.job);
  const preferred = getOpportunities().careerTracks.filter(
    (track) =>
      interestText.includes(track.id) ||
      interests.some((interest) => interest.toLowerCase().includes(track.type)),
  );
  const careerTracks = [...new Map([...preferred, ...getOpportunities().careerTracks].map((track) => [track.id, track])).values()].slice(0, 4);
  const hackathons = [...getHackathons()]
    .map((hackathon) => ({
      hackathon,
      score:
        overlap(hackathon.skillsRewarded) * 2 +
        overlap(hackathon.domainTags) +
        hackathon.reputationScore / 100,
    }))
    .sort((left, right) => right.score - left.score || left.hackathon.id.localeCompare(right.hackathon.id))
    .slice(0, 4)
    .map((entry) => entry.hackathon);
  const projects = [...getProjects()]
    .map((project) => ({
      project,
      score:
        (roleId && project.roleIds.includes(roleId) ? 3 : 0) +
        overlap(project.skillIds) +
        (project.isBossProject ? 0.1 : 0),
    }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score || left.project.id.localeCompare(right.project.id))
    .slice(0, 5)
    .map((entry) => entry.project);
  const resources = [...new Map(focus.flatMap((id) => getResourcesBySkillId(id)).map((resource) => [resource.id, resource])).values()].slice(0, 6);
  return { jobs, careerTracks, hackathons, projects, resources };
}

function hydrate(relations: ProfileRelations): HydratedProfile {
  const profile = toPublicProfile(relations.profile);
  const persona = profile.personaKey ? getPersonaById(profile.personaKey) ?? null : null;
  const scoreBySkill = skillScoreRecord(relations.skills);
  const interests = profile.interests;
  const primaryInterest = interests[0] ?? "Not sure";
  const secondaryInterest = interests[1] ?? persona?.interests[1] ?? null;
  const interestSplit = splitInterests({
    primary: primaryInterest,
    secondary: secondaryInterest,
    freelanceOptIn: profile.preferredTrack === "track-freelance-indie-studio",
  });
  const discovery = shouldUseDiscovery({ goalClarity: persona?.goalClarity ?? "medium", interests })
    ? discoveryMode({ goalClarity: persona?.goalClarity ?? "medium", interests })
    : null;
  const latestRoadmap = relations.roadmaps[0] ?? null;
  const roadmapItems = relations.roadmapItems.filter((item) => item.roadmapId === latestRoadmap?.id);
  const latestAttempt = relations.assessmentAttempts[0];
  const comprehension = comprehensionFromAttempt(latestAttempt);
  const plan: RoadmapPlan | null = latestRoadmap
    ? {
        targetRoleId: latestRoadmap.targetRoleId,
        secondaryRoleId: latestRoadmap.secondaryRoleId,
        hobbyTrack: latestRoadmap.hobbyTrack,
        freelanceTrack: latestRoadmap.freelanceTrack,
        pacingMultiplier: latestRoadmap.pacingMultiplier,
        estimatedHoursNeeded: latestRoadmap.estimatedHoursNeeded,
        availableHoursTotal: latestRoadmap.availableHoursTotal,
        requiredHoursPerWeek: roundTo(
          latestRoadmap.estimatedHoursNeeded / Math.max(1, profile.targetWeeks),
        ),
        requestedWeeks: profile.targetWeeks,
        effectiveWeeks: profile.targetWeeks,
        feasibilityStatus: latestRoadmap.feasibilityStatus as RoadmapPlan["feasibilityStatus"],
        feasibilityNote: latestRoadmap.feasibilityNote ?? "",
        alerts: latestRoadmap.feasibilityNote ? [latestRoadmap.feasibilityNote] : [],
        assumption: `At ${profile.weeklyHours} h/week this takes ${Math.max(1, Math.ceil(latestRoadmap.estimatedHoursNeeded / Math.max(1, profile.weeklyHours)))} weeks (target ${profile.targetWeeks} weeks).`,
        summaryAi: latestRoadmap.summaryAi ?? "",
        timeline: [],
        items: roadmapItems.map((item) => ({
          kind: item.kind as RoadmapPlan["items"][number]["kind"],
          phaseNumber: item.phaseNumber,
          weekStart: item.weekStart,
          weekEnd: item.weekEnd,
          title: item.title,
          description: item.description,
          questType: item.questType,
          skillIds: parseJson<string[]>(item.skillIdsJson, []),
          resourceIds: parseJson<string[]>(item.resourceIdsJson, []),
          projectId: item.projectId,
          xpReward: item.xpReward,
        })),
      }
    : null;
  const matches = [...getRoles()]
    .map((role) =>
      scoreRole({
        roleId: role.id,
        roleName: role.name,
        archetype: role.archetype,
        marketDemand: role.marketDemand,
        interests,
        skillScores: scoreBySkill,
        requiredSkills: role.requiredSkills,
        aspiration: profile.motivationIntensity.toLowerCase() === "hardcore" ? 0.95 : 0.8,
        feasibility: plan ? clamp(1 - plan.requiredHoursPerWeek / 35, 0.05, 1) : 0.7,
        personalityFit:
          profile.riskTolerance.toLowerCase() === "high"
            ? 0.85
            : profile.riskTolerance.toLowerCase() === "low"
              ? 0.55
              : 0.7,
      }),
    )
    .sort((left, right) => right.weightedScore - left.weightedScore || left.roleId.localeCompare(right.roleId));
  const primaryRoleId = latestRoadmap?.targetRoleId ?? matches[0]?.roleId ?? null;
  const targetRoleId = primaryRoleId; // keep a role vector even in discovery mode
  const role = targetRoleId ? getRoleById(targetRoleId) : undefined;
  const targetRole = role ? targetRoleRadar(scoreBySkill, role) : null;
  const certPoints = certificateEvidencePoints(
    relations.certificates.map((certificate) => ({
      title: certificate.title,
      issuer: certificate.issuer,
      yearEarned: certificate.yearEarned,
      tier: certificate.credibilityTier as 1 | 0.7 | 0.3,
      verificationStatus: certificate.verificationStatus,
    })),
  );
  const fundamentals = Object.values(scoreBySkill).length
    ? roundTo(
        Object.values(scoreBySkill).reduce((sum, score) => sum + score, 0) /
          Object.values(scoreBySkill).length,
      )
    : 0;
  const completedProjects = relations.savedProjects.filter(
    (project) => project.status === "submitted",
  ).length;
  const appliedPractice = clamp(
    relations.savedProjects.length * 15 + completedProjects * 35,
    0,
    100,
  );
  const careerReadiness = plan
    ? Math.round(
        clamp(1 - plan.requiredHoursPerWeek / Math.max(1, profile.weeklyHours), 0, 1) * 100,
      )
    : 0;
  const holistic = holisticRadar({
    fundamentalsScore: fundamentals,
    appliedPracticeScore: appliedPractice,
    evidenceScore: (certPoints / CERTIFICATE_EVIDENCE_CAP) * 100,
    comprehensionSignal: comprehension.comprehensionSignal,
    streakDays: profile.streakDays,
    careerReadinessScore: careerReadiness,
  });
  const holisticScore = Math.round(
    holistic.axes.reduce((sum, axis) => sum + axis.student, 0) / holistic.axes.length,
  );
  const gapRole = role ?? getRoleById(primaryRoleId ?? "");
  const skillGaps: GapAnalysis & { targetRoleId: string | null } = gapRole
    ? {
        ...analyzeGaps({
          skillScores: scoreBySkill,
          requiredSkills: gapRole.requiredSkills,
          pacingMultiplier: comprehension.pacingMultiplier,
        }),
        targetRoleId: gapRole.id,
      }
    : {
        gaps: [],
        totalHours: 0,
        counts: { critical: 0, high: 0, medium: 0, low: 0 },
        targetRoleId: null,
      };
  const latentSignals = relations.pastCourses.flatMap((course) =>
    parseJson<Array<{ axis: string; weight: number; verified: boolean }>>(
      course.latentSkillsJson,
      [],
    ).map((signal) => ({ ...signal, source: course.title })),
  );
  const pastEvents: TimelineEvent[] = [
    ...relations.pastCourses.map((course) => ({
      kind: "past" as const,
      label: course.title,
      detail: `${course.stageLabel}: ${course.notes}`,
      year: course.yearTaken,
      skillIds: parseJson<Array<{ axis: string }>>(course.latentSkillsJson, []).map(
        (signal) => signal.axis,
      ),
    })),
    ...relations.certificates.map((certificate) => ({
      kind: "past" as const,
      label: certificate.title,
      detail: `${certificate.issuer} · verified ${certificate.verificationStatus}`,
      year: certificate.yearEarned,
      skillIds: parseJson<string[]>(certificate.skillsJson, []),
    })),
  ];
  const inferredEvents: TimelineEvent[] = relations.pastCourses.flatMap((course) =>
    latentAffinitySignals([course]).map((signal) => ({
      kind: "inferred" as const,
      label: signal.label,
      detail: `${signal.note} (${signal.source})`,
      year: course.yearTaken,
      skillIds: [signal.targetAxis],
    })),
  );
  const futureEvents: TimelineEvent[] = roadmapItems.map((item) => ({
    kind: "future" as const,
    label: item.title,
    detail: `${item.description} (weeks ${item.weekStart}-${item.weekEnd})`,
    skillIds: parseJson<string[]>(item.skillIdsJson, []),
  }));
  const nextLevelXp = xpThreshold(profile.level + 1);
  const badges = evaluateBadges({
    level: profile.level,
    streakDays: profile.streakDays,
    comprehensionRate: comprehension.comprehensionRate,
    certificateCount: relations.certificates.length,
    completedProjects,
    rolesEvaluated: getRoles().length,
    holisticScore,
  });
  const simulationBaseline: SimulationBaseline = {
    targetRoleId: primaryRoleId ?? getRoles()[0].id,
    readiness: matches.find((match) => match.roleId === primaryRoleId)?.readiness ?? 0,
    estimatedHoursNeeded: plan?.estimatedHoursNeeded ?? skillGaps.totalHours,
    weeklyHours: profile.weeklyHours,
    targetWeeks: profile.targetWeeks,
    placementXp: profile.xp,
  };
  return {
    profile,
    persona,
    scoreBySkill,
    skillScores: relations.skills.map((skill) => ({
      ...skill,
      name: getSkillById(skill.skillId)?.name ?? skill.skillId,
      calibrationWarning:
        skill.assessmentScore > 0 &&
        Math.abs(skill.selfRating - skill.assessmentScore) > 30,
    })),
    radar: { targetRole, holistic },
    career: {
      targetRoleId,
      primaryRoleId,
      matches,
      discovery,
      interestSplit,
      weightsValid: validateInterestWeights(interestSplit),
    },
    skillGaps,
    timeline: [...pastEvents, ...inferredEvents, ...futureEvents],
    latentSignals,
    roadmap: plan ? { ...plan, id: latestRoadmap!.id, items: roadmapItems } : null,
    quests: roadmapItems,
    progress: {
      level: profile.level,
      xp: profile.xp,
      rank: profile.rank as Rank,
      nextLevelXp,
      xpToNextLevel: Math.max(0, nextLevelXp - profile.xp),
      levelProgress: roundTo(
        clamp((profile.xp - xpThreshold(profile.level)) / Math.max(1, nextLevelXp - xpThreshold(profile.level)), 0, 1),
        4,
      ),
      completedQuests: roadmapItems.filter((item) => item.completed).length,
      totalQuests: roadmapItems.length,
      badges,
      xpEvents: relations.xpEvents.map((event) => ({
        id: event.id,
        eventKey: event.eventKey,
        eventType: event.eventType,
        baseXp: event.baseXp,
        finalXp: event.finalXp,
        details: event.details,
        createdAt: event.createdAt.toISOString(),
      })),
    },
    evidence: {
      certificates: relations.certificates,
      pastCourses: relations.pastCourses,
      assessmentAttempts: relations.assessmentAttempts,
      savedProjects: relations.savedProjects,
      savedHackathons: relations.savedHackathons,
    },
    opportunities: curatedItems(scoreBySkill, primaryRoleId, interests),
    simulationBaseline,
    mentorMessages: relations.mentorMessages,
  };
}

async function rebuildRoadmap(
  client: PrismaClient,
  userId: string,
  options?: { targetRoleId?: string | null; weeklyHours?: number; targetWeeks?: number; explorationOnly?: boolean },
): Promise<RoadmapPlan> {
  const relations = await loadRelations(client, userId);
  if (!relations) throw new Error(`Unknown userId: ${userId}`);
  const profile = relations.profile;
  const attempts = relations.assessmentAttempts;
  const pacing = attempts.length ? pacingMultiplier(attempts[0].avgTimeSec) : 1;
  const roleId =
    options?.targetRoleId ??
    relations.roadmaps[0]?.targetRoleId ??
    getRoles()[0].id;
  const role = getRoleById(roleId);
  if (!role) throw new Error(`Unsupported roleId: ${roleId}`);
  const pastCourses = relations.pastCourses;
  const plan = generateRoadmap({
    targetRoleId: roleId,
    secondaryRoleId: relations.roadmaps[0]?.secondaryRoleId ?? null,
    hobbyTrack: relations.roadmaps[0]?.hobbyTrack ?? null,
    freelanceTrack:
      profile.preferredTrack === "track-freelance-indie-studio"
        ? "track-freelance-indie-studio"
        : relations.roadmaps[0]?.freelanceTrack ?? null,
    skillScores: skillScoreRecord(relations.skills),
    pacingMultiplier: pacing,
    weeklyHours: options?.weeklyHours ?? profile.weeklyHours,
    targetWeeks: options?.targetWeeks ?? profile.targetWeeks,
    historicalEvents: [
      ...pastCourses.map((course) => ({
        kind: "past" as const,
        label: course.title,
        detail: `${course.stageLabel}: ${course.notes}`,
        year: course.yearTaken,
        skillIds: parseJson<Array<{ axis: string }>>(course.latentSkillsJson, []).map(
          (signal) => signal.axis,
        ),
      })),
      ...relations.certificates.map((certificate) => ({
        kind: "past" as const,
        label: certificate.title,
        detail: `${certificate.issuer} · verified ${certificate.verificationStatus}`,
        year: certificate.yearEarned,
        skillIds: parseJson<string[]>(certificate.skillsJson, []),
      })),
    ],
    inferredEvents: latentAffinitySignals(pastCourses).map((signal) => ({
      kind: "inferred" as const,
      label: signal.label,
      detail: `${signal.note} (${signal.source})`,
      year: undefined,
      skillIds: [signal.targetAxis],
    })),
  });
  const summaryAi =
    options?.explorationOnly && !options.targetRoleId
      ? `Exploratory plan only; no target role is assumed. ${plan.summaryAi}`
      : plan.summaryAi;
  const existing = relations.roadmaps[0];
  const previousItems = await client.roadmapItem.findMany({
    where: { roadmapId: existing?.id ?? "" },
  });
  const completedByKey = new Map(
    previousItems
      .filter((item) => item.completed)
      .map((item) => [`${item.kind}:${item.phaseNumber}`, item.completedAt]),
  );
  const saved = existing
    ? await client.roadmap.update({
        where: { id: existing.id },
        data: {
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
      })
    : await client.roadmap.create({
        data: {
          userId,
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
  await client.roadmapItem.deleteMany({ where: { roadmapId: saved.id } });
  await client.roadmapItem.createMany({
    data: plan.items.map((item) => {
      const completedAt = completedByKey.get(`${item.kind}:${item.phaseNumber}`);
      return {
        roadmapId: saved.id,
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
        completed: Boolean(completedAt),
        completedAt: completedAt ?? null,
      };
    }),
  });
  return plan;
}

async function syncProgress(
  client: PrismaClient,
  userId: string,
): Promise<{ level: number; previousLevel: number; rank: Rank; totalXp: number }> {
  const [profile, events, certificates, savedProjects, attempt] = await Promise.all([
    client.userProfile.findUniqueOrThrow({ where: { id: userId } }),
    client.xpEvent.findMany({ where: { userId } }),
    client.certificate.findMany({ where: { userId } }),
    client.savedProject.findMany({ where: { userId } }),
    client.assessmentAttempt.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } }),
  ]);
  const totalXp = totalXpFromEvents(
    events.map((event) => ({
      eventKey: event.eventKey,
      eventType: event.eventType,
      baseXp: event.baseXp,
      day: nowDay(event.createdAt),
    })),
  );
  const level = levelFromXp(totalXp);
  const rank = rankFromLevel(level);
  await client.userProfile.update({
    where: { id: userId },
    data: { xp: totalXp, level, rank },
  });
  const relations = await loadRelations(client, userId);
  if (relations) {
    const parsed = hydrate(relations);
    const wanted = new Map(parsed.progress.badges.map((badge) => [badge.badgeKey, badge]));
    const existing = await client.userBadge.findMany({ where: { userId } });
    for (const badge of existing) {
      if (!wanted.has(badge.badgeKey)) {
        await client.userBadge.delete({ where: { id: badge.id } });
      }
    }
    for (const badge of wanted.values()) {
      await client.userBadge.upsert({
        where: { userId_badgeKey: { userId, badgeKey: badge.badgeKey } },
        create: { userId, ...badge },
        update: { title: badge.title, description: badge.description },
      });
    }
  }
  void certificates;
  void savedProjects;
  void attempt;
  return { level, previousLevel: profile.level, rank, totalXp };
}

export async function awardXp(
  client: PrismaClient,
  userId: string,
  event: Omit<import("./engine").XpEventInput, "createdAt">,
): Promise<XpAwardResult> {
  const existing = await client.xpEvent.findMany({
    where: { userId },
    select: { eventKey: true, eventType: true, finalXp: true, createdAt: true },
  });
  const fresh = filterNewXpEvents(
    existing.map((entry) => entry.eventKey),
    [{ ...event, day: event.day ?? nowDay() }],
  );
  if (fresh.length === 0) {
    const profile = await client.userProfile.findUniqueOrThrow({ where: { id: userId } });
    return {
      awardedXp: 0,
      droppedXp: 0,
      totalXp: profile.xp,
      level: profile.level,
      previousLevel: profile.level,
      rank: profile.rank as Rank,
      leveledUp: false,
    };
  }
  const history = existing.map((entry) => ({
    eventKey: entry.eventKey,
    eventType: entry.eventType,
    baseXp: entry.finalXp,
    day: nowDay(entry.createdAt),
  }));
  const capped = applyDailyMicroTaskCap([...history, ...fresh]).at(-1)!;
  await client.xpEvent.create({
    data: {
      userId,
      eventKey: capped.eventKey,
      eventType: capped.eventType,
      baseXp: capped.baseXp,
      finalXp: capped.finalXp,
      details: capped.details ?? "",
      createdAt: new Date(`${capped.day}T00:00:00Z`),
    },
  });
  const progress = await syncProgress(client, userId);
  return {
    awardedXp: capped.finalXp,
    droppedXp: capped.droppedXp,
    totalXp: progress.totalXp,
    level: progress.level,
    previousLevel: progress.previousLevel,
    rank: progress.rank,
    leveledUp: progress.level > progress.previousLevel,
  };
}

async function bootstrapDemoData(client: PrismaClient): Promise<boolean> {
  const count = await client.userProfile.count();
  if (count > 0) return false;
  try {
    await client.$transaction(async (tx) => {
      if ((await tx.userProfile.count()) > 0) return;
      for (const persona of getPersonas()) {
        const primaryRoleId = persona.suggestedRoleIds[0];
        const demoConfig = DEMO_BOOTSTRAP_CONFIGS[persona.id] ?? {
          selfRatings: {},
          assessmentScores: {},
          pastCourses: [],
          certificates: [],
        };
        const certPoints = certificateEvidencePoints(demoConfig.certificates);
        const certSkillIds = new Set(demoConfig.certificates.flatMap((certificate) => certificate.skills));
        const skillIds = Array.from(
          new Set([
            ...persona.topSkillIds,
            "git-collaboration",
            "product-thinking",
            ...certSkillIds,
          ]),
        );
        const skillScores = skillIds.map((skillId) =>
          scoreSkill({
            skillId,
            selfRating: demoConfig.selfRatings[skillId] ?? 45,
            assessmentScore: demoConfig.assessmentScores[skillId] ?? null,
            certPoints: certSkillIds.has(skillId) ? certPoints : 0,
            verified: demoConfig.assessmentScores[skillId] !== undefined,
            yearsSinceAssessment: 0.5,
          }),
        );
        const placement = initialPlacement({
          assessmentScores: Object.values(demoConfig.assessmentScores),
          certificatePoints: certPoints,
          completedProjects: 0,
          completedCourses: demoConfig.pastCourses.length,
          verifiedSkillScores: skillScores
            .filter((score) => demoConfig.assessmentScores[score.skillId] !== undefined)
            .map((score) => score.compositeScore),
        });
        const weeklyHours = persona.id === "rohan-ece" ? 18 : 10;
        const plan = generateRoadmap({
          targetRoleId: primaryRoleId,
          skillScores: Object.fromEntries(skillScores.map((score) => [score.skillId, score.compositeScore])),
          pacingMultiplier: 1,
          weeklyHours,
          targetWeeks: 14,
        });
        const user = await tx.userProfile.create({
          data: {
            name: persona.name,
            email: `${persona.id}@demo.ascend.local`,
            educationLevel: persona.currentStage,
            degree: persona.headline,
            yearOfStudy: 2,
            careerGoal: persona.primaryGoal,
            interestsJson: JSON.stringify(persona.interests),
            preferredTrack:
              persona.id === "meera-design"
                ? "track-freelance-indie-studio"
                : persona.recommendedTrackIds[0],
            weeklyHours,
            targetWeeks: 14,
            learningStyle: "structured",
            financialBand: "Medium",
            riskTolerance: "medium",
            locationPref: "India / Remote",
            remotePref: true,
            motivationIntensity: "Standard",
            level: placement.level,
            xp: placement.placementXp,
            rank: placement.rank,
            isDemoPersona: true,
            personaKey: persona.id,
          },
        });
        await tx.pastCourse.createMany({
          data: demoConfig.pastCourses.map((course) => ({
            userId: user.id,
            title: course.title,
            category: course.category,
            stageLabel: course.stageLabel,
            yearTaken: course.yearTaken,
            notes: course.notes,
            latentSkillsJson: JSON.stringify([]),
          })),
        });
        await tx.certificate.createMany({
          data: demoConfig.certificates.map((certificate) => {
            const tier = resolveCredibilityTier(certificate);
            return {
              userId: user.id,
              title: certificate.title,
              issuer: certificate.issuer,
              yearEarned: certificate.yearEarned,
              url: "",
              credibilityTier: tier,
              credibilityScore: credibilityScore(tier),
              skillsJson: JSON.stringify(certificate.skills),
              verificationStatus: certificate.verificationStatus ?? "verified",
              xpAwarded: 0,
            };
          }),
        });
        await tx.userSkill.createMany({
          data: skillScores.map((score) => ({
            userId: user.id,
            skillId: score.skillId,
            selfRating: score.selfRating,
            assessmentScore: score.assessmentScore ?? 0,
            evidenceScore: score.evidenceScore,
            recencyScore: score.recencyScore,
            compositeScore: score.compositeScore,
            calibrationGap: score.calibrationGap,
            lastAssessedAt: score.assessmentScore === null ? null : new Date(),
          })),
        });
        await tx.xpEvent.create({
          data: {
            userId: user.id,
            eventKey: `placement:${persona.id}`,
            eventType: "placement",
            baseXp: placement.placementXp,
            finalXp: placement.placementXp,
            details: `Initial placement for ${getRoleById(primaryRoleId)?.name ?? primaryRoleId}`,
          },
        });
        const roadmap = await tx.roadmap.create({
          data: {
            userId: user.id,
            targetRoleId: plan.targetRoleId,
            pacingMultiplier: plan.pacingMultiplier,
            feasibilityStatus: plan.feasibilityStatus,
            feasibilityNote: plan.feasibilityNote,
            estimatedHoursNeeded: plan.estimatedHoursNeeded,
            availableHoursTotal: plan.availableHoursTotal,
            summaryAi: plan.summaryAi,
          },
        });
        await tx.roadmapItem.createMany({
          data: plan.items.map((item) => ({
            roadmapId: roadmap.id,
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
      }
    });
    return true;
  } catch (error) {
    if (isUniqueConstraintError(error)) return false;
    throw error;
  }
}

export function ensureDemoData(client: PrismaClient = defaultClient): Promise<boolean> {
  if (!bootstrapPromise) {
    bootstrapPromise = bootstrapDemoData(client).finally(() => {
      bootstrapPromise = null;
    });
  }
  return bootstrapPromise;
}

export async function getHydratedProfile(options: {
  userId?: string;
  personaKey?: string;
  client?: PrismaClient;
}): Promise<HydratedProfile | null> {
  const client = options.client ?? defaultClient;
  await ensureDemoData(client);
  let userId = options.userId;
  if (!userId && options.personaKey) {
    const byPersona = await client.userProfile.findUnique({
      where: { personaKey: options.personaKey },
    });
    userId = byPersona?.id;
  }
  if (!userId) {
    const first = await client.userProfile.findFirst({
      where: { isDemoPersona: true },
      orderBy: { personaKey: "asc" },
    });
    userId = first?.id;
  }
  if (!userId) return null;
  const relations = await loadRelations(client, userId);
  return relations ? hydrate(relations) : null;
}

export async function listDemoProfiles(client: PrismaClient = defaultClient) {
  await ensureDemoData(client);
  const profiles = await client.userProfile.findMany({
    where: { isDemoPersona: true },
    orderBy: { personaKey: "asc" },
  });
  return profiles.map((profile) => {
    const publicProfile = toPublicProfile(profile);
    const persona = profile.personaKey ? getPersonaById(profile.personaKey) : undefined;
    return {
      ...publicProfile,
      headline: persona?.headline ?? profile.degree,
      ageBand: persona?.ageBand ?? null,
      goalClarity: persona?.goalClarity ?? null,
      constraints: persona?.constraints ?? [],
      backgroundNotes: persona?.backgroundNotes ?? [],
      suggestedRoleIds: persona?.suggestedRoleIds ?? [],
      recommendedTrackIds: persona?.recommendedTrackIds ?? [],
    };
  });
}

export async function createProfileFromOnboarding(
  input: OnboardingInput,
  client: PrismaClient = defaultClient,
): Promise<HydratedProfile> {
  await ensureDemoData(client);
  const interests = input.interests;
  const discovery = shouldUseDiscovery({
    goalClarity: interests.some((value) => /not sure|unsure|undecided/i.test(value))
      ? "low"
      : "medium",
    interests,
  })
    ? discoveryMode({
        goalClarity: "low",
        interests,
      })
    : null;
  const certificates = input.certificates ?? [];
  const tierByIndex = certificates.map((certificate) =>
    resolveCredibilityTier({
      issuer: certificate.issuer,
      verificationStatus: certificate.verificationStatus,
    }),
  );
  const certPoints = certificateEvidencePoints(
    certificates.map((certificate, index) => ({
      title: certificate.title,
      issuer: certificate.issuer,
      yearEarned: certificate.yearEarned,
      tier: tierByIndex[index],
      verificationStatus: certificate.verificationStatus,
    })),
  );
  const certSkillIds = new Set(certificates.flatMap((certificate) => certificate.skills));
  const skillIds = [
    ...new Set([
      ...Object.keys(input.selfRatings),
      ...Object.keys(input.assessmentScores ?? {}),
      ...certSkillIds,
    ]),
  ];
  const scoreInputs = skillIds.map((skillId) => ({
    skillId,
    selfRating: input.selfRatings[skillId] ?? 40,
    assessmentScore: input.assessmentScores?.[skillId] ?? null,
    certPoints: certSkillIds.has(skillId) ? certPoints : 0,
    verified: input.assessmentScores?.[skillId] !== undefined,
    yearsSinceAssessment: 0.5,
  }));
  const skillScores = scoreInputs.map((scoreInput) => scoreSkill(scoreInput));
  const verifiedSkillScores = skillScores
    .filter((score) => input.assessmentScores?.[score.skillId] !== undefined)
    .map((score) => score.compositeScore);
  const placement = initialPlacement({
    assessmentScores: Object.values(input.assessmentScores ?? {}),
    certificatePoints: certPoints,
    completedProjects: 0,
    completedCourses: input.pastCourses?.length ?? 0,
    verifiedSkillScores,
  });
  const user = await client.userProfile.create({
    data: {
      name: input.name,
      email: input.email ?? null,
      educationLevel: input.educationLevel,
      degree: input.degree,
      yearOfStudy: input.yearOfStudy,
      careerGoal: input.careerGoal,
      interestsJson: JSON.stringify(interests),
      preferredTrack: input.preferredTrackId,
      weeklyHours: input.weeklyHours,
      targetWeeks: input.targetWeeks,
      learningStyle: input.learningStyle,
      financialBand: input.financialBand,
      riskTolerance: input.riskTolerance,
      locationPref: input.locationPref,
      remotePref: input.remotePref,
      motivationIntensity: input.motivationIntensity,
      level: placement.level,
      xp: placement.placementXp,
      rank: placement.rank,
    },
  });
  await client.userSkill.createMany({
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
        score.assessmentScore === null
          ? null
          : new Date(Date.UTC(REFERENCE_YEAR, 0, 15 - (index % 5))),
    })),
  });
  if (input.pastCourses?.length) {
    await client.pastCourse.createMany({
      data: input.pastCourses.map((course) => ({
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
  }
  if (certificates.length) {
    await client.certificate.createMany({
      data: certificates.map((certificate, index) => {
        const tier = tierByIndex[index];
        return {
          userId: user.id,
          title: certificate.title,
          issuer: certificate.issuer,
          yearEarned: certificate.yearEarned,
          url: certificate.url ?? "",
          credibilityTier: tier,
          credibilityScore: credibilityScore(tier),
          skillsJson: JSON.stringify(certificate.skills),
          verificationStatus: certificate.verificationStatus ?? "verified",
          xpAwarded: 0,
        };
      }),
    });
  }
  await client.xpEvent.create({
    data: {
      userId: user.id,
      eventKey: `placement:${user.id}`,
      eventType: "placement",
      baseXp: placement.placementXp,
      finalXp: placement.placementXp,
      details: "Onboarding placement",
    },
  });
  const scoreBySkill = Object.fromEntries(
    skillScores.map((score) => [score.skillId, score.compositeScore]),
  );
  const matches = getRoles()
    .map((role) =>
      scoreRole({
        roleId: role.id,
        roleName: role.name,
        archetype: role.archetype,
        marketDemand: role.marketDemand,
        interests,
        skillScores: scoreBySkill,
        requiredSkills: role.requiredSkills,
        aspiration: 0.8,
        feasibility: 0.75,
        personalityFit: 0.7,
      }),
    )
    .sort((left, right) => right.weightedScore - left.weightedScore || left.roleId.localeCompare(right.roleId));
  const targetRoleId = input.targetRoleId ?? matches[0]?.roleId ?? getRoles()[0].id;
  await rebuildRoadmap(client, user.id, {
    targetRoleId,
    explorationOnly: Boolean(discovery),
  });
  const hydrated = await getHydratedProfile({ userId: user.id, client });
  if (!hydrated) throw new Error("Failed to hydrate onboarding profile");
  return hydrated;
}

export async function updateProfilePreferences(
  userId: string,
  input: Partial<{
    name: string;
    educationLevel: string;
    degree: string;
    yearOfStudy: number;
    careerGoal: string;
    interests: string[];
    preferredTrack: string;
    weeklyHours: number;
    targetWeeks: number;
    learningStyle: string;
    financialBand: string;
    riskTolerance: string;
    locationPref: string;
    remotePref: boolean;
    motivationIntensity: string;
    notificationsMuted: boolean;
    replan: boolean;
  }>,
  client: PrismaClient = defaultClient,
): Promise<HydratedProfile | null> {
  await ensureDemoData(client);
  const { replan, interests, ...fields } = input;
  await client.userProfile.update({
    where: { id: userId },
    data: {
      ...fields,
      ...(interests ? { interestsJson: JSON.stringify(interests) } : {}),
    },
  });
  if (replan || fields.weeklyHours !== undefined || fields.targetWeeks !== undefined || interests || fields.preferredTrack) {
    await rebuildRoadmap(client, userId);
  }
  return getHydratedProfile({ userId, client });
}

export async function deleteUserProfile(
  userId: string,
  client: PrismaClient = defaultClient,
): Promise<boolean> {
  const profile = await client.userProfile.findUnique({ where: { id: userId } });
  if (!profile || profile.isDemoPersona) return false;
  const roadmapIds = (
    await client.roadmap.findMany({ where: { userId }, select: { id: true } })
  ).map((roadmap) => roadmap.id);
  await client.$transaction(async (tx) => {
    await tx.roadmapItem.deleteMany({ where: { roadmapId: { in: roadmapIds } } });
    await tx.userBadge.deleteMany({ where: { userId } });
    await tx.xpEvent.deleteMany({ where: { userId } });
    await tx.savedHackathon.deleteMany({ where: { userId } });
    await tx.savedProject.deleteMany({ where: { userId } });
    await tx.roadmap.deleteMany({ where: { userId } });
    await tx.assessmentAttempt.deleteMany({ where: { userId } });
    await tx.userSkill.deleteMany({ where: { userId } });
    await tx.certificate.deleteMany({ where: { userId } });
    await tx.pastCourse.deleteMany({ where: { userId } });
    await tx.mentorMessage.deleteMany({ where: { userId } });
    await tx.userProfile.delete({ where: { id: userId } });
  });
  return true;
}

export async function startAssessment(
  input: AssessmentStartInput,
  client: PrismaClient = defaultClient,
): Promise<AssessmentStartResult> {
  await ensureDemoData(client);
  const hydrated = await getHydratedProfile({ userId: input.userId, client });
  if (!hydrated) throw new Error(`Unknown userId: ${input.userId}`);
  const count = clamp(Math.trunc(input.count ?? ASSESSMENT_MIN_QUESTIONS), ASSESSMENT_MIN_QUESTIONS, ASSESSMENT_MAX_QUESTIONS);
  const generated = await generateDiagnosticQuestions({
    targetRoleId: input.targetRoleId ?? hydrated.career.primaryRoleId,
    interests: hydrated.profile.interests,
    skillScores: hydrated.scoreBySkill,
    count,
  });
  const bank = getQuestionBank();
  const byId = new Map(bank.map((question) => [question.id, question]));
  const domainQuestions = getQuestionsByDomain(input.domain);
  const selected: Array<{
    questionId: string;
    focusSkillId: string;
    difficulty: "easy" | "medium" | "hard";
    questionText: string;
    rationale: string;
    catalogQuestion: Question;
  }> = [];
  const used = new Set<string>();
  for (const candidate of generated.questions) {
    const question = byId.get(candidate.questionId);
    if (!question || question.domain !== input.domain || used.has(question.id)) continue;
    used.add(question.id);
    selected.push({
      questionId: question.id,
      focusSkillId: question.skillId,
      difficulty: question.difficulty,
      questionText: candidate.question,
      rationale: candidate.rationale,
      catalogQuestion: question,
    });
  }
  const fallbackPool = [...domainQuestions].sort((left, right) => {
    const leftScore = Object.keys(hydrated.scoreBySkill).includes(left.skillId) ? 1 : 0;
    const rightScore = Object.keys(hydrated.scoreBySkill).includes(right.skillId) ? 1 : 0;
    return rightScore - leftScore || left.difficulty.localeCompare(right.difficulty) || left.id.localeCompare(right.id);
  });
  for (const question of fallbackPool) {
    if (selected.length >= count) break;
    if (used.has(question.id)) continue;
    used.add(question.id);
    selected.push({
      questionId: question.id,
      focusSkillId: question.skillId,
      difficulty: question.difficulty,
      questionText: question.question,
      rationale: `Catalog-grounded check for ${question.skillId} in ${input.domain}.`,
      catalogQuestion: question,
    });
  }
  const selectedQuestions = selected.slice(0, count);
  const questions: AssessmentQuestionPayload[] = selectedQuestions.map((entry) => ({
    questionId: entry.questionId,
    focusSkillId: entry.focusSkillId,
    difficulty: entry.difficulty,
    question: entry.questionText,
    options: entry.catalogQuestion.options,
    targetTimeSec: entry.catalogQuestion.targetTimeSec,
    rationale: entry.rationale,
  }));
  const difficultyMix = [...new Set(questions.map((question) => question.difficulty))].join(",") || "mixed";
  return {
    userId: input.userId,
    domain: input.domain,
    aiMode: generated.aiMode,
    summary: generated.summary,
    difficultyMix,
    questions,
  };
}

export async function submitAssessment(
  input: AssessmentSubmitInput,
  client: PrismaClient = defaultClient,
): Promise<{ hydrated: HydratedProfile; comprehension: ComprehensionResult; attemptId: string; award: XpAwardResult; replanned: boolean }> {
  await ensureDemoData(client);
  const bank = new Map(getQuestionBank().map((question) => [question.id, question]));
  const answers: Array<Answer & { questionId: string; focusSkillId: string }> = [];
  for (const answer of input.answers) {
    const question = bank.get(answer.questionId);
    if (!question) throw new Error(`Unknown questionId: ${answer.questionId}`);
    answers.push({
      questionId: question.id,
      focusSkillId: question.skillId,
      correct: question.correctIndex === answer.selectedIndex,
      timeSec: answer.timeSec,
      difficultyWeight: question.difficulty === "hard" ? 1.5 : question.difficulty === "medium" ? 1.2 : 1,
    });
  }
  const comprehension = computeComprehension(answers);
  const domainCounts = new Map<string, number>();
  for (const answer of answers) {
    const question = bank.get(answer.questionId)!;
    domainCounts.set(question.domain, (domainCounts.get(question.domain) ?? 0) + 1);
  }
  const domain = [...domainCounts.entries()].sort((left, right) => right[1] - left[1])[0]?.[0] ?? "python_ai";
  const attempt = await client.assessmentAttempt.create({
    data: {
      userId: input.userId,
      domain,
      difficultyMix: [...new Set(answers.map((answer) => bank.get(answer.questionId)!.difficulty))].join(","),
      totalQuestions: answers.length,
      correctCount: answers.filter((answer) => answer.correct).length,
      avgTimeSec: comprehension.avgEffectiveTimeSec,
      accuracyWeighted: comprehension.comprehensionRate,
      comprehensionRate: comprehension.comprehensionRate,
      answersJson: JSON.stringify(
        answers.map((answer) => ({
          questionId: answer.questionId,
          correct: answer.correct,
          timeSec: clamp(answer.timeSec, 3, 120),
          difficultyWeight: answer.difficultyWeight,
        })),
      ),
    },
  });
  const bySkill = new Map<string, { correct: number; total: number }>();
  for (const answer of answers) {
    const entry = bySkill.get(answer.focusSkillId) ?? { correct: 0, total: 0 };
    entry.total += 1;
    if (answer.correct) entry.correct += 1;
    bySkill.set(answer.focusSkillId, entry);
  }
  for (const [skillId, entry] of bySkill) {
    const existing = await client.userSkill.findUnique({
      where: { userId_skillId: { userId: input.userId, skillId } },
    });
    if (!existing) continue;
    const assessmentScore = roundTo((entry.correct / entry.total) * 100);
    const scored = scoreSkill({
      skillId,
      selfRating: existing.selfRating,
      assessmentScore,
      certPoints: existing.evidenceScore,
      yearsSinceAssessment: 0,
    });
    await client.userSkill.update({
      where: { id: existing.id },
      data: {
        assessmentScore,
        recencyScore: scored.recencyScore,
        compositeScore: scored.compositeScore,
        calibrationGap: scored.calibrationGap,
        lastAssessedAt: new Date(),
      },
    });
  }
  await client.userProfile.update({
    where: { id: input.userId },
    data: { comprehensionRate: comprehension.comprehensionRate },
  });
  const award = await awardXp(client, input.userId, {
    eventKey: `assessment:${attempt.id}`,
    eventType: "assessment",
    baseXp: Math.round(comprehension.comprehensionRate * 100),
    details: `Comprehension ${comprehension.comprehensionRate}`,
  });
  await rebuildRoadmap(client, input.userId, { weeklyHours: undefined, targetWeeks: undefined });
  const hydrated = await getHydratedProfile({ userId: input.userId, client });
  if (!hydrated) throw new Error("Failed to hydrate assessment result");
  return { hydrated, comprehension, attemptId: attempt.id, award, replanned: true };
}

export async function generateRoadmapForUser(
  userId: string,
  options?: {
    targetRoleId?: string | null;
    weeklyHours?: number;
    targetWeeks?: number;
  },
  client: PrismaClient = defaultClient,
): Promise<HydratedProfile | null> {
  await ensureDemoData(client);
  await rebuildRoadmap(client, userId, options);
  return getHydratedProfile({ userId, client });
}

export async function completeRoadmapQuest(
  userId: string,
  roadmapItemId: string,
  client: PrismaClient = defaultClient,
): Promise<QuestCompletionResult | null> {
  await ensureDemoData(client);
  const item = await client.roadmapItem.findUnique({ where: { id: roadmapItemId } });
  if (!item) return null;
  const roadmap = await client.roadmap.findUnique({ where: { id: item.roadmapId } });
  if (!roadmap || roadmap.userId !== userId) return null;
  if (item.completed) {
    return {
      item,
      alreadyCompleted: true,
      awardedXp: 0,
      droppedXp: 0,
      finalXp: 0,
      levelUp: null,
      skillBoosts: [],
    };
  }
  await client.roadmapItem.update({
    where: { id: item.id },
    data: { completed: true, completedAt: new Date() },
  });
  const baseXp = Math.min(Math.max(0, item.xpReward), QUEST_XP_CAP);
  const award = await awardXp(client, userId, {
    eventKey: `quest:${item.id}`,
    eventType: item.kind === "Daily" ? "micro-task" : "quest",
    baseXp,
    details: item.title,
  });
  const skillIds = parseJson<string[]>(item.skillIdsJson, []);
  const skillBoosts: Array<{ skillId: string; before: number; after: number }> = [];
  for (const skillId of skillIds) {
    const existing = await client.userSkill.findUnique({
      where: { userId_skillId: { userId, skillId } },
    });
    const before = existing?.compositeScore ?? 0;
    const after = roundTo(clamp(before + SKILL_BOOST_PER_QUEST, 0, 100));
    if (existing) {
      await client.userSkill.update({ where: { id: existing.id }, data: { compositeScore: after } });
    } else {
      await client.userSkill.create({
        data: {
          userId,
          skillId,
          selfRating: 0,
          assessmentScore: 0,
          evidenceScore: 0,
          recencyScore: 0,
          compositeScore: after,
          calibrationGap: 0,
        },
      });
    }
    skillBoosts.push({ skillId, before, after });
  }
  let levelUp: QuestCompletionResult["levelUp"] = null;
  if (award.leveledUp) {
    await client.xpEvent.create({
      data: {
        userId,
        eventKey: `level-up:${userId}:${award.level}`,
        eventType: "level-up",
        baseXp: 0,
        finalXp: 0,
        details: `Reached level ${award.level} (${award.rank})`,
      },
    });
    levelUp = { from: award.previousLevel, to: award.level, rank: award.rank };
  }
  const completed = await client.roadmapItem.findUniqueOrThrow({ where: { id: item.id } });
  return {
    item: completed,
    alreadyCompleted: false,
    awardedXp: award.awardedXp,
    droppedXp: award.droppedXp,
    finalXp: award.awardedXp,
    levelUp,
    skillBoosts,
  };
}

export async function addCertificate(
  userId: string,
  input: {
    title: string;
    issuer: string;
    yearEarned: number;
    url?: string | null;
    skills: string[];
    verificationStatus?: string;
  },
  client: PrismaClient = defaultClient,
): Promise<{ certificate: Certificate; award: XpAwardResult; hydrated: HydratedProfile }> {
  await ensureDemoData(client);
  const tier = resolveCredibilityTier({
    issuer: input.issuer,
    verificationStatus: input.verificationStatus,
  });
  const credibility = credibilityScore(tier);
  const certificate = await client.certificate.create({
    data: {
      userId,
      title: input.title,
      issuer: input.issuer,
      yearEarned: input.yearEarned,
      url: input.url ?? "",
      credibilityTier: tier,
      credibilityScore: credibility,
      skillsJson: JSON.stringify(input.skills),
      verificationStatus: input.verificationStatus ?? "verified",
      xpAwarded: 0,
    },
  });
  const award = await awardXp(client, userId, {
    eventKey: `certificate:${certificate.id}`,
    eventType: "certificate",
    baseXp: Math.round(credibility / 2),
    details: certificate.title,
  });
  await client.certificate.update({
    where: { id: certificate.id },
    data: { xpAwarded: award.awardedXp },
  });
  const certPoints = certificateEvidencePoints([
    {
      title: certificate.title,
      issuer: certificate.issuer,
      yearEarned: certificate.yearEarned,
      tier,
      verificationStatus: certificate.verificationStatus,
    },
  ]);
  for (const skillId of input.skills) {
    const existing = await client.userSkill.findUnique({
      where: { userId_skillId: { userId, skillId } },
    });
    if (!existing) continue;
    const scored = scoreSkill({
      skillId,
      selfRating: existing.selfRating,
      assessmentScore: existing.assessmentScore > 0 ? existing.assessmentScore : null,
      certPoints,
    });
    await client.userSkill.update({
      where: { id: existing.id },
      data: { evidenceScore: scored.evidenceScore, compositeScore: scored.compositeScore },
    });
  }
  const hydrated = await getHydratedProfile({ userId, client });
  if (!hydrated) throw new Error("Failed to hydrate certificate result");
  return { certificate, award, hydrated };
}

export async function addPastCourse(
  userId: string,
  input: {
    title: string;
    category: string;
    stageLabel: string;
    yearTaken: number;
    notes: string;
  },
  client: PrismaClient = defaultClient,
): Promise<{ course: PastCourse; hydrated: HydratedProfile }> {
  await ensureDemoData(client);
  const latent = latentAffinitySignals([input]);
  const course = await client.pastCourse.create({
    data: {
      userId,
      ...input,
      latentSkillsJson: JSON.stringify(
        latent.map((signal) => ({
          axis: signal.targetAxis,
          weight: signal.score,
          verified: signal.verified,
        })),
      ),
    },
  });
  await rebuildRoadmap(client, userId);
  const hydrated = await getHydratedProfile({ userId, client });
  if (!hydrated) throw new Error("Failed to hydrate past course result");
  return { course, hydrated };
}

export async function projectAction(
  userId: string,
  projectId: string,
  action: "save" | "start" | "submit",
  input: { repoUrl?: string; notes?: string },
  client: PrismaClient = defaultClient,
): Promise<{ saved: SavedProject; award?: XpAwardResult; hydrated: HydratedProfile }> {
  await ensureDemoData(client);
  const project = getProjectById(projectId);
  if (!project) throw new Error(`Unknown projectId: ${projectId}`);
  const status = action === "save" ? "planned" : action === "start" ? "in-progress" : "submitted";
  const existingProject = await client.savedProject.findFirst({
    where: { userId, projectId },
  });
  const saved = existingProject
    ? await client.savedProject.update({
        where: { id: existingProject.id },
        data: {
          status,
          ...(input.repoUrl ? { repoUrl: input.repoUrl } : {}),
          ...(input.notes ? { notes: input.notes } : {}),
        },
      })
    : await client.savedProject.create({
        data: {
          userId,
          projectId,
          status,
          repoUrl: input.repoUrl ?? null,
          notes: input.notes ?? null,
        },
      });
  let award: XpAwardResult | undefined;
  if (action === "submit") {
    award = await awardXp(client, userId, {
      eventKey: `project:${userId}:${projectId}`,
      eventType: "project",
      baseXp: Math.min(project.xpReward, QUEST_XP_CAP),
      details: project.title,
    });
    for (const skillId of project.skillIds) {
      const existing = await client.userSkill.findUnique({
        where: { userId_skillId: { userId, skillId } },
      });
      if (!existing) continue;
      await client.userSkill.update({
        where: { id: existing.id },
        data: {
          compositeScore: roundTo(clamp(existing.compositeScore + SKILL_BOOST_PER_QUEST, 0, 100)),
        },
      });
    }
    await client.savedProject.update({
      where: { id: saved.id },
      data: { xpAwarded: award.awardedXp },
    });
  }
  const hydrated = await getHydratedProfile({ userId, client });
  if (!hydrated) throw new Error("Failed to hydrate project result");
  return { saved, award, hydrated };
}

export async function hackathonAction(
  userId: string,
  hackathonId: string,
  action: "save" | "submit" | "certificate",
  input: { submissionUrl?: string; certificateEarned?: boolean },
  client: PrismaClient = defaultClient,
): Promise<{ saved: SavedHackathon; award?: XpAwardResult; certificate?: Certificate }> {
  await ensureDemoData(client);
  const hackathon = getHackathonById(hackathonId);
  if (!hackathon) throw new Error(`Unknown hackathonId: ${hackathonId}`);
  const status = action === "save" ? "saved" : "submitted";
  const existingHackathon = await client.savedHackathon.findFirst({
    where: { userId, hackathonId },
  });
  const saved = existingHackathon
    ? await client.savedHackathon.update({
        where: { id: existingHackathon.id },
        data: {
          status,
          ...(input.submissionUrl ? { submissionUrl: input.submissionUrl } : {}),
          ...(action === "certificate" ? { certificateEarned: true } : {}),
        },
      })
    : await client.savedHackathon.create({
        data: {
          userId,
          hackathonId,
          status,
          submissionUrl: input.submissionUrl ?? null,
          certificateEarned: action === "certificate" || input.certificateEarned === true,
        },
      });
  let award: XpAwardResult | undefined;
  if (action === "submit") {
    award = await awardXp(client, userId, {
      eventKey: `hackathon:${userId}:${hackathonId}`,
      eventType: "hackathon",
      baseXp: Math.round(hackathon.reputationScore / 2),
      details: hackathon.name,
    });
  }
  let certificate: Certificate | undefined;
  if (action === "certificate") {
    const result = await addCertificate(
      userId,
      {
        title: `${hackathon.name} Participation Certificate`,
        issuer: hackathon.organizer,
        yearEarned: REFERENCE_YEAR,
        skills: hackathon.skillsRewarded,
        verificationStatus: "verified",
      },
      client,
    );
    certificate = result.certificate;
    award = result.award;
  }
  return { saved, award, certificate };
}

export async function simulateForUser(
  userId: string,
  input: {
    plusHours?: number;
    targetWeeks?: number;
    trackSwitch?: "no-switch" | "job" | "mtech-ms" | "freelance";
    financialBandOptIn?: boolean;
  },
  client: PrismaClient = defaultClient,
) {
  await ensureDemoData(client);
  const hydrated = await getHydratedProfile({ userId, client });
  if (!hydrated) throw new Error(`Unknown userId: ${userId}`);
  const simulation = simulate({
    baseline: hydrated.simulationBaseline,
    plusHours: input.plusHours,
    targetWeeks: input.targetWeeks,
    trackSwitch: input.trackSwitch,
    financialBandOptIn: input.financialBandOptIn,
  });
  const narrative = await generateSimulatorNarrative({
    targetRoleId: simulation.targetRoleId,
    readiness: simulation.readiness,
    readinessDelta: simulation.readinessDelta,
    hoursPerWeek: simulation.hoursPerWeek,
    effectiveWeeks: simulation.effectiveWeeks,
    plusHours: input.plusHours ?? 0,
    trackSwitch: simulation.trackSwitch,
    trackName: simulation.trackName,
    financialBand: simulation.financialBand,
    financialNote: simulation.financialNote,
    disclaimer: simulation.disclaimer,
    alerts: simulation.alerts,
  });
  return { simulation, narrative };
}

export async function mentorChat(
  userId: string,
  input: {
    mode: "mentor" | "interview-prep";
    message?: string;
    roleId?: string;
    count?: number;
  },
  client: PrismaClient = defaultClient,
) {
  await ensureDemoData(client);
  const hydrated = await getHydratedProfile({ userId, client });
  if (!hydrated) throw new Error(`Unknown userId: ${userId}`);
  const roleId = input.roleId ?? hydrated.career.targetRoleId ?? hydrated.career.primaryRoleId;
  const userMessage = await client.mentorMessage.create({
    data: {
      userId,
      role: "user",
      content: input.message ?? "Give me interview preparation questions.",
      metaJson: JSON.stringify({ mode: input.mode }),
    },
  });
  const voiceIntensity = hydrated.profile.motivationIntensity.toLowerCase() as
    | "gentle"
    | "standard"
    | "hardcore";
  const reply =
    input.mode === "interview-prep"
      ? await generateInterviewPrep({
          roleId,
          targetRoleId: roleId,
          skillIds: Object.keys(hydrated.scoreBySkill).slice(0, 6),
          count: input.count ?? 4,
          experienceLevel: hydrated.profile.educationLevel,
        })
      : await generateMentorReply({
          message: input.message ?? "",
          targetRoleId: roleId,
          personaId: hydrated.profile.personaKey,
          skillIds: Object.keys(hydrated.scoreBySkill).slice(0, 6),
          gapSkillIds: hydrated.skillGaps.gaps.slice(0, 4).map((gap) => gap.skillId),
          voiceIntensity,
          financialBandOptIn: false,
        });
  const assistantMessage = await client.mentorMessage.create({
    data: {
      userId,
      role: "assistant",
      content: "headline" in reply ? reply.headline : reply.message,
      metaJson: JSON.stringify(reply),
    },
  });
  const messages = await client.mentorMessage.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });
  return { reply, messages, userMessage, assistantMessage };
}
