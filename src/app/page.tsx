import Link from "next/link";
import { Suspense } from "react";
import { getFoodDay, getToday, today, type AccessoryPlan, type MainLiftPlan, type TodayData } from "@/lib/data";
import {
  PROGRAM_START,
  QUARTERS,
  SESSION_LABEL,
  JOINT_LABEL,
  addDays,
  daysBetween,
  formatDateLong,
  walkRunPrescription,
  type Joint,
} from "@/lib/program";
import { SetRow } from "@/components/SetRow";
import { JointFlags, RpeAndNotes } from "@/components/WorkoutMeta";
import { CrossFitForm } from "@/components/CrossFitCard";
import { EveningToggle, WeightInput } from "@/components/QuickLog";
import { SetTmFromTest } from "@/components/SetTmFromTest";
import { MacroBars } from "@/components/MacroBars";

export default function Page(props: PageProps<"/">) {
  return (
    <Suspense fallback={<div className="pt-10 text-center text-muted">Loading…</div>}>
      <TodayView searchParams={props.searchParams} />
    </Suspense>
  );
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

async function TodayView({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const sp = await searchParams;
  const now = await today();
  const date = typeof sp.d === "string" && ISO.test(sp.d) ? sp.d : now;
  const [data, food] = await Promise.all([getToday(date), getFoodDay(date)]);

  return (
    <div className="space-y-4">
      <Header data={data} isToday={date === now} />
      {!data.day && <OffPlan date={date} />}
      <QuickLogCard data={data} />
      <Link href={date === now ? "/food" : `/food?d=${date}`} className="card block">
        <div className="flex items-baseline justify-between mb-2">
          <div className="label">Food</div>
          <span className="text-xs text-accent">Log food ›</span>
        </div>
        <MacroBars kcal={food.totals.kcal} protein={food.totals.protein} targets={food.targets} />
      </Link>
      {data.day && <MeasurementsDue data={data} />}
      {data.day && <SessionBody data={data} />}
      {data.day && <DailyCard data={data} />}
    </div>
  );
}

function Header({ data, isToday }: { data: TodayData; isToday: boolean }) {
  const d = data.day;
  const q = d ? QUARTERS[d.quarter - 1] : null;
  return (
    <header>
      <div className="flex items-center justify-between">
        <Link href={`/?d=${addDays(data.date, -1)}`} className="btn !px-3" aria-label="Previous day">
          ‹
        </Link>
        <div className="text-center">
          <div className="text-lg font-semibold">{formatDateLong(data.date)}</div>
          {!isToday && (
            <Link href="/" className="text-xs text-accent">
              Back to today
            </Link>
          )}
        </div>
        <Link href={`/?d=${addDays(data.date, 1)}`} className="btn !px-3" aria-label="Next day">
          ›
        </Link>
      </div>
      {d && q && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm">
          <span className="chip">Q{d.quarter} · {q.emphasis}</span>
          <span className="chip">Week {d.week}</span>
          <span className="chip chip-on">{d.blockLabel}{d.blockWeek ? ` wk ${d.blockWeek}` : ""}</span>
        </div>
      )}
    </header>
  );
}

function OffPlan({ date }: { date: string }) {
  const until = daysBetween(date, PROGRAM_START);
  if (until > 0) {
    return (
      <div className="card text-center space-y-2">
        <div className="text-3xl font-bold">{until} days</div>
        <div className="text-muted text-sm">until week 1 starts Monday, January 4</div>
        <p className="text-sm">Get the bloodwork panel done before then: vitamin D, ferritin, B12, lipids, copper, total and free testosterone.</p>
        <Link href={`/?d=${PROGRAM_START}`} className="btn mt-2">
          Preview day one
        </Link>
      </div>
    );
  }
  return <div className="card text-center text-muted">Outside the 2027 calendar.</div>;
}

function QuickLogCard({ data }: { data: TodayData }) {
  const ev = data.day?.evening;
  return (
    <section className="card space-y-3">
      <div>
        <div className="label mb-2">Body weight (after the bathroom, before food or water)</div>
        <WeightInput key={data.date} date={data.date} initial={data.weight} />
      </div>
      {data.day && (
        <div className="border-t border-border pt-3">
          <EveningToggle
            key={data.date}
            date={data.date}
            initial={data.eveningDone}
            label={ev === "walk_run" ? "Evening walk/run" : "Evening walk, 20 min"}
          />
          {ev === "walk_run" && <p className="mt-1.5 text-xs text-muted">{walkRunPrescription(data.day)}</p>}
        </div>
      )}
    </section>
  );
}

function MeasurementsDue({ data }: { data: TodayData }) {
  const d = data.day!;
  const items: string[] = [];
  if (d.inbodyDue) items.push("InBody scan (fasted, before training and the walk, same clothes)", "Photos: front, side, back");
  if (d.calipersDue) items.push("Calipers: chest, abdomen, thigh", "Tape: waist, flexed arms, chest, thigh");
  if (d.block === "test" && d.quarter === 1 && d.session === "home_a")
    items.push("Work up to a 3-5 rep max at RPE 8-9 on the main lifts this week");
  if (d.week === 13 && d.session === "home_a") items.push("Quarterly review at the end of this week");
  if (!items.length) return null;
  return (
    <section className="card border-accent/40">
      <div className="label text-accent">Measure today</div>
      <ul className="mt-2 space-y-1 text-sm">
        {items.map((i) => (
          <li key={i}>• {i}</li>
        ))}
      </ul>
      {(d.inbodyDue || d.calipersDue) && (
        <Link href="/scans" className="btn mt-3 w-full">
          Log measurements
        </Link>
      )}
    </section>
  );
}

const WARMUPS: Record<string, string> = {
  home_a: "Easy row, terminal knee extensions 2x15, band pull-aparts 2x15",
  home_b: "Easy row, terminal knee extensions 2x15, band pull-aparts 2x15, 10 bodyweight squats",
};

function SessionBody({ data }: { data: TodayData }) {
  const d = data.day!;
  const w = data.workout;
  const session = d.session;

  return (
    <section className="space-y-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-xl font-semibold">{SESSION_LABEL[session]}</h2>
        <span className="text-sm text-muted">5:30am · 45 min</span>
      </div>

      {data.jointStreak && (
        <div className="card border-warn/50 text-sm text-warn">
          {JOINT_LABEL[data.jointStreak.joint]} flagged three home sessions running. Use the swap lift for the rest of
          this block.
        </div>
      )}

      {WARMUPS[session] && (
        <div className="text-sm text-muted">
          <span className="text-fg">Warm-up, 5 min:</span> {WARMUPS[session]}
        </div>
      )}
      {session === "home_a" && (
        <p className="text-xs text-muted">Alternate deadlift and press sets, about 90 seconds between.</p>
      )}
      {session === "home_b" && (
        <p className="text-xs text-muted">Set up both rigs. Alternate squat and bench sets, about 90 seconds between.</p>
      )}

      {data.main.map((m) => (
        <MainLiftCard key={m.lift.id} plan={m} data={data} />
      ))}

      {session === "crossfit" && <CrossFitSection data={data} />}

      {groupAccessories(data.accessories).map(([group, items]) => (
        <div key={group} className="card space-y-3">
          {group && <div className="label">{group}</div>}
          {items.map((a) => (
            <AccessoryBlock key={a.lift.id} plan={a} data={data} />
          ))}
        </div>
      ))}

      {session === "off" && (
        <div className="card text-sm">Off. Take the long walk: 60-75 minutes, weighted vest optional.</div>
      )}

      {session !== "off" && (
        <div className="card space-y-4">
          <JointFlags
            key={`${data.date}-flags`}
            date={data.date}
            session={session}
            initial={(w?.jointFlags ?? []) as Joint[]}
            showRule={session === "home_a" || session === "home_b"}
          />
          <RpeAndNotes key={`${data.date}-rpe`} date={data.date} session={session} rpe={w?.rpe ?? null} notes={w?.notes ?? null} />
        </div>
      )}
    </section>
  );
}

function MainLiftCard({ plan, data }: { plan: MainLiftPlan; data: TodayData }) {
  const d = data.day!;
  const loggedBy = new Map(plan.logged.map((s) => [s.setNumber, s]));
  const testSet = plan.prescribed[0]?.kind === "test" ? loggedBy.get(1) : undefined;
  const jointFlagged = (data.workout?.jointFlags.length ?? 0) > 0;

  return (
    <div className="card space-y-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-lg font-semibold">{plan.lift.name}</h3>
        <span className="text-sm text-muted">{plan.tm ? `TM ${plan.tm}` : "No TM yet"}</span>
      </div>
      {plan.lift.notes && <p className="text-xs text-muted">{plan.lift.notes}</p>}

      {plan.prescribed.length === 0 && (
        <p className="text-sm text-warn">
          No training max set. Log a test set on a test day, or set one under More → Training maxes.
        </p>
      )}

      {plan.prescribed[0]?.kind === "test" && (
        <p className="text-sm">
          Work up to a 3-5 rep max at RPE 8-9. Log the top set.
          {plan.ceiling ? <span className="text-muted"> Ceiling: {plan.ceiling} lb TM.</span> : null}
        </p>
      )}

      {plan.prescribed.map((s) => {
        const l = loggedBy.get(s.setNumber);
        const label = s.kind === "test" ? "Top set" : s.kind === "fsl" ? "FSL" : `${s.pct}%`;
        const repsHint =
          s.kind === "test" ? "3-5" : s.repsMax ? `${s.reps}-${s.repsMax}` : s.repOut ? `${s.reps}+` : String(s.reps);
        return (
          <SetRow
            key={`${data.date}-${plan.lift.id}-${s.setNumber}-${jointFlagged}`}
            date={data.date}
            session={d.session}
            liftId={plan.lift.id}
            setNumber={s.setNumber}
            kind={s.kind}
            label={label}
            prescribedWeight={s.weight}
            prescribedReps={s.kind === "test" ? null : s.reps}
            repsHint={repsHint}
            repOut={s.repOut}
            allowSlow={d.block === "deload" && s.pct === 100}
            logged={l ? { actualWeight: l.actualWeight, actualReps: l.actualReps, slow: l.slow } : null}
          />
        );
      })}

      {testSet?.actualWeight && testSet.actualReps ? (
        <SetTmFromTest
          liftId={plan.lift.id}
          date={data.date}
          weight={testSet.actualWeight}
          reps={testSet.actualReps}
          ceiling={plan.ceiling}
          currentTm={plan.tm}
        />
      ) : null}

      {plan.swapLift && <p className="text-xs text-muted">Swap if something&apos;s off: {plan.swapLift.name}</p>}
    </div>
  );
}

function groupAccessories(items: AccessoryPlan[]): [string, AccessoryPlan[]][] {
  const out: [string, AccessoryPlan[]][] = [];
  for (const a of items) {
    const g = a.group ?? "";
    const last = out[out.length - 1];
    if (last && last[0] === g) last[1].push(a);
    else out.push([g, [a]]);
  }
  return out;
}

function AccessoryBlock({ plan, data }: { plan: AccessoryPlan; data: TodayData }) {
  const loggedBy = new Map(plan.logged.map((s) => [s.setNumber, s]));
  const bfrReps = [30, 15, 15, 15];
  const range = plan.repMin === plan.repMax ? `${plan.repMin}` : `${plan.repMin}-${plan.repMax}`;
  const session = data.day!.session;
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <div className="font-medium">{plan.lift.name}</div>
        <div className="text-sm text-muted">{plan.bfr ? "30-15-15-15" : `${plan.sets} x ${range}`}</div>
      </div>
      {plan.note && !plan.bfr && <p className="text-xs text-muted">{plan.note}</p>}
      {plan.last && (
        <p className="text-xs text-muted">
          Last ({plan.last.date.slice(5)}):{" "}
          {plan.last.sets.map((s) => `${s.weight ?? "BW"}x${s.reps ?? "?"}`).join(", ")}
        </p>
      )}
      {plan.suggestion && <p className="text-xs text-good">{plan.suggestion}</p>}
      {Array.from({ length: plan.sets }, (_, i) => {
        const n = i + 1;
        const l = loggedBy.get(n);
        const target = plan.bfr ? (bfrReps[i] ?? 15) : plan.repMax;
        return (
          <SetRow
            key={`${data.date}-${plan.lift.id}-${n}`}
            date={data.date}
            session={session}
            liftId={plan.lift.id}
            setNumber={n}
            kind="assist"
            label={`Set ${n}`}
            prescribedWeight={null}
            prescribedReps={target}
            repsHint={String(target)}
            bfr={plan.bfr}
            defaultWeight={plan.defaultWeight}
            logged={l ? { actualWeight: l.actualWeight, actualReps: l.actualReps, slow: l.slow } : null}
          />
        );
      })}
    </div>
  );
}

function CrossFitSection({ data }: { data: TodayData }) {
  const d = data.day!;
  const dow = new Date(data.date + "T00:00:00Z").getUTCDay();
  const w = data.workout;
  const collision =
    dow === 2
      ? "Yesterday was deadlift day. If the strength piece is a hinge, keep it at RPE 7 and treat it as technique."
      : dow === 4
        ? "Yesterday was squat day. If the strength piece is a squat, keep it at RPE 7 and treat it as technique."
        : null;
  return (
    <>
      <div className="card text-sm space-y-2">
        {collision && <p>{collision}</p>}
        <p>Never chase a class 1RM on a lift you train at home.</p>
        <details className="text-muted">
          <summary className="cursor-pointer text-fg">Movement rules</summary>
          <ul className="mt-2 space-y-1.5">
            <li><b className="text-fg">SI joints:</b> skip full snatches and cleans from the floor at volume and high-rep barbell cycling. Do hang or power variations, moderate load, low reps.</li>
            <li><b className="text-fg">Fusion:</b> skip GHD sit-ups, big sets of toes-to-bar, heavy loaded twisting. Do hanging knee raises, weighted planks, Pallof press.</li>
            <li>Class mostly on the avoid list? Go anyway: warm-up, then 20 minutes of row/bike/sled on your own.</li>
          </ul>
        </details>
      </div>
      <div className="card">
        <CrossFitForm
          key={data.date}
          date={data.date}
          wod={w?.wod ?? null}
          score={w?.score ?? null}
          rx={w?.rx ?? null}
          allOut={w?.allOut ?? null}
          ruck={w?.ruck ?? null}
          isSaturday={dow === 6}
          allOutElsewhere={data.allOutThisWeek && data.allOutThisWeek !== data.date ? formatDateLong(data.allOutThisWeek) : null}
        />
      </div>
      {d.quarter === 2 && dow === 6 && <p className="text-sm text-muted">Q2: 10-minute BFR finisher after class, below.</p>}
    </>
  );
}

function DailyCard({ data }: { data: TodayData }) {
  const off = data.day!.session === "off";
  return (
    <section className="card text-sm space-y-1.5">
      <div className="label mb-1">Every day</div>
      <p>Morning walk, {off ? "60-75" : "45"} min. Brisk, still conversational.</p>
      <p className="text-muted">Then 10 min mobility: 90/90 hip switches, couch stretch, thoracic open books, 30 sec dead hang.</p>
    </section>
  );
}
