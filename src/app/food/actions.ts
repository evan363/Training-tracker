"use server";

import { eq, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { db, schema } from "@/db";
import type { FoodItem } from "@/db/schema";
import { requireUser } from "@/auth";
import { FoodParseError, parseFoodText, type ParsedItem } from "@/lib/food-parser";
import { sumMacros } from "@/lib/nutrition";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
function assertDate(d: string) {
  if (!ISO.test(d)) throw new Error("Bad date");
}

function clean(i: FoodItem): FoodItem {
  const n = (x: unknown) => {
    const v = Number(x);
    if (!Number.isFinite(v) || v < 0 || v > 10000) throw new Error("Bad number");
    return Math.round(v * 10) / 10;
  };
  const name = String(i.name ?? "").trim().slice(0, 120);
  if (!name) throw new Error("Item needs a name");
  return { name, quantity: String(i.quantity ?? "").trim().slice(0, 60), kcal: n(i.kcal), protein: n(i.protein), carbs: n(i.carbs), fat: n(i.fat) };
}

export async function parseFood(text: string): Promise<{ ok: true; items: ParsedItem[] } | { ok: false; error: string }> {
  await requireUser();
  try {
    return { ok: true, items: await parseFoodText(text) };
  } catch (e) {
    if (e instanceof FoodParseError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Parsing failed. Try again or enter it by hand." };
  }
}

export async function logFoods(
  date: string,
  items: FoodItem[],
  opts: { source: "ai" | "saved" | "recent" | "manual"; rawText?: string; savedMealId?: number; saveAs?: string },
) {
  await requireUser();
  assertDate(date);
  const rows = items.map(clean);
  if (!rows.length) return;

  let savedMealId = opts.savedMealId ?? null;
  const saveAs = opts.saveAs?.trim();
  if (saveAs) {
    const t = sumMacros(rows);
    const [m] = await db
      .insert(schema.savedMeals)
      .values({ name: saveAs.slice(0, 80), items: rows, ...t, useCount: 1, lastUsedAt: new Date() })
      .onConflictDoUpdate({ target: schema.savedMeals.name, set: { items: rows, ...t, lastUsedAt: new Date() } })
      .returning({ id: schema.savedMeals.id });
    savedMealId = m.id;
  } else if (savedMealId) {
    await db
      .update(schema.savedMeals)
      .set({ useCount: sql`${schema.savedMeals.useCount} + 1`, lastUsedAt: new Date() })
      .where(eq(schema.savedMeals.id, savedMealId));
  }

  await db.insert(schema.foodLog).values(
    rows.map((r) => ({ date, ...r, source: opts.source, rawText: opts.rawText?.slice(0, 2000) ?? null, savedMealId })),
  );
  refresh();
}

export async function deleteFood(id: number) {
  await requireUser();
  await db.delete(schema.foodLog).where(eq(schema.foodLog.id, id));
  refresh();
}

export async function deleteSavedMeal(id: number) {
  await requireUser();
  await db.delete(schema.savedMeals).where(eq(schema.savedMeals.id, id));
  refresh();
}

export async function setDayComplete(date: string, complete: boolean) {
  await requireUser();
  assertDate(date);
  await db
    .insert(schema.nutritionDays)
    .values({ date, complete })
    .onConflictDoUpdate({ target: schema.nutritionDays.date, set: { complete } });
  refresh();
}

export async function setTargets(kcal: number | null, protein: number | null) {
  await requireUser();
  for (const [key, v] of [["kcal_target", kcal], ["protein_target", protein]] as const) {
    if (v == null) await db.delete(schema.settings).where(eq(schema.settings.key, key));
    else {
      if (!(v > 0 && v < 10000)) throw new Error("Target out of range");
      await db.insert(schema.settings).values({ key, value: v }).onConflictDoUpdate({ target: schema.settings.key, set: { value: v } });
    }
  }
  refresh();
}

