import { Suspense } from "react";
import { getMeasurements, today } from "@/lib/data";
import { ageOn, formatDateShort } from "@/lib/program";
import { DeleteMeasurement, InbodyForm, SkinfoldForm, TapeForm } from "@/components/ScanForms";

export default function Page(props: PageProps<"/scans">) {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Scans and measurements</h1>
      <Suspense fallback={<div className="text-muted">Loading…</div>}>
        <ScansView searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

const TABS = [
  { key: "inbody", label: "InBody" },
  { key: "calipers", label: "Calipers" },
  { key: "tape", label: "Tape" },
] as const;

async function ScansView({ searchParams }: { searchParams: PageProps<"/scans">["searchParams"] }) {
  const sp = await searchParams;
  const tab = (TABS.find((t) => t.key === sp.t)?.key ?? "inbody") as (typeof TABS)[number]["key"];
  const date = await today();
  const { inbody, folds, tapes } = await getMeasurements();

  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {TABS.map((t) => (
          <a key={t.key} href={`/scans?t=${t.key}`} className={`chip justify-center ${tab === t.key ? "chip-on" : ""}`}>
            {t.label}
          </a>
        ))}
      </div>

      {tab === "inbody" && (
        <>
          <section className="card">
            <p className="text-xs text-muted mb-3">Monday of weeks 1, 5, 9, 13. Same machine, same time, fasted, before training and the walk.</p>
            <InbodyForm date={date} />
          </section>
          <History
            rows={inbody.map((r) => ({
              id: r.id,
              date: r.date,
              text: [
                r.weightLb && `${r.weightLb} lb`,
                r.smmLb && `SMM ${r.smmLb}`,
                r.pbf && `${r.pbf}% BF`,
                r.leanRightArm && r.leanLeftArm && `arms ${r.leanRightArm}/${r.leanLeftArm}`,
              ].filter(Boolean).join(" · "),
            }))}
            kind="inbody"
          />
        </>
      )}

      {tab === "calipers" && (
        <>
          <section className="card">
            <p className="text-xs text-muted mb-3">Every 2 weeks. Jackson-Pollock 3-site, Siri equation.</p>
            <SkinfoldForm date={date} age={ageOn(process.env.ATHLETE_BIRTHDATE, date)} />
          </section>
          <History
            rows={folds.map((r) => ({
              id: r.id,
              date: r.date,
              text: `${r.bfPct}% · ${r.chest}/${r.abdomen}/${r.thigh} mm`,
            }))}
            kind="skinfolds"
          />
        </>
      )}

      {tab === "tape" && (
        <>
          <section className="card">
            <p className="text-xs text-muted mb-3">Every 2 weeks with calipers. Flexed arm at its peak, both sides.</p>
            <TapeForm date={date} />
          </section>
          <History
            rows={tapes.map((r) => ({
              id: r.id,
              date: r.date,
              text: [
                r.waist && `waist ${r.waist}`,
                (r.armLeftFlexed || r.armRightFlexed) && `arms ${r.armLeftFlexed ?? "–"}/${r.armRightFlexed ?? "–"}`,
                r.chest && `chest ${r.chest}`,
                r.thigh && `thigh ${r.thigh}`,
              ].filter(Boolean).join(" · "),
            }))}
            kind="tape"
          />
        </>
      )}
    </>
  );
}

function History({ rows, kind }: { rows: { id: number; date: string; text: string }[]; kind: "inbody" | "skinfolds" | "tape" }) {
  if (!rows.length) return null;
  return (
    <section className="card">
      <div className="label mb-2">History</div>
      <ul className="divide-y divide-border text-sm">
        {rows.map((r) => (
          <li key={r.id} className="py-2 flex items-center justify-between gap-2">
            <span className="text-muted w-14 shrink-0">{formatDateShort(r.date)}</span>
            <span className="flex-1">{r.text}</span>
            <DeleteMeasurement kind={kind} id={r.id} />
          </li>
        ))}
      </ul>
    </section>
  );
}
