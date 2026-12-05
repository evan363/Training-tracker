CREATE TYPE "public"."block_type" AS ENUM('test', 'leader', 'anchor', 'deload');--> statement-breakpoint
CREATE TYPE "public"."evening_type" AS ENUM('walk', 'walk_run');--> statement-breakpoint
CREATE TYPE "public"."lift_category" AS ENUM('main', 'assistance', 'arms');--> statement-breakpoint
CREATE TYPE "public"."pct_scheme" AS ENUM('leader', 'anchor', 'deload');--> statement-breakpoint
CREATE TYPE "public"."session_type" AS ENUM('home_a', 'home_b', 'home_c', 'crossfit', 'off');--> statement-breakpoint
CREATE TYPE "public"."set_kind" AS ENUM('test', 'main', 'fsl', 'assist');--> statement-breakpoint
CREATE TABLE "block_reviews" (
	"id" serial PRIMARY KEY NOT NULL,
	"quarter" smallint NOT NULL,
	"block_label" text NOT NULL,
	"reviewed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"summary" jsonb,
	CONSTRAINT "block_reviews_quarter_block_label_unique" UNIQUE("quarter","block_label")
);
--> statement-breakpoint
CREATE TABLE "body_weight" (
	"date" date PRIMARY KEY NOT NULL,
	"lb" double precision NOT NULL
);
--> statement-breakpoint
CREATE TABLE "calendar" (
	"date" date PRIMARY KEY NOT NULL,
	"quarter" smallint NOT NULL,
	"week" smallint NOT NULL,
	"week_of_year" smallint NOT NULL,
	"block" "block_type" NOT NULL,
	"block_label" text NOT NULL,
	"block_week" smallint,
	"session" "session_type" NOT NULL,
	"evening" "evening_type" NOT NULL,
	"inbody_due" boolean DEFAULT false NOT NULL,
	"calipers_due" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evening_log" (
	"date" date PRIMARY KEY NOT NULL,
	"kind" "evening_type" NOT NULL,
	"done" boolean NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inbody_scans" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"weight_lb" double precision,
	"smm_lb" double precision,
	"bf_mass_lb" double precision,
	"pbf" double precision,
	"ecw_tbw" double precision,
	"visceral_fat" double precision,
	"bmr" double precision,
	"lean_right_arm" double precision,
	"lean_left_arm" double precision,
	"lean_trunk" double precision,
	"lean_right_leg" double precision,
	"lean_left_leg" double precision,
	"notes" text,
	CONSTRAINT "inbody_scans_date_unique" UNIQUE("date")
);
--> statement-breakpoint
CREATE TABLE "lifts" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"category" "lift_category" NOT NULL,
	"pattern" text,
	"swap_lift_id" integer,
	"is_swap" boolean DEFAULT false NOT NULL,
	"tm_ceiling" double precision,
	"unit" text DEFAULT 'lb' NOT NULL,
	"notes" text,
	CONSTRAINT "lifts_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "percentages" (
	"id" serial PRIMARY KEY NOT NULL,
	"scheme" "pct_scheme" NOT NULL,
	"week" smallint NOT NULL,
	"set_number" smallint NOT NULL,
	"pct" double precision NOT NULL,
	"reps" smallint NOT NULL,
	"reps_max" smallint,
	"rep_out" boolean DEFAULT false NOT NULL,
	CONSTRAINT "percentages_scheme_week_set_number_unique" UNIQUE("scheme","week","set_number")
);
--> statement-breakpoint
CREATE TABLE "session_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"session" "session_type" NOT NULL,
	"position" smallint NOT NULL,
	"lift_id" integer NOT NULL,
	"sets" smallint NOT NULL,
	"rep_min" smallint NOT NULL,
	"rep_max" smallint NOT NULL,
	"bfr" boolean DEFAULT false NOT NULL,
	"group" text,
	"note" text,
	CONSTRAINT "session_items_session_position_unique" UNIQUE("session","position")
);
--> statement-breakpoint
CREATE TABLE "sets" (
	"id" serial PRIMARY KEY NOT NULL,
	"workout_id" integer NOT NULL,
	"lift_id" integer NOT NULL,
	"set_number" smallint NOT NULL,
	"kind" "set_kind" NOT NULL,
	"prescribed_weight" double precision,
	"prescribed_reps" smallint,
	"actual_weight" double precision,
	"actual_reps" smallint,
	"rep_out" boolean DEFAULT false NOT NULL,
	"bfr" boolean DEFAULT false NOT NULL,
	"rir" smallint,
	"slow" boolean DEFAULT false NOT NULL,
	"logged_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sets_workout_id_lift_id_set_number_unique" UNIQUE("workout_id","lift_id","set_number")
);
--> statement-breakpoint
CREATE TABLE "skinfolds" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"chest" double precision NOT NULL,
	"abdomen" double precision NOT NULL,
	"thigh" double precision NOT NULL,
	"age" smallint NOT NULL,
	"bf_pct" double precision NOT NULL,
	CONSTRAINT "skinfolds_date_unique" UNIQUE("date")
);
--> statement-breakpoint
CREATE TABLE "tape" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"waist" double precision,
	"arm_left_flexed" double precision,
	"arm_right_flexed" double precision,
	"chest" double precision,
	"thigh" double precision,
	CONSTRAINT "tape_date_unique" UNIQUE("date")
);
--> statement-breakpoint
CREATE TABLE "training_maxes" (
	"id" serial PRIMARY KEY NOT NULL,
	"lift_id" integer NOT NULL,
	"effective_date" date NOT NULL,
	"tm_lb" double precision NOT NULL,
	"source_e1rm" double precision,
	"source" text DEFAULT 'manual' NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workouts" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"session" "session_type" NOT NULL,
	"rpe" double precision,
	"joint_flags" text[] DEFAULT '{}' NOT NULL,
	"notes" text,
	"wod" text,
	"score" text,
	"rx" boolean,
	"all_out" boolean,
	"ruck" boolean,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workouts_date_session_unique" UNIQUE("date","session")
);
--> statement-breakpoint
ALTER TABLE "session_items" ADD CONSTRAINT "session_items_lift_id_lifts_id_fk" FOREIGN KEY ("lift_id") REFERENCES "public"."lifts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sets" ADD CONSTRAINT "sets_workout_id_workouts_id_fk" FOREIGN KEY ("workout_id") REFERENCES "public"."workouts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sets" ADD CONSTRAINT "sets_lift_id_lifts_id_fk" FOREIGN KEY ("lift_id") REFERENCES "public"."lifts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_maxes" ADD CONSTRAINT "training_maxes_lift_id_lifts_id_fk" FOREIGN KEY ("lift_id") REFERENCES "public"."lifts"("id") ON DELETE no action ON UPDATE no action;