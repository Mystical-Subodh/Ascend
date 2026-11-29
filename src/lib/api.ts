import { NextResponse } from "next/server";
import { z } from "zod";

import {
  getHackathonById,
  getProjectById,
  getQuestionBank,
  getRoleById,
  getSkillById,
  getOpportunities,
} from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { ensureDemoData } from "@/lib/profileService";

const has = (lookup: (id: string) => unknown) => (id: string) => Boolean(lookup(id));

export const catalogIds = {
  roleId: z.string().min(1).refine(has(getRoleById), "Unknown roleId"),
  skillId: z.string().min(1).refine(has(getSkillById), "Unknown skillId"),
  projectId: z.string().min(1).refine(has(getProjectById), "Unknown projectId"),
  hackathonId: z.string().min(1).refine(has(getHackathonById), "Unknown hackathonId"),
  trackId: z
    .string()
    .min(1)
    .refine(
      has((id) => getOpportunities().careerTracks.find((track) => track.id === id)),
      "Unknown trackId",
    ),
  questionId: z
    .string()
    .min(1)
    .refine(has((id) => getQuestionBank().find((question) => question.id === id)), "Unknown questionId"),
};

export const profileLocator = {
  userId: z.string().min(1).optional(),
  personaKey: z.string().min(1).optional(),
};

export class ApiHttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function apiOk(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function apiErrorResponse(error: unknown): NextResponse {
  if (error instanceof ApiHttpError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof z.ZodError) {
    return NextResponse.json(
      { error: "Invalid request", issues: error.issues },
      { status: 400 },
    );
  }
  const message = error instanceof Error ? error.message : "Internal server error";
  return NextResponse.json({ error: message }, { status: 500 });
}

export function parseQuery<S extends z.ZodTypeAny>(
  request: Request,
  schema: S,
): z.infer<S> {
  const url = new URL(request.url);
  const raw = Object.fromEntries(url.searchParams.entries());
  const result = schema.safeParse(raw);
  if (!result.success) throw result.error;
  return result.data;
}

export async function parseBody<S extends z.ZodTypeAny>(
  request: Request,
  schema: S,
): Promise<z.infer<S>> {
  const raw = await request.json().catch(() => null);
  const result = schema.safeParse(raw);
  if (!result.success) throw result.error;
  return result.data;
}

export async function resolveUserId(
  input: { userId?: string; personaKey?: string },
  client = prisma,
): Promise<string> {
  await ensureDemoData(client);
  if (input.userId) {
    const profile = await client.userProfile.findUnique({
      where: { id: input.userId },
      select: { id: true },
    });
    if (!profile) throw new ApiHttpError(404, `Unknown userId: ${input.userId}`);
    return profile.id;
  }
  if (input.personaKey) {
    const profile = await client.userProfile.findUnique({
      where: { personaKey: input.personaKey },
      select: { id: true },
    });
    if (!profile) throw new ApiHttpError(404, `Unknown personaKey: ${input.personaKey}`);
    return profile.id;
  }
  const first = await client.userProfile.findFirst({
    where: { isDemoPersona: true },
    orderBy: { personaKey: "asc" },
    select: { id: true },
  });
  if (!first) throw new ApiHttpError(404, "No profile available");
  return first.id;
}

export async function profileRequest(
  request: Request,
  client = prisma,
): Promise<{ userId: string }> {
  const url = new URL(request.url);
  const userId = url.searchParams.get("userId") ?? undefined;
  const personaKey = url.searchParams.get("personaKey") ?? undefined;
  return { userId: await resolveUserId({ userId, personaKey }, client) };
}
