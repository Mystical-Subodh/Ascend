import { z } from "zod";

import { apiErrorResponse, apiOk, parseBody, resolveUserId } from "@/lib/api";
import { simulateForUser } from "@/lib/profileService";

export const dynamic = "force-dynamic";

const SimulatorSchema = z
  .object({
    userId: z.string().min(1).optional(),
    personaKey: z.string().min(1).optional(),
    plusHours: z.number().min(0).max(30).default(0),
    targetWeeks: z.number().int().min(1).max(104).optional(),
    trackSwitch: z.enum(["no-switch", "job", "mtech-ms", "freelance"]).default("no-switch"),
    financialBandOptIn: z.boolean().default(false),
  })
  .strict();

export async function POST(request: Request) {
  try {
    const body = await parseBody(request, SimulatorSchema);
    const userId = await resolveUserId(body);
    const result = await simulateForUser(userId, body);
    return apiOk(result);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
