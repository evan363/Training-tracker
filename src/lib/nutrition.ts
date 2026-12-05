// Pure nutrition math. No database access.
import { addDays, daysBetween, sevenDayAverage } from "./program";

export interface Macros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export function sumMacros(items: Macros[]): Macros {
  const t = items.reduce(
    (a, i) => ({ kcal: a.kcal + i.kcal, protein: a.protein + i.protein, carbs: a.carbs + i.carbs, fat: a.fat + i.fat }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
  return { kcal: Math.round(t.kcal), protein: Math.round(t.protein), carbs: Math.round(t.carbs), fat: Math.round(t.fat) };
}

/** True when kcal is within 20% (or 40 kcal) of 4P + 4C + 9F. Catches parse errors and typos. */
export function macrosConsistent(m: Macros): boolean {
  const fromMacros = 4 * m.protein + 4 * m.carbs + 9 * m.fat;
  const diff = Math.abs(fromMacros - m.kcal);
  return diff <= Math.max(40, 0.2 * Math.max(m.kcal, fromMacros));
}

export const KCAL_PER_LB = 3500;

export type TdeeResult =
  | {
      ok: true;
      tdee: number;
      avgIntake: number;
      days: number; // complete days used
      lbPerWeek: number; // trend weight change
      from: string;
      to: string;
    }
  | { ok: false; reason: string; days: number };

/**
 * Energy balance TDEE: average intake minus the energy in the trend-weight change.
 * Uses the last `windowDays` (default 28) ending `asOf`, needs at least 14 complete food days,
 * and compares 7-day average weight at the start and end of the window.
 */
export function estimateTdee(opts: {
  asOf: string;
  intake: { date: string; kcal: number }[]; // complete days only
  weights: { date: string; lb: number }[];
  windowDays?: number;
  minDays?: number;
}): TdeeResult {
  const windowDays = opts.windowDays ?? 28;
  const minDays = opts.minDays ?? 14;
  const from = addDays(opts.asOf, -(windowDays - 1));
  const inWindow = opts.intake.filter((d) => d.date >= from && d.date <= opts.asOf);
  if (inWindow.length < minDays)
    return { ok: false, reason: `Need ${minDays} complete food days in the last ${windowDays}; have ${inWindow.length}.`, days: inWindow.length };

  const avg = sevenDayAverage(opts.weights.filter((w) => w.date <= opts.asOf));
  const startPts = avg.filter((w) => w.date <= addDays(from, 6));
  const endPts = avg.filter((w) => w.date > addDays(opts.asOf, -7));
  if (!startPts.length || !endPts.length)
    return { ok: false, reason: "Need weigh-ins near both the start and end of the window.", days: inWindow.length };

  const start = startPts[startPts.length - 1];
  const end = endPts[endPts.length - 1];
  const span = daysBetween(start.date, end.date);
  if (span < 10) return { ok: false, reason: "Weigh-ins don't span enough days yet.", days: inWindow.length };

  const avgIntake = inWindow.reduce((s, d) => s + d.kcal, 0) / inWindow.length;
  const lbPerDay = (end.avg - start.avg) / span;
  return {
    ok: true,
    tdee: Math.round(avgIntake - lbPerDay * KCAL_PER_LB),
    avgIntake: Math.round(avgIntake),
    days: inWindow.length,
    lbPerWeek: Math.round(lbPerDay * 7 * 100) / 100,
    from: start.date,
    to: end.date,
  };
}
