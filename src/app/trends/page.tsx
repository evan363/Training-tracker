import { Suspense } from "react";
import { getTrends } from "@/lib/data";
import { sevenDayAverage } from "@/lib/program";
import { LineChart, type Series } from "@/components/LineChart";
import { SERIES_1, SERIES_2, SERIES_RAW } from "@/lib/colors";

export default function Page() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Trends</h1>
      <p className="text-xs text-muted">Trust trends, not single readings. Each method is compared only against itself.</p>
      <Suspense fallback={<div className="text-muted">Loading…</div>}>
        <TrendsView />
      </Suspense>
    </div>
  );
}

function pts<T extends { date: string }>(rows: T[], f: (r: T) => number | null) {
  return rows.flatMap((r) => {
    const y = f(r);
    return y == null ? [] : [{ x: r.date, y }];
  });
}

function Chart({ title, sub, series, unit, decimals, yPad }: { title: string; sub?: string; series: Series[]; unit?: string; decimals?: number; yPad?: number }) {
  return (
    <section className="card">
      <div className="flex items-baseline justify-between mb-2">
        <h2 className="font-semibold">{title}</h2>
        {sub && <span className="text-xs text-muted">{sub}</span>}
      </div>
      <LineChart series={series} unit={unit} decimals={decimals} yPad={yPad} />
    </section>
  );
}

async function TrendsView() {
  const t = await getTrends();
  const bw = sevenDayAverage(t.bodyWeight);

  return (
    <>
      <Chart
        title="Body weight"
        sub="lb"
        series={[
          { label: "Daily", color: SERIES_RAW, dots: true, points: bw.map((r) => ({ x: r.date, y: r.lb })) },
          { label: "7-day average", color: SERIES_1, points: bw.map((r) => ({ x: r.date, y: r.avg })) },
        ]}
      />
      <Chart title="InBody skeletal muscle" sub="lb" series={[{ label: "SMM", color: SERIES_1, points: pts(t.inbody, (r) => r.smmLb) }]} />
      <Chart title="InBody body fat" sub="%" series={[{ label: "Body fat %", color: SERIES_1, points: pts(t.inbody, (r) => r.pbf) }]} />
      <Chart title="Caliper body fat" sub="%, JP 3-site" series={[{ label: "Body fat %", color: SERIES_1, points: pts(t.folds, (r) => r.bfPct) }]} />
      <Chart
        title="Flexed arm"
        sub="in"
        decimals={2}
        yPad={0.25}
        series={[
          { label: "Right", color: SERIES_1, points: pts(t.tapes, (r) => r.armRightFlexed) },
          { label: "Left", color: SERIES_2, points: pts(t.tapes, (r) => r.armLeftFlexed) },
        ]}
      />
      <Chart title="Waist" sub="in, at the navel" decimals={2} yPad={0.25} series={[{ label: "Waist", color: SERIES_1, points: pts(t.tapes, (r) => r.waist) }]} />
      {t.lifts.map((l) => (
        <Chart
          key={l.lift.id}
          title={l.lift.name}
          sub="lb"
          decimals={0}
          yPad={10}
          series={[
            { label: "Training max", color: SERIES_1, step: true, points: l.tm },
            { label: "Estimated 1RM", color: SERIES_2, points: l.e1rm },
          ]}
        />
      ))}
      {!t.lifts.length && <div className="card text-sm text-muted">Strength charts appear once training maxes are set.</div>}
    </>
  );
}
