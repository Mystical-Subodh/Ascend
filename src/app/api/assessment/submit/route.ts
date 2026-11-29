import { z } from "zod";

import { apiErrorResponse, apiOk, catalogIds, parseBody, resolveUserId } from "@/lib/api";
import { submitAssessment } from "@/lib/profileService";

export const dynamic = "force-dynamic";

const SubmitSchema = z
  .object({
    userId: z.string().min(1).optional(),
    personaKey: z.string().min(1).optional(),
    answers: z
      .array(
        z
          .object({
            questionId: catalogIds.questionId,
            selectedIndex: z.number().int().min(0).max(3),
            timeSec: z.number().min(-1000).max(10000),
          })
          .strict(),
      )
      .min(1)
      .max(8),
  })
  .strict();

export async function POST(request: Request) {
  try {
    const body = await parseBody(request, SubmitSchema);
    const userId = await resolveUserId(body);
    const result = await submitAssessment({ userId, answers: body.answers });
    return apiOk({
      attemptId: result.attemptId,
      comprehension: result.comprehension,
      xp: result.award,
      replanned: result.replanned,
      profile: result.hydrated,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
