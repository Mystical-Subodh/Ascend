import { z } from "zod";

import {
  ApiHttpError,
  apiErrorResponse,
  apiOk,
  catalogIds,
  parseBody,
  parseQuery,
  resolveUserId,
} from "@/lib/api";
import { catalog } from "@/lib/catalog";
import { deleteUserProfile, getHydratedProfile, listDemoProfiles, updateProfilePreferences } from "@/lib/profileService";

export const dynamic = "force-dynamic";

const ProfileQuerySchema = z
  .object({
    userId: z.string().min(1).optional(),
    personaKey: z.string().min(1).optional(),
    includeCatalog: z.coerce.boolean().default(false),
  })
  .strict();

const PreferenceSchema = z
  .object({
    userId: z.string().min(1).optional(),
    personaKey: z.string().min(1).optional(),
    name: z.string().trim().min(2).max(80).optional(),
    educationLevel: z.string().trim().min(2).max(60).optional(),
    degree: z.string().trim().min(2).max(120).optional(),
    yearOfStudy: z.number().int().min(0).max(10).optional(),
    careerGoal: z.string().trim().min(3).max(500).optional(),
    interests: z.array(z.string().trim().min(1).max(80)).min(1).max(8).optional(),
    preferredTrack: catalogIds.trackId.optional(),
    weeklyHours: z.number().int().min(1).max(35).optional(),
    targetWeeks: z.number().int().min(1).max(104).optional(),
    learningStyle: z.string().trim().min(2).max(60).optional(),
    financialBand: z.enum(["Free", "Low", "Medium", "High"]).optional(),
    riskTolerance: z.enum(["low", "medium", "high"]).optional(),
    locationPref: z.string().trim().min(2).max(120).optional(),
    remotePref: z.boolean().optional(),
    motivationIntensity: z.enum(["Gentle", "Standard", "Hardcore"]).optional(),
    notificationsMuted: z.boolean().optional(),
    replan: z.boolean().default(true),
  })
  .strict();

const DeleteSchema = z
  .object({
    userId: z.string().min(1).optional(),
    personaKey: z.string().min(1).optional(),
    confirm: z.boolean().default(false),
  })
  .strict();

export async function GET(request: Request) {
  try {
    const query = parseQuery(request, ProfileQuerySchema);
    const userId = await resolveUserId(query);
    const hydrated = await getHydratedProfile({ userId });
    if (!hydrated) throw new ApiHttpError(404, "Profile not found");
    return apiOk({
      profile: hydrated,
      demoPersonas: await listDemoProfiles(),
      ...(query.includeCatalog ? { catalog } : {}),
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    const body = await parseBody(request, PreferenceSchema);
    const userId = await resolveUserId(body);
    const preferences = {
      name: body.name,
      educationLevel: body.educationLevel,
      degree: body.degree,
      yearOfStudy: body.yearOfStudy,
      careerGoal: body.careerGoal,
      interests: body.interests,
      preferredTrack: body.preferredTrack,
      weeklyHours: body.weeklyHours,
      targetWeeks: body.targetWeeks,
      learningStyle: body.learningStyle,
      financialBand: body.financialBand,
      riskTolerance: body.riskTolerance,
      locationPref: body.locationPref,
      remotePref: body.remotePref,
      motivationIntensity: body.motivationIntensity,
      notificationsMuted: body.notificationsMuted,
      replan: body.replan,
    };
    const hydrated = await updateProfilePreferences(userId, preferences);
    if (!hydrated) throw new ApiHttpError(404, "Profile not found");
    return apiOk({ profile: hydrated });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const raw = await request.json().catch(() => ({}));
    const body = DeleteSchema.parse(raw ?? {});
    const url = new URL(request.url);
    const input = {
      userId: body.userId ?? url.searchParams.get("userId") ?? undefined,
      personaKey: body.personaKey ?? url.searchParams.get("personaKey") ?? undefined,
    };
    const userId = await resolveUserId(input);
    const profile = await getHydratedProfile({ userId });
    if (profile?.profile.isDemoPersona) {
      throw new ApiHttpError(403, "Demo personas cannot be deleted");
    }
    if (!body.confirm) {
      throw new ApiHttpError(400, "Set confirm=true to delete this profile");
    }
    const deleted = await deleteUserProfile(userId);
    if (!deleted) throw new ApiHttpError(404, "Profile not found");
    return apiOk({ deleted: true, userId });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
