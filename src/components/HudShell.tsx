"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  Bell,
  BellOff,
  Compass,
  Crosshair,
  Flame,
  LayoutDashboard,
  Map,
  Menu,
  Settings,
  Sparkles,
  Target,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { useHudStore } from "@/store/useHudStore";
import type { AiMode, MotivationIntensity } from "@/lib/clientTypes";
import type { Rank } from "@/lib/engine/types";

const NAV_ITEMS = [
  { href: "/", label: "Command Hub", short: "Hub", icon: LayoutDashboard },
  { href: "/awakening", label: "Awakening", short: "Awakening", icon: Sparkles },
  { href: "/careers", label: "Careers and Gaps", short: "Careers", icon: Crosshair },
  { href: "/roadmap", label: "Roadmap and Projects", short: "Roadmap", icon: Map },
  { href: "/opportunities", label: "Opportunities and What-If", short: "What-If", icon: Compass },
  { href: "/mentor", label: "Mentor and Settings", short: "Mentor", icon: Settings },
] as const;

const RANK_STYLES: Record<Rank, string> = {
  E: "border-cyan/50 bg-cyan/10 text-cyan",
  D: "border-cyan/60 bg-cyan/15 text-cyan",
  C: "border-emerald/50 bg-emerald/10 text-emerald",
  B: "border-violet/60 bg-violet/15 text-violet-200",
  A: "border-amber/60 bg-amber/15 text-amber",
  S: "border-amber/80 bg-amber/20 text-amber",
};

const INTENSITIES: MotivationIntensity[] = ["Gentle", "Standard", "Hardcore"];

function isActivePath(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function toneClass(tone: "info" | "success" | "warning"): string {
  if (tone === "success") return "border-emerald/40 text-emerald";
  if (tone === "warning") return "border-amber/40 text-amber";
  return "border-cyan/40 text-cyan";
}

export function HudShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const initialize = useHudStore((state) => state.initialize);
  const hydratedProfile = useHudStore((state) => state.hydratedProfile);
  const demoPersonas = useHudStore((state) => state.demoPersonas);
  const aiStatus = useHudStore((state) => state.aiStatus);
  const activeMotivationToast = useHudStore((state) => state.activeMotivationToast);
  const levelUpBanner = useHudStore((state) => state.levelUpBanner);
  const loading = useHudStore((state) => state.loading);
  const error = useHudStore((state) => state.error);
  const switchPersona = useHudStore((state) => state.switchPersona);
  const refreshProfile = useHudStore((state) => state.refreshProfile);
  const updatePreferences = useHudStore((state) => state.updatePreferences);
  const dismissToast = useHudStore((state) => state.dismissToast);
  const dismissLevelUp = useHudStore((state) => state.dismissLevelUp);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  const profile = hydratedProfile?.profile;
  const progress = hydratedProfile?.progress;
  const rank = progress?.rank ?? "E";
  const level = progress?.level ?? 1;
  const xpPercent = Math.round((progress?.levelProgress ?? 0) * 100);
  const aiMode: AiMode =
    aiStatus && aiStatus.activeProvider !== "mock" && aiStatus.configured ? "Live" : "Simulated";
  const currentIntensity = profile?.motivationIntensity ?? "Standard";
  const muted = profile?.notificationsMuted ?? false;

  return (
    <div className="relative min-h-screen">
      <header className="sticky top-0 z-50 border-b border-cyan/15 bg-[#070b17]/90 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 sm:px-6">
          <Link href="/" className="group flex shrink-0 items-center gap-3" aria-label="ASCEND home">
            <span className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-cyan/40 bg-cyan/10 text-cyan shadow-[0_0_20px_rgba(0,229,255,0.18)]">
              <Zap className="h-5 w-5" fill="currentColor" aria-hidden="true" />
              <span className="hud-corner hud-corner-br" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="hud-glow-text font-mono text-lg font-bold tracking-[0.28em] text-cyan">
                ASCEND
              </span>
              <span className="mt-1 font-mono text-[9px] uppercase tracking-[0.3em] text-slate-400">
                Adaptive Career System
              </span>
            </span>
          </Link>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="hud-label mr-1 hidden xl:inline">Profiles</span>
              {demoPersonas.map((persona) => {
                const personaKey = persona.personaKey ?? persona.id;
                const active = profile?.personaKey === personaKey;
                return (
                  <button
                    key={personaKey}
                    type="button"
                    onClick={() => void switchPersona(personaKey)}
                    disabled={loading.profile}
                    aria-pressed={active}
                    className={`rounded-full border px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider transition disabled:cursor-wait disabled:opacity-50 ${
                      active
                        ? "border-cyan/70 bg-cyan/15 text-cyan shadow-[0_0_16px_rgba(0,229,255,0.2)]"
                        : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-cyan/40 hover:text-cyan"
                    }`}
                  >
                    {persona.name}
                  </button>
                );
              })}
              <Link
                href="/awakening"
                className="rounded-full border border-violet/40 bg-violet/10 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-violet-200 transition hover:border-violet/70 hover:bg-violet/20"
              >
                + New Awakening
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span
                className={`hud-rank-aura flex h-11 w-11 items-center justify-center rounded-lg border font-mono text-xl font-bold ${RANK_STYLES[rank]}`}
                aria-label={`Rank ${rank}`}
              >
                {rank}
              </span>
              <div className="w-32 sm:w-40">
                <div className="mb-1 flex justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  <span className="text-slate-200">LVL {level}</span>
                  <span>
                    {progress?.xp ?? 0}/{progress?.nextLevelXp ?? 0} XP
                  </span>
                </div>
                <div
                  className="hud-progress-track"
                  role="progressbar"
                  aria-valuenow={xpPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Level progress"
                >
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-cyan via-violet to-emerald shadow-[0_0_12px_rgba(0,229,255,0.6)]"
                    initial={{ width: 0 }}
                    animate={{ width: `${xpPercent}%` }}
                    transition={{ duration: 0.9, ease: "easeOut" }}
                  />
                </div>
              </div>
            </div>

            <div className="hidden items-center gap-1.5 md:flex">
              <span className="hud-chip">
                <Flame className="h-3.5 w-3.5 text-amber" aria-hidden="true" />
                {profile?.streakDays ?? 0}d streak
              </span>
              <span className="hud-chip">
                <Target className="h-3.5 w-3.5 text-emerald" aria-hidden="true" />
                {Math.round((profile?.comprehensionRate ?? 0) * 100)}% comprehension
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`hud-chip ${
                  aiMode === "Live"
                    ? "border-emerald/40 text-emerald"
                    : "border-violet/40 text-violet-200"
                }`}
                title={aiStatus ? `Provider: ${aiStatus.activeProvider}` : "Checking AI core"}
              >
                <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                AI {aiMode}
              </span>

              <div
                className="flex rounded-lg border border-white/10 bg-black/30 p-0.5"
                role="group"
                aria-label="Motivation intensity"
              >
                {INTENSITIES.map((intensity) => (
                  <button
                    key={intensity}
                    type="button"
                    onClick={() => void updatePreferences({ motivationIntensity: intensity })}
                    disabled={loading.preferences || !profile}
                    aria-pressed={currentIntensity === intensity}
                    className={`rounded-md px-2 py-1.5 font-mono text-[10px] uppercase tracking-wider transition disabled:opacity-50 ${
                      currentIntensity === intensity
                        ? "bg-cyan/20 text-cyan"
                        : "text-slate-400 hover:text-slate-100"
                    }`}
                  >
                    {intensity}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="hud-button !px-2.5 !py-2"
                onClick={() => void updatePreferences({ notificationsMuted: !muted })}
                disabled={loading.preferences || !profile}
                aria-label={muted ? "Unmute system notifications" : "Mute system notifications"}
                aria-pressed={muted}
                title={muted ? "Notifications muted" : "Notifications active"}
              >
                {muted ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
              </button>

              <button
                type="button"
                className="hud-button !px-2.5 !py-2 lg:hidden"
                onClick={() => setMobileNavOpen((open) => !open)}
                aria-expanded={mobileNavOpen}
                aria-label="Toggle module navigation"
              >
                <Menu className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <nav
          aria-label="Primary modules"
          className="mx-auto hidden w-full max-w-[1600px] items-center gap-1 overflow-x-auto px-4 pb-2 sm:px-6 lg:flex"
        >
          {NAV_ITEMS.map((item) => {
            const active = isActivePath(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 font-mono text-[11px] uppercase tracking-wider transition ${
                  active
                    ? "border border-cyan/40 bg-cyan/10 text-cyan"
                    : "border border-transparent text-slate-400 hover:border-white/10 hover:bg-white/[0.04] hover:text-slate-100"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <AnimatePresence>
          {mobileNavOpen ? (
            <motion.nav
              aria-label="Primary modules mobile"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-white/5 bg-[#080d1b]/95 px-4 py-3 lg:hidden"
            >
              <div className="grid grid-cols-2 gap-2">
                {NAV_ITEMS.map((item) => {
                  const active = isActivePath(pathname, item.href);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 font-mono text-[11px] uppercase tracking-wider ${
                        active
                          ? "border-cyan/50 bg-cyan/10 text-cyan"
                          : "border-white/10 text-slate-300"
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {item.short}
                    </Link>
                  );
                })}
              </div>
            </motion.nav>
          ) : null}
        </AnimatePresence>
      </header>

      {(error || loading.initialize) && !profile ? (
        <div className="mx-auto w-full max-w-[1600px] px-4 pt-4 sm:px-6">
          <div
            role="status"
            className="hud-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
          >
            <span className="text-slate-300">
              {error ?? "Syncing profile telemetry from ASCEND core..."}
            </span>
            {error ? (
              <button
                type="button"
                className="hud-button"
                onClick={() => void refreshProfile({ silent: true })}
              >
                Retry sync
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
      {error && profile ? (
        <div className="mx-auto w-full max-w-[1600px] px-4 pt-4 sm:px-6">
          <div role="status" className="hud-panel border-amber/30 px-4 py-2 text-sm text-amber">
            {error}
          </div>
        </div>
      ) : null}

      <div
        id="main-content"
        tabIndex={-1}
        className="relative mx-auto w-full max-w-[1600px] px-4 pb-28 pt-6 sm:px-6 lg:pb-14 lg:pt-8"
      >
        {children}
      </div>

      <AnimatePresence>
        {activeMotivationToast ? (
          <motion.aside
            key={activeMotivationToast.id}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            className="hud-panel-strong hud-scanlines fixed bottom-24 right-4 z-[70] w-[min(92vw,26rem)] p-4 lg:bottom-6 lg:right-6"
          >
            <div className="flex items-start gap-3">
              <span
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-white/[0.04] ${toneClass(activeMotivationToast.tone)}`}
              >
                <Zap className="h-4 w-4" fill="currentColor" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-100">
                    {activeMotivationToast.title}
                  </p>
                  <button
                    type="button"
                    onClick={dismissToast}
                    aria-label="Dismiss system message"
                    className="text-slate-500 transition hover:text-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-1 text-sm text-slate-300">{activeMotivationToast.message}</p>
                <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.2em] text-cyan/70">
                  Voice protocol · {activeMotivationToast.intensity}
                </p>
              </div>
            </div>
          </motion.aside>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {levelUpBanner ? (
          <motion.div
            key={levelUpBanner.id}
            role="dialog"
            aria-modal="true"
            aria-labelledby="ascend-level-up-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-[#03050c]/85 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.82, y: 30, rotateX: 12 }}
              animate={{ scale: 1, y: 0, rotateX: 0 }}
              exit={{ scale: 0.9, y: 20, opacity: 0 }}
              transition={{ type: "spring", stiffness: 180, damping: 18 }}
              className="hud-panel-strong hud-scanlines w-full max-w-lg p-8 text-center"
            >
              <span className="hud-corner hud-corner-tl" />
              <span className="hud-corner hud-corner-br" />
              <motion.div
                className={`mx-auto flex h-32 w-32 items-center justify-center rounded-full border-2 border-dashed ${RANK_STYLES[levelUpBanner.rank]}`}
                animate={{ rotate: 360 }}
                transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
              >
                <span className="font-mono text-5xl font-bold">{levelUpBanner.rank}</span>
              </motion.div>
              <p className="hud-label mt-6">Ascension sequence complete</p>
              <h2
                id="ascend-level-up-title"
                className="hud-glow-text mt-2 text-3xl font-bold tracking-tight text-slate-50"
              >
                Level {levelUpBanner.fromLevel} → {levelUpBanner.toLevel}
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Rank {levelUpBanner.fromRank} → {levelUpBanner.rank}
              </p>
              <p className="mt-4 rounded-lg border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-300">
                Trigger: {levelUpBanner.trigger}
              </p>
              <div className="mt-6 flex items-center justify-center gap-2 text-amber">
                <Trophy className="h-4 w-4" aria-hidden="true" />
                <span className="font-mono text-[11px] uppercase tracking-[0.22em]">
                  New aura unlocked
                </span>
              </div>
              <button type="button" className="hud-button mt-6 w-full" onClick={dismissLevelUp}>
                Continue ascent
              </button>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
