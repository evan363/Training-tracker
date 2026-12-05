"use server";

import { refresh } from "next/cache";
import { db, schema } from "@/db";
import { requireUser } from "@/auth";
import { blockWindows } from "@/lib/program";

export async function saveBlockReview(
  windowIndex: number,
  entries: { liftId: number; liftName: string; prevTm: number; newTm: number; verdict: string; exitRule: boolean }[],
) {
  await requireUser();
  const w = blockWindows()[windowIndex];
  if (!w) throw new Error("No such block");
  for (const e of entries) {
    if (!(e.newTm > 0 && e.newTm < 1000)) throw new Error(`Bad TM for ${e.liftName}`);
  }
  const changed = entries.filter((e) => e.newTm !== e.prevTm);
  if (changed.length) {
    await db.insert(schema.trainingMaxes).values(
      changed.map((e) => ({
        liftId: e.liftId,
        effectiveDate: w.nextStart,
        tmLb: e.newTm,
        source: "review",
        note: `Q${w.quarter} ${w.label} review: ${e.prevTm} → ${e.newTm}`,
      })),
    );
  }
  await db
    .insert(schema.blockReviews)
    .values({ quarter: w.quarter, blockLabel: w.label, summary: entries })
    .onConflictDoUpdate({
      target: [schema.blockReviews.quarter, schema.blockReviews.blockLabel],
      set: { summary: entries, reviewedAt: new Date() },
    });
  refresh();
}
