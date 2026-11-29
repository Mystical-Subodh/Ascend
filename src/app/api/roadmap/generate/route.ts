import { z } from "zod";

import { apiErrorResponse, apiOk, catalogIds, parseBody, resolveUserId } from "@/lib/api";
import { generateRoadmapForUser } from "@/lib/profileService";

export const dynamic = "force-dynamic";

const GenerateSchema = z
  .object({
    userId: z.string().min(1).optional(),
    personaKey: z.string().min(1).optional(),
    targetRoleId: catalogIds.roleId.optional().nullable(),
    weeklyHours: z.number().int().min(1).max(35).optional(),
    targetWeeks: z.number().int().min(1).max(104).optional(),
  })
  .strict();

export async function POST(request: Request) {
  try {
    const body = await parseBody(request, GenerateSchema);
    const userId = await resolveUserId(body);
    const hydrated = await generateRoadmapForUser(
      userId,
      {
        targetRoleId: body.targetRoleId ?? undefined,
        weeklyHours: body.weeklyHours,
        targetWeeks: body.targetWeeks,
      },
    );
    if (!hydrated) throw new Error("Profile not found");
    return apiOk({ profile: hydrated }, 201);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
