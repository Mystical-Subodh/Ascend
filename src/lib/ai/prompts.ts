import {
  getHackathons,
  getOpportunities,
  getProjects,
  getQuestionBank,
  getResources,
  getRoles,
  getSkills,
} from "../catalog";
import type { AiOperation, AiOperationInputMap } from "./schemas";

export const AI_SYSTEM_PROMPT = [
  "You are ASCEND's structured career coach.",
  "Return one JSON object only, with no markdown, prose, comments, or extra keys.",
  "Set aiMode to \"live\".",
  "Use only catalog IDs supplied in the context. Never invent IDs, URLs, jobs, hackathons, resources, or prices.",
  "If a requested item cannot be grounded in the catalog, omit it rather than guessing.",
  "Use respectful coaching language: label the gap or evidence need, never the person.",
  "Never include API keys, secrets, credentials, or environment values in the output.",
  "Coarse financial bands are limited to Free, Low, Medium, and High; include the exact disclaimer whenever a band is present.",
].join(" ");

const RESPONSE_SHAPES: Record<AiOperation, string> = {
  diagnosticQuestions:
    '{ "aiMode": "live", "summary": string, "questions": [{ "questionId": string, "focusSkillId": string, "difficulty": "easy"|"medium"|"hard", "question": string, "rationale": string }] }',
  careerInsight:
    '{ "aiMode": "live", "headline": string, "summary": string, "recommendedRoleIds": string[], "focusSkillIds": string[], "evidenceNote": string, "nextAction": string }',
  gapCommentary:
    '{ "aiMode": "live", "summary": string, "commentaries": [{ "skillId": string, "severity": "critical"|"high"|"medium"|"low", "message": string, "action": string }] }',
  roadmapEnrichment:
    '{ "aiMode": "live", "summary": string, "phases": [{ "phaseNumber": 1|2|3|4, "title": string, "note": string, "resourceIds": string[], "projectId": string|null }] }',
  simulatorNarrative:
    '{ "aiMode": "live", "headline": string, "narrative": string, "tradeOff": string, "nextAction": string, "financialBand"?: "Free"|"Low"|"Medium"|"High"|null, "disclaimer"?: string|null }',
  interviewPrep:
    '{ "aiMode": "live", "roleId": string, "headline": string, "questions": [{ "questionId"?: string, "focusSkillId": string, "question": string, "whyItMatters": string, "answerHint": string }] }',
  mentorReply:
    '{ "aiMode": "live", "message": string, "suggestions": [{ "label": string, "detail": string, "skillId"?: string, "resourceId"?: string, "projectId"?: string, "roleId"?: string, "hackathonId"?: string, "jobId"?: string, "trackId"?: string, "personaId"?: string }], "followUpQuestion": string }',
};

const CATALOG_CONTEXT = [
  `skillIds: ${getSkills()
    .map((item) => item.id)
    .join(", ")}`,
  `roleIds: ${getRoles()
    .map((item) => item.id)
    .join(", ")}`,
  `resourceIds: ${getResources()
    .map((item) => item.id)
    .join(", ")}`,
  `projectIds: ${getProjects()
    .map((item) => item.id)
    .join(", ")}`,
  `questionIds: ${getQuestionBank()
    .map((item) => item.id)
    .join(", ")}`,
  `hackathonIds: ${getHackathons()
    .map((item) => item.id)
    .join(", ")}`,
  `jobIds: ${getOpportunities()
    .jobs.map((item) => item.id)
    .join(", ")}`,
  `trackIds: ${getOpportunities()
    .careerTracks.map((item) => item.id)
    .join(", ")}`,
].join("\n");

export function buildAiPrompt<K extends AiOperation>(
  operation: K,
  input: AiOperationInputMap[K],
): { system: string; user: string } {
  const serialized = JSON.stringify(input ?? {});
  const user = [
    `Operation: ${operation}`,
    `Input: ${serialized}`,
    "Valid catalog IDs:",
    CATALOG_CONTEXT,
    `Required JSON shape: ${RESPONSE_SHAPES[operation]}`,
    "Return the JSON object now.",
  ].join("\n");
  return { system: AI_SYSTEM_PROMPT, user };
}

export const PROMPTS = {
  system: AI_SYSTEM_PROMPT,
  build: buildAiPrompt,
  responseShapes: RESPONSE_SHAPES,
} as const;
