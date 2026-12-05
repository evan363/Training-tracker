# 2027 Training Tracker

Private, single-user tracker for the 2027 Training and Health Plan. Next.js 16 (App Router), Drizzle on Neon Postgres, Auth.js with Google sign-in locked to one email, installable as a PWA.

## Screens

- **Today**: date-aware session (quarter, week, block) with 5/3/1 weights calculated from the current training maxes and rounded to 5 lb. Tap to log each set. Joint flags drop main sets to the first-set weight and skip FSL. CrossFit days log WOD, score, Rx/scaled and the one all-out class per week. Body weight and evening walk/run are at the top.
- **Weight**: daily entry, 7-day average, week-over-week change, a warning past 1% a week.
- **Scans**: InBody (every field incl. segmental lean), calipers (JP 3-site, two pinches averaged, body fat calculated live), tape.
- **Trends**: body weight, InBody muscle and body fat, caliper body fat, flexed arms, waist, and training max vs estimated 1RM per lift.
- **More → Block review**: suggests TM bumps (+10 lower, +5 upper) when every main set was crisp, holds on a missed set or a slow deload single, flags the exit rule. Editable before saving; new maxes take effect the next Monday.
- **Food**: type what you ate in plain English, Claude (Opus 5.5) splits it into items with kcal and macros, you check and edit before logging. Values are snapshotted at log time. Saved meals and recents are one tap. Calories and protein vs target, also shown on Today. Mark a day complete and it counts toward the TDEE estimate (28-day window, at least 14 complete days, intake vs 7-day average weight).
- **More → Export**: CSV of every table.

## Deploy

1. Import this repo in Vercel (Add New → Project). Don't deploy yet.
2. In the project, Storage → Create → Neon. Connect it to all environments. This sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.
3. Google Cloud console → APIs & Services → Credentials → Create OAuth client ID (Web application). Authorized redirect URI: `https://<your-vercel-domain>/api/auth/callback/google`. The consent screen can stay in Testing with your address as a test user.
4. Vercel env vars: `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `ALLOWED_EMAIL`, `APP_TZ`, `ANTHROPIC_API_KEY` (for food parsing), optionally `ATHLETE_BIRTHDATE`.
5. Deploy. The build (`vercel-build`) runs migrations and the idempotent seed before `next build`.
6. On the phone, open the site and Add to Home Screen.

## Local

```sh
cp .env.example .env.local   # point DATABASE_URL at a local Postgres, set DEV_AUTH_BYPASS=1
npm install
npm run db:migrate && npm run db:seed
npm run dev
npm test                     # program logic: calendar, 5/3/1 math, TM rules, JP3, block review
```

Schema changes: edit `src/db/schema.ts`, then `npm run db:generate` and commit the SQL in `drizzle/`.

## Where the plan lives in code

- `src/lib/program.ts`: calendar anchored to Mon Jan 4 2027, percentage tables, prescriptions, e1RM, TM rules, JP3, walk/run progression, block review and exit rule. Pure functions, all tested.
- `scripts/seed.ts`: lifts and swaps, TM ceilings (squat 300, hip thrust 280), session templates for Home A/B/C, percentages, the 364-day calendar.

## Calls made where the plan was silent

- **Q2-Q4 week 1** runs Leader week 1 percentages off the carried-forward TM, since the rep-max test only happens in Q1.
- **Anchor reps** follow classic 5/3/1 (5/5/5+, 3/3/3+, 5/3/1+).
- **Q2 arm specialization** adds a set to non-BFR arm work; the 30-15-15-15 BFR protocol stays at four sets. The Saturday BFR finisher shows up under CrossFit in Q2.
- **Food parsing** runs on `claude-opus-5-5` at low effort with structured output and the server-side refusal fallback (`fallbacks: "default"`). A row whose kcal disagree with 4P+4C+9F by more than 20% gets a warning before you log it.
- **Test-week TM** is 85% of the e1RM from the top set, floored to 5 lb, capped at the ceiling. Tap "Set training max" after logging it.
- **Block e1RM** comes from rep-out sets, test sets and the deload 100% single, per the plan.

## Not built yet

- USDA FoodData Central grounding for food parsing.
- Google Health pull (sleep, resting HR, HRV, steps).
- Nightly push to a Google Sheet (needs a service account; CSV export covers it for now).
- Offline logging. The app needs a connection to save a set.
