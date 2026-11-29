"use client";

import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Crosshair,
  Flame,
  Map,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo } from "react";

import { FootprintTimeline } from "@/components/FootprintTimeline";
import { RadarChartCard } from "@/components/RadarChartCard";
import { useHudStore } from "@/store/useHudStore";

const MODULE_LINKS = [
  {
    href: "/awakening",
    label: "Awakening",
    description: "Onboarding, diagnostics, and identity calibration.",
    icon: Sparkles,
  },
  {
    href: "/careers",
    label: "Careers and Gaps",
    description: "Role vectors, discovery mode, and skill deficits.",
    icon: Crosshair,
  },
  {
    href: "/roadmap",
    label: "Roadmap and Projects",
    description: "Phased quests and boss-level proof of work.",
    icon: Map,
  },
  {
    href: "/opportunities",
    label: "Opportunities and What-If",
    description: "Tracks, applications, and financial simulations.",
    icon: Compass,
  },
  {
    href: "/mentor",
    label: "Mentor and Settings",
    description: "Voice intensity, notifications, and mentor logic.",
    icon: Target,
  },
] as const;

const QUEST_PRIORITY: Record<string, number> = {
  Daily: 0,
  Weekly: 1,
  MiniProject: 2,
  Main: 3,
};

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  icon: typeof Zap;
  tone: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.035] p-3.5">
      <div className="flex items-center justify-between">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">{label}</p>
        <Icon className={`h-4 w-4 ${tone}`} aria-hidden="true" />
      </div>
      <p className="mt-2 font-mono text-xl font-semibold text-slate-50">{value}</p>
      <p className="mt-0.5 text-[11px] text-slate-500">{hint}</p>
    </div>
  );
}

export function CommandHubClient() {
  const hydratedProfile = useHudStore((state) => state.hydratedProfile);
  const demoPersonas = useHudStore((state) => state.demoPersonas);
  const loading = useHudStore((state) => state.loading);
  const error = useHudStore((state) => state.error);
  const initialize = useHudStore((state) => state.initialize);
  const refreshProfile = useHudStore((state) => state.refreshProfile);
  const switchPersona = useHudStore((state) => state.switchPersona);
  const completeQuest = useHudStore((state) => state.completeQuest);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const activeQuests = useMemo(() => {
    const quests = hydratedProfile?.quests.filter((quest) => !quest.completed) ?? [];
    return [...quests]
      .sort(
        (left, right) =>
          (QUEST_PRIORITY[left.kind] ?? 9) - (QUEST_PRIORITY[right.kind] ?? 9) ||
          left.weekStart - right.weekStart,
      )
      .slice(0, 6);
  }, [hydratedProfile?.quests]);

  if (!hydratedProfile) {
    return (
      <div className="space-y-6">
        <section className="hud-panel-strong hud-scanlines p-8">
          <p className="hud-label">System boot sequence</p>
          <h1 className="hud-glow-text mt-3 text-4xl font-bold tracking-tight text-slate-50">
            Command Hub
          </h1>
          <p className="hud-muted mt-3 max-w-2xl">
            {error ??
              "Establishing link with ASCEND core. Profile telemetry, radar vectors, and quest logs will materialize shortly."}
          </p>
          <button
            type="button"
            className="hud-button mt-6"
            onClick={() => void refreshProfile({ silent: true })}
            disabled={loading.profile}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry sync
          </button>
        </section>
        <div className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((slot) => (
            <div key={slot} className="hud-panel h-40 animate-pulse p-5">
              <div className="h-3 w-24 rounded bg-cyan/10" />
              <div className="mt-5 h-8 w-32 rounded bg-white/5" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const { profile, progress, radar, skillGaps, roadmap } = hydratedProfile;
  const nextLevelXp = progress.xpToNextLevel;
  const directive =
    roadmap?.summaryAi ||
    roadmap?.feasibilityNote ||
    "Complete a diagnostic to lock your next growth vector. Your system is waiting for input.";
  const alerts = roadmap?.alerts.filter(Boolean) ?? [];

  return (
    <div className="space-y-7">
      <section className="hud-panel-strong hud-scanlines p-6 sm:p-8">
        <span className="hud-corner hud-corner-tl" />
        <span className="hud-corner hud-corner-br" />
        <div className="relative grid gap-7 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="hud-label">Command hub · system online</span>
              <span className="hud-chip border-emerald/30 text-emerald">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald shadow-[0_0_8px_#10b981]" />
                Synced
              </span>
            </div>
            <h1 className="hud-glow-text mt-3 text-4xl font-bold tracking-tight text-slate-50 sm:text-5xl">
              Welcome back, {profile.name}
            </h1>
            <p className="hud-muted mt-4 max-w-2xl">{profile.careerGoal}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {profile.interests.slice(0, 4).map((interest) => (
                <span key={interest} className="hud-chip">
                  {interest}
                </span>
              ))}
              <span className="hud-chip border-violet/30 text-violet-100">
                {profile.weeklyHours} h/week · {profile.targetWeeks} weeks
              </span>
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/awakening" className="hud-button">
                Continue Awakening
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <button
                type="button"
                className="hud-button-violet"
                onClick={() => void refreshProfile({ silent: true })}
                disabled={loading.profile}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Refresh telemetry
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 self-center">
            <StatCard
              label="Level"
              value={`LVL ${progress.level}`}
              hint={`Rank ${progress.rank} aura`}
              icon={Trophy}
              tone="text-amber"
            />
            <StatCard
              label="Next gate"
              value={`${nextLevelXp} XP`}
              hint={`${progress.xp} XP banked`}
              icon={Zap}
              tone="text-cyan"
            />
            <StatCard
              label="Streak"
              value={`${profile.streakDays}d`}
              hint="Consistency signal"
              icon={Flame}
              tone="text-amber"
            />
            <StatCard
              label="Comprehension"
              value={`${Math.round(profile.comprehensionRate * 100)}%`}
              hint="Verified understanding"
              icon={Target}
              tone="text-emerald"
            />
          </div>
        </div>
      </section>

      <section className="hud-panel border-amber/25 p-5 sm:p-6">
        <div className="flex flex-wrap items-start gap-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber/40 bg-amber/10 text-amber">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="hud-label text-amber">System directive</p>
            <p className="mt-2 text-base text-slate-100">{directive}</p>
            {roadmap?.assumption ? (
              <p className="mt-2 text-xs text-slate-400">{roadmap.assumption}</p>
            ) : null}
            {alerts.length ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {alerts.slice(0, 4).map((alert) => (
                  <span
                    key={alert}
                    className="rounded-full border border-amber/30 bg-amber/10 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-amber"
                  >
                    {alert}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
          <span className="hud-chip border-violet/30 text-violet-100">
            {roadmap?.feasibilityStatus ?? "unplanned"} route
          </span>
        </div>
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="hud-label">Identity matrix</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-50">
              One-click demo personas
            </h2>
          </div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
            Switch context without losing the thread
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {demoPersonas.map((persona) => {
            const personaKey = persona.personaKey ?? persona.id;
            const active = profile.personaKey === personaKey;
            return (
              <motion.button
                key={personaKey}
                type="button"
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => void switchPersona(personaKey)}
                disabled={loading.profile}
                aria-pressed={active}
                className={`hud-panel hud-scanlines w-full p-5 text-left transition disabled:cursor-wait disabled:opacity-60 ${
                  active
                    ? "border-cyan/50 shadow-[0_0_28px_rgba(0,229,255,0.14)]"
                    : "hover:border-cyan/35"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xl font-bold tracking-wide text-slate-50">
                      {persona.name}
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-cyan/70">
                      {persona.goalClarity ?? "medium"} clarity
                    </p>
                  </div>
                  {active ? (
                    <span className="hud-chip border-cyan/50 text-cyan">Active</span>
                  ) : (
                    <ArrowRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  )}
                </div>
                <p className="hud-muted mt-3 line-clamp-3 text-xs">{persona.headline}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="hud-chip">Rank {persona.rank}</span>
                  <span className="hud-chip">LVL {persona.level}</span>
                  <span className="hud-chip border-violet/30 text-violet-100">
                    {persona.suggestedRoleIds.length} roles scanned
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
        <RadarChartCard radar={radar} gaps={skillGaps} />

        <section className="hud-panel hud-scanlines p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="hud-label">Active quest log</p>
              <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-50">
                Execute the next objective
              </h2>
            </div>
            <span className="hud-chip border-emerald/30 text-emerald">
              {activeQuests.length} open · {progress.completedQuests} cleared
            </span>
          </div>

          <div className="mt-5 space-y-3">
            {activeQuests.map((quest) => {
              const busy = Boolean(loading.completingQuests[quest.id]);
              return (
                <article
                  key={quest.id}
                  className="rounded-xl border border-white/10 bg-white/[0.035] p-4 transition hover:border-cyan/30"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="hud-chip border-cyan/30 text-cyan">{quest.kind}</span>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                          Phase {quest.phaseNumber} · Week {quest.weekStart}-{quest.weekEnd}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-medium text-slate-100">{quest.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-400">{quest.description}</p>
                    </div>
                    <button
                      type="button"
                      className="hud-button shrink-0"
                      onClick={() => void completeQuest(quest.id)}
                      disabled={busy}
                    >
                      {busy ? (
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      +{quest.xpReward} XP
                    </button>
                  </div>
                </article>
              );
            })}
            {!activeQuests.length ? (
              <div className="rounded-xl border border-emerald/25 bg-emerald/[0.06] p-6 text-center">
                <CheckCircle2 className="mx-auto h-7 w-7 text-emerald" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-slate-100">Quest log clear</p>
                <p className="mt-1 text-xs text-slate-400">
                  Every active directive is complete. Refresh or regenerate the roadmap for more.
                </p>
              </div>
            ) : null}
          </div>
        </section>
      </div>

      <FootprintTimeline
        timeline={hydratedProfile.timeline}
        quests={hydratedProfile.quests}
        progress={progress}
        comprehensionRate={profile.comprehensionRate}
      />

      <section className="hud-panel p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="hud-label">Module jump</p>
            <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-50">
              Continue the ascent
            </h2>
          </div>
          <Link href="/mentor" className="hud-link">
            Open settings <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MODULE_LINKS.map((module) => {
            const Icon = module.icon;
            return (
              <Link
                key={module.href}
                href={module.href}
                className="group rounded-xl border border-white/10 bg-white/[0.035] p-4 transition hover:border-cyan/35 hover:bg-cyan/[0.06]"
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-5 w-5 text-cyan" aria-hidden="true" />
                  <ArrowRight
                    className="h-4 w-4 text-slate-600 transition group-hover:translate-x-1 group-hover:text-cyan"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-100">{module.label}</p>
                <p className="mt-1 text-xs text-slate-400">{module.description}</p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
