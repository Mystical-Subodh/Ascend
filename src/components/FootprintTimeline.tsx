"use client";

import {
  Award,
  BookOpen,
  CheckCircle2,
  Crosshair,
  Flag,
  Sparkles,
  Trophy,
} from "lucide-react";

import type { ClientHydratedProfile } from "@/lib/clientTypes";

interface FootprintTimelineProps {
  timeline: ClientHydratedProfile["timeline"];
  quests: ClientHydratedProfile["quests"];
  progress: ClientHydratedProfile["progress"];
  comprehensionRate: number;
  className?: string;
}

export function FootprintTimeline({
  timeline,
  quests,
  progress,
  comprehensionRate,
  className = "",
}: FootprintTimelineProps) {
  const pastEvents = timeline
    .filter((event) => event.kind === "past")
    .sort((left, right) => (left.year ?? 0) - (right.year ?? 0))
    .slice(0, 4);
  const inferredEvents = timeline.filter((event) => event.kind === "inferred").slice(0, 2);
  const futureEvents = timeline.filter((event) => event.kind === "future");
  const questByTitle = new Map(quests.map((quest) => [quest.title, quest]));
  const phaseGroups = new Map<number, typeof futureEvents>();

  for (const event of futureEvents) {
    const quest = questByTitle.get(event.label);
    const phase = quest?.phaseNumber ?? 1;
    const group = phaseGroups.get(phase) ?? [];
    group.push(event);
    phaseGroups.set(phase, group);
  }

  const bossQuest = quests.find((quest) =>
    /boss/i.test(`${quest.title} ${quest.description} ${quest.questType}`),
  );

  return (
    <section className={`hud-panel-strong hud-scanlines p-5 sm:p-6 ${className}`}>
      <span className="hud-corner hud-corner-tl" />
      <span className="hud-corner hud-corner-br" />
      <div className="relative flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="hud-label">Unified footprint</p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-50">
            Past → Checkpoint → Future
          </h2>
          <p className="hud-muted mt-1 max-w-2xl">
            Historical evidence, current diagnostics, and phased quest milestones in one continuous
            trajectory.
          </p>
        </div>
        <span className="hud-chip border-violet/30 text-violet-100">
          {pastEvents.length + inferredEvents.length + futureEvents.length} signal nodes
        </span>
      </div>

      <div className="relative mt-7 grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem_minmax(0,1fr)] lg:gap-7">
        <div
          className="absolute top-[8.5rem] right-0 left-0 hidden h-px bg-gradient-to-r from-cyan/15 via-cyan/60 to-violet/60 lg:block"
          aria-hidden="true"
        />

        <div className="relative space-y-3">
          <p className="hud-label">Past footprint</p>
          {pastEvents.map((event) => {
            const isCertificate = /verified|certificate/i.test(event.detail);
            const Icon = isCertificate ? Award : BookOpen;
            return (
              <article
                key={`${event.label}-${event.year ?? "past"}`}
                className="rounded-xl border border-white/10 bg-white/[0.035] p-3.5 transition hover:border-cyan/30"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan/25 bg-cyan/10 text-cyan">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-100">{event.label}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-400">{event.detail}</p>
                    <p className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-cyan/70">
                      {event.year ?? "archived"}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
          {!pastEvents.length ? (
            <p className="rounded-xl border border-white/10 p-4 text-xs text-slate-400">
              No archived coursework yet. Add credentials during Awakening.
            </p>
          ) : null}

          {inferredEvents.map((event) => (
            <article
              key={`${event.label}-${event.detail}`}
              className="rounded-xl border border-violet/25 bg-violet/[0.06] p-3.5"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-violet/40 bg-violet/15 text-violet-200">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-medium text-slate-100">{event.label}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{event.detail}</p>
                  <p className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-violet-200/70">
                    weak signal · not verified
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className="relative flex items-center justify-center">
          <div className="hud-panel-strong hud-scanlines w-full p-5 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-cyan/40 bg-cyan/10 text-cyan shadow-[0_0_24px_rgba(0,229,255,0.2)]">
              <Crosshair className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="hud-label mt-4">Current checkpoint</p>
            <p className="hud-glow-text mt-2 text-2xl font-bold text-slate-50">
              Rank {progress.rank} · LVL {progress.level}
            </p>
            <p className="mt-1 text-xs text-slate-400">Diagnostic lock acquired</p>
            <div className="mt-4 grid grid-cols-2 gap-2 text-left">
              <div className="rounded-lg border border-white/10 bg-white/[0.04] p-2.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-slate-500">XP</p>
                <p className="mt-0.5 font-mono text-sm text-cyan">{progress.xp}</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.04] p-2.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  Comprehension
                </p>
                <p className="mt-0.5 font-mono text-sm text-emerald">
                  {Math.round(comprehensionRate * 100)}%
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.04] p-2.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  Quests cleared
                </p>
                <p className="mt-0.5 font-mono text-sm text-violet-200">
                  {progress.completedQuests}/{progress.totalQuests}
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.04] p-2.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                  Level gate
                </p>
                <p className="mt-0.5 font-mono text-sm text-amber">
                  {progress.xpToNextLevel} XP
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative space-y-3">
          <p className="hud-label">Future projection</p>
          {bossQuest ? (
            <article className="rounded-xl border border-amber/40 bg-amber/[0.08] p-3.5 shadow-[0_0_24px_rgba(245,158,11,0.08)]">
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber/50 bg-amber/15 text-amber">
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-amber">
                    Boss project
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-slate-100">{bossQuest.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-slate-400">
                    {bossQuest.description}
                  </p>
                  <p className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-amber/80">
                    reward · {bossQuest.xpReward} XP
                  </p>
                </div>
              </div>
            </article>
          ) : null}

          {[...phaseGroups.entries()]
            .sort(([left], [right]) => left - right)
            .map(([phase, events]) => (
              <article
                key={phase}
                className="rounded-xl border border-violet/25 bg-violet/[0.06] p-3.5"
              >
                <div className="flex items-center justify-between">
                  <p className="hud-label text-violet-100">Phase {phase}</p>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    {events.length} milestones
                  </span>
                </div>
                <ul className="mt-2 space-y-2">
                  {events.map((event) => {
                    const quest = questByTitle.get(event.label);
                    return (
                      <li key={`${event.label}-${event.detail}`} className="flex items-start gap-2">
                        {quest?.completed ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald" aria-hidden="true" />
                        ) : (
                          <Flag className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-200" aria-hidden="true" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs text-slate-200">{event.label}</p>
                          <p className="truncate text-[11px] text-slate-500">{event.detail}</p>
                        </div>
                        {quest ? (
                          <span className="font-mono text-[10px] text-cyan/80">+{quest.xpReward}</span>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </article>
            ))}
          {!futureEvents.length ? (
            <p className="rounded-xl border border-white/10 p-4 text-xs text-slate-400">
              No roadmap milestones deployed yet. Generate a route from the Roadmap module.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
