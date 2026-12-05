import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/auth";
import { getLifts, getTrainingMaxes, getTrainingMaxHistory, today } from "@/lib/data";
import { PROGRAM_START, formatDateShort } from "@/lib/program";
import { DeleteTm, TmForm } from "@/components/TmForm";

export default function Page() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">More</h1>
      <nav className="card grid gap-2">
        <Link href="/scans" className="btn justify-start">Scans and measurements</Link>
        <Link href="/review" className="btn justify-start">Block review</Link>
        <Link href="/export" className="btn justify-start">Export CSV</Link>
      </nav>
      <Suspense fallback={<div className="text-muted">Loading…</div>}>
        <TrainingMaxes />
      </Suspense>
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/signin" });
        }}
      >
        <button className="btn w-full">Sign out</button>
      </form>
    </div>
  );
}

async function TrainingMaxes() {
  const date = await today();
  const [lifts, current, history] = await Promise.all([getLifts(), getTrainingMaxes(date < PROGRAM_START ? PROGRAM_START : date), getTrainingMaxHistory()]);
  const mains = lifts.filter((l) => l.category === "main");
  return (
    <>
      <section className="card">
        <div className="label mb-2">Current training maxes</div>
        <table className="w-full text-sm">
          <tbody className="divide-y divide-border">
            {mains.map((l) => {
              const tm = current.get(l.id);
              return (
                <tr key={l.id}>
                  <td className="py-2">
                    {l.name}
                    {l.isSwap && <span className="text-xs text-muted"> (swap)</span>}
                  </td>
                  <td className="py-2 text-right font-semibold">{tm ? `${tm.tmLb} lb` : "–"}</td>
                  <td className="py-2 pl-3 text-right text-xs text-muted w-24">
                    {tm ? `since ${formatDateShort(tm.effectiveDate)}` : l.tmCeiling ? `ceiling ${l.tmCeiling}` : ""}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <section className="card">
        <div className="label mb-2">Set a training max by hand</div>
        <TmForm lifts={mains.map((l) => ({ id: l.id, name: l.name }))} date={date} />
      </section>
      {history.length > 0 && (
        <section className="card">
          <div className="label mb-2">History</div>
          <ul className="divide-y divide-border text-sm">
            {history.map((h) => (
              <li key={h.id} className="py-2 flex items-center justify-between gap-2">
                <div>
                  <div>
                    {h.liftName}: <b>{h.tmLb}</b>
                  </div>
                  <div className="text-xs text-muted">
                    {formatDateShort(h.effectiveDate)} · {h.source}
                    {h.note ? ` · ${h.note}` : ""}
                  </div>
                </div>
                <DeleteTm id={h.id} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
