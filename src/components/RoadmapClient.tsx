"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Flame,
  Loader2,
  RefreshCw,
  Rocket,
  Trophy,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import type { ClientHydratedProfile } from "@/lib/clientTypes";
import { useHudStore } from "@/store/useHudStore";

interface RoadmapResponse {
  profile: ClientHydratedProfile;
}

interface ProjectActionResponse {
  saved: unknown;
  xp: { awardedXp: number } | null;
  profile: ClientHydratedProfile;
}

interface HackathonActionResponse {
  saved: unknown;
  xp: { awardedXp: number } | null;
  certificate: unknown | null;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new Error(data?.error ?? `Request failed: ${res.status}`);
  return data;
}

function statusChip(status: string | undefined) {
  if (!status) return "border-white/10 text-slate-300";
  if (status === "feasible") return "border-emerald/40 text-emerald";
  if (status === "stretched") return "border-amber/40 text-amber";
  return "border-rose-400/40 text-rose-200";
}

function profileLocator(profile: ClientHydratedProfile | null | undefined) {
  if (!profile) return {};
  return profile.profile.personaKey
    ? { personaKey: profile.profile.personaKey }
    : { userId: profile.profile.id };
}

export function RoadmapClient() {
  const hydratedProfile = useHudStore((s) => s.hydratedProfile);
  const initialize = useHudStore((s) => s.initialize);
  const refreshProfile = useHudStore((s) => s.refreshProfile);
  const completeQuest = useHudStore((s) => s.completeQuest);
  const loading = useHudStore((s) => s.loading);

  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [repoUrls, setRepoUrls] = useState<Record<string, string>>({});
  const [localProfile, setLocalProfile] = useState<ClientHydratedProfile | null>(null);

  useEffect(() => { void initialize(); }, [initialize]);
  useEffect(() => { if (hydratedProfile) setLocalProfile(hydratedProfile); }, [hydratedProfile]);

  const profile = localProfile ?? hydratedProfile;
  const userId = profile?.profile.id;
  const locator = profileLocator(profile);
  const roadmap = profile?.roadmap;
  const quests = useMemo(() => profile?.quests ?? [], [profile?.quests]);

  const phases = useMemo(() => {
    const map = new Map<number, typeof quests>();
    for (const q of quests) {
      const arr = map.get(q.phaseNumber) ?? [];
      arr.push(q);
      map.set(q.phaseNumber, arr);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [quests]);

  const resourceById = useMemo(() => {
    const map = new Map<string, ClientHydratedProfile["opportunities"]["resources"][number]>();
    for (const r of profile?.opportunities.resources ?? []) map.set(r.id, r);
    return map;
  }, [profile?.opportunities.resources]);

  const savedProjectById = useMemo(() => {
    const map = new Map<string, ClientHydratedProfile["evidence"]["savedProjects"][number]>();
    for (const sp of profile?.evidence.savedProjects ?? []) map.set(sp.projectId, sp);
    return map;
  }, [profile?.evidence.savedProjects]);

  const savedHackathonById = useMemo(() => {
    const map = new Map<string, ClientHydratedProfile["evidence"]["savedHackathons"][number]>();
    for (const sh of profile?.evidence.savedHackathons ?? []) map.set(sh.hackathonId, sh);
    return map;
  }, [profile?.evidence.savedHackathons]);

  const replan = async () => {
    if (!userId) return;
    setBusy("replan");
    setError(null);
    try {
      const data = await postJson<RoadmapResponse>("/api/roadmap/generate", locator);
      setLocalProfile(data.profile);
      await refreshProfile({ ...locator, silent: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to replan roadmap");
    } finally {
      setBusy(null);
    }
  };

  const doProjectAction = async (projectId: string, action: "start" | "submit") => {
    if (!userId) return;
    const repoUrl = repoUrls[projectId]?.trim();
    if (action === "submit" && !repoUrl) { setError("Repo URL required to submit project."); return; }
    setBusy(`project:${projectId}:${action}`);
    setError(null);
    try {
      const data = await postJson<ProjectActionResponse>("/api/projects/action", {
        ...locator, projectId, action, ...(repoUrl ? { repoUrl } : {}),
      });
      setLocalProfile(data.profile);
      await refreshProfile({ ...locator, silent: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Project action failed");
    } finally {
      setBusy(null);
    }
  };

  const doHackathonAction = async (hackathonId: string) => {
    if (!userId) return;
    setBusy(`hackathon:${hackathonId}`);
    setError(null);
    try {
      await postJson<HackathonActionResponse>("/api/hackathons/action", {
        ...locator, hackathonId, action: "certificate", certificateEarned: true,
      });
      await refreshProfile({ ...locator, silent: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Hackathon action failed");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <section className="hud-panel-strong hud-scanlines p-6 sm:p-8">
        <span className="hud-corner hud-corner-tl" />
        <span className="hud-corner hud-corner-br" />
        <p className="hud-label">Module 03 · Roadmap & Projects</p>
        <h1 className="hud-glow-text mt-2 text-4xl font-bold tracking-tight text-slate-50">Execution Roadmap</h1>
        <p className="hud-muted mt-3 max-w-3xl">Feasibility-aware quests, practical projects, and curated hackathons with XP rewards.</p>
      </section>

      {error ? <div className="hud-panel border-amber/30 p-3 text-sm text-amber">{error}</div> : null}

      <section className="hud-panel p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="hud-label">Feasibility & Pacing</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className={`hud-chip ${statusChip(roadmap?.feasibilityStatus)}`}>{roadmap?.feasibilityStatus ?? "unknown"}</span>
              <span className="hud-chip">{profile?.profile.weeklyHours ?? 0}h/week</span>
              <span className="hud-chip">{profile?.profile.targetWeeks ?? 0} weeks</span>
              {roadmap ? <span className="hud-chip">Required {roadmap.requiredHoursPerWeek}h/week</span> : null}
            </div>
            <p className="hud-muted mt-3 max-w-3xl">{roadmap?.feasibilityNote ?? "No roadmap generated yet."}</p>
            {roadmap?.alerts?.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {roadmap.alerts.map((a) => <span key={a} className="hud-chip border-amber/30 text-amber"><AlertTriangle className="h-3.5 w-3.5" />{a}</span>)}
              </div>
            ) : null}
          </div>
          <button type="button" className="hud-button" disabled={busy === "replan" || !userId} onClick={() => void replan()}>
            {busy === "replan" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Re-plan Remaining
          </button>
        </div>
      </section>

      <section className="space-y-4">
        <p className="hud-label">Phased Quest Board</p>
        {phases.map(([phase, items]) => (
          <div key={phase} className="hud-panel p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Phase {phase}</h2>
              <span className="hud-chip">{items.filter((i) => i.completed).length}/{items.length} complete</span>
            </div>
            <div className="mt-4 grid gap-3 lg:grid-cols-2">
              {items.map((quest) => {
                const completing = Boolean(loading.completingQuests[quest.id]);
                const resourceIds = (() => {
                  try {
                    const parsed = JSON.parse(quest.resourceIdsJson ?? "[]") as unknown;
                    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
                  } catch {
                    return [];
                  }
                })();
                const resources = resourceIds
                  .map((id) => resourceById.get(id))
                  .filter((r): r is ClientHydratedProfile["opportunities"]["resources"][number] => Boolean(r));
                return (
                  <article key={quest.id} className={`rounded-xl border p-4 ${quest.completed ? "border-emerald/30 bg-emerald/[0.05]" : "border-white/10 bg-white/[0.02]"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex gap-2">
                        <span className="hud-chip">{quest.kind}</span>
                        <span className="hud-chip border-cyan/30 text-cyan">+{quest.xpReward} XP</span>
                      </div>
                      {quest.completed ? <span className="hud-chip border-emerald/40 text-emerald"><CheckCircle2 className="h-3.5 w-3.5" />Done</span> : null}
                    </div>
                    <h3 className="mt-2 font-medium text-slate-100">{quest.title}</h3>
                    <p className="mt-1 text-xs text-slate-400">{quest.description}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {resources.map((r) => r ? (
                        <a key={r.id} href={r.url} target="_blank" rel="noreferrer" className="hud-chip hover:border-cyan/40 hover:text-cyan">
                          <ExternalLink className="h-3.5 w-3.5" />{r.title}
                        </a>
                      ) : null)}
                    </div>
                    {!quest.completed ? (
                      <button type="button" className="hud-button mt-4" disabled={completing} onClick={() => void completeQuest(quest.id)}>
                        {completing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flame className="h-4 w-4" />} Complete Quest
                      </button>
                    ) : null}
                  </article>
                );
              })}
            </div>
          </div>
        ))}
        {!phases.length ? <div className="hud-panel p-5 text-sm text-slate-400">No roadmap yet. Generate one from Careers or run onboarding.</div> : null}
      </section>

      <section className="hud-panel p-5 sm:p-6">
        <p className="hud-label">Practical Projects & Boss Challenges</p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {(profile?.opportunities.projects ?? []).slice(0, 8).map((project) => {
            const saved = savedProjectById.get(project.id);
            const starting = busy === `project:${project.id}:start`;
            const submitting = busy === `project:${project.id}:submit`;
            const repoUrl = repoUrls[project.id] ?? saved?.repoUrl ?? "";
            return (
              <article key={project.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-2">
                    <span className={`hud-chip ${project.isBossProject ? "border-amber/40 text-amber" : "border-cyan/30 text-cyan"}`}>{project.isBossProject ? "Boss" : project.level}</span>
                    <span className="hud-chip">+{project.xpReward} XP</span>
                  </div>
                  {saved?.status ? <span className="hud-chip">{saved.status}</span> : null}
                </div>
                <h3 className="mt-2 font-medium">{project.title}</h3>
                <p className="mt-1 text-xs text-slate-400">{project.problemStatement}</p>
                <div className="mt-3 flex gap-2">
                  <button type="button" className="hud-button-violet" disabled={starting || submitting} onClick={() => void doProjectAction(project.id, "start")}>
                    {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />} Start
                  </button>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
                  <input className="hud-input" placeholder="GitHub repo URL" value={repoUrl} onChange={(e) => setRepoUrls((p) => ({ ...p, [project.id]: e.target.value }))} />
                  <button type="button" className="hud-button" disabled={starting || submitting} onClick={() => void doProjectAction(project.id, "submit")}>
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trophy className="h-4 w-4" />} Submit (+XP)
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="hud-panel p-5 sm:p-6">
        <p className="hud-label">Curated Company / Reputable Hackathons</p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {(profile?.opportunities.hackathons ?? []).slice(0, 6).map((hackathon) => {
            const saved = savedHackathonById.get(hackathon.id);
            const acting = busy === `hackathon:${hackathon.id}`;
            return (
              <article key={hackathon.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-medium">{hackathon.name}</h3>
                  <span className="hud-chip border-violet/30 text-violet-100">{hackathon.organizerTier}</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">{hackathon.organizer}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <span className="hud-chip border-emerald/30 text-emerald">Reputation {hackathon.reputationScore}</span>
                  {hackathon.domainTags.slice(0, 3).map((t) => <span key={t} className="hud-chip">{t}</span>)}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a href={hackathon.url} target="_blank" rel="noreferrer" className="hud-button-violet"><ExternalLink className="h-4 w-4" />View</a>
                  <button type="button" className="hud-button" disabled={acting || saved?.certificateEarned} onClick={() => void doHackathonAction(hackathon.id)}>
                    {acting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trophy className="h-4 w-4" />}
                    {saved?.certificateEarned ? "Certificate Logged" : "Log Earned Certificate (+XP)"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
