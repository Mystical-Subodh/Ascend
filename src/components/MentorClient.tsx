"use client";

import {
  AlertTriangle,
  Bell,
  BellOff,
  Bot,
  CheckCircle2,
  Loader2,
  LockKeyhole,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";

import type {
  ClientHydratedProfile,
  MotivationIntensity,
  UpdatePreferencesInput,
} from "@/lib/clientTypes";
import { useHudStore } from "@/store/useHudStore";

type AiModeWire = "simulated" | "live";
type FinancialBand = "Free" | "Low" | "Medium" | "High";

interface MentorMessageWire {
  id: string;
  role: string;
  content: string;
  meta: unknown;
  createdAt: string;
}

interface ChatMessageWire {
  id: string;
  role: string;
  content: string;
  createdAt: string;
  meta?: unknown;
  metaJson?: string;
}

interface MentorSuggestionWire {
  label: string;
  detail: string;
  skillId?: string;
  resourceId?: string;
  projectId?: string;
  roleId?: string;
  hackathonId?: string;
  jobId?: string;
  trackId?: string;
  personaId?: string;
}

interface MentorReplyWire {
  aiMode: AiModeWire;
  message: string;
  suggestions: MentorSuggestionWire[];
  followUpQuestion: string;
}

interface MentorPayload {
  reply: MentorReplyWire | { aiMode: AiModeWire; headline: string; questions: unknown[] };
  messages: MentorMessageWire[];
}

interface DeletePayload {
  deleted: boolean;
  userId: string;
}

interface ChatMessage {
  id: string;
  role: string;
  content: string;
  createdAt: string;
}

interface SettingsForm {
  weeklyHours: number;
  targetWeeks: number;
  learningStyle: string;
  financialBand: FinancialBand;
  motivationIntensity: MotivationIntensity;
  notificationsMuted: boolean;
}

const QUICK_PROMPTS = [
  "What should I learn next for my target role?",
  "Which skill gap should I close first?",
  "How do I explain my strongest project?",
  "Help me plan this week's study blocks",
];

const FINANCIAL_BANDS: FinancialBand[] = ["Free", "Low", "Medium", "High"];
const INTENSITIES: MotivationIntensity[] = ["Gentle", "Standard", "Hardcore"];
const LEARNING_STYLES = ["Mixed", "Visual", "Reading", "Hands-on", "Video"];

async function jsonRequest<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, {
    cache: "no-store",
    ...init,
    headers: {
      "content-type": "application/json",
      ...init.headers,
    },
  });
  const payload = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | null;
  if (!response.ok || !payload) {
    throw new Error(payload?.error ?? `Request failed: ${response.status}`);
  }
  return payload;
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function isMentorReply(
  reply: MentorPayload["reply"],
): reply is MentorReplyWire {
  return "message" in reply && "suggestions" in reply;
}

function normalizeIntensity(value: string): MotivationIntensity {
  const intensity = value.toLowerCase();
  if (intensity === "gentle" || intensity === "hardcore") {
    return intensity === "gentle" ? "Gentle" : "Hardcore";
  }
  return "Standard";
}

function formFromProfile(profile: ClientHydratedProfile | null): SettingsForm {
  if (!profile) {
    return {
      weeklyHours: 8,
      targetWeeks: 12,
      learningStyle: "Mixed",
      financialBand: "Low",
      motivationIntensity: "Standard",
      notificationsMuted: false,
    };
  }
  const band = profile.profile.financialBand;
  return {
    weeklyHours: Math.max(1, Math.min(35, profile.profile.weeklyHours)),
    targetWeeks: Math.max(1, Math.min(104, profile.profile.targetWeeks)),
    learningStyle: profile.profile.learningStyle || "Mixed",
    financialBand: FINANCIAL_BANDS.includes(band as FinancialBand)
      ? (band as FinancialBand)
      : "Low",
    motivationIntensity: normalizeIntensity(profile.profile.motivationIntensity),
    notificationsMuted: profile.profile.notificationsMuted,
  };
}

function toChatMessage(message: ChatMessageWire): ChatMessage {
  return {
    id: message.id,
    role: message.role,
    content: message.content,
    createdAt: message.createdAt,
  };
}

export function MentorClient() {
  const hydratedProfile = useHudStore((state) => state.hydratedProfile);
  const initialize = useHudStore((state) => state.initialize);
  const updatePreferences = useHudStore((state) => state.updatePreferences);
  const refreshProfile = useHudStore((state) => state.refreshProfile);
  const triggerBrowserNotification = useHudStore((state) => state.triggerBrowserNotification);
  const aiStatus = useHudStore((state) => state.aiStatus);
  const demoPersonas = useHudStore((state) => state.demoPersonas);
  const loading = useHudStore((state) => state.loading);
  const storeError = useHudStore((state) => state.error);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [reply, setReply] = useState<MentorReplyWire | null>(null);
  const [form, setForm] = useState<SettingsForm>(() => formFromProfile(null));
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [privacyMessage, setPrivacyMessage] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const loadedProfileIdRef = useRef<string | null>(null);

  const userId = hydratedProfile?.profile.id;
  const profileName = hydratedProfile?.profile.name ?? "your profile";

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    if (!hydratedProfile || loadedProfileIdRef.current === hydratedProfile.profile.id) return;
    loadedProfileIdRef.current = hydratedProfile.profile.id;
    setMessages(hydratedProfile.mentorMessages.map(toChatMessage));
    setReply(null);
  }, [hydratedProfile]);

  useEffect(() => {
    setForm(formFromProfile(hydratedProfile));
  }, [hydratedProfile]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages.length]);

  const sendMessage = async (text: string) => {
    const content = text.trim();
    if (!userId || !content || content.length > 2000 || chatBusy) return;
    setChatBusy(true);
    setChatError(null);
    try {
      const payload = await jsonRequest<MentorPayload>("/api/mentor", {
        method: "POST",
        body: JSON.stringify({ userId, mode: "mentor", message: content }),
      });
      setMessages((current) => [...current, ...payload.messages.map(toChatMessage)]);
      setReply(isMentorReply(payload.reply) ? payload.reply : null);
      setDraft("");
    } catch (error) {
      setChatError(errorMessage(error, "Mentor request failed"));
    } finally {
      setChatBusy(false);
    }
  };

  const submitDraft = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(draft);
  };

  const saveSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const learningStyle = form.learningStyle.trim();
    if (
      form.weeklyHours < 1 ||
      form.weeklyHours > 35 ||
      form.targetWeeks < 1 ||
      form.targetWeeks > 104 ||
      learningStyle.length < 2 ||
      learningStyle.length > 60
    ) {
      setSettingsError("Use 1-35 weekly hours, 1-104 weeks, and a 2-60 character learning style.");
      setSettingsSaved(false);
      return;
    }
    setSettingsError(null);
    setSettingsSaved(false);
    const input: UpdatePreferencesInput = {
      weeklyHours: form.weeklyHours,
      targetWeeks: form.targetWeeks,
      learningStyle,
      financialBand: form.financialBand,
      motivationIntensity: form.motivationIntensity,
      notificationsMuted: form.notificationsMuted,
    };
    await updatePreferences(input);
    if (useHudStore.getState().error) {
      setSettingsError("Settings could not be written to the profile core.");
      return;
    }
    setSettingsSaved(true);
  };

  const testNotification = () => {
    if (form.notificationsMuted || hydratedProfile?.profile.notificationsMuted) {
      setPrivacyMessage("Unmute notifications and save before running the browser test.");
      return;
    }
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPrivacyMessage("This browser does not expose the Notification API.");
      return;
    }
    triggerBrowserNotification("ASCEND signal test", {
      body: "Your mentor alert path is working. No action is required.",
      tag: "ascend-mentor-test",
    });
    setPrivacyMessage(
      Notification.permission === "granted"
        ? "Test notification sent."
        : "Test requested; grant the browser prompt if asked.",
    );
  };

  const confirmDelete = async () => {
    if (!userId || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      const result = await jsonRequest<DeletePayload>("/api/profile", {
        method: "DELETE",
        body: JSON.stringify({ userId, confirm: true }),
      });
      if (!result.deleted) {
        throw new Error("The server did not confirm profile deletion");
      }
      const fallbackKey =
        demoPersonas.find((persona) => Boolean(persona.personaKey))?.personaKey ?? "aarav-ai";
      await refreshProfile({ personaKey: fallbackKey, silent: true });
      setMessages([]);
      setReply(null);
      setConfirmOpen(false);
      setPrivacyMessage(`Custom profile deleted. ${fallbackKey} is now linked.`);
    } catch (error) {
      setDeleteError(errorMessage(error, "Profile deletion failed"));
    } finally {
      setDeleteBusy(false);
    }
  };

  const aiMode: AiModeWire = reply?.aiMode ?? (aiStatus && aiStatus.activeProvider !== "mock" && aiStatus.configured ? "live" : "simulated");
  const isDemoPersona = hydratedProfile?.profile.isDemoPersona ?? false;

  return (
    <div className="space-y-6">
      <section className="hud-panel-strong hud-scanlines p-6 sm:p-8">
        <span className="hud-corner hud-corner-tl" />
        <span className="hud-corner hud-corner-br" />
        <p className="hud-label">Module 05 · AI Mentor & Settings</p>
        <h1 className="hud-glow-text mt-2 text-4xl font-bold tracking-tight text-slate-50">Mentor Link</h1>
        <p className="hud-muted mt-3 max-w-3xl">
          Profile-aware coaching with server-persisted chat history, explicit AI labeling, and privacy controls you can verify.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <span className={`hud-chip ${aiMode === "live" ? "border-emerald/40 text-emerald" : "border-violet/40 text-violet-200"}`}>
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />AI {aiMode === "live" ? "Live" : "Simulated"}
          </span>
          <span className="hud-chip border-cyan/30 text-cyan">{profileName}</span>
          <span className="hud-chip">{hydratedProfile ? `Level ${hydratedProfile.progress.level} · ${hydratedProfile.progress.rank}` : "Syncing link"}</span>
        </div>
      </section>

      {storeError || chatError || settingsError || deleteError ? (
        <div className="hud-panel border-amber/30 p-3 text-sm text-amber" role="status">
          {chatError ?? settingsError ?? deleteError ?? storeError}
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <section className="hud-panel flex min-h-[34rem] flex-col p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="hud-label flex items-center gap-2"><Bot className="h-3.5 w-3.5 text-cyan" aria-hidden="true" />AI Mentor Chat</p>
              <h2 className="mt-1 text-xl font-semibold">Ask with your current profile in context</h2>
            </div>
            <span className={`hud-chip ${aiMode === "live" ? "border-emerald/40 text-emerald" : "border-violet/40 text-violet-200"}`}>
              AI {aiMode === "live" ? "Live" : "Simulated"}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="hud-chip hover:border-cyan/40 hover:text-cyan"
                disabled={chatBusy || !userId}
                onClick={() => void sendMessage(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="mt-4 min-h-[18rem] flex-1 space-y-3 overflow-y-auto rounded-xl border border-white/10 bg-black/25 p-4" aria-live="polite">
            {messages.length ? messages.map((message) => (
              <article
                key={message.id}
                className={`rounded-xl border p-3 ${message.role === "user" ? "border-cyan/25 bg-cyan/[0.06]" : "border-violet/30 bg-violet/[0.08]"}`}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  <span className={message.role === "user" ? "text-cyan" : "text-violet-200"}>
                    {message.role === "user" ? "You" : "AI mentor"}
                  </span>
                  <time dateTime={message.createdAt}>{message.createdAt.slice(11, 19)} UTC</time>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-100">{message.content}</p>
              </article>
            )) : (
              <p className="hud-muted">
                No mentor exchanges yet. Use a quick prompt or write your first message below.
              </p>
            )}
            <div ref={endRef} />
          </div>

          {reply ? (
            <div className="mt-4 rounded-xl border border-violet/25 bg-violet/[0.06] p-4">
              <p className="hud-label">AI suggestions · {reply.aiMode} mode</p>
              <ul className="mt-2 space-y-2 text-xs text-slate-300">
                {reply.suggestions.map((suggestion) => (
                  <li key={suggestion.label}>
                    <span className="text-slate-100">{suggestion.label}</span> — {suggestion.detail}
                    <span className="mt-1 flex flex-wrap gap-1.5">
                      {suggestion.skillId ? <span className="hud-chip !px-2 !py-0.5">skill {suggestion.skillId}</span> : null}
                      {suggestion.resourceId ? <span className="hud-chip !px-2 !py-0.5">resource {suggestion.resourceId}</span> : null}
                      {suggestion.projectId ? <span className="hud-chip !px-2 !py-0.5">project {suggestion.projectId}</span> : null}
                      {suggestion.roleId ? <span className="hud-chip !px-2 !py-0.5">role {suggestion.roleId}</span> : null}
                      {suggestion.hackathonId ? <span className="hud-chip !px-2 !py-0.5">hackathon {suggestion.hackathonId}</span> : null}
                      {suggestion.jobId ? <span className="hud-chip !px-2 !py-0.5">job {suggestion.jobId}</span> : null}
                      {suggestion.trackId ? <span className="hud-chip !px-2 !py-0.5">track {suggestion.trackId}</span> : null}
                      {suggestion.personaId ? <span className="hud-chip !px-2 !py-0.5">persona {suggestion.personaId}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-slate-400"><span className="text-slate-200">Follow-up: </span>{reply.followUpQuestion}</p>
            </div>
          ) : null}

          <form className="mt-4 flex items-end gap-2" onSubmit={submitDraft}>
            <label htmlFor="mentorMessage" className="sr-only">Mentor message</label>
            <textarea
              id="mentorMessage"
              rows={2}
              maxLength={2000}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask about your next step, a skill gap, or a project plan..."
              className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
            />
            <button type="submit" className="hud-button h-fit" disabled={chatBusy || !userId || !draft.trim()}>
              {chatBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send
            </button>
          </form>
        </section>

        <div className="space-y-6">
          <section className="hud-panel p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <UserRound className="h-4 w-4 text-cyan" aria-hidden="true" />
              <p className="hud-label">Profile & Motivation</p>
            </div>
            <h2 className="mt-1 text-xl font-semibold">Pacing and voice</h2>
            <p className="hud-muted mt-2">Saved with PUT /api/profile. Weekly hours above 35 are rejected by the API guard.</p>
            <form className="mt-5 space-y-4" onSubmit={(event) => void saveSettings(event)}>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm" htmlFor="weeklyHours">
                  Weekly hours
                  <input
                    id="weeklyHours"
                    type="number"
                    min={1}
                    max={35}
                    value={form.weeklyHours}
                    onChange={(event) => setForm({ ...form, weeklyHours: Number(event.target.value) || 1 })}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 font-mono text-sm text-slate-100"
                  />
                </label>
                <label className="text-sm" htmlFor="targetWeeks">
                  Target weeks
                  <input
                    id="targetWeeks"
                    type="number"
                    min={1}
                    max={104}
                    value={form.targetWeeks}
                    onChange={(event) => setForm({ ...form, targetWeeks: Number(event.target.value) || 1 })}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 font-mono text-sm text-slate-100"
                  />
                </label>
              </div>
              <label className="text-sm" htmlFor="learningStyle">
                Learning style
                <select
                  id="learningStyle"
                  value={form.learningStyle}
                  onChange={(event) => setForm({ ...form, learningStyle: event.target.value })}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-slate-100"
                >
                  {LEARNING_STYLES.map((style) => <option key={style} value={style}>{style}</option>)}
                </select>
              </label>
              <label className="text-sm" htmlFor="financialBand">
                Coarse financial band
                <select
                  id="financialBand"
                  value={form.financialBand}
                  onChange={(event) => setForm({ ...form, financialBand: event.target.value as FinancialBand })}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-slate-100"
                >
                  {FINANCIAL_BANDS.map((band) => <option key={band} value={band}>{band}</option>)}
                </select>
              </label>
              <label className="text-sm" htmlFor="motivationIntensity">
                Motivation intensity
                <select
                  id="motivationIntensity"
                  value={form.motivationIntensity}
                  onChange={(event) => setForm({ ...form, motivationIntensity: event.target.value as MotivationIntensity })}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-slate-100"
                >
                  {INTENSITIES.map((intensity) => <option key={intensity} value={intensity}>{intensity}</option>)}
                </select>
              </label>
              <label className="flex items-start gap-3 rounded-lg border border-white/10 bg-white/[0.02] p-3">
                <input
                  type="checkbox"
                  checked={form.notificationsMuted}
                  onChange={(event) => setForm({ ...form, notificationsMuted: event.target.checked })}
                  className="mt-1 h-4 w-4 accent-cyan-400"
                />
                <span>
                  <span className="text-sm font-medium">Mute notifications</span>
                  <span className="mt-1 block text-xs text-slate-400">Silences browser signals and motivation toasts across the HUD.</span>
                </span>
              </label>
              <button type="submit" className="hud-button w-full" disabled={loading.preferences || !userId}>
                {loading.preferences ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                Save preferences
              </button>
              {settingsSaved ? <p className="flex items-center gap-2 text-xs text-emerald"><CheckCircle2 className="h-3.5 w-3.5" />Preferences synced.</p> : null}
            </form>
          </section>

          <section className="hud-panel p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <LockKeyhole className="h-4 w-4 text-violet-200" aria-hidden="true" />
              <p className="hud-label">Privacy Controls</p>
            </div>
            <h2 className="mt-1 text-xl font-semibold">Notifications and profile deletion</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="hud-button" onClick={testNotification} disabled={!userId}>
                {form.notificationsMuted ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
                Test browser notification
              </button>
              <button
                type="button"
                className="hud-button border-rose-400/40 text-rose-200 hover:border-rose-400/80 hover:bg-rose-400/10"
                onClick={() => { setDeleteError(null); setConfirmOpen(true); }}
                disabled={!userId || isDemoPersona || deleteBusy}
              >
                <Trash2 className="h-4 w-4" />Delete custom profile
              </button>
            </div>
            <p className="mt-3 text-xs text-slate-400">
              {isDemoPersona
                ? "Seeded demo personas are read-only and cannot be deleted."
                : `Deletion removes ${profileName}'s roadmap, evidence, and mentor history through DELETE /api/profile with confirm=true.`}
            </p>
            {privacyMessage ? <p className="mt-3 text-xs text-cyan">{privacyMessage}</p> : null}
            {deleteError ? <p className="mt-3 flex items-start gap-2 text-xs text-amber"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{deleteError}</p> : null}
          </section>
        </div>
      </div>

      {confirmOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => { if (!deleteBusy) setConfirmOpen(false); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-profile-title"
            className="hud-panel-strong w-full max-w-lg p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="hud-corner hud-corner-tl" />
            <span className="hud-corner hud-corner-br" />
            <p className="hud-label flex items-center gap-2"><ShieldAlert className="h-3.5 w-3.5 text-amber" aria-hidden="true" />Destructive action</p>
            <h2 id="delete-profile-title" className="mt-2 text-2xl font-semibold">Delete this custom profile?</h2>
            <p className="hud-muted mt-3">
              This permanently removes {profileName}&apos;s custom profile, roadmap, evidence, and persisted mentor history. Demo personas stay intact and will be linked instead.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" className="hud-button" disabled={deleteBusy} onClick={() => setConfirmOpen(false)}>Cancel</button>
              <button
                type="button"
                className="hud-button border-rose-400/40 text-rose-200 hover:border-rose-400/80 hover:bg-rose-400/10"
                disabled={deleteBusy}
                onClick={() => void confirmDelete()}
              >
                {deleteBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                Confirm delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
