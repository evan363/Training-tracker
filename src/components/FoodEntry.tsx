"use client";

import { useState, useTransition } from "react";
import { deleteFood, deleteSavedMeal, logFoods, parseFood, setDayComplete, setTargets } from "@/app/food/actions";
import { macrosConsistent, sumMacros } from "@/lib/nutrition";

interface Row {
  name: string;
  quantity: string;
  kcal: string;
  protein: string;
  carbs: string;
  fat: string;
  assumption?: string;
}
type Source = "ai" | "saved" | "recent" | "manual";
interface Pending {
  rows: Row[];
  source: Source;
  rawText?: string;
  savedMealId?: number;
}
export interface FoodLike {
  name: string;
  quantity: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

const toRow = (f: FoodLike & { assumption?: string }): Row => ({
  name: f.name,
  quantity: f.quantity,
  kcal: String(Math.round(f.kcal)),
  protein: String(Math.round(f.protein)),
  carbs: String(Math.round(f.carbs)),
  fat: String(Math.round(f.fat)),
  assumption: f.assumption || undefined,
});
const num = (s: string) => (s.trim() === "" ? 0 : Number(s));
const toItem = (r: Row) => ({ name: r.name, quantity: r.quantity, kcal: num(r.kcal), protein: num(r.protein), carbs: num(r.carbs), fat: num(r.fat) });

export function FoodEntry({
  date,
  saved,
  recent,
}: {
  date: string;
  saved: { id: number; name: string; items: FoodLike[]; kcal: number; protein: number }[];
  recent: FoodLike[];
}) {
  const [text, setText] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [saveAs, setSaveAs] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function parse() {
    setErr(null);
    start(async () => {
      const r = await parseFood(text);
      if (!r.ok) return setErr(r.error);
      if (!r.items.length) return setErr("Didn't find any food in that.");
      setPending({ rows: r.items.map(toRow), source: "ai", rawText: text });
    });
  }

  function commit() {
    if (!pending) return;
    setErr(null);
    start(async () => {
      try {
        await logFoods(date, pending.rows.map(toItem), {
          source: pending.source,
          rawText: pending.rawText,
          savedMealId: pending.savedMealId,
          saveAs: saveAs || undefined,
        });
        setPending(null);
        setText("");
        setSaveAs("");
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Didn't save");
      }
    });
  }

  const update = (i: number, k: keyof Row, v: string) =>
    setPending((p) => p && { ...p, rows: p.rows.map((r, j) => (j === i ? { ...r, [k]: v, ...(k !== "name" && k !== "quantity" ? {} : {}) } : r)) });

  const totals = pending ? sumMacros(pending.rows.map(toItem)) : null;

  return (
    <div className="space-y-3">
      {!pending && (
        <section className="card space-y-2">
          <textarea
            className="input min-h-20"
            placeholder="What did you eat? e.g. 3 eggs scrambled in butter, 2 slices sourdough, black coffee"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="flex gap-2">
            <button className="btn-primary flex-1" disabled={busy || !text.trim()} onClick={parse}>
              {busy ? "Reading…" : "Parse with Claude"}
            </button>
            <button
              className="btn"
              onClick={() => setPending({ rows: [{ name: "", quantity: "", kcal: "", protein: "", carbs: "", fat: "" }], source: "manual" })}
            >
              Manual
            </button>
          </div>
          {err && <p className="text-sm text-bad">{err}</p>}
        </section>
      )}

      {pending && totals && (
        <section className="card space-y-3 border-accent/40">
          <div className="label text-accent">Check before logging</div>
          {pending.rows.map((r, i) => {
            const ok = macrosConsistent(toItem(r));
            return (
              <div key={i} className="space-y-1.5 rounded-xl bg-surface-2 p-2.5">
                <div className="flex gap-2">
                  <input className="input !py-1.5 flex-1" placeholder="Food" value={r.name} onChange={(e) => update(i, "name", e.target.value)} />
                  <input className="input !py-1.5 !w-28" placeholder="Amount" value={r.quantity} onChange={(e) => update(i, "quantity", e.target.value)} />
                  <button
                    aria-label="Remove item"
                    className="text-muted px-1"
                    onClick={() => setPending((p) => p && { ...p, rows: p.rows.filter((_, j) => j !== i) })}
                  >
                    ✕
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(["kcal", "protein", "carbs", "fat"] as const).map((k) => (
                    <label key={k} className="text-[11px] text-muted">
                      {k === "kcal" ? "kcal" : `${k[0].toUpperCase()}${k.slice(1)} g`}
                      <input inputMode="decimal" className="input !py-1.5 !px-2 text-center" value={r[k]} onChange={(e) => update(i, k, e.target.value)} />
                    </label>
                  ))}
                </div>
                {r.assumption && <p className="text-xs text-muted">Assumed: {r.assumption}</p>}
                {!ok && <p className="text-xs text-warn">kcal don&apos;t match the macros. Check the numbers.</p>}
              </div>
            );
          })}
          <button
            className="text-sm text-accent"
            onClick={() => setPending((p) => p && { ...p, rows: [...p.rows, { name: "", quantity: "", kcal: "", protein: "", carbs: "", fat: "" }] })}
          >
            + Add item
          </button>
          <div className="text-sm">
            Total: <b>{totals.kcal} kcal</b> · {totals.protein} P · {totals.carbs} C · {totals.fat} F
          </div>
          {pending.source !== "saved" && (
            <input className="input" placeholder="Save as a meal (optional name)" value={saveAs} onChange={(e) => setSaveAs(e.target.value)} />
          )}
          <div className="flex gap-2">
            <button className="btn-primary flex-1" disabled={busy || !pending.rows.length || pending.rows.some((r) => !r.name.trim())} onClick={commit}>
              {busy ? "Saving…" : `Log ${pending.rows.length} item${pending.rows.length === 1 ? "" : "s"}`}
            </button>
            <button className="btn" onClick={() => setPending(null)}>
              Cancel
            </button>
          </div>
          {err && <p className="text-sm text-bad">{err}</p>}
        </section>
      )}

      {!pending && saved.length > 0 && (
        <section className="card">
          <div className="label mb-2">Saved meals</div>
          <div className="flex flex-wrap gap-2">
            {saved.map((m) => (
              <button
                key={m.id}
                className="chip"
                onClick={() => setPending({ rows: m.items.map(toRow), source: "saved", savedMealId: m.id })}
              >
                {m.name} <span className="ml-1.5 text-xs text-muted">{Math.round(m.kcal)}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {!pending && recent.length > 0 && (
        <section className="card">
          <div className="label mb-2">Recent</div>
          <ul className="divide-y divide-border">
            {recent.map((f, i) => (
              <li key={i}>
                <button className="w-full flex justify-between py-2 text-sm text-left" onClick={() => setPending({ rows: [toRow(f)], source: "recent" })}>
                  <span>
                    {f.name} <span className="text-muted">{f.quantity}</span>
                  </span>
                  <span className="text-muted">{Math.round(f.kcal)} kcal · {Math.round(f.protein)} P</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function DeleteFood({ id }: { id: number }) {
  const [busy, start] = useTransition();
  return (
    <button aria-label="Delete entry" className="text-muted px-1" disabled={busy} onClick={() => start(() => deleteFood(id))}>
      ✕
    </button>
  );
}

export function DeleteSavedMeal({ id, name }: { id: number; name: string }) {
  const [busy, start] = useTransition();
  return (
    <button className="text-xs text-muted underline" disabled={busy} onClick={() => confirm(`Delete saved meal "${name}"?`) && start(() => deleteSavedMeal(id))}>
      delete
    </button>
  );
}

export function CompleteToggle({ date, complete }: { date: string; complete: boolean }) {
  const [on, setOn] = useState(complete);
  const [busy, start] = useTransition();
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={on}
        disabled={busy}
        onChange={(e) => {
          setOn(e.target.checked);
          start(() => setDayComplete(date, e.target.checked));
        }}
      />
      Everything eaten today is logged (counts toward TDEE)
    </label>
  );
}

export function TargetsForm({ kcal, protein }: { kcal: number | null; protein: number }) {
  const [k, setK] = useState(kcal != null ? String(kcal) : "");
  const [p, setP] = useState(String(protein));
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState("");
  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          await setTargets(k ? Number(k) : null, p ? Number(p) : null);
          setMsg("Saved");
        });
      }}
    >
      <label className="text-xs text-muted flex-1">
        kcal target
        <input className="input mt-1" inputMode="numeric" placeholder="set from scan 1" value={k} onChange={(e) => setK(e.target.value)} />
      </label>
      <label className="text-xs text-muted flex-1">
        Protein g
        <input className="input mt-1" inputMode="numeric" value={p} onChange={(e) => setP(e.target.value)} />
      </label>
      <button className="btn" disabled={busy}>
        {msg || "Save"}
      </button>
    </form>
  );
}
