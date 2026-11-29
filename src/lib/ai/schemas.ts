import { z } from "zod";

import {
  getHackathons,
  getOpportunities,
  getPersonas,
  getProjects,
  getQuestionBank,
  getResources,
  getRoles,
  getSkills,
} from "../catalog";
import type { GapSeverity } from "../engine/types";

export const AI_OPERATIONS = [
  "diagnosticQuestions",
  "careerInsight",
  "gapCommentary",
  "roadmapEnrichment",
  "simulatorNarrative",
  "interviewPrep",
  "mentorReply",
] as const;

export type AiOperation = (typeof AI_OPERATIONS)[number];

export const AI_PROVIDERS = [
  "mock",
  "gemini",
  "openai",
  "anthropic",
  "openrouter",
  "groq",
] as const;

export const AiProviderSchema = z.enum(AI_PROVIDERS);
export type AiProvider = z.infer<typeof AiProviderSchema>;

export const AiModeSchema = z.enum(["simulated", "live"]);
export type AiMode = z.infer<typeof AiModeSchema>;

export const GapSeveritySchema = z.enum(["critical", "high", "medium", "low"]);

export const FinancialBandSchema = z.enum(["Free", "Low", "Medium", "High"]);

function idSchema(ids: Set<string>, label: string) {
  return z
    .string()
    .min(1)
    .refine((id) => ids.has(id), `${label} must be a valid catalog ID`);
}

const skillIdSchema = idSchema(new Set(getSkills().map((item) => item.id)), "skillId");
const roleIdSchema = idSchema(new Set(getRoles().map((item) => item.id)), "roleId");
const resourceIdSchema = idSchema(
  new Set(getResources().map((item) => item.id)),
  "resourceId",
);
const projectIdSchema = idSchema(
  new Set(getProjects().map((item) => item.id)),
  "projectId",
);
const questionIdSchema = idSchema(
  new Set(getQuestionBank().map((item) => item.id)),
  "questionId",
);
const hackathonIdSchema = idSchema(
  new Set(getHackathons().map((item) => item.id)),
  "hackathonId",
);
const jobIdSchema = idSchema(
  new Set(getOpportunities().jobs.map((item) => item.id)),
  "jobId",
);
const trackIdSchema = idSchema(
  new Set(getOpportunities().careerTracks.map((item) => item.id)),
  "trackId",
);
const personaIdSchema = idSchema(
  new Set(getPersonas().map((item) => item.id)),
  "personaId",
);

const boundedText = (min: number, max: number) => z.string().trim().min(min).max(max);

export const DiagnosticQuestionSetSchema = z
  .object({
    aiMode: AiModeSchema,
    summary: boundedText(24, 500),
    questions: z
      .array(
        z
          .object({
            questionId: questionIdSchema,
            focusSkillId: skillIdSchema,
            difficulty: z.enum(["easy", "medium", "hard"]),
            question: boundedText(8, 300),
            rationale: boundedText(16, 320),
          })
          .strict(),
      )
      .min(1)
      .max(8),
  })
  .strict();
export type DiagnosticQuestionSet = z.infer<typeof DiagnosticQuestionSetSchema>;

export const CareerInsightSchema = z
  .object({
    aiMode: AiModeSchema,
    headline: boundedText(8, 140),
    summary: boundedText(40, 700),
    recommendedRoleIds: z.array(roleIdSchema).min(1).max(4),
    focusSkillIds: z.array(skillIdSchema).min(1).max(6),
    evidenceNote: boundedText(12, 320),
    nextAction: boundedText(12, 320),
  })
  .strict();
export type CareerInsight = z.infer<typeof CareerInsightSchema>;

export const GapCommentarySchema = z
  .object({
    aiMode: AiModeSchema,
    summary: boundedText(30, 600),
    commentaries: z
      .array(
        z
          .object({
            skillId: skillIdSchema,
            severity: GapSeveritySchema,
            message: boundedText(20, 420),
            action: boundedText(12, 320),
          })
          .strict(),
      )
      .min(1)
      .max(8),
  })
  .strict();
export type GapCommentary = z.infer<typeof GapCommentarySchema>;

export const RoadmapEnrichmentSchema = z
  .object({
    aiMode: AiModeSchema,
    summary: boundedText(30, 700),
    phases: z
      .array(
        z
          .object({
            phaseNumber: z.number().int().min(1).max(4),
            title: boundedText(4, 140),
            note: boundedText(20, 420),
            resourceIds: z.array(resourceIdSchema).max(3),
            projectId: projectIdSchema.nullable(),
          })
          .strict(),
      )
      .min(1)
      .max(4),
  })
  .strict();
export type RoadmapEnrichment = z.infer<typeof RoadmapEnrichmentSchema>;

export const SimulatorNarrativeSchema = z
  .object({
    aiMode: AiModeSchema,
    headline: boundedText(8, 140),
    narrative: boundedText(40, 700),
    tradeOff: boundedText(20, 420),
    nextAction: boundedText(12, 320),
    financialBand: FinancialBandSchema.nullable().optional(),
    disclaimer: boundedText(1, 300).nullable().optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.financialBand && !value.disclaimer) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["disclaimer"],
        message: "financialBand requires the exact cost disclaimer",
      });
    }
  });
export type SimulatorNarrative = z.infer<typeof SimulatorNarrativeSchema>;

export const InterviewPrepSetSchema = z
  .object({
    aiMode: AiModeSchema,
    roleId: roleIdSchema,
    headline: boundedText(8, 140),
    questions: z
      .array(
        z
          .object({
            questionId: questionIdSchema.optional(),
            focusSkillId: skillIdSchema,
            question: boundedText(10, 320),
            whyItMatters: boundedText(16, 320),
            answerHint: boundedText(16, 420),
          })
          .strict(),
      )
      .min(1)
      .max(6),
  })
  .strict();
export type InterviewPrepSet = z.infer<typeof InterviewPrepSetSchema>;

export const MentorReplySchema = z
  .object({
    aiMode: AiModeSchema,
    message: boundedText(30, 900),
    suggestions: z
      .array(
        z
          .object({
            label: boundedText(4, 120),
            detail: boundedText(12, 320),
            skillId: skillIdSchema.optional(),
            resourceId: resourceIdSchema.optional(),
            projectId: projectIdSchema.optional(),
            roleId: roleIdSchema.optional(),
            hackathonId: hackathonIdSchema.optional(),
            jobId: jobIdSchema.optional(),
            trackId: trackIdSchema.optional(),
            personaId: personaIdSchema.optional(),
          })
          .strict(),
      )
      .min(1)
      .max(3),
    followUpQuestion: boundedText(10, 260),
  })
  .strict();
export type MentorReply = z.infer<typeof MentorReplySchema>;

export interface DiagnosticQuestionsInput {
  goalClarity?: string;
  interests?: string[];
  targetRoleId?: string | null;
  skillScores?: Record<string, number>;
  count?: number;
}

export interface CareerInsightInput {
  goalClarity?: string;
  interests?: string[];
  targetRoleId?: string | null;
  personalityFit?: number;
  feasibility?: number;
  skillScores?: Record<string, number>;
  personaId?: string | null;
}

export interface GapCommentaryInput {
  targetRoleId?: string | null;
  gaps?: Array<{
    skillId: string;
    current?: number;
    target?: number;
    severity?: GapSeverity;
    weightedGap?: number;
    estimatedHours?: number;
  }>;
  skillScores?: Record<string, number>;
}

export interface RoadmapEnrichmentInput {
  targetRoleId?: string | null;
  plan?: {
    targetRoleId?: string | null;
    feasibilityStatus?: string;
    assumption?: string;
    alerts?: string[];
    items?: Array<{
      kind?: string;
      phaseNumber?: number;
      title?: string;
      description?: string;
      skillIds?: string[];
      resourceIds?: string[];
      projectId?: string | null;
    }>;
  };
  skillScores?: Record<string, number>;
}

export interface SimulatorNarrativeInput {
  targetRoleId?: string | null;
  readiness?: number;
  readinessDelta?: number;
  hoursPerWeek?: number;
  effectiveWeeks?: number;
  plusHours?: number;
  trackSwitch?: string;
  trackName?: string | null;
  financialBand?: string | null;
  financialNote?: string | null;
  disclaimer?: string | null;
  alerts?: string[];
}

export interface InterviewPrepInput {
  targetRoleId?: string | null;
  roleId?: string | null;
  skillIds?: string[];
  count?: number;
  experienceLevel?: string;
}

export interface MentorReplyInput {
  message?: string;
  targetRoleId?: string | null;
  personaId?: string | null;
  skillIds?: string[];
  gapSkillIds?: string[];
  voiceIntensity?: "gentle" | "standard" | "hardcore";
  financialBandOptIn?: boolean;
}

export interface AiOperationInputMap {
  diagnosticQuestions: DiagnosticQuestionsInput;
  careerInsight: CareerInsightInput;
  gapCommentary: GapCommentaryInput;
  roadmapEnrichment: RoadmapEnrichmentInput;
  simulatorNarrative: SimulatorNarrativeInput;
  interviewPrep: InterviewPrepInput;
  mentorReply: MentorReplyInput;
}

export interface AiOperationResultMap {
  diagnosticQuestions: DiagnosticQuestionSet;
  careerInsight: CareerInsight;
  gapCommentary: GapCommentary;
  roadmapEnrichment: RoadmapEnrichment;
  simulatorNarrative: SimulatorNarrative;
  interviewPrep: InterviewPrepSet;
  mentorReply: MentorReply;
}

export const AI_SCHEMAS = {
  diagnosticQuestions: DiagnosticQuestionSetSchema,
  careerInsight: CareerInsightSchema,
  gapCommentary: GapCommentarySchema,
  roadmapEnrichment: RoadmapEnrichmentSchema,
  simulatorNarrative: SimulatorNarrativeSchema,
  interviewPrep: InterviewPrepSetSchema,
  mentorReply: MentorReplySchema,
} as const;
