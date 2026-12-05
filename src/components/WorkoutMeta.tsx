"use client";

import { useState, useTransition } from "react";
import { updateWorkout, type WorkoutPatch } from "@/app/actions";
import { JOINTS, JOINT_LABEL, OPTIONAL_JOINTS, type Joint } from "@/lib/program";

type Session = Parameters<typeof updateWorkout>[1];

const RPES = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];

export function useWorkoutSaver(date: string, session: Session) {
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState(false);
  function save(patch: WorkoutPatch) {
    setSaved(false);
    setErr(false);
    start(async () => {
      try {
        await updateWorkout(date, session, patch);
        setSaved(true);
      } catch {
        setErr(true);
      }
    });
  }
  const status = pending ? "Saving…" : err ? "Didn't save" : saved ? "Saved" : "";
  return { save, status };
}

export function JointFlags(props: { date: string; session: Session; initial: Joint[]; showRule?: boolean }) {
  const [flags, setFlags] = useState<Joint[]>(props.initial);
  const { save, status } = useWorkoutSaver(props.date, props.session);
  function toggle(j: Joint) {
    const next = flags.includes(j) ? flags.filter((f) => f !== j) : [...flags, j];
    setFlags(next);
    save({ jointFlags: next });
  }
  return (
    <div>
      <div className="flex items-center justify-between">
        <div className="label">Joint flared?</div>
        <div className="text-xs text-muted">{status}</div>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {JOINTS.map((j) => (
          <button
            key={j}
            onClick={() => toggle(j)}
            className={`chip ${flags.includes(j) ? "chip-on !border-warn !text-warn !bg-warn/15" : OPTIONAL_JOINTS.includes(j) ? "border-dashed text-muted" : ""}`}
          >
            {JOINT_LABEL[j]}
          </button>
        ))}
      </div>
      {props.showRule && flags.length > 0 && (
        <p className="mt-2 text-xs text-warn">
          Flagged: main sets drop to the first-set weight and FSL is skipped.
        </p>
      )}
    </div>
  );
}

export function RpeAndNotes(props: { date: string; session: Session; rpe: number | null; notes: string | null }) {
  const [rpe, setRpe] = useState<number | null>(props.rpe);
  const [notes, setNotes] = useState(props.notes ?? "");
  const { save, status } = useWorkoutSaver(props.date, props.session);
  return (
    <div className="space-y-3">
      <div>
        <div className="flex items-center justify-between">
          <div className="label">Session RPE</div>
          <div className="text-xs text-muted">{status}</div>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {RPES.map((r) => (
            <button
              key={r}
              onClick={() => {
                const v = rpe === r ? null : r;
                setRpe(v);
                save({ rpe: v });
              }}
              className={`chip !px-2.5 ${rpe === r ? "chip-on" : ""}`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="label">Notes</div>
        <textarea
          className="input mt-2 min-h-20"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => notes !== (props.notes ?? "") && save({ notes })}
          placeholder="Anything worth remembering"
        />
      </div>
    </div>
  );
}
