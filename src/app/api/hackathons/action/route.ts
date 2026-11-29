import { z } from "zod";

import { apiErrorResponse, apiOk, catalogIds, parseBody, resolveUserId } from "@/lib/api";
import { hackathonAction } from "@/lib/profileService";

export const dynamic = "force-dynamic";

const HackathonSchema = z
  .object({
    userId: z.string().min(1).optional(),
    personaKey: z.string().min(1).optional(),
    hackathonId: catalogIds.hackathonId,
    action: z.enum(["save", "submit", "certificate"]),
    submissionUrl: z.string().url().optional(),
    certificateEarned: z.boolean().default(false),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.action === "submit" && !value.submissionUrl) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["submissionUrl"],
        message: "submissionUrl is required when submitting a hackathon entry",
      });
    }
  });

export async function POST(request: Request) {
  try {
    const body = await parseBody(request, HackathonSchema);
    const userId = await resolveUserId(body);
    const result = await hackathonAction(userId, body.hackathonId, body.action, {
      submissionUrl: body.submissionUrl,
      certificateEarned: body.certificateEarned,
    });
    return apiOk({ saved: result.saved, xp: result.award ?? null, certificate: result.certificate ?? null });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
