"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { db, schema } from "@/db";
import { requireUser } from "@/auth";
import { JOINTS, type Joint, calendarDay, e1rm, trainingMaxFromE1rm } from "@/lib/program";

const { workouts, sets, bodyWeight, eveningLog, trainingMaxes, lifts } = schema;
type Session = (typeof schema.sessionType.enumValues)[number];

const ISO = /^\d{4}-\d{2}-\d{2}$/;
function assertDate(d: string) {
  if (!ISO.test(d)) throw new Error("Bad date");
}
function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

async function ensureWorkout(date: string, session: Session): Promise<number> {
  const [row] = await db
    .insert(workouts)
    .values({ date, session })
    .onConflictDoUpdate({ target: [workouts.date, workouts.session], set: { date } })
    .returning({ id: workouts.id });
  return row.id;
}

export interface SetInput {
  date: string;
  session: Session;
  liftId: number;
  setNumber: number;
  kind: "test" | "main" | "fsl" | "assist";
  prescribedWeight: number | null;
  prescribedReps: number | null;
  actualWeight: number | null;
  actualReps: number | null;
  repOut?: boolean;
  bfr?: boolean;
  slow?: boolean;
  rir?: number | null;
}

export async function logSet(input: SetInput) {
  await requireUser();
  assertDate(input.date);
  const workoutId = await ensureWorkout(input.date, input.session);
  const values = {
    workoutId,
    liftId: input.liftId,
    setNumber: input.setNumber,
    kind: input.kind,
    prescribedWeight: num(input.prescribedWeight),
    prescribedReps: num(input.prescribedReps),
    actualWeight: num(input.actualWeight),
    actualReps: num(input.actualReps),
    repOut: !!input.repOut,
    bfr: !!input.bfr,
    slow: !!input.slow,
    rir: num(input.rir),
  };
  await db
    .insert(sets)
    .values(values)
    .onConflictDoUpdate({
      target: [sets.workoutId, sets.liftId, sets.setNumber],
      set: { ...values, loggedAt: new Date() },
    });
  refresh();
}

export async function clearSet(date: string, session: Session, liftId: number, setNumber: number) {
  await requireUser();
  assertDate(date);
  const [w] = await db
    .select({ id: workouts.id })
    .from(workouts)
    .where(and(eq(workouts.date, date), eq(workouts.session, session)));
  if (!w) return;
  await db
    .delete(sets)
    .where(and(eq(sets.workoutId, w.id), eq(sets.liftId, liftId), eq(sets.setNumber, setNumber)));
  refresh();
}

export interface WorkoutPatch {
  rpe?: number | null;
  jointFlags?: Joint[];
  notes?: string | null;
  wod?: string | null;
  score?: string | null;
  rx?: boolean | null;
  allOut?: boolean | null;
  ruck?: boolean | null;
}

export async function updateWorkout(date: string, session: Session, patch: WorkoutPatch) {
  await requireUser();
  assertDate(date);
  const id = await ensureWorkout(date, session);
  const clean: Partial<typeof workouts.$inferInsert> = {};
  if ("rpe" in patch) clean.rpe = num(patch.rpe);
  if (patch.jointFlags) clean.jointFlags = patch.jointFlags.filter((j) => JOINTS.includes(j));
  if ("notes" in patch) clean.notes = patch.notes?.trim() || null;
  if ("wod" in patch) clean.wod = patch.wod?.trim() || null;
  if ("score" in patch) clean.score = patch.score?.trim() || null;
  if ("rx" in patch) clean.rx = patch.rx ?? null;
  if ("allOut" in patch) clean.allOut = patch.allOut ?? null;
  if ("ruck" in patch) clean.ruck = patch.ruck ?? null;
  if (Object.keys(clean).length) await db.update(workouts).set(clean).where(eq(workouts.id, id));
  refresh();
}

export async function logBodyWeight(date: string, lb: number | null) {
  await requireUser();
  assertDate(date);
  if (lb == null) {
    await db.delete(bodyWeight).where(eq(bodyWeight.date, date));
  } else {
    if (lb < 80 || lb > 400) throw new Error("Weight out of range");
    await db
      .insert(bodyWeight)
      .values({ date, lb })
      .onConflictDoUpdate({ target: bodyWeight.date, set: { lb } });
  }
  refresh();
}

export async function logEvening(date: string, done: boolean | null) {
  await requireUser();
  assertDate(date);
  if (done == null) {
    await db.delete(eveningLog).where(eq(eveningLog.date, date));
  } else {
    const kind = calendarDay(date)?.evening ?? "walk";
    await db
      .insert(eveningLog)
      .values({ date, kind, done })
      .onConflictDoUpdate({ target: eveningLog.date, set: { done, kind } });
  }
  refresh();
}

/** Set a training max from a test set: TM = min(85% of e1RM floored to 5, ceiling). */
export async function setTmFromTest(liftId: number, date: string, weight: number, reps: number) {
  await requireUser();
  assertDate(date);
  const [lift] = await db.select().from(lifts).where(eq(lifts.id, liftId));
  if (!lift) throw new Error("No such lift");
  const est = e1rm(weight, reps);
  const tm = trainingMaxFromE1rm(est, lift.tmCeiling);
  await db.insert(trainingMaxes).values({
    liftId,
    effectiveDate: date,
    tmLb: tm,
    sourceE1rm: Math.round(est * 10) / 10,
    source: "test",
    note: `${weight} x ${reps}${lift.tmCeiling && tm === lift.tmCeiling ? `, capped at ${lift.tmCeiling} ceiling` : ""}`,
  });
  refresh();
  return tm;
}

export async function setTmManual(liftId: number, effectiveDate: string, tmLb: number, note?: string) {
  await requireUser();
  assertDate(effectiveDate);
  if (!(tmLb > 0 && tmLb < 1000)) throw new Error("TM out of range");
  await db.insert(trainingMaxes).values({ liftId, effectiveDate, tmLb, source: "manual", note: note || null });
  refresh();
}

export async function deleteTm(id: number) {
  await requireUser();
  await db.delete(trainingMaxes).where(eq(trainingMaxes.id, id));
  refresh();
}
