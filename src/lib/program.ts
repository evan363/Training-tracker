// Pure program logic from the 2027 Training and Health Plan. No database access here.

export const PROGRAM_START = "2027-01-04"; // Monday, week 1 of Q1
export const PROGRAM_WEEKS = 52; // through Sunday, Jan 2, 2028

export type BlockType = "test" | "leader" | "anchor" | "deload";
export type SessionType = "home_a" | "home_b" | "home_c" | "crossfit" | "off";
export type EveningType = "walk" | "walk_run";
export type Joint = "knee" | "si" | "back" | "shoulder";
export const JOINTS: Joint[] = ["back", "si", "knee", "shoulder"];
export const OPTIONAL_JOINTS: Joint[] = ["knee", "shoulder"];
export const JOINT_LABEL: Record<Joint, string> = {
  knee: "Knee",
  si: "SI",
  back: "Back",
  shoulder: "Shoulder",
};

export const SESSION_LABEL: Record<SessionType, string> = {
  home_a: "Home A",
  home_b: "Home B",
  home_c: "Home C",
  crossfit: "CrossFit",
  off: "Off",
};

// ---------- dates (all as YYYY-MM-DD strings, calendar math in UTC) ----------

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(s: string, n: number): string {
  const d = parseISODate(s);
  d.setUTCDate(d.getUTCDate() + n);
  return toISODate(d);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86_400_000);
}

/** Today's date in the athlete's timezone. */
export function todayInTZ(tz: string, now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** 0 = Monday ... 6 = Sunday */
export function weekdayIndex(s: string): number {
  return (parseISODate(s).getUTCDay() + 6) % 7;
}

export function formatDateLong(s: string): string {
  return parseISODate(s).toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function formatDateShort(s: string): string {
  return parseISODate(s).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

// ---------- calendar ----------

export interface CalendarDay {
  date: string;
  quarter: number; // 1-4
  week: number; // 1-13 within quarter
  weekOfYear: number; // 1-52
  block: BlockType;
  blockLabel: string; // Test, Leader 1, Deload, Leader 2, Anchor
  blockWeek: number | null; // 1-3 inside leader/anchor
  session: SessionType;
  evening: EveningType;
  inbodyDue: boolean;
  calipersDue: boolean;
}

const WEEKDAY_SESSIONS: SessionType[] = [
  "home_a", // Mon
  "crossfit", // Tue
  "home_b", // Wed
  "crossfit", // Thu
  "home_c", // Fri
  "crossfit", // Sat
  "off", // Sun
];

export function blockForWeek(week: number): {
  block: BlockType;
  blockLabel: string;
  blockWeek: number | null;
} {
  if (week === 1) return { block: "test", blockLabel: "Test", blockWeek: null };
  if (week >= 2 && week <= 4) return { block: "leader", blockLabel: "Leader 1", blockWeek: week - 1 };
  if (week >= 6 && week <= 8) return { block: "leader", blockLabel: "Leader 2", blockWeek: week - 5 };
  if (week >= 10 && week <= 12) return { block: "anchor", blockLabel: "Anchor", blockWeek: week - 9 };
  return { block: "deload", blockLabel: "Deload", blockWeek: null }; // 5, 9, 13
}

export function calendarDay(date: string): CalendarDay | null {
  const offset = daysBetween(PROGRAM_START, date);
  if (offset < 0 || offset >= PROGRAM_WEEKS * 7) return null;
  const weekIdx = Math.floor(offset / 7);
  const quarter = Math.floor(weekIdx / 13) + 1;
  const week = (weekIdx % 13) + 1;
  const dow = offset % 7;
  const { block, blockLabel, blockWeek } = blockForWeek(week);
  const isMonday = dow === 0;
  return {
    date,
    quarter,
    week,
    weekOfYear: weekIdx + 1,
    block,
    blockLabel,
    blockWeek,
    session: WEEKDAY_SESSIONS[dow],
    evening: dow === 1 || dow === 3 ? "walk_run" : "walk",
    inbodyDue: isMonday && [1, 5, 9, 13].includes(week),
    calipersDue: isMonday && (weekIdx + 1) % 2 === 1, // every 2 weeks across the year
  };
}

export function fullCalendar(): CalendarDay[] {
  const out: CalendarDay[] = [];
  for (let i = 0; i < PROGRAM_WEEKS * 7; i++) out.push(calendarDay(addDays(PROGRAM_START, i))!);
  return out;
}

export const QUARTERS = [
  { quarter: 1, start: "2027-01-04", end: "2027-04-04", emphasis: "Baseline and build" },
  { quarter: 2, start: "2027-04-05", end: "2027-07-04", emphasis: "Arm specialization" },
  { quarter: 3, start: "2027-07-05", end: "2027-10-03", emphasis: "Summer maintenance" },
  { quarter: 4, start: "2027-10-04", end: "2028-01-02", emphasis: "Strength" },
];

/** Monday of a given quarter/week. */
export function mondayOf(quarter: number, week: number): string {
  return addDays(PROGRAM_START, ((quarter - 1) * 13 + (week - 1)) * 7);
}

// ---------- percentages ----------

export interface PctRow {
  scheme: "leader" | "anchor" | "deload";
  week: number;
  setNumber: number;
  pct: number;
  reps: number;
  repsMax: number | null;
  repOut: boolean;
}

export const PERCENTAGES: PctRow[] = [
  // Leader: 5's PRO
  ...[
    [65, 75, 85],
    [70, 80, 90],
    [75, 85, 95],
  ].flatMap((pcts, w) =>
    pcts.map((pct, i) => ({
      scheme: "leader" as const,
      week: w + 1,
      setNumber: i + 1,
      pct,
      reps: 5,
      repsMax: null,
      repOut: false,
    })),
  ),
  // Anchor: classic 5/3/1 (5/5/5+, 3/3/3+, 5/3/1+), last set reps out
  ...[
    { pcts: [65, 75, 85], reps: [5, 5, 5] },
    { pcts: [70, 80, 90], reps: [3, 3, 3] },
    { pcts: [75, 85, 95], reps: [5, 3, 1] },
  ].flatMap(({ pcts, reps }, w) =>
    pcts.map((pct, i) => ({
      scheme: "anchor" as const,
      week: w + 1,
      setNumber: i + 1,
      pct,
      reps: reps[i],
      repsMax: null,
      repOut: i === 2,
    })),
  ),
  // Deload / training max test
  { scheme: "deload", week: 1, setNumber: 1, pct: 70, reps: 5, repsMax: null, repOut: false },
  { scheme: "deload", week: 1, setNumber: 2, pct: 80, reps: 3, repsMax: 5, repOut: false },
  { scheme: "deload", week: 1, setNumber: 3, pct: 90, reps: 1, repsMax: null, repOut: false },
  { scheme: "deload", week: 1, setNumber: 4, pct: 100, reps: 1, repsMax: null, repOut: false },
];

export function roundTo5(lb: number): number {
  return Math.round(lb / 5) * 5;
}

export function floorTo5(lb: number): number {
  return Math.floor(lb / 5) * 5;
}

/** Epley: weight x (1 + reps/30). */
export function e1rm(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

/** Training max = 85% of e1RM, floored to 5 lb, capped by an optional ceiling. */
export function trainingMaxFromE1rm(e: number, ceiling?: number | null): number {
  const tm = floorTo5(e * 0.85);
  return ceiling ? Math.min(tm, ceiling) : tm;
}

// ---------- prescriptions ----------

export interface PrescribedSet {
  setNumber: number;
  kind: "main" | "fsl" | "test";
  pct: number | null;
  weight: number | null;
  reps: number;
  repsMax: number | null;
  repOut: boolean;
}

export type Pattern = "lower" | "upper";

/**
 * Main-lift sets for a day.
 * - Q1 week 1 is the rep-max test: no percentages, work up to a 3-5RM at RPE 8-9.
 * - Q2-Q4 week 1 carries the training max forward; we run it as Leader week 1 (see README).
 * - Leader FSL: 5x5 for lower (deadlift, squat), 3x5 for upper (press, bench), per the Home A/B layout.
 * - Anchor FSL: 3x5 for everything.
 * - Deload: TM test, no FSL.
 * - Joint flagged: main sets at the first-set weight, no FSL.
 */
export function prescribeMainLift(opts: {
  day: CalendarDay;
  tm: number | null;
  pattern: Pattern;
  jointFlagged?: boolean;
  pctRows?: PctRow[];
}): PrescribedSet[] {
  const { day, tm, pattern, jointFlagged } = opts;
  const rows = opts.pctRows ?? PERCENTAGES;

  if (day.block === "test" && (day.quarter === 1 || tm == null)) {
    return [{ setNumber: 1, kind: "test", pct: null, weight: null, reps: 3, repsMax: 5, repOut: true }];
  }
  if (tm == null) return [];

  let scheme: PctRow["scheme"];
  let week: number;
  if (day.block === "deload") {
    scheme = "deload";
    week = 1;
  } else if (day.block === "anchor") {
    scheme = "anchor";
    week = day.blockWeek ?? 1;
  } else {
    scheme = "leader";
    week = day.block === "test" ? 1 : (day.blockWeek ?? 1);
  }

  const main = rows
    .filter((r) => r.scheme === scheme && r.week === week)
    .sort((a, b) => a.setNumber - b.setNumber);

  const firstWeight = main.length ? roundTo5((tm * main[0].pct) / 100) : 0;

  const sets: PrescribedSet[] = main.map((r) => ({
    setNumber: r.setNumber,
    kind: "main",
    pct: jointFlagged ? main[0].pct : r.pct,
    weight: jointFlagged ? firstWeight : roundTo5((tm * r.pct) / 100),
    reps: jointFlagged ? main[0].reps : r.reps,
    repsMax: jointFlagged ? null : r.repsMax,
    repOut: jointFlagged ? false : r.repOut,
  }));

  if (jointFlagged || scheme === "deload") return sets;

  const fslCount = scheme === "anchor" ? 3 : pattern === "lower" ? 5 : 3;
  for (let i = 0; i < fslCount; i++) {
    sets.push({
      setNumber: sets.length + 1,
      kind: "fsl",
      pct: main[0].pct,
      weight: firstWeight,
      reps: 5,
      repsMax: null,
      repOut: false,
    });
  }
  return sets;
}

// ---------- caliper body fat ----------

/** Jackson-Pollock 3-site (men: chest, abdomen, thigh), Siri equation. */
export function jp3BodyFat(sumMm: number, age: number): number {
  const bd = 1.10938 - 0.0008267 * sumMm + 0.0000016 * sumMm * sumMm - 0.0002574 * age;
  return 495 / bd - 450;
}

export function ageOn(birthDate: string | undefined | null, onDate: string, fallback = 50): number {
  if (!birthDate) return fallback;
  const b = parseISODate(birthDate);
  const d = parseISODate(onDate);
  let age = d.getUTCFullYear() - b.getUTCFullYear();
  if (
    d.getUTCMonth() < b.getUTCMonth() ||
    (d.getUTCMonth() === b.getUTCMonth() && d.getUTCDate() < b.getUTCDate())
  )
    age--;
  return age;
}

// ---------- walk/run ----------

export function walkRunPrescription(day: CalendarDay): string {
  if (day.quarter >= 2) return "5 min walk, 10-12 min continuous easy jog, walk to finish";
  if (day.week <= 4) return "5 min walk, then 4 rounds: 1 min easy jog / 2 min walk";
  if (day.week <= 8) return "5 min walk, then 4 rounds: 2 min jog / 2 min walk";
  return "5 min walk, then 3 rounds: 3 min jog / 1 min walk";
}

// ---------- 7-day average ----------

export function sevenDayAverage(entries: { date: string; lb: number }[]): { date: string; lb: number; avg: number }[] {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((e) => {
    const window = sorted.filter((x) => {
      const d = daysBetween(x.date, e.date);
      return d >= 0 && d < 7;
    });
    const avg = window.reduce((s, x) => s + x.lb, 0) / window.length;
    return { ...e, avg: Math.round(avg * 10) / 10 };
  });
}

// ---------- block review ----------

export interface BlockWindow {
  quarter: number;
  label: "Leader 1" | "Leader 2" | "Anchor";
  start: string; // Monday of the block's first week
  end: string; // Sunday of the deload week that follows it
  nextStart: string; // Monday after, when a new TM takes effect
}

/** Each training block plus the deload that tests it: Leader 1 = wk 2-5, Leader 2 = wk 6-9, Anchor = wk 10-13. */
export function blockWindows(): BlockWindow[] {
  const out: BlockWindow[] = [];
  for (let q = 1; q <= 4; q++) {
    for (const [label, wk] of [["Leader 1", 2], ["Leader 2", 6], ["Anchor", 10]] as const) {
      const start = mondayOf(q, wk);
      out.push({ quarter: q, label, start, end: addDays(start, 27), nextStart: addDays(start, 28) });
    }
  }
  return out;
}

export interface ReviewSet {
  kind: "test" | "main" | "fsl" | "assist";
  prescribedReps: number | null;
  actualWeight: number | null;
  actualReps: number | null;
  repOut: boolean;
  slow: boolean;
  isDeloadTop?: boolean; // the 100% single in the deload week
}

export interface LiftReview {
  verdict: "bump" | "hold" | "no-data";
  suggested: number;
  reasons: string[];
  e1rm: number | null;
}

export function reviewLift(opts: { tm: number; pattern: Pattern; sets: ReviewSet[] }): LiftReview {
  const { tm, pattern, sets } = opts;
  const main = sets.filter((s) => s.kind === "main");
  const reasons: string[] = [];

  // e1RM for the block: rep-out sets and the deload single, per the plan
  const sources = sets.filter((s) => (s.repOut || s.isDeloadTop) && s.actualWeight && s.actualReps);
  const est = sources.length ? Math.max(...sources.map((s) => e1rm(s.actualWeight!, s.actualReps!))) : null;

  if (!main.length) {
    return { verdict: "no-data", suggested: tm, reasons: ["No main sets logged this block"], e1rm: est };
  }
  const missed = main.filter((s) => s.prescribedReps != null && (s.actualReps ?? 0) < s.prescribedReps);
  if (missed.length) reasons.push(`Missed reps on ${missed.length} main set${missed.length > 1 ? "s" : ""}`);
  const slowTop = sets.some((s) => s.isDeloadTop && s.slow);
  if (slowTop) reasons.push("Deload 100% single moved slow");
  const slowOther = main.some((s) => s.slow && !s.isDeloadTop);
  if (slowOther) reasons.push("A main set was marked slow");

  if (reasons.length) return { verdict: "hold", suggested: tm, reasons, e1rm: est };
  const bump = pattern === "lower" ? 10 : 5;
  return { verdict: "bump", suggested: tm + bump, reasons: [`Every main set crisp: +${bump} lb`], e1rm: est };
}

/** Exit rule: two blocks in a row with no gain in e1RM. Input oldest to newest. */
export function exitRuleHit(e1rms: (number | null)[]): boolean {
  const known = e1rms.filter((x): x is number => x != null);
  if (known.length < 3) return false;
  const [a, b, c] = known.slice(-3);
  return b <= a && c <= b;
}
