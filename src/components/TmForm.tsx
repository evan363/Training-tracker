"use client";

import { useState, useTransition } from "react";
import { deleteTm, setTmManual } from "@/app/actions";

export function TmForm({ lifts, date }: { lifts: { id: number; name: string }[]; date: string }) {
  const [liftId, setLiftId] = useState(lifts[0]?.id);
  const [tm, setTm] = useState("");
  const [eff, setEff] = useState(date);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          try {
            await setTmManual(Number(liftId), eff, Number(tm), note);
            setMsg("Saved");
            setTm("");
            setNote("");
          } catch (err) {
            setMsg(err instanceof Error ? err.message : "Didn't save");
          }
        });
      }}
    >
      <select className="input" value={liftId} onChange={(e) => setLiftId(Number(e.target.value))}>
        {lifts.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
      </select>
      <div className="flex gap-2">
        <input className="input" inputMode="numeric" placeholder="TM lb" value={tm} onChange={(e) => setTm(e.target.value)} />
        <input className="input" type="date" value={eff} onChange={(e) => setEff(e.target.value)} />
      </div>
      <input className="input" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={pending || !tm}>
          Set training max
        </button>
        <span className="text-xs text-muted">{msg}</span>
      </div>
    </form>
  );
}

export function DeleteTm({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return (
    <button
      className="text-xs text-muted underline"
      disabled={pending}
      onClick={() => confirm("Delete this training max entry?") && start(() => deleteTm(id))}
    >
      delete
    </button>
  );
}
