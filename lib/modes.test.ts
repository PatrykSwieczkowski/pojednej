import { describe, expect, it } from "vitest";
import { CAST_COUNT, lineCount, shownLines, startLines } from "./modes";

describe("line modes", () => {
  it("starts the cast with three of eight actors and adds one per attempt", () => {
    expect(lineCount("cast")).toBe(CAST_COUNT);
    expect(startLines("cast")).toBe(3);
    expect(shownLines("cast", 1)).toBe(3);
    expect(shownLines("cast", 6)).toBe(8);
    expect(shownLines("cast", 9)).toBe(8);
  });

  it("keeps older six actor cast puzzles and the other modes at one line per attempt", () => {
    expect(startLines("cast", 6)).toBe(1);
    expect(shownLines("cast", 1, 6)).toBe(1);
    expect(shownLines("cast", 6, 6)).toBe(6);
    expect(lineCount("plot")).toBe(6);
    expect(shownLines("plot", 2)).toBe(2);
    expect(shownLines("music", 0)).toBe(0);
  });
});
