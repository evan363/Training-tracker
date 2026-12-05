import Link from "next/link";
import { Suspense } from "react";
import { getFoodDay, getFoodPickers, getTdee, today } from "@/lib/data";
import { addDays, formatDateLong } from "@/lib/program";
import { CompleteToggle, DeleteFood, DeleteSavedMeal, FoodEntry, TargetsForm } from "@/components/FoodEntry";
import { MacroBars } from "@/components/MacroBars";

export default function Page(props: PageProps<"/food">) {
  return (
    <Suspense fallback={<div className="pt-10 text-center text-muted">Loading…</div>}>
      <FoodView searchParams={props.searchParams} />
    </Suspense>
  );
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

async function FoodView({ searchParams }: { searchParams: PageProps<"/food">["searchParams"] }) {
  const sp = await searchParams;
  const now = await today();
  const date = typeof sp.d === "string" && ISO.test(sp.d) ? sp.d : now;
  const [day, pickers, tdee] = await Promise.all([getFoodDay(date), getFoodPickers(), getTdee(date)]);

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <Link href={`/food?d=${addDays(date, -1)}`} className="btn !px-3" aria-label="Previous day">‹</Link>
        <div className="text-center">
          <div className="text-lg font-semibold">Food · {formatDateLong(date)}</div>
          {date !== now && <Link href="/food" className="text-xs text-accent">Back to today</Link>}
        </div>
        <Link href={`/food?d=${addDays(date, 1)}`} className="btn !px-3" aria-label="Next day">›</Link>
      </header>

      <section className="card space-y-3">
        <MacroBars kcal={day.totals.kcal} protein={day.totals.protein} targets={day.targets} />
        <div className="text-xs text-muted">Carbs {day.totals.carbs} g · Fat {day.totals.fat} g</div>
      </section>

      <FoodEntry
        key={date}
        date={date}
        saved={pickers.saved.map((m) => ({ id: m.id, name: m.name, items: m.items, kcal: m.kcal, protein: m.protein }))}
        recent={pickers.recent}
      />

      {day.entries.length > 0 && (
        <section className="card">
          <div className="label mb-2">Logged</div>
          <ul className="divide-y divide-border text-sm">
            {day.entries.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <div className="truncate">{e.name} <span className="text-muted">{e.quantity}</span></div>
                  <div className="text-xs text-muted">
                    {Math.round(e.kcal)} kcal · {Math.round(e.protein)} P · {Math.round(e.carbs)} C · {Math.round(e.fat)} F
                  </div>
                </div>
                <DeleteFood id={e.id} />
              </li>
            ))}
          </ul>
          <div className="mt-3 border-t border-border pt-3">
            <CompleteToggle key={date} date={date} complete={day.complete} />
          </div>
        </section>
      )}

      <section className="card space-y-3">
        <div className="label">Estimated TDEE</div>
        {tdee.ok ? (
          <>
            <div className="text-2xl font-semibold">{tdee.tdee} kcal/day</div>
            <p className="text-xs text-muted">
              {tdee.days} complete days averaging {tdee.avgIntake} kcal, trend weight {tdee.lbPerWeek > 0 ? "+" : ""}
              {tdee.lbPerWeek} lb/week. Ignores wearable calorie burn on purpose.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted">{tdee.reason}</p>
        )}
        <TargetsForm kcal={day.targets.kcal} protein={day.targets.protein} />
      </section>

      {pickers.saved.length > 0 && (
        <details className="card text-sm">
          <summary className="cursor-pointer">Manage saved meals</summary>
          <ul className="mt-2 divide-y divide-border">
            {pickers.saved.map((m) => (
              <li key={m.id} className="flex justify-between py-2">
                <span>{m.name} <span className="text-muted">{Math.round(m.kcal)} kcal · {Math.round(m.protein)} P</span></span>
                <DeleteSavedMeal id={m.id} name={m.name} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
