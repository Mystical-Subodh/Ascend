import { z } from "zod";

import { apiErrorResponse, apiOk, catalogIds, parseBody, resolveUserId } from "@/lib/api";
import { mentorChat } from "@/lib/profileService";

export const dynamic = "force-dynamic";

const MentorSchema = z
  .object({
    userId: z.string().min(1).optional(),
    personaKey: z.string().min(1).optional(),
    mode: z.enum(["mentor", "interview-prep"]).default("mentor"),
    message: z.string().trim().min(1).max(2000).optional(),
    roleId: catalogIds.roleId.optional(),
    count: z.number().int().min(1).max(6).default(4),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.mode === "mentor" && !value.message) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["message"],
        message: "message is required in mentor mode",
      });
    }
  });

export async function POST(request: Request) {
  try {
    const body = await parseBody(request, MentorSchema);
    const userId = await resolveUserId(body);
    const result = await mentorChat(userId, {
      mode: body.mode,
      message: body.message,
      roleId: body.roleId,
      count: body.count,
    });
    return apiOk({
      reply: result.reply,
      messages: result.messages.map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        meta: JSON.parse(message.metaJson) as unknown,
        createdAt: message.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
