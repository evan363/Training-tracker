import { describe, expect, it } from "vitest";
import { addDays } from "./program";
import { estimateTdee, macrosConsistent, sumMacros } from "./nutrition";

describe("nutrition", () => {
  it("sums macros", () => {
    expect(sumMacros([{ kcal: 100.4, protein: 10, carbs: 5, fat: 4.6 }, { kcal: 200, protein: 20, carbs: 10, fat: 8 }])).toEqual({
      kcal: 300, protein: 30, carbs: 15, fat: 13,
    });
  });
  it("flags kcal that don't match macros", () => {
    expect(macrosConsistent({ kcal: 155, protein: 13, carbs: 1, fat: 11 })).toBe(true); // 2 eggs
    expect(macrosConsistent({ kcal: 900, protein: 13, carbs: 1, fat: 11 })).toBe(false);
  });
  it("estimates TDEE from intake and trend weight", () => {
    // 28 days at 2400 kcal, losing 0.5 lb/week => deficit 250/day => TDEE 2650
    const asOf = "2027-03-01";
    const days = Array.from({ length: 28 }, (_, i) => addDays(asOf, -27 + i));
    const intake = days.map((d) => ({ date: d, kcal: 2400 }));
    const weights = Array.from({ length: 35 }, (_, i) => ({ date: addDays(asOf, -34 + i), lb: 215 - (i * 0.5) / 7 }));
    const r = estimateTdee({ asOf, intake, weights });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.tdee).toBeGreaterThan(2620);
      expect(r.tdee).toBeLessThan(2680);
      expect(r.lbPerWeek).toBeCloseTo(-0.5, 1);
    }
  });
  it("refuses with too few complete days", () => {
    const r = estimateTdee({ asOf: "2027-03-01", intake: [{ date: "2027-02-28", kcal: 2000 }], weights: [] });
    expect(r.ok).toBe(false);
  });
});
