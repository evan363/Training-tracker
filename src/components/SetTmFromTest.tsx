"use client";

import { useState, useTransition } from "react";
import { setTmFromTest } from "@/app/actions";
import { e1rm, trainingMaxFromE1rm } from "@/lib/program";

export function SetTmFromTest(props: {
  liftId: number;
  date: string;
  weight: number;
  reps: number;
  ceiling: number | null;
  currentTm: number | null;
}) {
  const est = e1rm(props.weight, props.reps);
  const tm = trainingMaxFromE1rm(est, props.ceiling);
  const capped = props.ceiling != null && tm === props.ceiling && Math.floor((est * 0.85) / 5) * 5 > props.ceiling;
  const [pending, start] = useTransition();
  const [done, setDone] = useState(props.currentTm === tm);
  return (
    <div className="rounded-xl bg-accent/10 border border-accent/40 p-3 text-sm">
      <div>
        e1RM <b>{Math.round(est)}</b> → training max <b>{tm} lb</b>
        {capped && <span className="text-muted"> (capped at the {props.ceiling} ceiling)</span>}
      </div>
      <button
        className="btn-primary mt-2 w-full"
        disabled={pending || done}
        onClick={() =>
          start(async () => {
            await setTmFromTest(props.liftId, props.date, props.weight, props.reps);
            setDone(true);
          })
        }
      >
        {done ? `Training max set: ${tm} lb` : pending ? "Saving…" : `Set training max to ${tm} lb`}
      </button>
    </div>
  );
}
