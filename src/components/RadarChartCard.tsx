"use client";

import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { AlertTriangle, ScanLine } from "lucide-react";
import { useEffect, useState } from "react";

import type { ClientHydratedProfile } from "@/lib/clientTypes";

interface RadarChartCardProps {
  radar: ClientHydratedProfile["radar"];
  gaps: ClientHydratedProfile["skillGaps"];
  className?: string;
}

type RadarMode = "role" | "holistic";

const SEVERITY_STYLES: Record<string, string> = {
  critical: "border-rose-400/50 bg-rose-400/10 text-rose-200",
  high: "border-amber/50 bg-amber/10 text-amber",
  medium: "border-cyan/40 bg-cyan/10 text-cyan",
  low: "border-emerald/40 bg-emerald/10 text-emerald",
};

function humanize(value: string): string {
  return value
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function RadarChartCard({ radar, gaps, className = "" }: RadarChartCardProps) {
  const [mode, setMode] = useState<RadarMode>("role");

  useEffect(() => {
    if (!radar.targetRole) setMode("holistic");
  }, [radar.targetRole]);

  const activeRadar = mode === "role" ? radar.targetRole : null;
  const axes = activeRadar?.axes ?? radar.holistic.axes;
  const data = axes.map((axis) => ({
    axis: axis.label,
    you: axis.student,
    target: axis.target,
  }));
  const labelById = new Map(axes.map((axis) => [axis.id, axis.label]));
  const topGaps = [...gaps.gaps]
    .sort((left, right) => right.weightedGap - left.weightedGap)
    .slice(0, 3);
  const title = activeRadar?.roleName ?? "Holistic career readiness";

  return (
    <section className={`hud-panel-strong hud-scanlines p-5 sm:p-6 ${className}`}>
      <span className="hud-corner hud-corner-tl" />
      <span className="hud-corner hud-corner-br" />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="hud-label">Dual-mode vector analysis</p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-50">{title}</h2>
          <p className="mt-1 font-mono text-[11px] uppercase tracking-wider text-slate-400">
            {axes.length} axes · live calibration {gaps.counts.critical + gaps.counts.high} priority alerts
          </p>
        </div>
        <div
          className="flex rounded-lg border border-white/10 bg-black/30 p-1"
          role="group"
          aria-label="Radar mode"
        >
          <button
            type="button"
            onClick={() => setMode("role")}
            disabled={!radar.targetRole}
            aria-pressed={mode === "role"}
            className={`rounded-md px-3 py-2 font-mono text-[10px] uppercase tracking-wider transition disabled:cursor-not-allowed disabled:opacity-40 ${
              mode === "role" ? "bg-cyan/20 text-cyan" : "text-slate-400 hover:text-slate-100"
            }`}
          >
            Role Skill Vector
          </button>
          <button
            type="button"
            onClick={() => setMode("holistic")}
            aria-pressed={mode === "holistic"}
            className={`rounded-md px-3 py-2 font-mono text-[10px] uppercase tracking-wider transition ${
              mode === "holistic" ? "bg-violet/25 text-violet-100" : "text-slate-400 hover:text-slate-100"
            }`}
          >
            Holistic Readiness
          </button>
        </div>
      </div>

      <div className="relative mt-4 h-[320px] w-full sm:h-[360px]">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={data} outerRadius="72%" margin={{ top: 12, right: 24, bottom: 12, left: 24 }}>
            <PolarGrid stroke="rgba(0,229,255,0.18)" radialLines />
            <PolarAngleAxis
              dataKey="axis"
              tick={{ fill: "#b9c8de", fontSize: 11, fontFamily: "ui-monospace, monospace" }}
            />
            <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0c1222",
                border: "1px solid rgba(0,229,255,0.28)",
                borderRadius: 10,
                color: "#eaf2ff",
                fontSize: 12,
              }}
              labelStyle={{ color: "#00e5ff", marginBottom: 4 }}
              formatter={(value: number, name: string) => [`${value}/100`, name === "you" ? "You" : "Target"]}
            />
            <Radar
              name="target"
              dataKey="target"
              stroke="#7c3aed"
              strokeWidth={2}
              fill="#7c3aed"
              fillOpacity={0.18}
              isAnimationActive
            />
            <Radar
              name="you"
              dataKey="you"
              stroke="#00e5ff"
              strokeWidth={2.5}
              fill="#00e5ff"
              fillOpacity={0.28}
              isAnimationActive
            />
          </RadarChart>
        </ResponsiveContainer>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path
            d="M2 15 V2 H15 M85 2 H98 V15 M98 85 V98 H85 M15 98 H2 V85"
            fill="none"
            stroke="rgba(0,229,255,0.6)"
            strokeWidth="0.45"
          />
          <path
            d="M50 2 V98 M2 50 H98"
            fill="none"
            stroke="rgba(124,58,237,0.22)"
            strokeWidth="0.22"
            strokeDasharray="1.5 2.5"
          />
          <circle cx="50" cy="50" r="1.1" fill="rgba(0,229,255,0.45)" />
        </svg>
      </div>

      <div className="relative flex flex-wrap items-center gap-4 border-t border-white/5 pt-4">
        <span className="hud-chip">
          <span className="h-2 w-2 rounded-full bg-cyan shadow-[0_0_8px_#00e5ff]" />
          You
        </span>
        <span className="hud-chip">
          <span className="h-2 w-2 rounded-full bg-violet shadow-[0_0_8px_#7c3aed]" />
          Target required
        </span>
        <span className="ml-auto flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-500">
          <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
          Signal frame stable
        </span>
      </div>

      {topGaps.length ? (
        <div className="relative mt-4">
          <p className="hud-label mb-2 flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-amber" aria-hidden="true" />
            Calibration gaps
          </p>
          <div className="flex flex-wrap gap-2">
            {topGaps.map((gap) => (
              <span
                key={gap.skillId}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider ${
                  SEVERITY_STYLES[gap.severity] ?? SEVERITY_STYLES.low
                }`}
              >
                <span>{labelById.get(gap.skillId) ?? humanize(gap.skillId)}</span>
                <span className="opacity-70">
                  {gap.current} → {gap.target}
                </span>
              </span>
            ))}
            {gaps.gaps.length > topGaps.length ? (
              <span className="hud-chip">+{gaps.gaps.length - topGaps.length} more</span>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
