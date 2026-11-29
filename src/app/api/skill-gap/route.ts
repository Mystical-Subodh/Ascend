import { z } from "zod";

import {
  ApiHttpError,
  apiErrorResponse,
  apiOk,
  catalogIds,
  parseQuery,
  resolveUserId,
} from "@/lib/api";
import { generateGapCommentary } from "@/lib/ai";
import { getHydratedProfile } from "@/lib/profileService";

export const dynamic = "force-dynamic";

const QuerySchema = z
  .object({
    userId: z.string().min(1).optional(),
    personaKey: z.string().min(1).optional(),
    targetRoleId: catalogIds.roleId.optional(),
  })
  .strict();

export async function GET(request: Request) {
  try {
    const query = parseQuery(request, QuerySchema);
    const userId = await resolveUserId(query);
    const hydrated = await getHydratedProfile({ userId });
    if (!hydrated) throw new ApiHttpError(404, "Profile not found");
    const commentary = await generateGapCommentary({
      targetRoleId: query.targetRoleId ?? hydrated.skillGaps.targetRoleId,
      gaps: hydrated.skillGaps.gaps,
      skillScores: hydrated.scoreBySkill,
    });
    return apiOk({ gaps: hydrated.skillGaps, commentary });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
