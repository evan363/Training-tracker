"use client";

import { useState } from "react";
import { useWorkoutSaver } from "./WorkoutMeta";

type Session = "crossfit";

export function CrossFitForm(props: {
  date: string;
  wod: string | null;
  score: string | null;
  rx: boolean | null;
  allOut: boolean | null;
  ruck: boolean | null;
  isSaturday: boolean;
  allOutElsewhere: string | null;
}) {
  const s: Session = "crossfit";
  const { save, status } = useWorkoutSaver(props.date, s);
  const [wod, setWod] = useState(props.wod ?? "");
  const [score, setScore] = useState(props.score ?? "");
  const [rx, setRx] = useState<boolean | null>(props.rx);
  const [allOut, setAllOut] = useState<boolean>(!!props.allOut);
  const [ruck, setRuck] = useState<boolean>(!!props.ruck);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="label">{ruck ? "Weighted ruck" : "Workout of the day"}</div>
        <div className="text-xs text-muted">{status}</div>
      </div>
      {props.isSaturday && (
        <div className="flex gap-2">
          <button className={`chip ${!ruck ? "chip-on" : ""}`} onClick={() => { setRuck(false); save({ ruck: false }); }}>Class</button>
          <button className={`chip ${ruck ? "chip-on" : ""}`} onClick={() => { setRuck(true); save({ ruck: true }); }}>Ruck instead</button>
        </div>
      )}
      <textarea
        className="input min-h-24"
        placeholder={ruck ? "Distance, vest weight, time" : "Paste or type the WOD"}
        value={wod}
        onChange={(e) => setWod(e.target.value)}
        onBlur={() => wod !== (props.wod ?? "") && save({ wod })}
      />
      <input
        className="input"
        placeholder={ruck ? "Time / pace" : "Score (time, rounds+reps, load)"}
        value={score}
        onChange={(e) => setScore(e.target.value)}
        onBlur={() => score !== (props.score ?? "") && save({ score })}
      />
      {!ruck && (
        <div className="flex flex-wrap gap-2">
          <button className={`chip ${rx === true ? "chip-on" : ""}`} onClick={() => { setRx(true); save({ rx: true }); }}>Rx</button>
          <button className={`chip ${rx === false ? "chip-on" : ""}`} onClick={() => { setRx(false); save({ rx: false }); }}>Scaled</button>
          <button
            className={`chip ${allOut ? "chip-on" : ""}`}
            onClick={() => { setAllOut(!allOut); save({ allOut: !allOut }); }}
          >
            All-out day
          </button>
        </div>
      )}
      {!ruck && props.allOutElsewhere && !allOut && (
        <p className="text-xs text-warn">You already went all-out on {props.allOutElsewhere}. Cap this one at about 80%.</p>
      )}
    </div>
  );
}
