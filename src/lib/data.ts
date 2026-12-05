import "server-only";
import { and, asc, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema } from "@/db";
import { estimateTdee, sumMacros } from "./nutrition";
import { reviewLift, exitRuleHit, blockWindows, type BlockWindow, type LiftReview, type ReviewSet } from "./program";
import {
  type CalendarDay,
  type Joint,
  type Pattern,
  type PrescribedSet,
  JOINTS,
  addDays,
  calendarDay,
  e1rm,
  prescribeMainLift,
  todayInTZ,
} from "./program";

const { lifts, trainingMaxes, workouts, sets, sessionItems, bodyWeight, eveningLog, percentages, calendar } = schema;

export const APP_TZ = process.env.APP_TZ ?? "America/Los_Angeles";

export async function today(): Promise<string> {
  await connection();
  return todayInTZ(APP_TZ);
}

export type Lift = typeof lifts.$inferSelect;
export type LoggedSet = typeof sets.$inferSelect;
export type Workout = typeof workouts.$inferSelect;

export async function getLifts(): Promise<Lift[]> {
  await connection();
  return db.select().from(lifts).orderBy(asc(lifts.id));
}

export async function getDay(date: string): Promise<CalendarDay | null> {
  await connection();
  const [row] = await db.select().from(calendar).where(eq(calendar.date, date));
  if (!row) return calendarDay(date);
  return row as CalendarDay;
}

/** Latest training max per lift effective on or before the date. */
export async function getTrainingMaxes(onDate: string) {
  await connection();
  const rows = await db
    .selectDistinctOn([trainingMaxes.liftId])
    .from(trainingMaxes)
    .where(lte(trainingMaxes.effectiveDate, onDate))
    .orderBy(trainingMaxes.liftId, desc(trainingMaxes.effectiveDate), desc(trainingMaxes.id));
  return new Map(rows.map((r) => [r.liftId, r]));
}

export async function getTrainingMaxHistory() {
  await connection();
  return db
    .select({
      id: trainingMaxes.id,
      liftId: trainingMaxes.liftId,
      effectiveDate: trainingMaxes.effectiveDate,
      tmLb: trainingMaxes.tmLb,
      sourceE1rm: trainingMaxes.sourceE1rm,
      source: trainingMaxes.source,
      note: trainingMaxes.note,
      liftName: lifts.name,
    })
    .from(trainingMaxes)
    .innerJoin(lifts, eq(lifts.id, trainingMaxes.liftId))
    .orderBy(desc(trainingMaxes.effectiveDate), desc(trainingMaxes.id));
}

async function getPctRows() {
  const rows = await db.select().from(percentages);
  return rows.map((r) => ({ ...r, scheme: r.scheme, repsMax: r.repsMax ?? null }));
}

// ---------- Today ----------

export interface MainLiftPlan {
  kind: "main";
  lift: Lift;
  swapLift: Lift | null;
  tm: number | null;
  ceiling: number | null;
  prescribed: PrescribedSet[];
  logged: LoggedSet[];
}

export interface AccessoryPlan {
  kind: "accessory";
  lift: Lift;
  sets: number;
  repMin: number;
  repMax: number;
  bfr: boolean;
  group: string | null;
  note: string | null;
  logged: LoggedSet[];
  last: { date: string; sets: { weight: number | null; reps: number | null }[] } | null;
  suggestion: string | null;
  defaultWeight: number | null;
}

export interface TodayData {
  date: string;
  day: CalendarDay | null;
  workout: Workout | null;
  main: MainLiftPlan[];
  accessories: AccessoryPlan[];
  jointStreak: { joint: Joint; count: number } | null;
  allOutThisWeek: string | null; // date of this week's all-out class, if any
  weight: number | null;
  eveningDone: boolean | null;
  saturdayFinisher: boolean;
}

export async function getToday(date: string): Promise<TodayData> {
  await connection();
  const day = await getDay(date);
  const [bw] = await db.select().from(bodyWeight).where(eq(bodyWeight.date, date));
  const [ev] = await db.select().from(eveningLog).where(eq(eveningLog.date, date));

  const base: TodayData = {
    date,
    day,
    workout: null,
    main: [],
    accessories: [],
    jointStreak: null,
    allOutThisWeek: null,
    weight: bw?.lb ?? null,
    eveningDone: ev?.done ?? null,
    saturdayFinisher: false,
  };
  if (!day) return base;

  const [workout] = await db
    .select()
    .from(workouts)
    .where(and(eq(workouts.date, date), eq(workouts.session, day.session)));
  base.workout = workout ?? null;

  const logged = workout
    ? await db.select().from(sets).where(eq(sets.workoutId, workout.id)).orderBy(asc(sets.setNumber))
    : [];

  if (day.session === "crossfit") {
    const monday = addDays(date, -((new Date(date + "T00:00:00Z").getUTCDay() + 6) % 7));
    const [allOut] = await db
      .select({ date: workouts.date })
      .from(workouts)
      .where(
        and(
          eq(workouts.session, "crossfit"),
          eq(workouts.allOut, true),
          gte(workouts.date, monday),
          lte(workouts.date, addDays(monday, 6)),
        ),
      );
    base.allOutThisWeek = allOut?.date ?? null;
    base.saturdayFinisher = day.quarter === 2 && new Date(date + "T00:00:00Z").getUTCDay() === 6;
  }

  if (!["home_a", "home_b", "home_c"].includes(day.session) && !base.saturdayFinisher) return base;

  const allLifts = await getLifts();
  const liftById = new Map(allLifts.map((l) => [l.id, l]));
  const tms = await getTrainingMaxes(date);
  const pctRows = await getPctRows();
  const jointFlagged = (workout?.jointFlags.length ?? 0) > 0;

  let items: (typeof sessionItems.$inferSelect)[];
  if (base.saturdayFinisher) {
    // Q2: 10-minute BFR curl and pushdown finisher after Saturday's class
    const curl = allLifts.find((l) => l.slug === "bfr_ez_curl")!;
    const push = allLifts.find((l) => l.slug === "bfr_rope_pushdown")!;
    items = [curl, push].map((l, i) => ({
      id: -1 - i,
      session: "crossfit" as const,
      position: i + 1,
      liftId: l.id,
      sets: 4,
      repMin: 15,
      repMax: 30,
      bfr: true,
      group: "Q2 BFR finisher",
      note: "30-15-15-15",
    }));
  } else {
    items = await db
      .select()
      .from(sessionItems)
      .where(eq(sessionItems.session, day.session as "home_a" | "home_b" | "home_c"))
      .orderBy(asc(sessionItems.position));
  }

  for (const item of items) {
    const lift = liftById.get(item.liftId)!;
    const liftLogged = logged.filter((s) => s.liftId === lift.id);
    if (lift.category === "main") {
      const tm = tms.get(lift.id)?.tmLb ?? null;
      base.main.push({
        kind: "main",
        lift,
        swapLift: lift.swapLiftId ? (liftById.get(lift.swapLiftId) ?? null) : null,
        tm,
        ceiling: lift.tmCeiling,
        prescribed: prescribeMainLift({
          day,
          tm,
          pattern: (lift.pattern ?? "lower") as Pattern,
          jointFlagged,
          pctRows,
        }),
        logged: liftLogged,
      });
    } else {
      // Q2 arm specialization: one extra set on every non-BFR arm exercise
      const extra = day.quarter === 2 && lift.category === "arms" && !item.bfr ? 1 : 0;
      const last = await lastPerformance(lift.id, date);
      base.accessories.push({
        kind: "accessory",
        lift,
        sets: item.sets + extra,
        repMin: item.repMin,
        repMax: item.repMax,
        bfr: item.bfr,
        group: item.group,
        note: extra ? `${item.note ? item.note + "; " : ""}Q2: +1 set` : item.note,
        logged: liftLogged,
        last,
        ...progressionHint(last, item),
      });
    }
  }

  base.jointStreak = await jointStreak(date);
  return base;
}

async function lastPerformance(liftId: number, before: string) {
  const rows = await db
    .select({ date: workouts.date, weight: sets.actualWeight, reps: sets.actualReps, setNumber: sets.setNumber })
    .from(sets)
    .innerJoin(workouts, eq(workouts.id, sets.workoutId))
    .where(and(eq(sets.liftId, liftId), sql`${workouts.date} < ${before}`))
    .orderBy(desc(workouts.date), asc(sets.setNumber))
    .limit(12);
  if (!rows.length) return null;
  const d = rows[0].date;
  return { date: d, sets: rows.filter((r) => r.date === d).map((r) => ({ weight: r.weight, reps: r.reps })) };
}

function progressionHint(
  last: AccessoryPlan["last"],
  item: { sets: number; repMin: number; repMax: number; bfr: boolean },
): { suggestion: string | null; defaultWeight: number | null } {
  if (!last) return { suggestion: null, defaultWeight: null };
  const weight = last.sets.find((s) => s.weight != null)?.weight ?? null;
  if (item.bfr) {
    const total = last.sets.reduce((s, x) => s + (x.reps ?? 0), 0);
    if (last.sets.length >= 4 && total >= 75 && weight != null)
      return { suggestion: `All 75 reps last time. Go to ${weight + 5} lb.`, defaultWeight: weight + 5 };
    return { suggestion: null, defaultWeight: weight };
  }
  const allTop = last.sets.length >= item.sets && last.sets.every((s) => (s.reps ?? 0) >= item.repMax);
  if (allTop && item.repMin !== item.repMax)
    return { suggestion: "Every set hit the top of the range last time. Add the smallest jump you have.", defaultWeight: weight };
  return { suggestion: null, defaultWeight: weight };
}

/** Consecutive most-recent home sessions flagging the same joint. */
async function jointStreak(onOrBefore: string): Promise<{ joint: Joint; count: number } | null> {
  const recent = await db
    .select({ flags: workouts.jointFlags })
    .from(workouts)
    .where(and(inArray(workouts.session, ["home_a", "home_b", "home_c"]), lte(workouts.date, onOrBefore)))
    .orderBy(desc(workouts.date))
    .limit(3);
  if (recent.length < 3) return null;
  for (const j of JOINTS) {
    if (recent.every((r) => r.flags.includes(j))) return { joint: j, count: 3 };
  }
  return null;
}

// ---------- body weight ----------

export async function getBodyWeights(days = 120) {
  await connection();
  const since = addDays(todayInTZ(APP_TZ), -days);
  return db.select().from(bodyWeight).where(gte(bodyWeight.date, since)).orderBy(asc(bodyWeight.date));
}

export async function getEveningLogs(days = 28) {
  await connection();
  const since = addDays(todayInTZ(APP_TZ), -days);
  return db.select().from(eveningLog).where(gte(eveningLog.date, since)).orderBy(desc(eveningLog.date));
}

export { e1rm };

// ---------- measurements ----------

export async function getMeasurements() {
  await connection();
  const [inbody, folds, tapes] = await Promise.all([
    db.select().from(schema.inbodyScans).orderBy(desc(schema.inbodyScans.date)),
    db.select().from(schema.skinfolds).orderBy(desc(schema.skinfolds.date)),
    db.select().from(schema.tape).orderBy(desc(schema.tape.date)),
  ]);
  return { inbody, folds, tapes };
}

// ---------- block review ----------

export interface BlockReviewLift {
  lift: Lift;
  tm: number;
  review: LiftReview;
  e1rmHistory: { label: string; e1rm: number | null }[];
  exitRule: boolean;
}

export async function getBlockReview(w: BlockWindow) {
  await connection();
  const allLifts = await getLifts();
  const tms = await getTrainingMaxes(w.start);
  const windows = blockWindows().filter((x) => x.start <= w.start);

  const rows = await db
    .select({
      date: workouts.date,
      liftId: sets.liftId,
      setNumber: sets.setNumber,
      kind: sets.kind,
      prescribedReps: sets.prescribedReps,
      actualWeight: sets.actualWeight,
      actualReps: sets.actualReps,
      repOut: sets.repOut,
      slow: sets.slow,
    })
    .from(sets)
    .innerJoin(workouts, eq(workouts.id, sets.workoutId))
    .where(and(inArray(sets.kind, ["main", "test"]), lte(workouts.date, w.end)));

  const toReviewSet = (r: (typeof rows)[number]): ReviewSet => ({
    kind: r.kind,
    prescribedReps: r.prescribedReps,
    actualWeight: r.actualWeight,
    actualReps: r.actualReps,
    repOut: r.repOut,
    slow: r.slow,
    isDeloadTop: r.kind === "main" && r.setNumber === 4 && calendarDay(r.date)?.block === "deload",
  });

  const lifts: BlockReviewLift[] = [];
  for (const lift of allLifts.filter((l) => l.category === "main")) {
    const tm = tms.get(lift.id)?.tmLb;
    if (tm == null) continue;
    const inWindow = (x: BlockWindow) =>
      rows.filter((r) => r.liftId === lift.id && r.date >= x.start && r.date <= x.end).map(toReviewSet);
    const review = reviewLift({ tm, pattern: (lift.pattern ?? "lower") as Pattern, sets: inWindow(w) });
    const e1rmHistory = windows.map((x) => ({
      label: `Q${x.quarter} ${x.label}`,
      e1rm: x === w ? review.e1rm : reviewLift({ tm, pattern: "lower", sets: inWindow(x) }).e1rm,
    }));
    lifts.push({ lift, tm, review, e1rmHistory, exitRule: exitRuleHit(e1rmHistory.map((h) => h.e1rm)) });
  }

  const [saved] = await db
    .select()
    .from(schema.blockReviews)
    .where(and(eq(schema.blockReviews.quarter, w.quarter), eq(schema.blockReviews.blockLabel, w.label)));

  return { lifts, saved: saved ?? null };
}

// ---------- trends ----------

export async function getTrends() {
  await connection();
  const [bw, m, tmHist, lifted] = await Promise.all([
    db.select().from(bodyWeight).orderBy(asc(bodyWeight.date)),
    getMeasurements(),
    db.select().from(trainingMaxes).orderBy(asc(trainingMaxes.effectiveDate), asc(trainingMaxes.id)),
    db
      .select({
        date: workouts.date,
        liftId: sets.liftId,
        setNumber: sets.setNumber,
        kind: sets.kind,
        w: sets.actualWeight,
        r: sets.actualReps,
        repOut: sets.repOut,
      })
      .from(sets)
      .innerJoin(workouts, eq(workouts.id, sets.workoutId))
      .where(inArray(sets.kind, ["main", "test"])),
  ]);
  const liftRows = await getLifts();

  // e1RM per lift per date, from rep-out sets, test sets and deload 100% singles
  const e1 = new Map<number, Map<string, number>>();
  for (const s of lifted) {
    if (!s.w || !s.r) continue;
    const deloadTop = s.kind === "main" && s.setNumber === 4 && calendarDay(s.date)?.block === "deload";
    if (!(s.repOut || deloadTop || s.kind === "test")) continue;
    const v = Math.round(e1rm(s.w, s.r));
    const byDate = e1.get(s.liftId) ?? new Map<string, number>();
    byDate.set(s.date, Math.max(byDate.get(s.date) ?? 0, v));
    e1.set(s.liftId, byDate);
  }

  const lifts = liftRows
    .filter((l) => l.category === "main")
    .map((l) => {
      // keep the last TM entry per effective date
      const tmByDate = new Map<string, number>();
      for (const t of tmHist.filter((t) => t.liftId === l.id)) tmByDate.set(t.effectiveDate, t.tmLb);
      return {
        lift: l,
        tm: [...tmByDate].map(([x, y]) => ({ x, y })),
        e1rm: [...(e1.get(l.id) ?? new Map())].sort(([a], [b]) => a.localeCompare(b)).map(([x, y]) => ({ x, y })),
      };
    })
    .filter((x) => x.tm.length || x.e1rm.length);

  return {
    bodyWeight: bw.map((r) => ({ date: r.date, lb: r.lb })),
    inbody: [...m.inbody].reverse(),
    folds: [...m.folds].reverse(),
    tapes: [...m.tapes].reverse(),
    lifts,
  };
}

// ---------- nutrition ----------


export const DEFAULT_PROTEIN_TARGET = 190; // plan: 190-200 g

export async function getTargets() {
  await connection();
  const rows = await db.select().from(schema.settings);
  const get = (k: string) => {
    const v = rows.find((r) => r.key === k)?.value;
    return typeof v === "number" ? v : null;
  };
  return { kcal: get("kcal_target"), protein: get("protein_target") ?? DEFAULT_PROTEIN_TARGET };
}

export async function getFoodDay(date: string) {
  await connection();
  const [entries, [day], targets] = await Promise.all([
    db.select().from(schema.foodLog).where(eq(schema.foodLog.date, date)).orderBy(asc(schema.foodLog.loggedAt)),
    db.select().from(schema.nutritionDays).where(eq(schema.nutritionDays.date, date)),
    getTargets(),
  ]);
  return { entries, totals: sumMacros(entries), complete: day?.complete ?? false, targets };
}

export async function getFoodPickers() {
  await connection();
  const saved = await db.select().from(schema.savedMeals).orderBy(desc(schema.savedMeals.lastUsedAt), asc(schema.savedMeals.name));
  // Recents: latest snapshot of each distinct food (name + quantity), last 60 days
  const recents = await db.execute<{ name: string; quantity: string; kcal: number; protein: number; carbs: number; fat: number }>(sql`
    select distinct on (lower(name), quantity) name, quantity, kcal, protein, carbs, fat, logged_at
    from food_log
    where logged_at > now() - interval '60 days'
    order by lower(name), quantity, logged_at desc
  `);
  const recent = [...recents.rows]
    .sort((a, b) => String((b as Record<string, unknown>).logged_at).localeCompare(String((a as Record<string, unknown>).logged_at)))
    .slice(0, 20)
    .map((r) => ({ name: r.name, quantity: r.quantity, kcal: r.kcal, protein: r.protein, carbs: r.carbs, fat: r.fat }));
  return { saved, recent };
}

export async function getTdee(asOf: string) {
  await connection();
  const from = addDays(asOf, -40);
  const [intake, weights] = await Promise.all([
    db.execute<{ date: string; kcal: number }>(sql`
      select f.date::text as date, sum(f.kcal)::float as kcal
      from food_log f join nutrition_days d on d.date = f.date and d.complete
      where f.date between ${from} and ${asOf}
      group by f.date
    `),
    db.select().from(bodyWeight).where(gte(bodyWeight.date, from)),
  ]);
  return estimateTdee({ asOf, intake: intake.rows, weights: weights.map((w) => ({ date: w.date, lb: w.lb })) });
}
