import { z } from "zod";

import { ApiHttpError, apiErrorResponse, apiOk, parseBody, resolveUserId } from "@/lib/api";
import { completeRoadmapQuest, getHydratedProfile } from "@/lib/profileService";

export const dynamic = "force-dynamic";

const CompleteSchema = z
  .object({
    userId: z.string().min(1).optional(),
    personaKey: z.string().min(1).optional(),
    roadmapItemId: z.string().min(1),
  })
  .strict();

export async function POST(request: Request) {
  try {
    const body = await parseBody(request, CompleteSchema);
    const userId = await resolveUserId(body);
    const result = await completeRoadmapQuest(userId, body.roadmapItemId);
    if (!result) throw new ApiHttpError(404, "Quest not found for this profile");
    const hydrated = await getHydratedProfile({ userId });
    if (!hydrated) throw new ApiHttpError(404, "Profile not found");
    return apiOk({
      completion: result,
      progress: hydrated.progress,
      profile: hydrated,
      userId,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
