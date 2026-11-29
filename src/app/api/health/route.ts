import { apiErrorResponse, apiOk, parseQuery } from "@/lib/api";
import { getAiStatus } from "@/lib/ai";
import { prisma } from "@/lib/db";
import { z } from "zod";

export const dynamic = "force-dynamic";

const HealthQuerySchema = z.object({}).strict();

export async function GET(request: Request) {
  try {
    parseQuery(request, HealthQuerySchema);
    const profiles = await prisma.userProfile.count();
    return apiOk({
      status: "ok",
      database: "connected",
      profiles,
      ai: getAiStatus(),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
