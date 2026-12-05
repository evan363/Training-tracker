"use client";

import { useState, useTransition } from "react";
import { logBodyWeight, logEvening } from "@/app/actions";

export function WeightInput(props: { date: string; initial: number | null; compact?: boolean }) {
  const [val, setVal] = useState(props.initial != null ? String(props.initial) : "");
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<string>(props.initial != null ? "Logged" : "");

  function submit() {
    const n = val.trim() === "" ? null : Number(val);
    if (n != null && !(n > 80 && n < 400)) {
      setStatus("Check that number");
      return;
    }
    start(async () => {
      try {
        await logBodyWeight(props.date, n);
        setStatus(n == null ? "Cleared" : "Logged");
      } catch {
        setStatus("Didn't save");
      }
    });
  }

  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <input
        inputMode="decimal"
        aria-label="Body weight"
        className="input !w-28 text-lg font-semibold text-center"
        placeholder="lb"
        value={val}
        onChange={(e) => {
          setVal(e.target.value);
          setStatus("");
        }}
      />
      <button className="btn-primary" disabled={pending}>
        {pending ? "…" : "Save"}
      </button>
      <span className={`text-xs ${status === "Logged" ? "text-good" : "text-muted"}`}>{status}</span>
    </form>
  );
}

export function EveningToggle(props: { date: string; initial: boolean | null; label: string }) {
  const [done, setDone] = useState<boolean | null>(props.initial);
  const [pending, start] = useTransition();
  function set(v: boolean | null) {
    const prev = done;
    setDone(v);
    start(async () => {
      try {
        await logEvening(props.date, v);
      } catch {
        setDone(prev);
      }
    });
  }
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm flex-1">{props.label}</span>
      <button disabled={pending} className={`chip ${done === true ? "chip-on !border-good !text-good !bg-good/15" : ""}`} onClick={() => set(done === true ? null : true)}>
        Done
      </button>
      <button disabled={pending} className={`chip ${done === false ? "chip-on !border-bad !text-bad !bg-bad/15" : ""}`} onClick={() => set(done === false ? null : false)}>
        Missed
      </button>
    </div>
  );
}
