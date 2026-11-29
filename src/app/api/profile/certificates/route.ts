import { z } from "zod";

import { apiErrorResponse, apiOk, catalogIds, parseBody, resolveUserId } from "@/lib/api";
import { addCertificate } from "@/lib/profileService";

export const dynamic = "force-dynamic";

const CertificateSchema = z
  .object({
    userId: z.string().min(1).optional(),
    personaKey: z.string().min(1).optional(),
    title: z.string().trim().min(2).max(160),
    issuer: z.string().trim().min(2).max(120),
    yearEarned: z.number().int().min(1990).max(2027),
    url: z.string().url().optional().nullable(),
    skills: z.array(catalogIds.skillId).min(1).max(8),
    verificationStatus: z.enum(["verified", "self-declared", "pending"]).default("verified"),
  })
  .strict();

export async function POST(request: Request) {
  try {
    const body = await parseBody(request, CertificateSchema);
    const userId = await resolveUserId(body);
    const result = await addCertificate(userId, body);
    return apiOk(
      {
        certificate: result.certificate,
        xp: result.award,
        profile: result.hydrated,
      },
      201,
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
