import { z } from "zod";

import { apiErrorResponse, apiOk, catalogIds, parseBody, resolveUserId } from "@/lib/api";
import { ASSESSMENT_MAX_QUESTIONS, ASSESSMENT_MIN_QUESTIONS, startAssessment } from "@/lib/profileService";

export const dynamic = "force-dynamic";

const StartSchema = z
  .object({
    userId: z.string().min(1).optional(),
    personaKey: z.string().min(1).optional(),
    domain: z.enum(["python_ai", "fullstack_web", "data_math", "uiux_design", "cs_systems", "cloud_devops"]),
    count: z.number().int().min(ASSESSMENT_MIN_QUESTIONS).max(ASSESSMENT_MAX_QUESTIONS).default(6),
    targetRoleId: catalogIds.roleId.optional().nullable(),
  })
  .strict();

export async function POST(request: Request) {
  try {
    const body = await parseBody(request, StartSchema);
    const userId = await resolveUserId(body);
    const result = await startAssessment({
      userId,
      domain: body.domain,
      count: body.count,
      targetRoleId: body.targetRoleId ?? undefined,
    });
    return apiOk(result, 201);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
