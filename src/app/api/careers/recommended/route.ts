import { z } from "zod";

import {
  ApiHttpError,
  apiErrorResponse,
  apiOk,
  catalogIds,
  parseBody,
  parseQuery,
  resolveUserId,
} from "@/lib/api";
import { generateCareerInsight } from "@/lib/ai";
import { getHydratedProfile } from "@/lib/profileService";

export const dynamic = "force-dynamic";

const QuerySchema = z
  .object({
    userId: z.string().min(1).optional(),
    personaKey: z.string().min(1).optional(),
  })
  .strict();

const BodySchema = z
  .object({
    userId: z.string().min(1).optional(),
    personaKey: z.string().min(1).optional(),
    targetRoleId: catalogIds.roleId.optional().nullable(),
  })
  .strict();

export async function GET(request: Request) {
  try {
    const query = parseQuery(request, QuerySchema);
    const userId = await resolveUserId(query);
    const hydrated = await getHydratedProfile({ userId });
    if (!hydrated) throw new ApiHttpError(404, "Profile not found");
    return apiOk({ career: hydrated.career, radar: hydrated.radar.targetRole });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await parseBody(request, BodySchema);
    const userId = await resolveUserId(body);
    const hydrated = await getHydratedProfile({ userId });
    if (!hydrated) throw new ApiHttpError(404, "Profile not found");
    const insight = await generateCareerInsight({
      goalClarity: hydrated.profile.careerGoal,
      interests: hydrated.profile.interests,
      targetRoleId: body.targetRoleId ?? hydrated.career.primaryRoleId,
      personalityFit: 0.7,
      feasibility: hydrated.roadmap
        ? Math.max(0, 1 - hydrated.roadmap.requiredHoursPerWeek / 35)
        : 0.7,
      skillScores: hydrated.scoreBySkill,
      personaId: hydrated.profile.personaKey,
    });
    return apiOk({
      matches: hydrated.career.matches,
      discovery: hydrated.career.discovery,
      interestSplit: hydrated.career.interestSplit,
      insight,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
