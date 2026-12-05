import Link from "next/link";
import { Suspense } from "react";
import { getBlockReview, getLifts, today } from "@/lib/data";
import { blockWindows, formatDateShort } from "@/lib/program";
import { ReviewForm, type ReviewRow } from "@/components/ReviewForm";

export default function Page(props: PageProps<"/review">) {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Block review</h1>
      <Suspense fallback={<div className="text-muted">Loading…</div>}>
        <ReviewView searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function ReviewView({ searchParams }: { searchParams: PageProps<"/review">["searchParams"] }) {
  const sp = await searchParams;
  const date = await today();
  const windows = blockWindows();
  // Default: the latest block whose deload week has started.
  const open = windows.map((w, i) => ({ w, i })).filter(({ w }) => date >= addDaysStr(w.end, -6));
  const requested = typeof sp.w === "string" ? Number(sp.w) : NaN;
  const idx = Number.isInteger(requested) && windows[requested] ? requested : (open[open.length - 1]?.i ?? null);

  const picker = (
    <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
      {windows.map((w, i) => (
        <Link key={i} href={`/review?w=${i}`} className={`chip shrink-0 ${i === idx ? "chip-on" : ""}`}>
          Q{w.quarter} {w.label}
        </Link>
      ))}
    </div>
  );

  if (idx == null) {
    return (
      <>
        {picker}
        <div className="card text-sm text-muted">
          The first review opens in the Q1 week 5 deload (week of {formatDateShort(addDaysStr(windows[0].end, -6))}). Tap a block above to preview.
        </div>
      </>
    );
  }

  const w = windows[idx];
  const [{ lifts, saved }, allLifts] = await Promise.all([getBlockReview(w), getLifts()]);
  const nameOf = new Map(allLifts.map((l) => [l.id, l.name]));
  const rows: ReviewRow[] = lifts.map((l) => ({
    liftId: l.lift.id,
    liftName: l.lift.name,
    prevTm: l.tm,
    suggested: l.review.suggested,
    verdict: l.review.verdict,
    reasons: l.review.reasons,
    e1rm: l.review.e1rm,
    exitRule: l.exitRule,
    swapName: l.lift.swapLiftId ? (nameOf.get(l.lift.swapLiftId) ?? null) : null,
  }));

  return (
    <>
      {picker}
      <p className="text-sm text-muted">
        Q{w.quarter} {w.label}: {formatDateShort(w.start)} to {formatDateShort(w.end)}, including the deload. New maxes start{" "}
        {formatDateShort(w.nextStart)}.
      </p>
      {rows.length ? (
        <ReviewForm key={idx} windowIndex={idx} rows={rows} nextStart={formatDateShort(w.nextStart)} alreadySaved={!!saved} />
      ) : (
        <div className="card text-sm text-muted">No training maxes were set going into this block.</div>
      )}
    </>
  );
}

function addDaysStr(d: string, n: number) {
  const x = new Date(d + "T00:00:00Z");
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}
