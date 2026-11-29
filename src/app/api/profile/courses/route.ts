import { z } from "zod";

import { apiErrorResponse, apiOk, parseBody, resolveUserId } from "@/lib/api";
import { addPastCourse } from "@/lib/profileService";

export const dynamic = "force-dynamic";

const CourseSchema = z
  .object({
    userId: z.string().min(1).optional(),
    personaKey: z.string().min(1).optional(),
    title: z.string().trim().min(2).max(160),
    category: z.string().trim().min(2).max(80),
    stageLabel: z.string().trim().min(2).max(60),
    yearTaken: z.number().int().min(1990).max(2026),
    notes: z.string().trim().min(2).max(300),
  })
  .strict();

export async function POST(request: Request) {
  try {
    const body = await parseBody(request, CourseSchema);
    const userId = await resolveUserId(body);
    const result = await addPastCourse(userId, body);
    return apiOk({ course: result.course, profile: result.hydrated }, 201);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
