"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { db, schema } from "@/db";
import { requireUser } from "@/auth";
import { ageOn, jp3BodyFat } from "@/lib/program";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
function n(v: FormDataEntryValue | null): number | null {
  if (v == null || String(v).trim() === "") return null;
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
}
function dateOf(fd: FormData) {
  const d = String(fd.get("date") ?? "");
  if (!ISO.test(d)) throw new Error("Bad date");
  return d;
}

export type FormState = { ok: boolean; message: string } | null;

export async function saveInbody(_: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const date = dateOf(fd);
  const v = {
    date,
    weightLb: n(fd.get("weightLb")),
    smmLb: n(fd.get("smmLb")),
    bfMassLb: n(fd.get("bfMassLb")),
    pbf: n(fd.get("pbf")),
    ecwTbw: n(fd.get("ecwTbw")),
    visceralFat: n(fd.get("visceralFat")),
    bmr: n(fd.get("bmr")),
    leanRightArm: n(fd.get("leanRightArm")),
    leanLeftArm: n(fd.get("leanLeftArm")),
    leanTrunk: n(fd.get("leanTrunk")),
    leanRightLeg: n(fd.get("leanRightLeg")),
    leanLeftLeg: n(fd.get("leanLeftLeg")),
    notes: String(fd.get("notes") ?? "").trim() || null,
  };
  await db.insert(schema.inbodyScans).values(v).onConflictDoUpdate({ target: schema.inbodyScans.date, set: v });
  refresh();
  return { ok: true, message: "InBody saved" };
}

export async function saveSkinfolds(_: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const date = dateOf(fd);
  const avg = (a: string, b: string) => {
    const x = n(fd.get(a)), y = n(fd.get(b));
    if (x == null && y == null) return null;
    if (x == null || y == null) return x ?? y;
    return (x + y) / 2;
  };
  const chest = avg("chest1", "chest2");
  const abdomen = avg("abdomen1", "abdomen2");
  const thigh = avg("thigh1", "thigh2");
  if (chest == null || abdomen == null || thigh == null) return { ok: false, message: "Need all three sites" };
  const age = ageOn(process.env.ATHLETE_BIRTHDATE, date);
  const bfPct = Math.round(jp3BodyFat(chest + abdomen + thigh, age) * 10) / 10;
  const v = { date, chest, abdomen, thigh, age, bfPct };
  await db.insert(schema.skinfolds).values(v).onConflictDoUpdate({ target: schema.skinfolds.date, set: v });
  refresh();
  return { ok: true, message: `Calipers saved: ${bfPct}% body fat (sum ${Math.round((chest + abdomen + thigh) * 10) / 10} mm, age ${age})` };
}

export async function saveTape(_: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const date = dateOf(fd);
  const v = {
    date,
    waist: n(fd.get("waist")),
    armLeftFlexed: n(fd.get("armLeftFlexed")),
    armRightFlexed: n(fd.get("armRightFlexed")),
    chest: n(fd.get("chest")),
    thigh: n(fd.get("thigh")),
  };
  await db.insert(schema.tape).values(v).onConflictDoUpdate({ target: schema.tape.date, set: v });
  refresh();
  return { ok: true, message: "Tape saved" };
}

export async function deleteMeasurement(kind: "inbody" | "skinfolds" | "tape", id: number) {
  await requireUser();
  const t = kind === "inbody" ? schema.inbodyScans : kind === "skinfolds" ? schema.skinfolds : schema.tape;
  await db.delete(t).where(eq(t.id, id));
  refresh();
}
