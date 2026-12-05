// Idempotent seed of reference data from the plan. Never touches logged data.
// Run: npm run db:seed (also runs on every Vercel build).
import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import { Pool } from "pg";
import * as schema from "../src/db/schema";
import { PERCENTAGES, fullCalendar } from "../src/lib/program";

type LiftSeed = {
  slug: string;
  name: string;
  category: "main" | "assistance" | "arms";
  pattern?: "lower" | "upper";
  swap?: string;
  isSwap?: boolean;
  tmCeiling?: number;
  unit?: string;
  notes?: string;
};

export const LIFTS: LiftSeed[] = [
  // Main lifts
  { slug: "trap_bar_deadlift", name: "Trap-bar deadlift", category: "main", pattern: "lower", swap: "hip_thrust",
    notes: "Strong hinge with less lower-back shear than conventional." },
  { slug: "back_squat", name: "Back squat", category: "main", pattern: "lower", swap: "box_squat", tmCeiling: 300,
    notes: "Straight bar, full depth." },
  { slug: "strict_press", name: "Strict press", category: "main", pattern: "upper", swap: "db_press" },
  { slug: "bench_press", name: "Bench press", category: "main", pattern: "upper", swap: "db_bench",
    notes: "Run the FSL sets close-grip for extra triceps work." },
  // Swap lifts
  { slug: "hip_thrust", name: "Hip thrust", category: "main", pattern: "lower", isSwap: true, tmCeiling: 280 },
  { slug: "box_squat", name: "Transformer bar box squat", category: "main", pattern: "lower", isSwap: true },
  { slug: "db_press", name: "Dumbbell press", category: "main", pattern: "upper", isSwap: true },
  { slug: "db_bench", name: "Dumbbell bench", category: "main", pattern: "upper", isSwap: true },
  // Arms
  { slug: "bfr_ez_curl", name: "BFR EZ-bar curl", category: "arms" },
  { slug: "overhead_rope_ext", name: "Overhead cable rope extension", category: "arms" },
  { slug: "lateral_raise", name: "Lateral raise", category: "arms" },
  { slug: "incline_db_curl", name: "Incline dumbbell curl", category: "arms" },
  { slug: "skull_crusher", name: "EZ-bar skull crusher (behind head)", category: "arms" },
  { slug: "hammer_curl", name: "Hammer curl", category: "arms" },
  { slug: "bfr_rope_pushdown", name: "BFR rope pushdown", category: "arms" },
  { slug: "bfr_hammer_curl", name: "BFR hammer curl", category: "arms" },
  // Assistance
  { slug: "pull_up", name: "Pull-up or chin-up", category: "assistance" },
  { slug: "chest_supported_row", name: "Chest-supported row", category: "assistance" },
  { slug: "rear_delt_fly", name: "Rear-delt fly", category: "assistance" },
  { slug: "farmer_carry", name: "Farmer carry", category: "assistance", unit: "lb x yd" },
  { slug: "pallof_press", name: "Pallof press", category: "assistance", notes: "Reps per side." },
];

type ItemSeed = {
  slug: string;
  sets: number;
  repMin: number;
  repMax: number;
  bfr?: boolean;
  group?: string;
  note?: string;
};

// Main lifts are listed first in each home session; their sets come from the 5/3/1 math, so sets/reps here are placeholders.
export const SESSION_ITEMS: Record<"home_a" | "home_b" | "home_c", ItemSeed[]> = {
  home_a: [
    { slug: "trap_bar_deadlift", sets: 0, repMin: 5, repMax: 5, group: "Main" },
    { slug: "strict_press", sets: 0, repMin: 5, repMax: 5, group: "Main" },
    { slug: "bfr_ez_curl", sets: 4, repMin: 15, repMax: 30, bfr: true, group: "Arms A", note: "30-15-15-15, 30 sec rest, cuffs stay on" },
    { slug: "overhead_rope_ext", sets: 3, repMin: 10, repMax: 15, group: "Arms A" },
    { slug: "lateral_raise", sets: 3, repMin: 12, repMax: 20, group: "Arms A" },
  ],
  home_b: [
    { slug: "back_squat", sets: 0, repMin: 5, repMax: 5, group: "Main" },
    { slug: "bench_press", sets: 0, repMin: 5, repMax: 5, group: "Main" },
    { slug: "incline_db_curl", sets: 3, repMin: 8, repMax: 12, group: "Arms B" },
    { slug: "skull_crusher", sets: 3, repMin: 8, repMax: 12, group: "Arms B" },
    { slug: "hammer_curl", sets: 2, repMin: 10, repMax: 12, group: "Arms B" },
  ],
  home_c: [
    { slug: "pull_up", sets: 4, repMin: 6, repMax: 10 },
    { slug: "chest_supported_row", sets: 3, repMin: 10, repMax: 12, group: "Superset" },
    { slug: "rear_delt_fly", sets: 3, repMin: 15, repMax: 20, group: "Superset" },
    { slug: "lateral_raise", sets: 3, repMin: 12, repMax: 20 },
    { slug: "bfr_rope_pushdown", sets: 4, repMin: 15, repMax: 30, bfr: true, group: "BFR, alternating", note: "30-15-15-15" },
    { slug: "bfr_hammer_curl", sets: 4, repMin: 15, repMax: 30, bfr: true, group: "BFR, alternating", note: "30-15-15-15" },
    { slug: "farmer_carry", sets: 4, repMin: 40, repMax: 40, note: "40 yd" },
    { slug: "pallof_press", sets: 3, repMin: 10, repMax: 10, note: "per side" },
  ],
};

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const pool = new Pool({ connectionString: url });
  const db = drizzle(pool, { schema });

  // Lifts (two passes so swap references resolve)
  for (const l of LIFTS) {
    await db
      .insert(schema.lifts)
      .values({
        slug: l.slug,
        name: l.name,
        category: l.category,
        pattern: l.pattern ?? null,
        isSwap: l.isSwap ?? false,
        tmCeiling: l.tmCeiling ?? null,
        unit: l.unit ?? "lb",
        notes: l.notes ?? null,
      })
      .onConflictDoUpdate({
        target: schema.lifts.slug,
        set: {
          name: l.name,
          category: l.category,
          pattern: l.pattern ?? null,
          isSwap: l.isSwap ?? false,
          tmCeiling: l.tmCeiling ?? null,
          unit: l.unit ?? "lb",
          notes: l.notes ?? null,
        },
      });
  }
  const liftRows = await db.select().from(schema.lifts);
  const idOf = Object.fromEntries(liftRows.map((r) => [r.slug, r.id]));
  for (const l of LIFTS.filter((l) => l.swap)) {
    await db.update(schema.lifts).set({ swapLiftId: idOf[l.swap!] }).where(sql`${schema.lifts.slug} = ${l.slug}`);
  }

  // Percentages
  for (const p of PERCENTAGES) {
    await db
      .insert(schema.percentages)
      .values(p)
      .onConflictDoUpdate({
        target: [schema.percentages.scheme, schema.percentages.week, schema.percentages.setNumber],
        set: { pct: p.pct, reps: p.reps, repsMax: p.repsMax, repOut: p.repOut },
      });
  }

  // Calendar
  const cal = fullCalendar();
  for (let i = 0; i < cal.length; i += 100) {
    const chunk = cal.slice(i, i + 100);
    await db
      .insert(schema.calendar)
      .values(chunk)
      .onConflictDoUpdate({
        target: schema.calendar.date,
        set: {
          quarter: sql`excluded.quarter`,
          week: sql`excluded.week`,
          weekOfYear: sql`excluded.week_of_year`,
          block: sql`excluded.block`,
          blockLabel: sql`excluded.block_label`,
          blockWeek: sql`excluded.block_week`,
          session: sql`excluded.session`,
          evening: sql`excluded.evening`,
          inbodyDue: sql`excluded.inbody_due`,
          calipersDue: sql`excluded.calipers_due`,
        },
      });
  }

  // Session templates: replace wholesale (they hold no logged data)
  await db.delete(schema.sessionItems);
  for (const [session, items] of Object.entries(SESSION_ITEMS)) {
    await db.insert(schema.sessionItems).values(
      items.map((it, i) => ({
        session: session as "home_a" | "home_b" | "home_c",
        position: i + 1,
        liftId: idOf[it.slug],
        sets: it.sets,
        repMin: it.repMin,
        repMax: it.repMax,
        bfr: it.bfr ?? false,
        group: it.group ?? null,
        note: it.note ?? null,
      })),
    );
  }

  console.log(`Seeded ${LIFTS.length} lifts, ${PERCENTAGES.length} percentage rows, ${cal.length} calendar days.`);
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
