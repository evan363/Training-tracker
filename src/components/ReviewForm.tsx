"use client";

import { useState, useTransition } from "react";
import { saveBlockReview } from "@/app/review/actions";

export interface ReviewRow {
  liftId: number;
  liftName: string;
  prevTm: number;
  suggested: number;
  verdict: "bump" | "hold" | "no-data";
  reasons: string[];
  e1rm: number | null;
  exitRule: boolean;
  swapName: string | null;
}

export function ReviewForm({ windowIndex, rows, nextStart, alreadySaved }: { windowIndex: number; rows: ReviewRow[]; nextStart: string; alreadySaved: boolean }) {
  const [vals, setVals] = useState<Record<number, string>>(Object.fromEntries(rows.map((r) => [r.liftId, String(r.suggested)])));
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState(alreadySaved ? "Saved earlier. Saving again adds new TM entries only for changed lifts." : "");

  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <div key={r.liftId} className="card space-y-2">
          <div className="flex items-baseline justify-between">
            <div className="font-semibold">{r.liftName}</div>
            <div className={`text-xs font-semibold uppercase ${r.verdict === "bump" ? "text-good" : "text-warn"}`}>
              {r.verdict === "bump" ? "Bump" : r.verdict === "hold" ? "Hold" : "No data"}
            </div>
          </div>
          <ul className="text-xs text-muted space-y-0.5">
            {r.reasons.map((x) => <li key={x}>{x}</li>)}
            {r.e1rm != null && <li>Block e1RM: {Math.round(r.e1rm)}</li>}
          </ul>
          {r.exitRule && (
            <p className="text-xs text-bad">
              Exit rule: two blocks in a row with no e1RM gain. Move this lift to a top set of 3-5 at RPE 8 plus three back-off sets at 90% next quarter
              {r.swapName ? `, or swap to ${r.swapName}` : ""}.
            </p>
          )}
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted">TM {r.prevTm} →</span>
            <input
              inputMode="numeric"
              aria-label={`New TM for ${r.liftName}`}
              className="input !w-24 text-center font-semibold"
              value={vals[r.liftId]}
              onChange={(e) => setVals({ ...vals, [r.liftId]: e.target.value })}
            />
            <span className="text-muted">lb</span>
          </div>
        </div>
      ))}
      <button
        className="btn-primary w-full"
        disabled={pending}
        onClick={() =>
          start(async () => {
            try {
              await saveBlockReview(
                windowIndex,
                rows.map((r) => ({
                  liftId: r.liftId,
                  liftName: r.liftName,
                  prevTm: r.prevTm,
                  newTm: Number(vals[r.liftId]),
                  verdict: r.verdict,
                  exitRule: r.exitRule,
                })),
              );
              setMsg(`Saved. New training maxes take effect ${nextStart}.`);
            } catch (e) {
              setMsg(e instanceof Error ? e.message : "Didn't save");
            }
          })
        }
      >
        {pending ? "Saving…" : "Save training maxes"}
      </button>
      {msg && <p className="text-sm text-muted">{msg}</p>}
    </div>
  );
}
