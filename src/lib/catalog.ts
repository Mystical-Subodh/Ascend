import { z } from "zod";

import skillsData from "@/data/skills.json";
import rolesData from "@/data/roles.json";
import resourcesData from "@/data/resources.json";
import projectsData from "@/data/projects.json";
import hackathonsData from "@/data/hackathons.json";
import opportunitiesData from "@/data/opportunities.json";
import questionBankData from "@/data/questionBank.json";
import personasData from "@/data/personas.json";

const SkillSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  domain: z.enum(["Tech", "AI/ML", "Data", "Systems/Cloud", "Design"]),
  category: z.string().min(1),
  description: z.string().min(1),
  hoursPerPoint: z.number().positive(),
});

const RoleRequiredSkillSchema = z.object({
  skillId: z.string().min(1),
  weight: z.number().positive(),
  targetScore: z.number().int().min(0).max(100),
});

const RoleSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  archetype: z.string().min(1),
  summary: z.string().min(1),
  marketDemand: z.string().min(1),
  salaryBandINR: z.string().min(1),
  hiringRealityNote: z.string().min(1),
  requiredSkills: z.array(RoleRequiredSkillSchema).min(1),
});

const ResourceSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  provider: z.string().min(1),
  url: z.string().url(),
  type: z.string().min(1),
  skillIds: z.array(z.string().min(1)).min(1),
  sourceType: z.literal("curated"),
  costType: z.enum(["free", "freemium", "paid"]),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  estimatedHours: z.number().positive(),
});

const ProjectSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  level: z.enum(["beginner", "intermediate", "advanced", "boss"]),
  problemStatement: z.string().min(1),
  deliverables: z.array(z.string().min(1)).min(1),
  skillIds: z.array(z.string().min(1)).min(1),
  roleIds: z.array(z.string().min(1)).min(1),
  xpReward: z.number().int().positive(),
  isBossProject: z.boolean(),
});

const HackathonSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  organizer: z.string().min(1),
  organizerTier: z.string().min(1),
  reputationScore: z.number().int().min(75).max(98),
  domainTags: z.array(z.string().min(1)).min(1),
  url: z.string().url(),
  sourceType: z.literal("curated_reference"),
  skillsRewarded: z.array(z.string().min(1)).min(1),
});

const OpportunityJobSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  company: z.string().min(1),
  location: z.string().min(1),
  type: z.enum(["job", "internship"]),
  experienceLevel: z.string().min(1),
  salaryBandINR: z.string().min(1),
  requiredSkillIds: z.array(z.string().min(1)).min(1),
  source: z.literal("sample"),
  isSample: z.literal(true),
  applyUrl: z.string().url(),
});

const CareerTrackSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: z.enum(["employment", "higher-studies", "independent"]),
  summary: z.string().min(1),
  fitSignals: z.array(z.string().min(1)).min(1),
  financialConsideration: z.string().min(1),
  timeHorizon: z.string().min(1),
  pros: z.array(z.string().min(1)).min(1),
  cons: z.array(z.string().min(1)).min(1),
  recommendedFor: z.array(z.string().min(1)).min(1),
});

const OpportunitiesSchema = z.object({
  jobs: z.array(OpportunityJobSchema),
  careerTracks: z.array(CareerTrackSchema),
});

const QuestionSchema = z.object({
  id: z.string().min(1),
  domain: z.enum([
    "python_ai",
    "fullstack_web",
    "data_math",
    "uiux_design",
    "cs_systems",
    "cloud_devops",
  ]),
  difficulty: z.enum(["easy", "medium", "hard"]),
  question: z.string().min(1),
  options: z.array(z.string().min(1)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  targetTimeSec: z.number().int().positive(),
  skillId: z.string().min(1),
  explanation: z.string().min(1),
});

const PersonaSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  headline: z.string().min(1),
  ageBand: z.string().min(1),
  currentStage: z.string().min(1),
  goalClarity: z.enum(["low", "medium", "high"]),
  primaryGoal: z.string().min(1),
  constraints: z.array(z.string().min(1)).min(1),
  interests: z.array(z.string().min(1)).min(1),
  backgroundNotes: z.array(z.string().min(1)).min(1),
  recommendedTrackIds: z.array(z.string().min(1)).min(1),
  suggestedRoleIds: z.array(z.string().min(1)).min(1),
  topSkillIds: z.array(z.string().min(1)).min(1),
});

export type Skill = z.infer<typeof SkillSchema>;
export type Role = z.infer<typeof RoleSchema>;
export type RoleRequiredSkill = z.infer<typeof RoleRequiredSkillSchema>;
export type Resource = z.infer<typeof ResourceSchema>;
export type Project = z.infer<typeof ProjectSchema>;
export type Hackathon = z.infer<typeof HackathonSchema>;
export type OpportunityJob = z.infer<typeof OpportunityJobSchema>;
export type CareerTrack = z.infer<typeof CareerTrackSchema>;
export type Opportunities = z.infer<typeof OpportunitiesSchema>;
export type Question = z.infer<typeof QuestionSchema>;
export type Persona = z.infer<typeof PersonaSchema>;

const SkillsCatalogSchema = z.array(SkillSchema).length(22);
const RolesCatalogSchema = z.array(RoleSchema).length(14);
const ResourcesCatalogSchema = z.array(ResourceSchema).length(36);
const ProjectsCatalogSchema = z.array(ProjectSchema).length(22);
const HackathonsCatalogSchema = z.array(HackathonSchema).length(10);
const QuestionBankCatalogSchema = z.array(QuestionSchema).length(42);
const PersonasCatalogSchema = z.array(PersonaSchema).length(3);

function parseCatalog<T>(schema: z.ZodType<T>, data: unknown, label: string): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid ${label} catalog: ${issues}`);
  }
  return result.data;
}

const skills = parseCatalog(SkillsCatalogSchema, skillsData, "skills");
const roles = parseCatalog(RolesCatalogSchema, rolesData, "roles");
const resources = parseCatalog(ResourcesCatalogSchema, resourcesData, "resources");
const projects = parseCatalog(ProjectsCatalogSchema, projectsData, "projects");
const hackathons = parseCatalog(HackathonsCatalogSchema, hackathonsData, "hackathons");
const opportunities = parseCatalog(OpportunitiesSchema, opportunitiesData, "opportunities");
const questionBank = parseCatalog(QuestionBankCatalogSchema, questionBankData, "questionBank");
const personas = parseCatalog(PersonasCatalogSchema, personasData, "personas");

export function getSkills(): Skill[] {
  return skills;
}

export function getSkillById(id: string): Skill | undefined {
  return skills.find((s) => s.id === id);
}

export function getRoles(): Role[] {
  return roles;
}

export function getRoleById(id: string): Role | undefined {
  return roles.find((r) => r.id === id);
}

export function getResources(): Resource[] {
  return resources;
}

export function getResourceById(id: string): Resource | undefined {
  return resources.find((r) => r.id === id);
}

export function getResourcesBySkillId(skillId: string): Resource[] {
  return resources.filter((r) => r.skillIds.includes(skillId));
}

export function getProjects(): Project[] {
  return projects;
}

export function getProjectById(id: string): Project | undefined {
  return projects.find((p) => p.id === id);
}

export function getHackathons(): Hackathon[] {
  return hackathons;
}

export function getHackathonById(id: string): Hackathon | undefined {
  return hackathons.find((h) => h.id === id);
}

export function getOpportunities(): Opportunities {
  return opportunities;
}

export function getQuestionBank(): Question[] {
  return questionBank;
}

export function getQuestionsByDomain(domain: Question["domain"]): Question[] {
  return questionBank.filter((q) => q.domain === domain);
}

export function getPersonas(): Persona[] {
  return personas;
}

export function getPersonaById(id: string): Persona | undefined {
  return personas.find((p) => p.id === id);
}

export const catalog = {
  skills,
  roles,
  resources,
  projects,
  hackathons,
  opportunities,
  questionBank,
  personas,
} as const;
