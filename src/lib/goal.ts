import { DEFAULT_CALORIE_TARGET, KCAL_PER_KG, calcTDEE, dayIntake, kgToLb, round } from "./calc";
import type { DailyLog, GoalMeta, Profile, WeightLog } from "./types";
import { addDays } from "./dates";

export interface GoalDay {
  date: string;
  /** Intake minus (maintenance + workouts). Negative = burned more than eaten. */
  net: number;
  /** KCal moved toward the goal this day (positive = good, negative = away from goal). */
  effect: number;
  /** KCal still to go after this day. */
  remainingAfter: number;
}

export interface GoalSnapshot {
  /** Target and current weight, both in kg. */
  target: number;
  current: number;
  /** Signed KCal from current to target (negative = need to lose). */
  gapKcal: number;
  mode: "lose" | "gain" | "hold";
  /** KCal to go at the anchor point (before any counted day). */
  baseKcal: number;
  /** Sum of counted day effects. */
  progressKcal: number;
  /** baseKcal - progressKcal. Zero or below means the goal is reached. */
  remainingKcal: number;
  reached: boolean;
  /** Progress is moving away from the goal. */
  wrong: boolean;
  /** First day counted in the running sum. */
  countingFrom: string;
  /** Latest weigh-in date, if any. The sum restarts after it. */
  lastWeighIn: string | null;
  /** Counted days, oldest first. */
  days: GoalDay[];
  /** Today, shown live in the daily log. Not part of progress until the day is over. */
  liveDay: GoalDay | null;
}

/**
 * Distance from current weight to target, in KCal, minus the energy progress made since the anchor.
 * The anchor is the later of the goal being set and the latest weigh-in, because a fresh weigh-in
 * already reflects everything before it. Only submitted days count, matching energyTrend.
 */
export function computeGoal(
  logs: Record<string, DailyLog>,
  weights: WeightLog[],
  profile: Profile,
  goal: GoalMeta,
  today: string,
): GoalSnapshot | null {
  if (profile.targetWeightKg == null) return null;
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted[sorted.length - 1];
  const current = latest?.weightKg ?? profile.weightKg;
  const target = profile.targetWeightKg;
  const since = goal.since ?? today;
  // Weigh-ins from the day the target was set can reach the goal. Older goals fall back to the start day.
  const anchor = goal.setOn ?? since;
  const lastWeighIn = latest?.date ?? "";
  const tdee = Math.round(calcTDEE(profile) ?? DEFAULT_CALORIE_TARGET);

  // Losing or gaining is fixed by where the goal started, so passing the target does not flip the goal.
  // Goals saved before the start weight was stored use the first weigh-in from the anchor day.
  const startKg = goal.startKg ?? sorted.find((w) => w.date >= anchor)?.weightKg ?? current;
  const startGapKcal = (target - startKg) * KCAL_PER_KG;
  const mode = Math.abs(startGapKcal) < 1 ? "hold" : startGapKcal < 0 ? "lose" : "gain";
  // Compare at the precision the app shows (1 decimal in the goal's unit), so a reading that shows as the target counts.
  const shown = (kg: number) => round(profile.unitSystem === "imperial" ? kgToLb(kg) : kg, 1);
  const targetShown = shown(target);
  const meets = (kg: number) => (mode === "lose" ? shown(kg) <= targetShown : shown(kg) >= targetShown);
  // Reached stays reached: any weigh-in since the target was set that met it counts, even if you have gone back above.
  const weighReached = mode === "hold" || sorted.some((w) => w.date >= anchor && meets(w.weightKg));
  // Nothing is left to go once reached.
  const gapKcal = weighReached ? 0 : (target - current) * KCAL_PER_KG;
  const baseKcal = Math.abs(gapKcal);

  // Counting restarts at the anchor. After a weigh-in it begins the day before it, so that day is included.
  // A goal counts from its own start day. Only finished days count: today is still being filled in.
  const fromWeighIn = lastWeighIn > since;
  const countFrom = fromWeighIn ? addDays(lastWeighIn, -1) : since;
  const counted = Object.values(logs)
    .filter((l) => l.date >= countFrom && l.date < today && (l.submitted || dayIntake(l) > 0 || (l.expenditure || 0) > 0))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Losing: a deficit helps. Gaining: a surplus helps. Holding: any drift hurts.
  const effectOf = (l: DailyLog) => {
    const net = dayIntake(l) - (tdee + (l.expenditure || 0));
    const effect = mode === "lose" ? -net : mode === "gain" ? net : -Math.abs(net);
    return { net, effect };
  };

  let progress = 0;
  const days: GoalDay[] = counted.map((l) => {
    const { net, effect } = effectOf(l);
    progress += effect;
    return { date: l.date, net, effect, remainingAfter: baseKcal - progress };
  });

  // Today is shown live in the daily log but is not counted in the bubble until it is over.
  const todayLog = logs[today];
  let liveDay: GoalDay | null = null;
  if (today >= countFrom && todayLog && (todayLog.submitted || dayIntake(todayLog) > 0 || (todayLog.expenditure || 0) > 0)) {
    const { net, effect } = effectOf(todayLog);
    liveDay = { date: today, net, effect, remainingAfter: baseKcal - progress - effect };
  }

  const remainingKcal = baseKcal - progress;
  return {
    target,
    current,
    gapKcal,
    mode,
    baseKcal,
    progressKcal: progress,
    remainingKcal,
    reached: weighReached,
    wrong: progress < 0,
    countingFrom: countFrom,
    lastWeighIn: lastWeighIn || null,
    days,
    liveDay,
  };
}
