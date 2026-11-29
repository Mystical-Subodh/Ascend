"use client";

import { create } from "zustand";

import type { AiStatus } from "@/lib/ai/provider";
import type { Rank } from "@/lib/engine/types";
import {
  RANK_ORDER,
  type ClientDemoPersona,
  type ClientHydratedProfile,
  type ClientQuestCompletionResult,
  type CompleteQuestResponse,
  type HealthResponse,
  type LevelUpBanner,
  type MotivationIntensity,
  type MotivationToast,
  type ProfileResponse,
  type RefreshProfileInput,
  type ToastTone,
  type UpdatePreferencesInput,
  type UpdatePreferencesResponse,
} from "@/lib/clientTypes";

interface HudLoadingState {
  initialize: boolean;
  profile: boolean;
  preferences: boolean;
  completingQuests: Record<string, boolean>;
}

interface HudState {
  activeUserId: string | null;
  hydratedProfile: ClientHydratedProfile | null;
  demoPersonas: ClientDemoPersona[];
  aiStatus: AiStatus | null;
  activeMotivationToast: MotivationToast | null;
  levelUpBanner: LevelUpBanner | null;
  initialized: boolean;
  loading: HudLoadingState;
  error: string | null;
  initialize: () => Promise<void>;
  switchPersona: (personaKey: string) => Promise<void>;
  refreshProfile: (input?: RefreshProfileInput) => Promise<ClientHydratedProfile | null>;
  completeQuest: (roadmapItemId: string) => Promise<ClientQuestCompletionResult | null>;
  updatePreferences: (input: UpdatePreferencesInput) => Promise<void>;
  dismissToast: () => void;
  dismissLevelUp: () => void;
  triggerBrowserNotification: (title: string, options?: { body?: string; tag?: string }) => void;
}

const MOTIVATION_COPY: Record<MotivationIntensity, { title: string; message: string }> = {
  Gentle: {
    title: "Gentle nudge",
    message: "steady progress counts. One clean step is enough for today.",
  },
  Standard: {
    title: "System directive",
    message: "stay locked on the next quest. Momentum is built in public.",
  },
  Hardcore: {
    title: "Hardcore directive",
    message: "no drift. Clear the objective and claim the XP.",
  },
};

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function normalizeIntensity(value: string): MotivationIntensity {
  const intensity = value.toLowerCase();
  if (intensity === "gentle" || intensity === "hardcore") {
    return intensity === "gentle" ? "Gentle" : "Hardcore";
  }
  return "Standard";
}

function rankIndex(rank: string): number {
  const index = RANK_ORDER.indexOf(rank as Rank);
  return index < 0 ? 0 : index;
}

function detectLevelUp(
  previous: ClientHydratedProfile | null,
  next: ClientHydratedProfile,
  trigger: string,
): LevelUpBanner | null {
  if (!previous || previous.profile.id !== next.profile.id) return null;
  const levelIncreased = next.progress.level > previous.progress.level;
  const rankIncreased = rankIndex(next.progress.rank) > rankIndex(previous.progress.rank);
  if (!levelIncreased && !rankIncreased) return null;
  return {
    id: createId(),
    fromLevel: previous.progress.level,
    toLevel: next.progress.level,
    fromRank: previous.progress.rank,
    rank: next.progress.rank,
    trigger,
  };
}

function makeToast(
  profile: ClientHydratedProfile,
  tone: ToastTone,
  overrides?: Partial<Pick<MotivationToast, "title" | "message">>,
): MotivationToast {
  const intensity = normalizeIntensity(profile.profile.motivationIntensity);
  const copy = MOTIVATION_COPY[intensity];
  return {
    id: createId(),
    title: overrides?.title ?? copy.title,
    message: overrides?.message ?? `${profile.profile.name}, ${copy.message}`,
    tone,
    intensity,
  };
}

const ACTIVE_USER_STORAGE_KEY = "ascend_active_user_id";

class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    cache: "no-store",
    ...init,
    headers: {
      "content-type": "application/json",
      ...init?.headers,
    },
  });
  const payload = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | null;
  if (!response.ok) {
    throw new HttpError(
      response.status,
      payload?.error ?? `ASCEND core returned ${response.status}`,
    );
  }
  if (!payload) {
    throw new Error("ASCEND core returned an empty response");
  }
  return payload;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown system error";
}

function readStoredUserId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(ACTIVE_USER_STORAGE_KEY)?.trim() || null;
  } catch {
    return null;
  }
}

function persistActiveUserId(userId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (userId) {
      window.localStorage.setItem(ACTIVE_USER_STORAGE_KEY, userId);
    } else {
      window.localStorage.removeItem(ACTIVE_USER_STORAGE_KEY);
    }
  } catch {
    return;
  }
}

function isNotFound(error: unknown): boolean {
  return error instanceof HttpError && error.status === 404;
}

async function loadInitialProfile(): Promise<ProfileResponse> {
  const storedUserId = readStoredUserId();
  if (!storedUserId) return requestJson<ProfileResponse>("/api/profile");
  try {
    return await requestJson<ProfileResponse>(
      `/api/profile?userId=${encodeURIComponent(storedUserId)}`,
    );
  } catch (error) {
    if (!isNotFound(error)) throw error;
    persistActiveUserId(null);
    return requestJson<ProfileResponse>("/api/profile");
  }
}

export const useHudStore = create<HudState>((set, get) => ({
  activeUserId: null,
  hydratedProfile: null,
  demoPersonas: [],
  aiStatus: null,
  activeMotivationToast: null,
  levelUpBanner: null,
  initialized: false,
  loading: {
    initialize: false,
    profile: false,
    preferences: false,
    completingQuests: {},
  },
  error: null,

  initialize: async () => {
    if (get().initialized || get().loading.initialize) return;
    set((state) => ({
      error: null,
      loading: { ...state.loading, initialize: true },
    }));
    try {
      const healthPromise = requestJson<HealthResponse>("/api/health").catch(() => null);
      const profilePayload = await loadInitialProfile();
      const health = await healthPromise;
      const activeUserId = profilePayload.profile.profile.id;
      persistActiveUserId(activeUserId);
      set((state) => ({
        activeUserId,
        aiStatus: health?.ai ?? null,
        demoPersonas: profilePayload.demoPersonas,
        hydratedProfile: profilePayload.profile,
        activeMotivationToast: makeToast(profilePayload.profile, "info", {
          title: "System link established",
          message: `${profilePayload.profile.profile.name}, your HUD is online. Awaiting your next directive.`,
        }),
        initialized: true,
        error: health ? null : "AI status unavailable; running with local diagnostics.",
        loading: { ...state.loading, initialize: false },
      }));
    } catch (error) {
      set((state) => ({
        initialized: true,
        error: errorMessage(error),
        loading: { ...state.loading, initialize: false },
      }));
    }
  },

  switchPersona: async (personaKey) => {
    if (get().loading.profile) return;
    const current = get().hydratedProfile;
    if (current?.profile.personaKey === personaKey) return;
    set((state) => ({ error: null, loading: { ...state.loading, profile: true } }));
    try {
      const payload = await requestJson<ProfileResponse>(
        `/api/profile?personaKey=${encodeURIComponent(personaKey)}`,
      );
      const next = payload.profile;
      const activeUserId = next.profile.id;
      persistActiveUserId(activeUserId);
      set((state) => ({
        activeUserId,
        demoPersonas: payload.demoPersonas,
        hydratedProfile: next,
        activeMotivationToast: makeToast(next, "info", {
          title: `${next.profile.name} linked`,
          message: `${next.persona?.headline ?? next.profile.careerGoal}`,
        }),
        loading: { ...state.loading, profile: false },
      }));
      get().triggerBrowserNotification("Demo persona linked", {
        body: `${next.profile.name} · Rank ${next.progress.rank} · Level ${next.progress.level}`,
        tag: "ascend-persona",
      });
    } catch (error) {
      set((state) => ({
        error: errorMessage(error),
        loading: { ...state.loading, profile: false },
      }));
    }
  },

  refreshProfile: async (input = {}) => {
    set((state) => ({ error: null, loading: { ...state.loading, profile: true } }));
    try {
      const params = new URLSearchParams();
      const personaKey = input.personaKey;
      const userId = input.userId ?? (personaKey ? undefined : get().activeUserId);
      if (personaKey) params.set("personaKey", personaKey);
      else if (userId) params.set("userId", userId);
      const query = params.toString();
      const payload = await requestJson<ProfileResponse>(
        `/api/profile${query ? `?${query}` : ""}`,
      );
      const previous = get().hydratedProfile;
      const next = payload.profile;
      const activeUserId = next.profile.id;
      persistActiveUserId(activeUserId);
      const banner = detectLevelUp(previous, next, "Diagnostic sync");
      set((state) => ({
        activeUserId,
        demoPersonas: payload.demoPersonas,
        hydratedProfile: next,
        levelUpBanner: banner ?? state.levelUpBanner,
        activeMotivationToast:
          banner && !input.silent
            ? makeToast(next, "success", {
                title: "Rank assessment updated",
                message: `${next.progress.rank} rank confirmed at level ${next.progress.level}.`,
              })
            : state.activeMotivationToast,
        loading: { ...state.loading, profile: false },
      }));
      if (banner) {
        get().triggerBrowserNotification("Ascension detected", {
          body: `Level ${banner.toLevel} · Rank ${banner.rank}`,
          tag: "ascend-level-up",
        });
      }
      return next;
    } catch (error) {
      set((state) => ({
        error: errorMessage(error),
        loading: { ...state.loading, profile: false },
      }));
      return null;
    }
  },

  completeQuest: async (roadmapItemId) => {
    const current = get().hydratedProfile;
    if (!current) return null;
    set((state) => ({
      error: null,
      loading: {
        ...state.loading,
        completingQuests: { ...state.loading.completingQuests, [roadmapItemId]: true },
      },
    }));
    try {
      const payload = await requestJson<CompleteQuestResponse>("/api/roadmap/task/complete", {
        method: "POST",
        body: JSON.stringify({
          userId: current.profile.id,
          roadmapItemId,
        }),
      });
      const completion = payload.completion;
      const next: ClientHydratedProfile = {
        ...current,
        progress: payload.progress ?? current.progress,
        quests: current.quests.map((quest) =>
          quest.id === completion.item.id ? completion.item : quest,
        ),
        roadmap: current.roadmap
          ? {
              ...current.roadmap,
              items: current.roadmap.items.map((item) =>
                item.id === completion.item.id ? completion.item : item,
              ),
            }
          : null,
      };
      const banner = detectLevelUp(current, next, completion.item.title);
      const xp = completion.alreadyCompleted ? 0 : completion.awardedXp;
      set((state) => ({
        hydratedProfile: next,
        levelUpBanner: banner ?? state.levelUpBanner,
        activeMotivationToast: makeToast(next, xp > 0 ? "success" : "info", {
          title: xp > 0 ? `+${xp} XP claimed` : "Quest already cleared",
          message: xp > 0
            ? `${completion.item.title} complete. ${MOTIVATION_COPY[normalizeIntensity(next.profile.motivationIntensity)].message}`
            : `${completion.item.title} was already in the log.`,
        }),
        loading: {
          ...state.loading,
          completingQuests: {
            ...state.loading.completingQuests,
            [roadmapItemId]: false,
          },
        },
      }));
      if (banner) {
        get().triggerBrowserNotification(`Level ${banner.toLevel} unlocked`, {
          body: `${completion.item.title} pushed you to rank ${banner.rank}.`,
          tag: "ascend-level-up",
        });
      }
      return completion;
    } catch (error) {
      set((state) => ({
        error: errorMessage(error),
        loading: {
          ...state.loading,
          completingQuests: {
            ...state.loading.completingQuests,
            [roadmapItemId]: false,
          },
        },
      }));
      return null;
    }
  },

  updatePreferences: async (input) => {
    const current = get().hydratedProfile;
    if (!current) return;
    set((state) => ({ error: null, loading: { ...state.loading, preferences: true } }));
    try {
      const payload = await requestJson<UpdatePreferencesResponse>("/api/profile", {
        method: "PUT",
        body: JSON.stringify({
          ...input,
          userId: current.profile.id,
          replan: input.replan ?? false,
        }),
      });
      const next = payload.profile;
      set((state) => ({
        hydratedProfile: next,
        activeMotivationToast: makeToast(next, "success", {
          title: input.motivationIntensity
            ? `${input.motivationIntensity} intensity armed`
            : input.notificationsMuted !== undefined
              ? input.notificationsMuted
                ? "System signals muted"
                : "System signals unmuted"
              : "Preferences synced",
          message: input.motivationIntensity
            ? MOTIVATION_COPY[input.motivationIntensity].message
            : "Your directive has been written to the core.",
        }),
        loading: { ...state.loading, preferences: false },
      }));
    } catch (error) {
      set((state) => ({
        error: errorMessage(error),
        loading: { ...state.loading, preferences: false },
      }));
    }
  },

  dismissToast: () => set({ activeMotivationToast: null }),
  dismissLevelUp: () => set({ levelUpBanner: null }),

  triggerBrowserNotification: (title, options) => {
    if (typeof window === "undefined") return;
    if (get().hydratedProfile?.profile.notificationsMuted) return;
    if (!("Notification" in window)) return;
    const deliver = () => {
      try {
        new Notification(title, {
          body: options?.body,
          tag: options?.tag ?? "ascend-system",
        });
      } catch {
        return;
      }
    };
    if (Notification.permission === "granted") {
      deliver();
      return;
    }
    if (Notification.permission === "default") {
      void Notification.requestPermission().then((permission) => {
        if (permission === "granted") deliver();
      });
    }
  },
}));
