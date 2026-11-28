import { describe, expect, it } from "vitest";
import {
  addDays,
  dateForNumber,
  EPOCH_DATE,
  formatCountdown,
  formatPolishDate,
  isIsoDate,
  msUntilNextPuzzle,
  nextWarsawMidnight,
  puzzleNumber,
  warsawDate,
} from "./date";

describe("warsawDate", () => {
  it("uses Warsaw time instead of UTC late in the evening", () => {
    expect(warsawDate(new Date("2026-11-28T23:30:00Z"))).toBe("2026-11-29");
  });

  it("keeps the same day before Warsaw midnight in summer", () => {
    expect(warsawDate(new Date("2026-07-10T21:59:59Z"))).toBe("2026-07-10");
    expect(warsawDate(new Date("2026-07-10T22:00:00Z"))).toBe("2026-07-11");
  });
});

describe("puzzle numbering", () => {
  it("starts at 1 on the epoch date", () => {
    expect(puzzleNumber(EPOCH_DATE)).toBe(1);
  });

  it("round trips between number and date", () => {
    expect(dateForNumber(puzzleNumber("2027-03-31"))).toBe("2027-03-31");
    expect(puzzleNumber(addDays(EPOCH_DATE, 141))).toBe(142);
  });

  it("counts across daylight saving changes without drift", () => {
    expect(puzzleNumber("2027-03-29") - puzzleNumber("2027-03-27")).toBe(2);
  });
});

describe("nextWarsawMidnight", () => {
  it("returns 23:00 UTC in winter", () => {
    expect(nextWarsawMidnight(new Date("2026-11-28T10:00:00Z")).toISOString()).toBe("2026-11-28T23:00:00.000Z");
  });

  it("returns 22:00 UTC in summer", () => {
    expect(nextWarsawMidnight(new Date("2026-07-10T10:00:00Z")).toISOString()).toBe("2026-07-10T22:00:00.000Z");
  });

  it("handles the night when clocks move forward", () => {
    expect(nextWarsawMidnight(new Date("2027-03-27T12:00:00Z")).toISOString()).toBe("2027-03-27T23:00:00.000Z");
    expect(nextWarsawMidnight(new Date("2027-03-28T12:00:00Z")).toISOString()).toBe("2027-03-28T22:00:00.000Z");
  });

  it("measures the remaining time", () => {
    expect(msUntilNextPuzzle(new Date("2026-11-28T22:59:00Z"))).toBe(60_000);
  });
});

describe("helpers", () => {
  it("formats the countdown", () => {
    expect(formatCountdown(3_723_000)).toBe("01:02:03");
    expect(formatCountdown(-5)).toBe("00:00:00");
  });

  it("validates ISO dates", () => {
    expect(isIsoDate("2026-02-28")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("28.11.2026")).toBe(false);
  });

  it("formats dates in Polish", () => {
    expect(formatPolishDate("2026-11-28")).toBe("28 listopada 2026");
  });
});
