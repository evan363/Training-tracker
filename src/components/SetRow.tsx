"use client";

import { useState, useTransition } from "react";
import { clearSet, logSet, type SetInput } from "@/app/actions";
import { e1rm } from "@/lib/program";

type Session = SetInput["session"];

export interface SetRowProps {
  date: string;
  session: Session;
  liftId: number;
  setNumber: number;
  kind: SetInput["kind"];
  label: string; // left-hand label, e.g. "85%" or "Set 2"
  prescribedWeight: number | null;
  prescribedReps: number | null; // target reps (placeholder)
  repsHint?: string; // e.g. "5+", "3-5", "8-12"
  repOut?: boolean;
  bfr?: boolean;
  allowSlow?: boolean; // deload 100% single
  defaultWeight?: number | null;
  logged?: { actualWeight: number | null; actualReps: number | null; slow: boolean } | null;
  weightUnit?: string;
}

export function SetRow(p: SetRowProps) {
  const initialWeight = p.logged?.actualWeight ?? p.prescribedWeight ?? p.defaultWeight ?? null;
  const [weight, setWeight] = useState<string>(initialWeight != null ? String(initialWeight) : "");
  const [reps, setReps] = useState<string>(p.logged?.actualReps != null ? String(p.logged.actualReps) : "");
  const [slow, setSlow] = useState(p.logged?.slow ?? false);
  const [done, setDone] = useState(!!p.logged);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  const repsNum = reps === "" ? (p.prescribedReps ?? null) : Number(reps);
  const weightNum = weight === "" ? null : Number(weight);
  const est = p.repOut && weightNum && repsNum ? Math.round(e1rm(weightNum, repsNum)) : null;

  function save(nextSlow = slow) {
    setErr(null);
    if (repsNum == null) {
      setErr("Enter reps");
      return;
    }
    if (reps === "") setReps(String(repsNum));
    setDone(true);
    start(async () => {
      try {
        await logSet({
          date: p.date,
          session: p.session,
          liftId: p.liftId,
          setNumber: p.setNumber,
          kind: p.kind,
          prescribedWeight: p.prescribedWeight,
          prescribedReps: p.prescribedReps,
          actualWeight: weightNum,
          actualReps: repsNum,
          repOut: p.repOut,
          bfr: p.bfr,
          slow: nextSlow,
        });
      } catch {
        setDone(false);
        setErr("Didn't save. Tap again.");
      }
    });
  }

  function undo() {
    setDone(false);
    start(async () => {
      try {
        await clearSet(p.date, p.session, p.liftId, p.setNumber);
      } catch {
        setDone(true);
        setErr("Couldn't clear.");
      }
    });
  }

  return (
    <div
      className={`rounded-xl border px-3 py-2 transition ${
        done ? "border-good/50 bg-good/10" : "border-border bg-surface-2"
      }`}
    >
      <div className="flex items-center gap-2">
        <div className="w-14 shrink-0 text-sm text-muted">{p.label}</div>
        <input
          inputMode="decimal"
          aria-label="Weight"
          className="w-20 rounded-lg bg-bg/60 border border-border px-2 py-2 text-lg font-semibold text-center outline-none focus:border-accent"
          value={weight}
          placeholder="lb"
          onChange={(e) => {
            setWeight(e.target.value);
            if (done) setDone(false);
          }}
        />
        <span className="text-muted">×</span>
        <input
          inputMode="numeric"
          aria-label="Reps"
          className="w-16 rounded-lg bg-bg/60 border border-border px-2 py-2 text-lg font-semibold text-center outline-none focus:border-accent"
          value={reps}
          placeholder={p.repsHint ?? (p.prescribedReps != null ? String(p.prescribedReps) : "reps")}
          onChange={(e) => {
            setReps(e.target.value);
            if (done) setDone(false);
          }}
        />
        <button
          aria-label={done ? "Logged, tap to clear" : "Log set"}
          onClick={() => (done ? undo() : save())}
          disabled={pending}
          className={`ml-auto h-11 w-11 shrink-0 rounded-full border text-xl font-bold ${
            done ? "bg-good border-good text-black" : "border-border text-muted"
          }`}
        >
          ✓
        </button>
      </div>
      {(est || p.allowSlow || err || p.repOut) && (
        <div className="mt-1.5 flex items-center gap-3 text-xs text-muted pl-16">
          {p.repOut && <span>Reps out, stop at 1-2 RIR</span>}
          {est ? <span className="text-fg">e1RM {est}</span> : null}
          {p.allowSlow && (
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={slow}
                onChange={(e) => {
                  setSlow(e.target.checked);
                  if (done) save(e.target.checked);
                }}
              />
              Moved slow
            </label>
          )}
          {err && <span className="text-bad">{err}</span>}
        </div>
      )}
    </div>
  );
}
