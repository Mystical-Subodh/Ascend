/** Credibility weight applied to a certificate's evidence contribution. */
export type CredibilityTier = 1 | 0.7 | 0.3;

/** Normalised skill signal used by the matcher and radar builders. */
export interface SkillScoreInput {
  skillId: string;
  selfRating: number;
  assessmentScore: number | null;
  certPoints?: number;
  verified?: boolean;
  yearsSinceAssessment?: number;
}

/** Deterministic composite score for one skill, including audit flags. */
export interface SkillScore {
  skillId: string;
  selfRating: number;
  effectiveSelfRating: number;
  assessmentScore: number | null;
  calibrationGap: number;
  calibrationWarning: boolean;
  selfWeight: number;
  evidenceScore: number;
  recencyScore: number;
  compositeScore: number;
}

/** Certificate used by the log-return evidence calculation. */
export interface CertificateEvidence {
  id?: string;
  title: string;
  issuer: string;
  yearEarned: number;
  tier?: CredibilityTier;
  expiryYear?: number;
  verificationStatus?: string;
}

/** Weak, unverified affinity inferred from an old, unrelated course. */
export interface LatentSignal {
  source: string;
  label: string;
  targetAxis: string;
  score: number;
  verified: false;
  note: string;
}

/** Minimal past-course shape used by the latent affinity mapper. */
export interface PastCourseLike {
  title: string;
  category?: string;
  yearTaken: number;
  notes?: string;
}

/** Single timed quiz response. */
export interface Answer {
  correct: boolean;
  timeSec: number;
  difficultyWeight?: number;
}

/** Comprehension, pacing and anti-guessing signals for an attempt. */
export interface ComprehensionResult {
  totalAnswers: number;
  correctAnswers: number;
  comprehensionRate: number;
  avgEffectiveTimeSec: number;
  pacingMultiplier: number;
  speedBonus: number;
  comprehensionSignal: number;
  firstAttemptBaseline: number;
}

/** Verified evidence summarised for initial placement. */
export interface PlacementEvidence {
  assessmentScores?: number[];
  certificatePoints?: number;
  completedProjects?: number;
  completedCourses?: number;
  verifiedSkillScores?: number[];
}

/** Starting XP, level and rank before any gameplay begins. */
export interface PlacementResult {
  placementXp: number;
  level: number;
  rank: Rank;
}

export type Rank = "E" | "D" | "C" | "B" | "A" | "S";

/** One axis of either radar mode; values are on a 0-100 scale. */
export interface RadarAxis {
  id: string;
  label: string;
  student: number;
  target: number;
}

export interface TargetRoleRadar {
  mode: "target-role";
  roleId: string;
  roleName: string;
  axes: RadarAxis[];
}

export interface HolisticRadar {
  mode: "holistic-career-readiness";
  axes: RadarAxis[];
}

export interface HolisticRadarInput {
  fundamentalsScore?: number;
  appliedPracticeScore?: number;
  evidenceScore?: number;
  comprehensionSignal?: number;
  streakDays?: number;
  careerReadinessScore?: number;
}

/** Everything needed to score one role without mutating catalog data. */
export interface RoleMatchInput {
  roleId: string;
  roleName: string;
  archetype: string;
  marketDemand: string;
  interests: string[];
  skillScores: Record<string, number>;
  requiredSkills: Array<{ skillId: string; weight: number; targetScore: number }>;
  aspiration: number;
  feasibility: number;
  personalityFit: number;
}

export interface RoleMatch {
  roleId: string;
  roleName: string;
  archetype: string;
  archetypeClass: string;
  direction: number;
  magnitude: number;
  readiness: number;
  readinessLabel: string;
  weightedScore: number;
}

export type ArchetypeClass =
  | "Builder"
  | "Analyst"
  | "Designer"
  | "Strategist"
  | "Operator"
  | "Specialist";

export interface DiscoveryInput {
  goalClarity: string;
  interests: string[];
}

export interface DiscoveredTrack {
  trackId: string;
  name: string;
  type: string;
  fitScore: number;
}

export interface DiscoveryResult {
  mode: "not-sure";
  targetRoleId: null;
  tracks: DiscoveredTrack[];
}

export interface InterestSplitInput {
  primary: string;
  secondary?: string | null;
  freelanceOptIn?: boolean;
  primaryWeight?: number;
  secondaryWeight?: number;
}

export interface InterestSplit {
  primary: string;
  secondary: string | null;
  primaryWeight: number;
  secondaryWeight: number;
  freelanceModifier: number;
  totalWeight: number;
}

export type GapSeverity = "critical" | "high" | "medium" | "low";

export interface SkillGap {
  skillId: string;
  current: number;
  target: number;
  weight: number;
  deficitPoints: number;
  weightedGap: number;
  severity: GapSeverity;
  estimatedHours: number;
}

export interface GapAnalysis {
  gaps: SkillGap[];
  totalHours: number;
  counts: Record<GapSeverity, number>;
}

export type QuestKind = "Weekly" | "Daily" | "Main" | "MiniProject";

export interface TimelineEvent {
  kind: "past" | "inferred" | "future";
  label: string;
  detail: string;
  year?: number;
  skillIds: string[];
}

export interface RoadmapQuest {
  kind: QuestKind;
  phaseNumber: number;
  weekStart: number;
  weekEnd: number;
  title: string;
  description: string;
  questType: string;
  skillIds: string[];
  resourceIds: string[];
  projectId: string | null;
  xpReward: number;
}

export interface RoadmapInput {
  targetRoleId: string;
  secondaryRoleId?: string | null;
  hobbyTrack?: string | null;
  freelanceTrack?: string | null;
  skillScores: Record<string, number>;
  pacingMultiplier: number;
  weeklyHours: number;
  targetWeeks: number;
  historicalEvents?: TimelineEvent[];
  inferredEvents?: TimelineEvent[];
}

export interface RoadmapPlan {
  targetRoleId: string;
  secondaryRoleId: string | null;
  hobbyTrack: string | null;
  freelanceTrack: string | null;
  pacingMultiplier: number;
  estimatedHoursNeeded: number;
  availableHoursTotal: number;
  requiredHoursPerWeek: number;
  requestedWeeks: number;
  effectiveWeeks: number;
  feasibilityStatus: "feasible" | "infeasible" | "stretched";
  feasibilityNote: string;
  alerts: string[];
  assumption: string;
  summaryAi: string;
  timeline: TimelineEvent[];
  items: RoadmapQuest[];
}

export interface XpEventInput {
  eventKey: string;
  eventType: string;
  baseXp: number;
  details?: string;
  day?: string;
  createdAt?: string;
}

export interface BadgeInput {
  level: number;
  streakDays: number;
  comprehensionRate: number;
  certificateCount: number;
  completedProjects: number;
  rolesEvaluated: number;
  holisticScore: number;
}

export interface Badge {
  badgeKey: string;
  title: string;
  description: string;
}

export type TrackSwitch = "no-switch" | "job" | "mtech-ms" | "freelance";

export interface SimulationBaseline {
  targetRoleId: string;
  readiness: number;
  estimatedHoursNeeded: number;
  weeklyHours: number;
  targetWeeks: number;
  placementXp: number;
}

export interface SimulationInput {
  baseline: SimulationBaseline;
  plusHours?: number;
  targetWeeks?: number;
  trackSwitch?: TrackSwitch;
  financialBandOptIn?: boolean;
}

export interface SimulationResult {
  targetRoleId: string;
  hoursPerWeek: number;
  effectiveWeeks: number;
  requiredHoursPerWeek: number;
  readiness: number;
  readinessDelta: number;
  projectedXp: number;
  xpDelta: number;
  trackSwitch: TrackSwitch;
  trackName: string | null;
  financialBand: string | null;
  financialNote: string | null;
  disclaimer: string | null;
  alerts: string[];
}
