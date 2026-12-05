import {
  boolean,
  date,
  doublePrecision,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

export const liftCategory = pgEnum("lift_category", ["main", "assistance", "arms"]);
export const blockType = pgEnum("block_type", ["test", "leader", "anchor", "deload"]);
export const sessionType = pgEnum("session_type", ["home_a", "home_b", "home_c", "crossfit", "off"]);
export const eveningType = pgEnum("evening_type", ["walk", "walk_run"]);
export const setKind = pgEnum("set_kind", ["test", "main", "fsl", "assist"]);
export const pctScheme = pgEnum("pct_scheme", ["leader", "anchor", "deload"]);

export const lifts = pgTable("lifts", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  category: liftCategory("category").notNull(),
  // lower (deadlift/squat: +10 lb per block) or upper (press/bench: +5 lb). Null for non-main lifts.
  pattern: text("pattern").$type<"lower" | "upper">(),
  swapLiftId: integer("swap_lift_id"),
  isSwap: boolean("is_swap").notNull().default(false),
  tmCeiling: doublePrecision("tm_ceiling"),
  unit: text("unit").notNull().default("lb"), // lb, or yd for carries
  notes: text("notes"),
});

export const percentages = pgTable(
  "percentages",
  {
    id: serial("id").primaryKey(),
    scheme: pctScheme("scheme").notNull(),
    week: smallint("week").notNull(),
    setNumber: smallint("set_number").notNull(),
    pct: doublePrecision("pct").notNull(),
    reps: smallint("reps").notNull(),
    repsMax: smallint("reps_max"),
    repOut: boolean("rep_out").notNull().default(false),
  },
  (t) => [unique().on(t.scheme, t.week, t.setNumber)],
);

export const calendar = pgTable("calendar", {
  date: date("date").primaryKey(),
  quarter: smallint("quarter").notNull(),
  week: smallint("week").notNull(),
  weekOfYear: smallint("week_of_year").notNull(),
  block: blockType("block").notNull(),
  blockLabel: text("block_label").notNull(),
  blockWeek: smallint("block_week"),
  session: sessionType("session").notNull(),
  evening: eveningType("evening").notNull(),
  inbodyDue: boolean("inbody_due").notNull().default(false),
  calipersDue: boolean("calipers_due").notNull().default(false),
});

// What each home session contains, in order. Main lifts get 5/3/1 math; everything else is sets x rep range.
export const sessionItems = pgTable(
  "session_items",
  {
    id: serial("id").primaryKey(),
    session: sessionType("session").notNull(),
    position: smallint("position").notNull(),
    liftId: integer("lift_id")
      .notNull()
      .references(() => lifts.id),
    sets: smallint("sets").notNull(),
    repMin: smallint("rep_min").notNull(),
    repMax: smallint("rep_max").notNull(),
    bfr: boolean("bfr").notNull().default(false),
    group: text("group"), // e.g. "Arms A", "superset"
    note: text("note"),
  },
  (t) => [unique().on(t.session, t.position)],
);

export const trainingMaxes = pgTable("training_maxes", {
  id: serial("id").primaryKey(),
  liftId: integer("lift_id")
    .notNull()
    .references(() => lifts.id),
  effectiveDate: date("effective_date").notNull(),
  tmLb: doublePrecision("tm_lb").notNull(),
  sourceE1rm: doublePrecision("source_e1rm"),
  source: text("source").notNull().default("manual"), // test, review, manual
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const workouts = pgTable(
  "workouts",
  {
    id: serial("id").primaryKey(),
    date: date("date").notNull(),
    session: sessionType("session").notNull(),
    rpe: doublePrecision("rpe"),
    jointFlags: text("joint_flags").array().notNull().default([]),
    notes: text("notes"),
    // CrossFit
    wod: text("wod"),
    score: text("score"),
    rx: boolean("rx"),
    allOut: boolean("all_out"),
    ruck: boolean("ruck"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique().on(t.date, t.session)],
);

export const sets = pgTable(
  "sets",
  {
    id: serial("id").primaryKey(),
    workoutId: integer("workout_id")
      .notNull()
      .references(() => workouts.id, { onDelete: "cascade" }),
    liftId: integer("lift_id")
      .notNull()
      .references(() => lifts.id),
    setNumber: smallint("set_number").notNull(),
    kind: setKind("kind").notNull(),
    prescribedWeight: doublePrecision("prescribed_weight"),
    prescribedReps: smallint("prescribed_reps"),
    actualWeight: doublePrecision("actual_weight"),
    actualReps: smallint("actual_reps"),
    repOut: boolean("rep_out").notNull().default(false),
    bfr: boolean("bfr").notNull().default(false),
    rir: smallint("rir"),
    slow: boolean("slow").notNull().default(false),
    loggedAt: timestamp("logged_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique().on(t.workoutId, t.liftId, t.setNumber)],
);

export const bodyWeight = pgTable("body_weight", {
  date: date("date").primaryKey(),
  lb: doublePrecision("lb").notNull(),
});

export const eveningLog = pgTable("evening_log", {
  date: date("date").primaryKey(),
  kind: eveningType("kind").notNull(),
  done: boolean("done").notNull(),
});

export const inbodyScans = pgTable("inbody_scans", {
  id: serial("id").primaryKey(),
  date: date("date").notNull().unique(),
  weightLb: doublePrecision("weight_lb"),
  smmLb: doublePrecision("smm_lb"),
  bfMassLb: doublePrecision("bf_mass_lb"),
  pbf: doublePrecision("pbf"),
  ecwTbw: doublePrecision("ecw_tbw"),
  visceralFat: doublePrecision("visceral_fat"),
  bmr: doublePrecision("bmr"),
  leanRightArm: doublePrecision("lean_right_arm"),
  leanLeftArm: doublePrecision("lean_left_arm"),
  leanTrunk: doublePrecision("lean_trunk"),
  leanRightLeg: doublePrecision("lean_right_leg"),
  leanLeftLeg: doublePrecision("lean_left_leg"),
  notes: text("notes"),
});

export const skinfolds = pgTable("skinfolds", {
  id: serial("id").primaryKey(),
  date: date("date").notNull().unique(),
  chest: doublePrecision("chest").notNull(),
  abdomen: doublePrecision("abdomen").notNull(),
  thigh: doublePrecision("thigh").notNull(),
  age: smallint("age").notNull(),
  bfPct: doublePrecision("bf_pct").notNull(),
});

export const tape = pgTable("tape", {
  id: serial("id").primaryKey(),
  date: date("date").notNull().unique(),
  waist: doublePrecision("waist"),
  armLeftFlexed: doublePrecision("arm_left_flexed"),
  armRightFlexed: doublePrecision("arm_right_flexed"),
  chest: doublePrecision("chest"),
  thigh: doublePrecision("thigh"),
});

export const blockReviews = pgTable(
  "block_reviews",
  {
    id: serial("id").primaryKey(),
    quarter: smallint("quarter").notNull(),
    blockLabel: text("block_label").notNull(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }).notNull().defaultNow(),
    summary: jsonb("summary"),
  },
  (t) => [unique().on(t.quarter, t.blockLabel)],
);

// ---------- nutrition ----------

/** One food as logged or saved. Values are snapshots: editing a saved meal never changes past logs. */
export interface FoodItem {
  name: string;
  quantity: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export const savedMeals = pgTable("saved_meals", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  items: jsonb("items").$type<FoodItem[]>().notNull(),
  kcal: doublePrecision("kcal").notNull(),
  protein: doublePrecision("protein").notNull(),
  carbs: doublePrecision("carbs").notNull(),
  fat: doublePrecision("fat").notNull(),
  useCount: integer("use_count").notNull().default(0),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const foodLog = pgTable("food_log", {
  id: serial("id").primaryKey(),
  date: date("date").notNull(),
  loggedAt: timestamp("logged_at", { withTimezone: true }).notNull().defaultNow(),
  name: text("name").notNull(),
  quantity: text("quantity").notNull().default(""),
  kcal: doublePrecision("kcal").notNull(),
  protein: doublePrecision("protein").notNull(),
  carbs: doublePrecision("carbs").notNull(),
  fat: doublePrecision("fat").notNull(),
  source: text("source").notNull(), // ai, saved, recent, manual
  rawText: text("raw_text"), // what was typed, for AI-parsed entries
  savedMealId: integer("saved_meal_id"),
});

/** Marks a day's food log as complete. Only complete days feed the TDEE estimate. */
export const nutritionDays = pgTable("nutrition_days", {
  date: date("date").primaryKey(),
  complete: boolean("complete").notNull().default(false),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
});
