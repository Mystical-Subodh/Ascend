"use client";

import {
  AlertTriangle,
  BarChart3,
  Loader2,
  Sparkles,
  Target,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import type { ClientHydratedProfile } from "@/lib/clientTypes";
import { useHudStore } from "@/store/useHudStore";

interface CareerPayload {
  career: ClientHydratedProfile["career"];
  radar: ClientHydratedProfile["radar"]["targetRole"];
}

interface GapPayload {
  gaps: ClientHydratedProfile["skillGaps"];
  commentary: { aiMode: "simulated" | "live"; text: string; signals: string[]; assumptions: string[] };
}

interface InsightPayload {
  matches: ClientHydratedProfile["career"]["matches"];
  discovery: ClientHydratedProfile["career"]["discovery"];
  interestSplit: ClientHydratedProfile["career"]["interestSplit"];
  insight: { aiMode: "simulated" | "live"; text: string; signals: string[]; assumptions: string[]; nextActions: string[] };
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new Error(data?.error ?? `Request failed: ${res.status}`);
  return data;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new Error(data?.error ?? `Request failed: ${res.status}`);
  return data;
}

const SEVERITY_COLORS: Record<string, string> = {
  critical: "bg-rose-400",
  high: "bg-amber",
  medium: "bg-cyan",
  low: "bg-emerald",
};

export function CareersClient() {
  const hydratedProfile = useHudStore((s) => s.hydratedProfile);
  const initialize = useHudStore((s) => s.initialize);
  const refreshProfile = useHudStore((s) => s.refreshProfile);

  const [career, setCareer] = useState<ClientHydratedProfile["career"] | null>(null);
  const [gaps, setGaps] = useState<ClientHydratedProfile["skillGaps"] | null>(null);
  const [commentary, setCommentary] = useState<GapPayload["commentary"] | null>(null);
  const [insight, setInsight] = useState<InsightPayload["insight"] | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { void initialize(); }, [initialize]);

  const userId = hydratedProfile?.profile.id;

  const load = async (uid?: string) => {
    if (!uid) return;
    setBusy(true);
    setError(null);
    try {
      const [careerData, gapData] = await Promise.all([
        getJson<CareerPayload>(`/api/careers/recommended?userId=${encodeURIComponent(uid)}`),
        getJson<GapPayload>(`/api/skill-gap?userId=${encodeURIComponent(uid)}`),
      ]);
      setCareer(careerData.career);
      setGaps(gapData.gaps);
      setCommentary(gapData.commentary);
      setSelectedRoleId((prev) => prev ?? careerData.career.primaryRoleId ?? careerData.career.matches[0]?.roleId ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load career data");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { if (userId) void load(userId); }, [userId]);

  const selectedMatch = useMemo(
    () => career?.matches.find((m) => m.roleId === selectedRoleId) ?? career?.matches[0] ?? null,
    [career?.matches, selectedRoleId],
  );

  const fetchInsight = async () => {
    if (!userId) return;
    setBusy(true);
    setError(null);
    try {
      const data = await postJson<InsightPayload>("/api/careers/recommended", {
        userId,
        targetRoleId: selectedRoleId,
      });
      setCareer((prev) => prev ? { ...prev, matches: data.matches, discovery: data.discovery, interestSplit: data.interestSplit } : prev);
      setInsight(data.insight);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to generate insight");
    } finally {
      setBusy(false);
    }
  };

  const setTargetAndRebuild = async () => {
    if (!userId || !selectedRoleId) return;
    setBusy(true);
    setError(null);
    try {
      await postJson("/api/roadmap/generate", { userId, targetRoleId: selectedRoleId });
      await refreshProfile({ userId, silent: true });
      await load(userId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to rebuild roadmap");
    } finally {
      setBusy(false);
    }
  };

  const gapMax = Math.max(1, ...(gaps?.gaps.map((g) => g.weightedGap) ?? [1]));

  return (
    <div className="space-y-6">
      <section className="hud-panel-strong hud-scanlines p-6 sm:p-8">
        <span className="hud-corner hud-corner-tl" />
        <span className="hud-corner hud-corner-br" />
        <p className="hud-label">Module 02 · Careers & Skill Gaps</p>
        <h1 className="hud-glow-text mt-2 text-4xl font-bold tracking-tight text-slate-50">Career Direction</h1>
        <p className="hud-muted mt-3 max-w-3xl">Role matches, discovery, split tracks, and weighted skill gaps grounded in your current evidence.</p>
      </section>

      {error ? <div className="hud-panel border-amber/30 p-3 text-sm text-amber">{error}</div> : null}
      {busy && !career ? <div className="hud-panel p-6 text-sm text-slate-300 flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Loading career telemetry...</div> : null}

      {career ? (
        <>
          <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
            <div className="hud-panel p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div><p className="hud-label">Top role matches</p><h2 className="mt-1 text-xl font-semibold">Directional alignment vs readiness</h2></div>
                <button type="button" className="hud-button-violet" onClick={() => void fetchInsight()} disabled={busy}><Sparkles className="h-4 w-4" />Insight</button>
              </div>
              <div className="mt-4 space-y-3">
                {career.matches.slice(0, 6).map((match) => {
                  const active = match.roleId === selectedRoleId;
                  return (
                    <button key={match.roleId} type="button" onClick={() => setSelectedRoleId(match.roleId)} className={`w-full rounded-xl border p-4 text-left transition ${active ? "border-cyan/50 bg-cyan/[0.07]" : "border-white/10 bg-white/[0.02] hover:border-cyan/30"}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-medium text-slate-100">{match.roleName}</p>
                          <p className="text-xs text-slate-400">{match.archetype} · {match.archetypeClass}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <span className="hud-chip border-cyan/30 text-cyan">Direction {match.direction}%</span>
                          <span className="hud-chip border-emerald/30 text-emerald">Readiness {match.readiness}%</span>
                          <span className="hud-chip">{match.readinessLabel}</span>
                        </div>
                      </div>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        <div><div className="mb-1 flex justify-between text-[11px] text-slate-400"><span>Directional Alignment</span><span>{match.direction}%</span></div><div className="h-2 rounded-full bg-white/10"><div className="h-full rounded-full bg-cyan" style={{ width: `${match.direction}%` }} /></div></div>
                        <div><div className="mb-1 flex justify-between text-[11px] text-slate-400"><span>Current Readiness</span><span>{match.readiness}%</span></div><div className="h-2 rounded-full bg-white/10"><div className="h-full rounded-full bg-emerald" style={{ width: `${match.readiness}%` }} /></div></div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-6">
              <div className="hud-panel p-5">
                <p className="hud-label">Selected role</p>
                {selectedMatch ? (
                  <>
                    <h3 className="mt-2 text-xl font-semibold">{selectedMatch.roleName}</h3>
                    <p className="text-sm text-slate-400 mt-1">{selectedMatch.archetype} · Confidence {selectedMatch.readinessLabel}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="hud-chip border-cyan/30 text-cyan">Alignment {selectedMatch.direction}%</span>
                      <span className="hud-chip border-emerald/30 text-emerald">Readiness {selectedMatch.readiness}%</span>
                    </div>
                    <button type="button" className="hud-button mt-5 w-full" disabled={busy || !selectedRoleId} onClick={() => void setTargetAndRebuild()}>
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Target className="h-4 w-4" />} Set Target & Rebuild Roadmap
                    </button>
                  </>
                ) : <p className="hud-muted mt-2">No role selected.</p>}
              </div>

              <div className="hud-panel p-5">
                <p className="hud-label">Not-sure Discovery Mode</p>
                {career.discovery ? (
                  <div className="mt-3 space-y-2">
                    {career.discovery.tracks.map((t) => (
                      <div key={t.trackId} className="flex items-center justify-between rounded border border-white/10 px-3 py-2 text-sm">
                        <span>{t.name} <span className="text-slate-500">({t.type})</span></span>
                        <span className="text-cyan">{t.fitScore}%</span>
                      </div>
                    ))}
                  </div>
                ) : <p className="hud-muted mt-2">Goal clarity is sufficient; discovery comparison inactive.</p>}
              </div>

              <div className="hud-panel p-5">
                <p className="hud-label">Multi-Interest Track Splitter</p>
                <div className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between"><span>Primary</span><span className="text-cyan">{career.interestSplit.primary} · {Math.round(career.interestSplit.primaryWeight * 100)}%</span></div>
                  <div className="flex justify-between"><span>Secondary/Hobby</span><span className="text-violet-100">{career.interestSplit.secondary ?? "None"} · {Math.round(career.interestSplit.secondaryWeight * 100)}%</span></div>
                  <div className="flex justify-between"><span>Freelance modifier</span><span className="text-emerald">{Math.round(career.interestSplit.freelanceModifier * 100)}%</span></div>
                  <div className="h-3 overflow-hidden rounded-full bg-white/10 flex">
                    <div className="bg-cyan" style={{ width: `${career.interestSplit.primaryWeight * 100}%` }} />
                    <div className="bg-violet-400" style={{ width: `${career.interestSplit.secondaryWeight * 100}%` }} />
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
            <div className="hud-panel p-5 sm:p-6">
              <p className="hud-label">Weighted Skill Gap Inspector</p>
              <h2 className="mt-1 text-xl font-semibold">Critical gaps and hours needed</h2>
              <div className="mt-4 space-y-3">
                {gaps?.gaps.slice(0, 10).map((gap) => (
                  <div key={gap.skillId} className="rounded-lg border border-white/10 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="font-medium">{gap.skillId}</span>
                      <div className="flex gap-2">
                        <span className={`hud-chip ${gap.severity === "critical" ? "border-rose-400/40 text-rose-200" : gap.severity === "high" ? "border-amber/40 text-amber" : gap.severity === "medium" ? "border-cyan/40 text-cyan" : "border-emerald/40 text-emerald"}`}>{gap.severity}</span>
                        <span className="hud-chip">{gap.estimatedHours}h</span>
                      </div>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-white/10">
                      <div className={`h-full rounded-full ${SEVERITY_COLORS[gap.severity] ?? "bg-cyan"}`} style={{ width: `${(gap.weightedGap / gapMax) * 100}%` }} />
                    </div>
                    <div className="mt-1 flex justify-between text-[11px] text-slate-400"><span>Current {gap.current} / Target {gap.target}</span><span>Weighted gap {gap.weightedGap}</span></div>
                  </div>
                ))}
                {!gaps?.gaps.length ? <p className="hud-muted">No major gaps for the selected role.</p> : null}
              </div>
            </div>

            <div className="hud-panel p-5 sm:p-6">
              <p className="hud-label flex items-center gap-2"><AlertTriangle className="h-3.5 w-3.5 text-amber" />AI Market Reality commentary</p>
              <div className="mt-3 rounded-lg border border-amber/20 bg-amber/[0.05] p-4 text-sm text-slate-200">
                {commentary?.text ?? "Commentary unavailable."}
              </div>
              {commentary?.signals?.length ? (
                <div className="mt-3 flex flex-wrap gap-2">{commentary.signals.map((s) => <span key={s} className="hud-chip">{s}</span>)}</div>
              ) : null}
              {insight ? (
                <div className="mt-4 rounded-lg border border-cyan/20 bg-cyan/[0.05] p-4">
                  <p className="hud-label">AI insight ({insight.aiMode})</p>
                  <p className="mt-2 text-sm text-slate-200">{insight.text}</p>
                  {insight.nextActions?.length ? <ul className="mt-2 space-y-1 text-xs text-slate-300">{insight.nextActions.map((a) => <li key={a}>• {a}</li>)}</ul> : null}
                </div>
              ) : null}
              <div className="mt-4 text-xs text-slate-500 flex items-center gap-2"><BarChart3 className="h-3.5 w-3.5" /> Total estimated hours: {gaps?.totalHours ?? 0}</div>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
