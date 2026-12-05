import { describe, expect, it } from "vitest";
import {
  calendarDay,
  e1rm,
  fullCalendar,
  jp3BodyFat,
  mondayOf,
  prescribeMainLift,
  sevenDayAverage,
  todayInTZ,
  trainingMaxFromE1rm,
  ageOn,
} from "./program";

describe("calendar", () => {
  it("starts Monday Jan 4 2027 as Q1 week 1 test, Home A", () => {
    const d = calendarDay("2027-01-04")!;
    expect(d).toMatchObject({ quarter: 1, week: 1, block: "test", session: "home_a", inbodyDue: true });
  });
  it("is null before the start and after Jan 2 2028", () => {
    expect(calendarDay("2027-01-03")).toBeNull();
    expect(calendarDay("2028-01-02")?.quarter).toBe(4);
    expect(calendarDay("2028-01-03")).toBeNull();
  });
  it("matches the plan's quarter boundaries", () => {
    expect(calendarDay("2027-04-04")!.quarter).toBe(1);
    expect(calendarDay("2027-04-05")).toMatchObject({ quarter: 2, week: 1 });
    expect(calendarDay("2027-07-05")).toMatchObject({ quarter: 3, week: 1 });
    expect(calendarDay("2027-10-04")).toMatchObject({ quarter: 4, week: 1 });
    expect(mondayOf(2, 1)).toBe("2027-04-05");
  });
  it("lays out the 13-week cycle", () => {
    const blocks = Array.from({ length: 13 }, (_, i) => calendarDay(mondayOf(1, i + 1))!.blockLabel);
    expect(blocks).toEqual([
      "Test", "Leader 1", "Leader 1", "Leader 1", "Deload",
      "Leader 2", "Leader 2", "Leader 2", "Deload",
      "Anchor", "Anchor", "Anchor", "Deload",
    ]);
  });
  it("maps weekdays to sessions and walk/run nights", () => {
    const week = Array.from({ length: 7 }, (_, i) => calendarDay(`2027-01-${String(11 + i).padStart(2, "0")}`)!);
    expect(week.map((d) => d.session)).toEqual(["home_a", "crossfit", "home_b", "crossfit", "home_c", "crossfit", "off"]);
    expect(week.map((d) => d.evening)).toEqual(["walk", "walk_run", "walk", "walk_run", "walk", "walk", "walk"]);
  });
  it("calipers every 2 weeks across the whole year, InBody on weeks 1/5/9/13", () => {
    const mondays = fullCalendar().filter((d) => d.session === "home_a");
    const cal = mondays.filter((d) => d.calipersDue).map((d) => d.weekOfYear);
    expect(cal).toHaveLength(26);
    expect(cal.every((w, i) => i === 0 || w - cal[i - 1] === 2)).toBe(true);
    expect(mondays.filter((d) => d.inbodyDue).map((d) => d.week)).toEqual(Array(4).fill([1, 5, 9, 13]).flat());
  });
  it("has 364 days", () => {
    expect(fullCalendar()).toHaveLength(364);
  });
});

describe("math", () => {
  it("e1RM uses weight x (1 + reps/30)", () => {
    expect(e1rm(367, 7)).toBeCloseTo(452.6, 1);
    expect(e1rm(300, 1)).toBe(300);
  });
  it("TM is 85% of e1RM floored to 5, capped by ceiling", () => {
    expect(trainingMaxFromE1rm(400)).toBe(340);
    expect(trainingMaxFromE1rm(452.6, 300)).toBe(300);
  });
  it("JP3 body fat matches a reference value", () => {
    // sum 60mm, age 50: BD = 1.05267, 495/BD - 450 = 20.2%
    expect(jp3BodyFat(60, 50)).toBeCloseTo(20.23, 2);
  });
  it("computes age", () => {
    expect(ageOn("1976-06-15", "2027-01-04")).toBe(50);
    expect(ageOn("1976-06-15", "2027-06-15")).toBe(51);
    expect(ageOn(null, "2027-01-04")).toBe(50);
  });
  it("7-day average", () => {
    const out = sevenDayAverage([
      { date: "2027-01-01", lb: 210 },
      { date: "2027-01-02", lb: 212 },
      { date: "2027-01-09", lb: 214 },
    ]);
    expect(out.map((o) => o.avg)).toEqual([210, 211, 214]);
  });
  it("today respects timezone", () => {
    // 2027-01-05 04:00 UTC is still Jan 4 in Los Angeles
    expect(todayInTZ("America/Los_Angeles", new Date("2027-01-05T04:00:00Z"))).toBe("2027-01-04");
  });
});

describe("prescriptions", () => {
  const leader1wk3 = calendarDay(mondayOf(1, 4))!;
  it("Q1 test week asks for a rep-max test", () => {
    const sets = prescribeMainLift({ day: calendarDay("2027-01-04")!, tm: null, pattern: "lower" });
    expect(sets).toHaveLength(1);
    expect(sets[0].kind).toBe("test");
  });
  it("leader week 3 squat at TM 300: 225/255/285 x5 + FSL 5x5 @225", () => {
    const sets = prescribeMainLift({ day: leader1wk3, tm: 300, pattern: "lower" });
    expect(sets.filter((s) => s.kind === "main").map((s) => [s.weight, s.reps])).toEqual([
      [225, 5], [255, 5], [285, 5],
    ]);
    const fsl = sets.filter((s) => s.kind === "fsl");
    expect(fsl).toHaveLength(5);
    expect(fsl.every((s) => s.weight === 225)).toBe(true);
  });
  it("upper body leader FSL is 3x5", () => {
    const sets = prescribeMainLift({ day: leader1wk3, tm: 200, pattern: "upper" });
    expect(sets.filter((s) => s.kind === "fsl")).toHaveLength(3);
  });
  it("anchor week 3 is 5/3/1+ with FSL 3x5", () => {
    const sets = prescribeMainLift({ day: calendarDay(mondayOf(1, 12))!, tm: 300, pattern: "lower" });
    const main = sets.filter((s) => s.kind === "main");
    expect(main.map((s) => s.reps)).toEqual([5, 3, 1]);
    expect(main[2].repOut).toBe(true);
    expect(sets.filter((s) => s.kind === "fsl")).toHaveLength(3);
  });
  it("anchor week 2 is 3/3/3+", () => {
    const sets = prescribeMainLift({ day: calendarDay(mondayOf(1, 11))!, tm: 300, pattern: "lower" });
    expect(sets.filter((s) => s.kind === "main").map((s) => s.reps)).toEqual([3, 3, 3]);
  });
  it("deload is the TM test with no FSL", () => {
    const sets = prescribeMainLift({ day: calendarDay(mondayOf(1, 5))!, tm: 300, pattern: "lower" });
    expect(sets.map((s) => s.weight)).toEqual([210, 240, 270, 300]);
    expect(sets.some((s) => s.kind === "fsl")).toBe(false);
  });
  it("joint flag holds main sets at first-set weight and drops FSL", () => {
    const sets = prescribeMainLift({ day: leader1wk3, tm: 300, pattern: "lower", jointFlagged: true });
    expect(sets.map((s) => s.weight)).toEqual([225, 225, 225]);
    expect(sets.some((s) => s.kind === "fsl")).toBe(false);
  });
  it("Q2 week 1 carries TM forward as leader week 1", () => {
    const sets = prescribeMainLift({ day: calendarDay("2027-04-05")!, tm: 300, pattern: "lower" });
    expect(sets.filter((s) => s.kind === "main").map((s) => s.weight)).toEqual([195, 225, 255]);
  });
});

import { blockWindows, exitRuleHit, reviewLift } from "./program";

describe("block review", () => {
  it("has 12 windows with the right dates", () => {
    const w = blockWindows();
    expect(w).toHaveLength(12);
    expect(w[0]).toMatchObject({ quarter: 1, label: "Leader 1", start: "2027-01-11", end: "2027-02-07", nextStart: "2027-02-08" });
    expect(w[2]).toMatchObject({ label: "Anchor", start: "2027-03-08", nextStart: "2027-04-05" });
  });
  const crisp = { kind: "main" as const, prescribedReps: 5, actualWeight: 255, actualReps: 5, repOut: false, slow: false };
  it("bumps +10 lower, +5 upper when crisp", () => {
    expect(reviewLift({ tm: 300, pattern: "lower", sets: [crisp] }).suggested).toBe(310);
    expect(reviewLift({ tm: 200, pattern: "upper", sets: [crisp] }).suggested).toBe(205);
  });
  it("holds on a missed set or slow single", () => {
    expect(reviewLift({ tm: 300, pattern: "lower", sets: [crisp, { ...crisp, actualReps: 4 }] }).verdict).toBe("hold");
    const r = reviewLift({ tm: 300, pattern: "lower", sets: [crisp, { ...crisp, prescribedReps: 1, actualReps: 1, actualWeight: 300, slow: true, isDeloadTop: true }] });
    expect(r.verdict).toBe("hold");
    expect(r.e1rm).toBe(300);
  });
  it("no data", () => {
    expect(reviewLift({ tm: 300, pattern: "lower", sets: [] }).verdict).toBe("no-data");
  });
  it("exit rule needs two non-gains in a row", () => {
    expect(exitRuleHit([400, 400, 395])).toBe(true);
    expect(exitRuleHit([400, 405, 400])).toBe(false);
    expect(exitRuleHit([null, 400, 400])).toBe(false);
  });
});
