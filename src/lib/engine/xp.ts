import type { Badge, BadgeInput, Rank, XpEventInput } from "./types";

/** D-11 cumulative XP curve constants. */
export const XP_CURVE_BASE = 100;
export const XP_CURVE_EXPONENT = 1.6;
/** D-11: micro-task XP earned beyond this daily limit is dropped, not banked. */
export const DAILY_MICRO_TASK_CAP = 300;
export const MICRO_TASK_EVENT_TYPES = new Set([
  "micro-task",
  "daily-task",
  "daily-micro-task",
]);

/** D-11: cumulative XP required to reach `level` (level 1 needs zero). */
export function xpThreshold(level: number): number {
  const safeLevel = Math.max(1, Math.trunc(level) || 1);
  return Math.round(
    XP_CURVE_BASE * Math.pow(safeLevel - 1, XP_CURVE_EXPONENT),
  );
}

/** Largest level whose cumulative threshold is met by `xp`. */
export function levelFromXp(xp: number): number {
  const safeXp = Math.max(0, xp);
  if (safeXp < xpThreshold(2)) return 1;
  let level = Math.floor(Math.pow(safeXp / XP_CURVE_BASE, 1 / XP_CURVE_EXPONENT)) + 1;
  while (level > 1 && safeXp < xpThreshold(level)) level -= 1;
  while (safeXp >= xpThreshold(level + 1)) level += 1;
  return level;
}

/** D-11: six rank bands derived from level. */
export function rankFromLevel(level: number): Rank {
  if (level >= 35) return "S";
  if (level >= 25) return "A";
  if (level >= 16) return "B";
  if (level >= 10) return "C";
  if (level >= 5) return "D";
  return "E";
}

/** D-11: deduplicate events by stable key against history and within a batch. */
export function filterNewXpEvents(
  existingKeys: Iterable<string>,
  events: XpEventInput[],
): XpEventInput[] {
  const seen = new Set(existingKeys);
  const fresh: XpEventInput[] = [];
  for (const event of events) {
    if (seen.has(event.eventKey)) continue;
    seen.add(event.eventKey);
    fresh.push(event);
  }
  return fresh;
}

/** Apply the per-day 300 XP micro-task cap; non-task XP stays uncapped. */
export function applyDailyMicroTaskCap(events: XpEventInput[]): Array<
  XpEventInput & { day: string; finalXp: number; droppedXp: number }
> {
  const usedByDay = new Map<string, number>();
  return events.map((event) => {
    const day =
      event.day ??
      (event.createdAt ? event.createdAt.slice(0, 10) : "unknown-day");
    const baseXp = Math.max(0, event.baseXp);
    if (!MICRO_TASK_EVENT_TYPES.has(event.eventType)) {
      return { ...event, day, finalXp: baseXp, droppedXp: 0 };
    }
    const used = usedByDay.get(day) ?? 0;
    const finalXp = Math.min(baseXp, Math.max(0, DAILY_MICRO_TASK_CAP - used));
    usedByDay.set(day, used + finalXp);
    return { ...event, day, finalXp, droppedXp: baseXp - finalXp };
  });
}

/** Sum awardable XP after the micro-task cap has been applied. */
export function totalXpFromEvents(events: XpEventInput[]): number {
  return applyDailyMicroTaskCap(events).reduce((sum, event) => sum + event.finalXp, 0);
}

/** Evaluate deterministic, evidence-backed badges from learner state. */
export function evaluateBadges(input: BadgeInput): Badge[] {
  const rank = rankFromLevel(input.level);
  const candidates: Array<[string, string, string, boolean]> = [
    [
      "first-steps",
      "First Steps",
      "Reached Level 2 through verified progress.",
      input.level >= 2,
    ],
    [
      "evidence-collector",
      "Evidence Collector",
      "Added at least one credible certificate.",
      input.certificateCount >= 1,
    ],
    [
      "quiz-scholar",
      "Quiz Scholar",
      "Demonstrated 80% or higher comprehension.",
      input.comprehensionRate >= 0.8,
    ],
    [
      "consistent-7",
      "Seven-Day Consistency",
      "Kept a seven-day learning streak.",
      input.streakDays >= 7,
    ],
    [
      "project-shipper",
      "Project Shipper",
      "Completed a portfolio project.",
      input.completedProjects >= 1,
    ],
    [
      "role-explorer",
      "Role Explorer",
      "Evaluated at least three career roles.",
      input.rolesEvaluated >= 3,
    ],
    [
      "all-rounder",
      "All-Rounder",
      "Reached 70% across holistic career readiness.",
      input.holisticScore >= 70,
    ],
    [
      "rank-a",
      "Rank A",
      "Reached the upper rank bands.",
      rank === "A" || rank === "S",
    ],
  ];
  return candidates
    .filter(([, , , unlocked]) => unlocked)
    .map(([badgeKey, title, description]) => ({ badgeKey, title, description }));
}
