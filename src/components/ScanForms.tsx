"use client";

import { useActionState, useState, useTransition } from "react";
import { deleteMeasurement, saveInbody, saveSkinfolds, saveTape, type FormState } from "@/app/scans/actions";
import { jp3BodyFat } from "@/lib/program";

function Field({ name, label, unit, step = "0.1" }: { name: string; label: string; unit?: string; step?: string }) {
  return (
    <label className="block">
      <span className="text-xs text-muted">
        {label}
        {unit ? ` (${unit})` : ""}
      </span>
      <input name={name} inputMode="decimal" step={step} className="input mt-1" />
    </label>
  );
}

function Status({ state }: { state: FormState }) {
  if (!state) return null;
  return <p className={`text-sm ${state.ok ? "text-good" : "text-bad"}`}>{state.message}</p>;
}

export function InbodyForm({ date }: { date: string }) {
  const [state, action, pending] = useActionState(saveInbody, null);
  return (
    <form action={action} className="space-y-3">
      <input type="date" name="date" defaultValue={date} className="input" />
      <div className="grid grid-cols-2 gap-2">
        <Field name="weightLb" label="Weight" unit="lb" />
        <Field name="smmLb" label="Skeletal muscle" unit="lb" />
        <Field name="bfMassLb" label="Body fat mass" unit="lb" />
        <Field name="pbf" label="Body fat" unit="%" />
        <Field name="ecwTbw" label="ECW/TBW" step="0.001" />
        <Field name="visceralFat" label="Visceral fat level" />
        <Field name="bmr" label="BMR" unit="kcal" step="1" />
      </div>
      <div className="label pt-1">Segmental lean (lb)</div>
      <div className="grid grid-cols-2 gap-2">
        <Field name="leanRightArm" label="Right arm" />
        <Field name="leanLeftArm" label="Left arm" />
        <Field name="leanTrunk" label="Trunk" />
        <Field name="leanRightLeg" label="Right leg" />
        <Field name="leanLeftLeg" label="Left leg" />
      </div>
      <textarea name="notes" placeholder="Notes (hydration, time, anything off)" className="input" />
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Saving…" : "Save InBody"}</button>
      <Status state={state} />
    </form>
  );
}

export function SkinfoldForm({ date, age }: { date: string; age: number }) {
  const [state, action, pending] = useActionState(saveSkinfolds, null);
  const [vals, setVals] = useState<Record<string, string>>({});
  const site = (k: string) => {
    const a = Number(vals[k + "1"]), b = Number(vals[k + "2"]);
    if (a && b) return (a + b) / 2;
    return a || b || null;
  };
  const s = [site("chest"), site("abdomen"), site("thigh")];
  const live = s.every((x) => x) ? Math.round(jp3BodyFat(s.reduce((a, b) => a! + b!, 0)!, age) * 10) / 10 : null;
  const pinch = (k: string, label: string) => (
    <div className="grid grid-cols-[5rem_1fr_1fr] items-center gap-2">
      <span className="text-sm">{label}</span>
      {[1, 2].map((i) => (
        <input
          key={i}
          name={`${k}${i}`}
          inputMode="decimal"
          placeholder={`pinch ${i}`}
          className="input"
          onChange={(e) => setVals((v) => ({ ...v, [`${k}${i}`]: e.target.value }))}
        />
      ))}
    </div>
  );
  return (
    <form action={action} className="space-y-2">
      <input type="date" name="date" defaultValue={date} className="input" />
      <p className="text-xs text-muted">Right side, mm, two pinches per site.</p>
      {pinch("chest", "Chest")}
      {pinch("abdomen", "Abdomen")}
      {pinch("thigh", "Thigh")}
      {live != null && <p className="text-sm">Body fat: <b>{live}%</b> <span className="text-muted">(age {age})</span></p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Saving…" : "Save calipers"}</button>
      <Status state={state} />
    </form>
  );
}

export function TapeForm({ date }: { date: string }) {
  const [state, action, pending] = useActionState(saveTape, null);
  return (
    <form action={action} className="space-y-3">
      <input type="date" name="date" defaultValue={date} className="input" />
      <div className="grid grid-cols-2 gap-2">
        <Field name="waist" label="Waist at navel" unit="in" />
        <Field name="chest" label="Chest" unit="in" />
        <Field name="armLeftFlexed" label="Left arm, flexed" unit="in" />
        <Field name="armRightFlexed" label="Right arm, flexed" unit="in" />
        <Field name="thigh" label="Mid-thigh" unit="in" />
      </div>
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Saving…" : "Save tape"}</button>
      <Status state={state} />
    </form>
  );
}

export function DeleteMeasurement({ kind, id }: { kind: "inbody" | "skinfolds" | "tape"; id: number }) {
  const [pending, start] = useTransition();
  return (
    <button
      className="text-xs text-muted underline"
      disabled={pending}
      onClick={() => confirm("Delete this entry?") && start(() => deleteMeasurement(kind, id))}
    >
      delete
    </button>
  );
}
