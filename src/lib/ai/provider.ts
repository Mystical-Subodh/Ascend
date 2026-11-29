import { z } from "zod";

import { FALLBACKS } from "./fallback";
import { buildAiPrompt } from "./prompts";
import {
  AI_SCHEMAS,
  AiProviderSchema,
  type AiOperation,
  type AiOperationInputMap,
  type AiOperationResultMap,
  type AiProvider,
  type CareerInsightInput,
  type DiagnosticQuestionsInput,
  type GapCommentaryInput,
  type InterviewPrepInput,
  type MentorReplyInput,
  type RoadmapEnrichmentInput,
  type SimulatorNarrativeInput,
} from "./schemas";

type LiveProvider = Exclude<AiProvider, "mock">;

interface AiConfig {
  provider: AiProvider;
  model: string;
  key: string | null;
}

interface LiveConfig {
  provider: LiveProvider;
  model: string;
  key: string;
}

interface AiPrompt {
  system: string;
  user: string;
}

export interface AiStatus {
  activeProvider: AiProvider;
  configured: boolean;
}

const PROVIDER_ENV: Record<LiveProvider, string> = {
  gemini: "GEMINI_API_KEY",
  openai: "OPENAI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
  groq: "GROQ_API_KEY",
};

const DEFAULT_MODELS: Record<LiveProvider, string> = {
  gemini: "gemini-2.0-flash",
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-haiku-latest",
  openrouter: "openai/gpt-4o-mini",
  groq: "llama-3.3-70b-versatile",
};

class StructuredOutputError extends Error {}

function readConfig(): AiConfig {
  const rawProvider = (process.env.LLM_PROVIDER ?? "mock").trim().toLowerCase();
  const parsedProvider = AiProviderSchema.safeParse(rawProvider);
  const provider: AiProvider = parsedProvider.success ? parsedProvider.data : "mock";
  const model =
    process.env.LLM_MODEL?.trim() ||
    (provider === "mock" ? "none" : DEFAULT_MODELS[provider as LiveProvider]);
  const key =
    provider === "mock"
      ? null
      : process.env[PROVIDER_ENV[provider as LiveProvider]]?.trim() || null;
  return { provider, model, key };
}

export function getAiStatus(): AiStatus {
  const config = readConfig();
  return {
    activeProvider: config.provider,
    configured: config.provider === "mock" || config.key !== null,
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asText(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
): Promise<unknown> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    throw new Error(`AI provider request failed with status ${response.status}`);
  }
  return response.json();
}

function completionText(config: LiveConfig, data: unknown): string {
  const root = asRecord(data);
  if (config.provider === "gemini") {
    const candidate = asRecord(asArray(root?.candidates)[0]);
    const content = asRecord(candidate?.content);
    const parts = asArray(content?.parts)
      .map((part) => asText(asRecord(part)?.text))
      .filter((part): part is string => Boolean(part));
    const text = parts.join("").trim();
    if (!text) throw new StructuredOutputError("Gemini returned no text content");
    return text;
  }
  if (config.provider === "anthropic") {
    const blocks = asArray(root?.content)
      .filter((block) => asText(asRecord(block)?.type) === "text")
      .map((block) => asText(asRecord(block)?.text))
      .filter((block): block is string => Boolean(block));
    const text = blocks.join("").trim();
    if (!text) throw new StructuredOutputError("Anthropic returned no text content");
    return text;
  }
  const message = asRecord(asRecord(asArray(root?.choices)[0])?.message);
  const text = asText(message?.content)?.trim();
  if (!text) throw new StructuredOutputError("Chat provider returned no text content");
  return text;
}

function parseJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const candidates = [trimmed];
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) candidates.push(fenced[1].trim());
  const open = trimmed.indexOf("{");
  const close = trimmed.lastIndexOf("}");
  if (open >= 0 && close > open) candidates.push(trimmed.slice(open, close + 1));
  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate) as unknown;
    } catch {
      continue;
    }
  }
  throw new StructuredOutputError("Model response was not valid JSON");
}

function formatIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 8)
    .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
    .join("; ");
}

function userPrompt(prompt: AiPrompt, retryNote: string | null): string {
  return retryNote
    ? `${prompt.user}\n\nValidation retry: ${retryNote.slice(0, 800)}\nReturn corrected JSON only.`
    : prompt.user;
}

function chatRequestBody(config: LiveConfig, prompt: AiPrompt, retryNote: string | null) {
  return {
    model: config.model,
    messages: [
      { role: "system", content: prompt.system },
      { role: "user", content: userPrompt(prompt, retryNote) },
    ],
    response_format: { type: "json_object" },
    temperature: 0.2,
  };
}

async function requestCompletion(
  config: LiveConfig,
  prompt: AiPrompt,
  retryNote: string | null,
): Promise<string> {
  if (config.provider === "gemini") {
    const data = await postJson(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent`,
      { "x-goog-api-key": config.key },
      {
        systemInstruction: { parts: [{ text: prompt.system }] },
        contents: [{ role: "user", parts: [{ text: userPrompt(prompt, retryNote) }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
      },
    );
    return completionText(config, data);
  }

  if (config.provider === "anthropic") {
    const data = await postJson(
      "https://api.anthropic.com/v1/messages",
      {
        "x-api-key": config.key,
        "anthropic-version": "2023-06-01",
      },
      {
        model: config.model,
        max_tokens: 2048,
        system: prompt.system,
        messages: [{ role: "user", content: userPrompt(prompt, retryNote) }],
      },
    );
    return completionText(config, data);
  }

  const body = chatRequestBody(config, prompt, retryNote);
  if (config.provider === "openai") {
    return completionText(
      config,
      await postJson(
        "https://api.openai.com/v1/chat/completions",
        { authorization: `Bearer ${config.key}` },
        body,
      ),
    );
  }
  if (config.provider === "openrouter") {
    return completionText(
      config,
      await postJson(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          authorization: `Bearer ${config.key}`,
          "HTTP-Referer": "https://ascend.local",
          "X-Title": "ASCEND",
        },
        body,
      ),
    );
  }
  return completionText(
    config,
    await postJson(
      "https://api.groq.com/openai/v1/chat/completions",
      { authorization: `Bearer ${config.key}` },
      body,
    ),
  );
}

export async function generateStructured<K extends AiOperation>(
  operation: K,
  input: AiOperationInputMap[K],
): Promise<AiOperationResultMap[K]> {
  const fallback = () => FALLBACKS[operation](input as never) as AiOperationResultMap[K];
  const config = readConfig();
  if (config.provider === "mock" || !config.key) return fallback();

  const liveConfig: LiveConfig = {
    provider: config.provider as LiveProvider,
    model: config.model,
    key: config.key,
  };
  const prompt = buildAiPrompt(operation, input);
  const schema = AI_SCHEMAS[operation] as unknown as z.ZodType<AiOperationResultMap[K]>;
  let retryNote: string | null = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const raw = await requestCompletion(liveConfig, prompt, retryNote);
      const parsed = schema.safeParse(parseJsonObject(raw));
      if (parsed.success) {
        return { ...parsed.data, aiMode: "live" } as AiOperationResultMap[K];
      }
      retryNote = `Previous response failed validation: ${formatIssues(parsed.error)}.`;
    } catch (error) {
      if (error instanceof StructuredOutputError) {
        retryNote = error.message;
        continue;
      }
      return fallback();
    }
  }
  return fallback();
}

export function generateDiagnosticQuestions(input: DiagnosticQuestionsInput) {
  return generateStructured("diagnosticQuestions", input);
}

export function generateCareerInsight(input: CareerInsightInput) {
  return generateStructured("careerInsight", input);
}

export function generateGapCommentary(input: GapCommentaryInput) {
  return generateStructured("gapCommentary", input);
}

export function generateRoadmapEnrichment(input: RoadmapEnrichmentInput) {
  return generateStructured("roadmapEnrichment", input);
}

export function generateSimulatorNarrative(input: SimulatorNarrativeInput) {
  return generateStructured("simulatorNarrative", input);
}

export function generateInterviewPrep(input: InterviewPrepInput) {
  return generateStructured("interviewPrep", input);
}

export function generateMentorReply(input: MentorReplyInput) {
  return generateStructured("mentorReply", input);
}
