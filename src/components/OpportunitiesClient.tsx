"use client";

import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Compass,
  ExternalLink,
  GraduationCap,
  Loader2,
  Sparkles,
  Target,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { ClientHydratedProfile } from "@/lib/clientTypes";
import { useHudStore } from "@/store/useHudStore";

type TrackSwitch = "no-switch" | "job" | "mtech-ms" | "freelance";
type AiMode = "simulated" | "live";

interface SimulationResultWire {
  targetRoleId: string;
  hoursPerWeek: number;
  effectiveWeeks: number;
  requiredHoursPerWeek: number;
  readiness: number;
  readinessDelta: number;
  projectedXp: number;
  xpDelta: number;
  trackSwitch: TrackSwitch;
  trackName: string | null;
  financialBand: string | null;
  financialNote: string | null;
  disclaimer: string | null;
  alerts: string[];
}

interface SimulatorNarrativeWire {
  aiMode: AiMode;
  headline: string;
  narrative: string;
  tradeOff: string;
  nextAction: string;
  financialBand?: string | null;
  disclaimer?: string | null;
}

interface SimulationPayload {
  simulation: SimulationResultWire;
  narrative: SimulatorNarrativeWire;
}

interface CatalogPayload {
  catalog: {
    roles?: Array<{ id: string; name: string }>;
    skills?: Array<{ id: string; name: string; hoursPerPoint: number }>;
  };
}

interface InterviewQuestion {
  questionId?: string;
  focusSkillId: string;
  question: string;
  whyItMatters: string;
  answerHint: string;
}

interface InterviewPrepReply {
  aiMode: AiMode;
  roleId: string;
  headline: string;
  questions: InterviewQuestion[];
}

interface MentorPayload {
  reply: InterviewPrepReply | { aiMode: AiMode };
}

interface RankedJob {
  job: ClientHydratedProfile["opportunities"]["jobs"][number];
  readiness: number;
  gapHours: number;
  gaps: Array<{ skillId: string; score: number; hours: number }>;
}

type CareerTrack = ClientHydratedProfile["opportunities"]["careerTracks"][number];

const FINANCIAL_DISCLAIMER =
  "Not financial advice. Costs are indicative bands; verify current pricing with the provider.";

interface TrackOption {
  id: string;
  value: TrackSwitch;
  label: string;
  note?: string;
}

const TRACK_OPTIONS: TrackOption[] = [
  { id: "no-switch", value: "no-switch", label: "Keep current direction" },
  { id: "track-job-now-upskill", value: "job", label: "Job Now + Upskill" },
  { id: "track-internship-to-ppo", value: "job", label: "Internship to PPO", note: "runs through the API job switch" },
  { id: "track-gate-mtech-funded", value: "mtech-ms", label: "GATE + M.Tech (Funded)" },
  { id: "track-ms-abroad-scholarship", value: "mtech-ms", label: "MS Abroad with Scholarship", note: "runs through the API mtech-ms switch" },
  { id: "track-freelance-indie-studio", value: "freelance", label: "Freelance / Indie Studio" },
];

type PrepLane = "technical" | "system" | "behavioral";

const PREP_LANES: Array<{ key: PrepLane; label: string; roleId: string; hint: string }> = [
  { key: "technical", label: "Technical", roleId: "", hint: "Uses your selected target role." },
  { key: "system", label: "System", roleId: "cloud-devops-engineer", hint: "Systems lens from a grounded catalog role." },
  { key: "behavioral", label: "Behavioral", roleId: "tech-product-manager", hint: "Collaboration lens from a grounded catalog role." },
];

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new Error(data?.error ?? `Request failed: ${res.status}`);
  return data;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new Error(data?.error ?? `Request failed: ${res.status}`);
  return data;
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function percent(value: number): number {
  return Math.round(Math.max(0, Math.min(1, value)) * 100);
}

function feasibility(simulation: SimulationResultWire, requestedWeeks: number) {
  if (simulation.effectiveWeeks > requestedWeeks) {
    return { label: "Stretched", className: "border-amber/40 text-amber" };
  }
  if (simulation.alerts.length > 0) {
    return { label: "Guard-limited", className: "border-rose-400/40 text-rose-200" };
  }
  return { label: "Feasible", className: "border-emerald/40 text-emerald" };
}

function TrackComparisonCard({
  title,
  icon: Icon,
  tracks,
  activeTrackName,
}: {
  title: string;
  icon: typeof GraduationCap;
  tracks: CareerTrack[];
  activeTrackName: string | null;
}) {
  return (
    <div className="hud-panel p-5">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-cyan" aria-hidden="true" />
        <p className="hud-label">{title}</p>
      </div>
      <div className="mt-4 space-y-3">
        {tracks.length ? tracks.map((track) => {
          const active = activeTrackName === track.name;
          return (
            <article
              key={track.id}
              className={`rounded-xl border p-4 ${active ? "border-cyan/50 bg-cyan/[0.07]" : "border-white/10 bg-white/[0.02]"}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-medium text-slate-100">{track.name}</h3>
                <div className="flex flex-wrap gap-2">
                  <span className="hud-chip">{track.type}</span>
                  {active ? <span className="hud-chip border-cyan/40 text-cyan">Simulated</span> : null}
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-400">{track.summary}</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <div>
                  <p className="hud-label">Upside</p>
                  <ul className="mt-1 space-y-1 text-xs text-emerald">
                    {track.pros.slice(0, 2).map((item) => <li key={item}>+ {item}</li>)}
                  </ul>
                </div>
                <div>
                  <p className="hud-label">Trade-off</p>
                  <ul className="mt-1 space-y-1 text-xs text-amber">
                    {track.cons.slice(0, 2).map((item) => <li key={item}>- {item}</li>)}
                  </ul>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="hud-chip">Horizon {track.timeHorizon}</span>
                <span className="hud-chip border-violet/30 text-violet-100">{track.financialConsideration}</span>
              </div>
            </article>
          );
        }) : <p className="hud-muted">No {title.toLowerCase()} tracks surfaced for this profile.</p>}
      </div>
    </div>
  );
}

export function OpportunitiesClient() {
  const hydratedProfile = useHudStore((state) => state.hydratedProfile);
  const initialize = useHudStore((state) => state.initialize);
  const aiStatus = useHudStore((state) => state.aiStatus);

  const [plusHours, setPlusHours] = useState(0);
  const [targetWeeks, setTargetWeeks] = useState(12);
  const [trackChoice, setTrackChoice] = useState("no-switch");
  const [financialBandOptIn, setFinancialBandOptIn] = useState(false);
  const [simulation, setSimulation] = useState<SimulationPayload | null>(null);
  const [simBusy, setSimBusy] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);

  const [roles, setRoles] = useState<Array<{ id: string; name: string }>>([]);
  const [skills, setSkills] = useState<Array<{ id: string; name: string; hoursPerPoint: number }>>([]);
  const [roleId, setRoleId] = useState<string | null>(null);
  const [count, setCount] = useState(4);
  const [prepLane, setPrepLane] = useState<PrepLane>("technical");
  const [prepByLane, setPrepByLane] = useState<Partial<Record<PrepLane, InterviewPrepReply>>>({});
  const [prepBusy, setPrepBusy] = useState(false);
  const [prepBusyLane, setPrepBusyLane] = useState<PrepLane | null>(null);
  const [prepError, setPrepError] = useState<string | null>(null);
  const autoRunKey = useRef<string | null>(null);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    let active = true;
    void getJson<CatalogPayload>("/api/catalog?sections=roles,skills")
      .then((payload) => {
        if (!active) return;
        setRoles(payload.catalog.roles ?? []);
        setSkills(payload.catalog.skills ?? []);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const userId = hydratedProfile?.profile.id;
  const baseline = hydratedProfile?.simulationBaseline;
  const tracks = hydratedProfile?.opportunities.careerTracks ?? [];
  const selectedTrackOption = TRACK_OPTIONS.find((option) => option.id === trackChoice) ?? TRACK_OPTIONS[0];
  const trackSwitch = selectedTrackOption.value;

  useEffect(() => {
    setRoleId((current) => current ?? hydratedProfile?.career.targetRoleId ?? hydratedProfile?.career.matches[0]?.roleId ?? roles[0]?.id ?? null);
  }, [hydratedProfile?.career.targetRoleId, hydratedProfile?.career.matches, roles]);

  const runSimulation = useCallback(async (overrides?: { targetWeeks?: number }) => {
    if (!userId) return;
    setSimBusy(true);
    setSimError(null);
    try {
      const payload = await postJson<SimulationPayload>("/api/simulator", {
        userId,
        plusHours,
        targetWeeks: overrides?.targetWeeks ?? targetWeeks,
        trackSwitch,
        financialBandOptIn,
      });
      setSimulation(payload);
    } catch (error) {
      setSimError(errorMessage(error, "Simulation failed"));
    } finally {
      setSimBusy(false);
    }
  }, [userId, plusHours, targetWeeks, trackSwitch, financialBandOptIn]);

  useEffect(() => {
    if (!userId || autoRunKey.current === userId) return;
    autoRunKey.current = userId;
    const weeks = hydratedProfile?.simulationBaseline.targetWeeks ?? targetWeeks;
    setTargetWeeks(weeks);
    void runSimulation({ targetWeeks: weeks });
  }, [userId, hydratedProfile?.simulationBaseline.targetWeeks, runSimulation, targetWeeks]);

  const rankedJobs = useMemo<RankedJob[]>(() => {
    const hoursBySkill = new Map(skills.map((skill) => [skill.id, skill.hoursPerPoint]));
    const pacing = hydratedProfile?.roadmap?.pacingMultiplier ?? 1;
    return (hydratedProfile?.opportunities.jobs ?? []).map((job) => {
      const scores = job.requiredSkillIds.map((skillId) => ({
        skillId,
        score: Math.max(0, Math.min(100, hydratedProfile?.scoreBySkill[skillId] ?? 0)),
      }));
      const gaps = scores
        .filter((entry) => entry.score < 75)
        .map((entry) => ({
          ...entry,
          hours: Math.round((75 - entry.score) * (hoursBySkill.get(entry.skillId) ?? 4) * pacing),
        }));
      return {
        job,
        readiness:
          scores.reduce((sum, entry) => sum + entry.score, 0) / Math.max(1, scores.length) / 100,
        gapHours: gaps.reduce((sum, gap) => sum + gap.hours, 0),
        gaps,
      };
    }).sort((left, right) => right.readiness - left.readiness);
  }, [hydratedProfile?.opportunities.jobs, hydratedProfile?.scoreBySkill, hydratedProfile?.roadmap?.pacingMultiplier, skills]);

  const resolveLaneRoleId = (lane: PrepLane): string | null => {
    if (lane === "technical") return roleId ?? roles[0]?.id ?? null;
    const configured = PREP_LANES.find((entry) => entry.key === lane)?.roleId ?? null;
    return roles.some((role) => role.id === configured)
      ? configured
      : roleId ?? roles[0]?.id ?? null;
  };

  const generatePrep = async (lane: PrepLane) => {
    const laneRoleId = resolveLaneRoleId(lane);
    if (!userId || !laneRoleId) return;
    setPrepBusyLane(lane);
    setPrepError(null);
    try {
      const payload = await postJson<MentorPayload>("/api/mentor", {
        userId,
        mode: "interview-prep",
        roleId: laneRoleId,
        count,
      });
      if (!("questions" in payload.reply)) {
        throw new Error("Interview prep response is missing questions");
      }
      setPrepByLane((current) => ({ ...current, [lane]: payload.reply as InterviewPrepReply }));
    } catch (error) {
      setPrepError(errorMessage(error, "Interview prep generation failed"));
    } finally {
      setPrepBusyLane(null);
    }
  };

  const generateAllPrep = async () => {
    setPrepBusy(true);
    await Promise.all(PREP_LANES.map((lane) => generatePrep(lane.key)));
    setPrepBusy(false);
  };

  const sim = simulation?.simulation;
  const narrative = simulation?.narrative;
  const activePrep = prepByLane[prepLane] ?? null;
  const badge = sim ? feasibility(sim, targetWeeks) : null;
  const assumptions = baseline ? [
    `Baseline: ${percent(baseline.readiness)}% readiness at ${baseline.weeklyHours} h/week over ${baseline.targetWeeks} weeks.`,
    `Workload is fixed at ${baseline.estimatedHoursNeeded} h; readiness scales linearly with capacity coverage and is capped at 100%.`,
    "plusHours is limited to 0-30 h/week; the 35 h/week burnout guard can extend the projected deadline.",
    "Track switches apply a small readiness bonus; cost bands appear only when financialBandOptIn is enabled.",
    "Internship-to-PPO and MS-abroad are modeled through the API's job and mtech-ms switches; no unsupported trackSwitch value is sent.",
    "Projections are planning estimates, not guarantees of offers, admissions, salaries, or outcomes.",
  ] : [];

  return (
    <div className="space-y-6">
      <section className="hud-panel-strong hud-scanlines p-6 sm:p-8">
        <span className="hud-corner hud-corner-tl" />
        <span className="hud-corner hud-corner-br" />
        <p className="hud-label">Module 04 · Opportunities & What-If Lab</p>
        <h1 className="hud-glow-text mt-2 text-4xl font-bold tracking-tight text-slate-50">Opportunity Simulator</h1>
        <p className="hud-muted mt-3 max-w-3xl">
          Model extra weekly hours, a different deadline, or a track switch before committing time or money.
        </p>
      </section>

      {simError || prepError ? (
        <div className="hud-panel border-amber/30 p-3 text-sm text-amber" role="status">
          {simError ?? prepError}
        </div>
      ) : null}

      {!baseline ? (
        <div className="hud-panel p-6 text-sm text-slate-300 flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />Syncing profile telemetry...
        </div>
      ) : (
        <>
          <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
            <div className="hud-panel p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <Compass className="h-4 w-4 text-cyan" aria-hidden="true" />
                <p className="hud-label">What-if controls</p>
              </div>
              <div className="mt-5 space-y-4">
                <div>
                  <label htmlFor="plusHours" className="hud-label">plusHours · extra hours per week</label>
                  <input
                    id="plusHours"
                    type="number"
                    min={0}
                    max={30}
                    value={plusHours}
                    onChange={(event) => setPlusHours(Math.max(0, Math.min(30, Number(event.target.value) || 0)))}
                    className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 font-mono text-sm text-slate-100"
                  />
                  <p className="mt-1 text-xs text-slate-500">Current plan: {baseline.weeklyHours} h/week. Scenario: {baseline.weeklyHours + plusHours} h/week.</p>
                </div>
                <div>
                  <label htmlFor="targetWeeks" className="hud-label">targetWeeks · deadline</label>
                  <input
                    id="targetWeeks"
                    type="number"
                    min={1}
                    max={104}
                    value={targetWeeks}
                    onChange={(event) => setTargetWeeks(Math.max(1, Math.min(104, Number(event.target.value) || 1)))}
                    className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 font-mono text-sm text-slate-100"
                  />
                  <p className="mt-1 text-xs text-slate-500">Current plan: {baseline.targetWeeks} weeks.</p>
                </div>
                <div>
                  <label htmlFor="trackSwitch" className="hud-label">trackSwitch · direction</label>
                  <select
                    id="trackSwitch"
                    value={trackChoice}
                    onChange={(event) => setTrackChoice(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 font-mono text-sm text-slate-100"
                  >
                    {TRACK_OPTIONS.map((option) => <option key={option.id} value={option.id}>{option.label}{option.note ? ` · ${option.note}` : ""}</option>)}
                  </select>
                  <p className="mt-1 text-xs text-slate-500">API value: {trackSwitch}. Only no-switch, job, mtech-ms, and freelance are sent.</p>
                </div>
                <label htmlFor="financialBandOptIn" className="flex items-start gap-3 rounded-lg border border-white/10 bg-white/[0.02] p-3">
                  <input
                    id="financialBandOptIn"
                    type="checkbox"
                    checked={financialBandOptIn}
                    onChange={(event) => setFinancialBandOptIn(event.target.checked)}
                    className="mt-1 h-4 w-4 accent-cyan-400"
                  />
                  <span>
                    <span className="hud-label">financialBandOptIn</span>
                    <span className="mt-1 block text-xs text-slate-400">Opt in to coarse cost bands for the selected track. Off by default.</span>
                  </span>
                </label>
                <button type="button" className="hud-button w-full" disabled={simBusy || !userId} onClick={() => void runSimulation()}>
                  {simBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Target className="h-4 w-4" />}
                  Run simulation
                </button>
              </div>
            </div>

            <div className="hud-panel p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="hud-label">Baseline vs simulated</p>
                  <h2 className="mt-1 text-xl font-semibold">Readiness projection</h2>
                </div>
                {badge ? <span className={`hud-chip ${badge.className}`}>{badge.label}</span> : null}
              </div>
              {sim ? (
                <>
                  <div className="mt-5 space-y-4">
                    <div>
                      <div className="flex justify-between text-xs text-slate-400"><span>Baseline readiness</span><span>{percent(baseline.readiness)}%</span></div>
                      <div className="h-2 rounded-full bg-white/10"><div className="h-full rounded-full bg-slate-500" style={{ width: `${percent(baseline.readiness)}%` }} /></div>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs text-slate-400"><span>Simulated readiness</span><span>{percent(sim.readiness)}%</span></div>
                      <div className="h-2 rounded-full bg-white/10"><div className="h-full rounded-full bg-emerald" style={{ width: `${percent(sim.readiness)}%` }} /></div>
                    </div>
                  </div>
                  <div className="mt-5 grid gap-2 sm:grid-cols-2">
                    <span className={`hud-chip ${sim.readinessDelta > 0 ? "border-emerald/40 text-emerald" : sim.readinessDelta < 0 ? "border-rose-400/40 text-rose-200" : ""}`}>
                      Readiness delta {sim.readinessDelta > 0 ? "+" : ""}{Math.round(sim.readinessDelta * 100)} pts
                    </span>
                    <span className="hud-chip border-cyan/30 text-cyan">Projected weeks {sim.effectiveWeeks}</span>
                    <span className="hud-chip">{sim.hoursPerWeek} h/week available</span>
                    <span className="hud-chip">{sim.requiredHoursPerWeek} h/week required</span>
                    <span className="hud-chip border-violet/30 text-violet-100">Projected XP {sim.projectedXp} ({sim.xpDelta >= 0 ? "+" : ""}{sim.xpDelta})</span>
                    {sim.financialBand ? <span className="hud-chip border-amber/40 text-amber">Cost band {sim.financialBand}</span> : null}
                  </div>
                  {sim.trackName ? <p className="hud-muted mt-4">Track scenario: {sim.trackName}</p> : null}
                  {sim.financialNote ? <p className="mt-2 text-xs text-amber">{sim.financialNote}</p> : null}
                  {sim.alerts.length ? (
                    <div className="mt-4 space-y-2">
                      {sim.alerts.map((alert) => (
                        <p key={alert} className="flex items-start gap-2 text-xs text-amber"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{alert}</p>
                      ))}
                    </div>
                  ) : null}
                </>
              ) : <p className="hud-muted mt-5">Run a simulation to compare your baseline with the scenario.</p>}
            </div>
          </section>

          {narrative ? (
            <section className="hud-panel p-5 sm:p-6">
              <p className="hud-label flex items-center gap-2"><Sparkles className="h-3.5 w-3.5 text-violet-200" aria-hidden="true" />AI narrative · {narrative.aiMode} mode</p>
              <h2 className="mt-2 text-xl font-semibold">{narrative.headline}</h2>
              <p className="hud-muted mt-2">{narrative.narrative}</p>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div className="rounded-lg border border-amber/20 bg-amber/[0.05] p-4">
                  <p className="hud-label">Trade-off</p>
                  <p className="mt-1 text-sm text-slate-200">{narrative.tradeOff}</p>
                </div>
                <div className="rounded-lg border border-emerald/20 bg-emerald/[0.05] p-4">
                  <p className="hud-label">Next action</p>
                  <p className="mt-1 text-sm text-slate-200">{narrative.nextAction}</p>
                </div>
              </div>
              <p className="mt-4 rounded-lg border border-amber/30 bg-amber/[0.05] p-3 text-xs text-amber">
                {sim?.disclaimer ?? narrative.disclaimer ?? FINANCIAL_DISCLAIMER}
              </p>
            </section>
          ) : null}

          <section className="hud-panel p-5 sm:p-6">
            <p className="hud-label">Explicit assumptions</p>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              {assumptions.map((assumption) => <li key={assumption} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan" aria-hidden="true" />{assumption}</li>)}
            </ul>
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <TrackComparisonCard title="Higher Studies" icon={GraduationCap} tracks={tracks.filter((track) => track.type === "higher-studies")} activeTrackName={sim?.trackName ?? null} />
            <TrackComparisonCard title="Job & Internship" icon={Briefcase} tracks={tracks.filter((track) => track.type === "employment")} activeTrackName={sim?.trackName ?? null} />
          </section>

          <section className="hud-panel p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="hud-label">Sample Jobs and Internships · Sample Data</p>
                <h2 className="mt-1 text-xl font-semibold">Ranked by your readiness</h2>
              </div>
              <span className="hud-chip border-amber/40 text-amber">Sample Data · not live listings</span>
            </div>
            <p className="hud-muted mt-3">
              Readiness is the mean of your current skill scores for each sample posting; gaps are scored against a 75/100 threshold.
            </p>
            <div className="mt-4 grid gap-3 lg:grid-cols-2">
              {rankedJobs.map((entry) => (
                <article key={entry.job.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-medium text-slate-100">{entry.job.title}</h3>
                      <p className="text-xs text-slate-400">{entry.job.company} · {entry.job.location} · {entry.job.experienceLevel}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className="hud-chip border-emerald/30 text-emerald">Readiness {percent(entry.readiness)}%</span>
                      <span className="hud-chip">{entry.job.type}</span>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="hud-chip border-cyan/30 text-cyan">{entry.job.salaryBandINR}</span>
                    <span className="hud-chip border-amber/30 text-amber">Gap summary: {entry.gaps.length ? `${entry.gaps.length} skills · ~${entry.gapHours}h` : "No major gaps"}</span>
                  </div>
                  {entry.gaps.length ? (
                    <p className="mt-2 text-xs text-slate-400">
                      Focus: {entry.gaps.slice(0, 3).map((gap) => `${gap.skillId} (${Math.round(gap.score)})`).join(", ")}
                      {entry.gaps.length > 3 ? ` +${entry.gaps.length - 3} more` : ""}
                    </p>
                  ) : null}
                  <a href={entry.job.applyUrl} target="_blank" rel="noreferrer" className="hud-link mt-3">
                    Sample link <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </article>
              ))}
              {!rankedJobs.length ? <p className="hud-muted">No sample postings available for this profile.</p> : null}
            </div>
          </section>

          <section className="hud-panel-strong hud-scanlines p-5 sm:p-6">
            <span className="hud-corner hud-corner-tl" />
            <span className="hud-corner hud-corner-br" />
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="hud-label">AI Interview Prep Studio</p>
                <h2 className="mt-1 text-xl font-semibold">Technical, system, and behavioral practice</h2>
              </div>
              <span className={`hud-chip ${activePrep?.aiMode === "live" ? "border-emerald/40 text-emerald" : "border-violet/40 text-violet-200"}`}>
                AI {activePrep?.aiMode === "live" ? "Live" : "Simulated"}
              </span>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
              <div>
                <label htmlFor="prepRole" className="hud-label">roleId</label>
                <select
                  id="prepRole"
                  value={roleId ?? ""}
                  onChange={(event) => setRoleId(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 font-mono text-sm text-slate-100"
                >
                  {roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="prepCount" className="hud-label">count</label>
                <input
                  id="prepCount"
                  type="number"
                  min={1}
                  max={6}
                  value={count}
                  onChange={(event) => setCount(Math.max(1, Math.min(6, Number(event.target.value) || 1)))}
                  className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 font-mono text-sm text-slate-100"
                />
              </div>
              <button type="button" className="hud-button-violet" disabled={prepBusy || !userId || !roles.length} onClick={() => void generateAllPrep()}>
                {prepBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Generate all three
              </button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Interview prep lane">
              {PREP_LANES.map((lane) => (
                <button
                  key={lane.key}
                  type="button"
                  aria-pressed={prepLane === lane.key}
                  onClick={() => setPrepLane(lane.key)}
                  className={`hud-chip ${prepLane === lane.key ? "border-cyan/50 text-cyan" : "hover:border-cyan/30"}`}
                >
                  {lane.label}
                  {prepBusyLane === lane.key ? " · running" : prepByLane[lane.key] ? " · ready" : ""}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">
              The API accepts roleId and count; each lane uses a grounded catalog role lens while your top skills and education level stay attached.
            </p>
            {activePrep ? (
              <div className="mt-5">
                <p className="hud-label">AI questions · {activePrep.aiMode} mode · {prepLane}</p>
                <h3 className="mt-2 text-lg font-semibold">{activePrep.headline}</h3>
                <p className="mt-1 text-xs text-slate-500">
                  roleId: {activePrep.roleId} · {PREP_LANES.find((lane) => lane.key === prepLane)?.hint}
                </p>
                <div className="mt-4 grid gap-3 lg:grid-cols-2">
                  {activePrep.questions.map((question, index) => (
                    <article key={`${question.questionId ?? question.focusSkillId}-${index}`} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                      <div className="flex flex-wrap gap-2">
                        <span className="hud-chip border-cyan/30 text-cyan">Q{index + 1}</span>
                        <span className="hud-chip">{prepLane} · skill {question.focusSkillId}</span>
                      </div>
                      <h4 className="mt-3 text-sm font-medium text-slate-100">{question.question}</h4>
                      <p className="mt-2 text-xs text-slate-400"><span className="text-slate-200">Why: </span>{question.whyItMatters}</p>
                      <p className="mt-1 text-xs text-slate-400"><span className="text-slate-200">Hint: </span>{question.answerHint}</p>
                    </article>
                  ))}
                </div>
              </div>
            ) : <p className="hud-muted mt-5">Generate all three, then switch lanes to review each question set.</p>}
            <p className="mt-4 text-xs text-slate-500">
              AI core: {aiStatus ? `${aiStatus.activeProvider} · ${aiModeLabel(aiStatus.configured)}` : "checking status"}
            </p>
          </section>
        </>
      )}
    </div>
  );
}

function aiModeLabel(configured: boolean): string {
  return configured ? "configured" : "unconfigured";
}
