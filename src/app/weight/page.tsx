import { Suspense } from "react";
import { getBodyWeights, today } from "@/lib/data";
import { formatDateShort, sevenDayAverage } from "@/lib/program";
import { WeightInput } from "@/components/QuickLog";
import { LineChart } from "@/components/LineChart";
import { SERIES_1, SERIES_RAW } from "@/lib/colors";

export default function Page() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Body weight</h1>
      <Suspense fallback={<div className="text-muted">Loading…</div>}>
        <WeightView />
      </Suspense>
    </div>
  );
}

async function WeightView() {
  const date = await today();
  const rows = await getBodyWeights(365);
  const withAvg = sevenDayAverage(rows.map((r) => ({ date: r.date, lb: r.lb })));
  const todayRow = rows.find((r) => r.date === date);
  const latest = withAvg[withAvg.length - 1];
  const weekAgo = withAvg.findLast((r) => r.date <= shift(latest?.date, -7));
  const change = latest && weekAgo ? Math.round((latest.avg - weekAgo.avg) * 10) / 10 : null;
  const pctChange = change != null && weekAgo ? (change / weekAgo.avg) * 100 : null;

  return (
    <>
      <section className="card space-y-2">
        <div className="label">Today</div>
        <WeightInput date={date} initial={todayRow?.lb ?? null} />
      </section>

      {latest && (
        <section className="card grid grid-cols-2 gap-3">
          <div>
            <div className="label">7-day average</div>
            <div className="text-2xl font-semibold">{latest.avg} lb</div>
          </div>
          <div>
            <div className="label">vs a week ago</div>
            <div className="text-2xl font-semibold">
              {change == null ? "–" : `${change > 0 ? "+" : ""}${change} lb`}
            </div>
            {pctChange != null && pctChange < -1 && (
              <div className="text-xs text-warn">Losing over 1% a week. Plan says add 200 kcal.</div>
            )}
          </div>
        </section>
      )}

      <section className="card">
        <div className="label mb-2">Last 90 days</div>
        <LineChart
          unit=""
          series={[
            { label: "Daily", color: SERIES_RAW, dots: true, points: withAvg.slice(-90).map((r) => ({ x: r.date, y: r.lb })) },
            { label: "7-day average", color: SERIES_1, points: withAvg.slice(-90).map((r) => ({ x: r.date, y: r.avg })) },
          ]}
        />
      </section>

      <section className="card">
        <div className="label mb-2">Log</div>
        <ul className="divide-y divide-border text-sm">
          {withAvg
            .slice()
            .reverse()
            .slice(0, 30)
            .map((r) => (
              <li key={r.date} className="flex justify-between py-2">
                <span className="text-muted">{formatDateShort(r.date)}</span>
                <span>{r.lb}</span>
                <span className="text-muted w-20 text-right">avg {r.avg}</span>
              </li>
            ))}
        </ul>
        {!withAvg.length && <p className="text-sm text-muted">Nothing logged yet.</p>}
      </section>
    </>
  );
}

function shift(date: string | undefined, days: number) {
  if (!date) return "";
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
