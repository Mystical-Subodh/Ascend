import { z } from "zod";

import { apiErrorResponse, apiOk, catalogIds, parseBody } from "@/lib/api";
import { getSkillById } from "@/lib/catalog";
import { createProfileFromOnboarding } from "@/lib/profileService";

export const dynamic = "force-dynamic";

const CertificateSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    issuer: z.string().trim().min(2).max(120),
    yearEarned: z.number().int().min(1990).max(2027),
    url: z.string().url().optional(),
    skills: z.array(catalogIds.skillId).min(1).max(8),
    verificationStatus: z.enum(["verified", "self-declared", "pending"]).optional(),
  })
  .strict();

const CourseSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    category: z.string().trim().min(2).max(80),
    stageLabel: z.string().trim().min(2).max(60),
    yearTaken: z.number().int().min(1990).max(2026),
    notes: z.string().trim().min(2).max(300),
  })
  .strict();

const OnboardingSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.string().email().optional().nullable(),
    educationLevel: z.string().trim().min(2).max(60),
    degree: z.string().trim().min(2).max(120),
    yearOfStudy: z.number().int().min(0).max(10),
    careerGoal: z.string().trim().min(3).max(500),
    interests: z.array(z.string().trim().min(1).max(80)).min(1).max(8),
    preferredTrackId: catalogIds.trackId,
    weeklyHours: z.number().int().min(1).max(35),
    targetWeeks: z.number().int().min(1).max(104),
    learningStyle: z.string().trim().min(2).max(60),
    financialBand: z.enum(["Free", "Low", "Medium", "High"]),
    riskTolerance: z.enum(["low", "medium", "high"]),
    locationPref: z.string().trim().min(2).max(120),
    remotePref: z.boolean(),
    motivationIntensity: z.enum(["Gentle", "Standard", "Hardcore"]),
    secondaryInterest: z.string().trim().min(1).max(80).optional().nullable(),
    freelanceOptIn: z.boolean().default(false),
    targetRoleId: catalogIds.roleId.optional().nullable(),
    selfRatings: z.record(z.number().min(0).max(100)).refine(
      (ratings) => Object.keys(ratings).length > 0,
      "At least one self-rating is required",
    ),
    assessmentScores: z.record(z.number().min(0).max(100)).optional(),
    certificates: z.array(CertificateSchema).max(20).default([]),
    pastCourses: z.array(CourseSchema).max(20).default([]),
  })
  .strict()
  .superRefine((value, context) => {
    const validSkillIds = new Set(Object.keys(value.selfRatings));
    for (const skillId of validSkillIds) {
      if (!getSkillById(skillId)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["selfRatings", skillId],
          message: "Unknown skillId",
        });
      }
    }
    for (const skillId of Object.keys(value.assessmentScores ?? {})) {
      if (!validSkillIds.has(skillId)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["assessmentScores", skillId],
          message: "Assessment score needs a matching self-rating",
        });
      }
    }
  });

export async function POST(request: Request) {
  try {
    const body = await parseBody(request, OnboardingSchema);
    const hydrated = await createProfileFromOnboarding({
      ...body,
      email: body.email ?? null,
      secondaryInterest: body.secondaryInterest ?? null,
      targetRoleId: body.targetRoleId ?? null,
    });
    return apiOk({ profile: hydrated }, 201);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
