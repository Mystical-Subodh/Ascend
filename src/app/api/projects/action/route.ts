import { z } from "zod";

import { apiErrorResponse, apiOk, catalogIds, parseBody, resolveUserId } from "@/lib/api";
import { projectAction } from "@/lib/profileService";

export const dynamic = "force-dynamic";

const ProjectSchema = z
  .object({
    userId: z.string().min(1).optional(),
    personaKey: z.string().min(1).optional(),
    projectId: catalogIds.projectId,
    action: z.enum(["save", "start", "submit"]),
    repoUrl: z.string().url().optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.action === "submit" && !value.repoUrl) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["repoUrl"],
        message: "repoUrl is required when submitting a project",
      });
    }
  });

export async function POST(request: Request) {
  try {
    const body = await parseBody(request, ProjectSchema);
    const userId = await resolveUserId(body);
    const result = await projectAction(userId, body.projectId, body.action, {
      repoUrl: body.repoUrl,
      notes: body.notes,
    });
    return apiOk({
      saved: result.saved,
      xp: result.award ?? null,
      profile: result.hydrated,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
