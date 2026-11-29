import { z } from "zod";

import { ApiHttpError, apiErrorResponse, apiOk, parseQuery } from "@/lib/api";
import { getHackathons, getOpportunities, getPersonas, getProjects, getQuestionBank, getResources, getRoles, getSkills } from "@/lib/catalog";

export const dynamic = "force-dynamic";

const CatalogQuerySchema = z
  .object({
    sections: z.string().min(1).max(200).optional(),
  })
  .strict();

const SECTIONS = ["skills", "roles", "resources", "projects", "hackathons", "opportunities", "questionBank", "personas"] as const;

export async function GET(request: Request) {
  try {
    const query = parseQuery(request, CatalogQuerySchema);
    const requested = query.sections
      ? query.sections.split(",").map((section) => section.trim()).filter(Boolean)
      : [...SECTIONS];
    for (const section of requested) {
      if (!SECTIONS.includes(section as (typeof SECTIONS)[number])) {
        throw new ApiHttpError(400, `Unknown catalog section: ${section}`);
      }
    }
    const catalog: Record<string, unknown> = {};
    if (requested.includes("skills")) catalog.skills = getSkills();
    if (requested.includes("roles")) catalog.roles = getRoles();
    if (requested.includes("resources")) catalog.resources = getResources();
    if (requested.includes("projects")) catalog.projects = getProjects();
    if (requested.includes("hackathons")) catalog.hackathons = getHackathons();
    if (requested.includes("opportunities")) catalog.opportunities = getOpportunities();
    if (requested.includes("questionBank")) catalog.questionBank = getQuestionBank();
    if (requested.includes("personas")) catalog.personas = getPersonas();
    return apiOk({
      sections: requested,
      counts: Object.fromEntries(Object.entries(catalog).map(([key, value]) => [key, (value as unknown[]).length])),
      catalog,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
