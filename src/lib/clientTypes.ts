import type { AiStatus } from "@/lib/ai/provider";
import type { Rank } from "@/lib/engine/types";
import type { catalog } from "@/lib/catalog";
import type {
  HydratedProfile,
  QuestCompletionResult,
  XpAwardResult,
  listDemoProfiles,
} from "@/lib/profileService";

type Serialized<T> = T extends Date
  ? string
  : T extends (infer TItem)[]
    ? Serialized<TItem>[]
    : T extends object
      ? { [TKey in keyof T]: Serialized<T[TKey]> }
      : T;

export type ClientHydratedProfile = Serialized<HydratedProfile>;
export type ClientDemoPersona = Serialized<Awaited<ReturnType<typeof listDemoProfiles>>[number]>;
export type ClientQuestCompletionResult = Serialized<QuestCompletionResult>;
export type ClientXpAwardResult = Serialized<XpAwardResult>;
export type ClientCatalog = Serialized<typeof catalog>;

export interface ProfileResponse {
  profile: ClientHydratedProfile;
  demoPersonas: ClientDemoPersona[];
  catalog?: ClientCatalog;
}

export interface HealthResponse {
  status: "ok";
  database: "connected";
  profiles: number;
  ai: AiStatus;
  timestamp: string;
}

export interface CompleteQuestResponse {
  completion: ClientQuestCompletionResult;
  progress: ClientHydratedProfile["progress"] | undefined;
  profile: ClientHydratedProfile;
  userId: string;
}

export interface UpdatePreferencesResponse {
  profile: ClientHydratedProfile;
}

export interface ApiErrorResponse {
  error: string;
  issues?: unknown[];
}

export type MotivationIntensity = "Gentle" | "Standard" | "Hardcore";

export type ToastTone = "info" | "success" | "warning";

export interface MotivationToast {
  id: string;
  title: string;
  message: string;
  tone: ToastTone;
  intensity: MotivationIntensity;
}

export interface LevelUpBanner {
  id: string;
  fromLevel: number;
  toLevel: number;
  fromRank: Rank;
  rank: Rank;
  trigger: string;
}

export interface UpdatePreferencesInput {
  name?: string;
  educationLevel?: string;
  degree?: string;
  yearOfStudy?: number;
  careerGoal?: string;
  interests?: string[];
  preferredTrack?: string;
  weeklyHours?: number;
  targetWeeks?: number;
  learningStyle?: string;
  financialBand?: "Free" | "Low" | "Medium" | "High";
  riskTolerance?: "low" | "medium" | "high";
  locationPref?: string;
  remotePref?: boolean;
  motivationIntensity?: MotivationIntensity;
  notificationsMuted?: boolean;
  replan?: boolean;
}

export interface RefreshProfileInput {
  userId?: string;
  personaKey?: string;
  silent?: boolean;
}

export type AiMode = "Simulated" | "Live";

export const RANK_ORDER: Rank[] = ["E", "D", "C", "B", "A", "S"];
