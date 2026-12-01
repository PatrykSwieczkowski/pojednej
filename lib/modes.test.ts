import { describe, expect, it } from "vitest";
import { CAST_COUNT, PLOT_COUNT, lineCount, shownLines, startLines } from "./modes";

describe("line modes", () => {
  it("starts the cast with three of eight actors and adds one per attempt", () => {
    expect(lineCount("cast")).toBe(CAST_COUNT);
    expect(startLines("cast")).toBe(3);
    expect(shownLines("cast", 1)).toBe(3);
    expect(shownLines("cast", 6)).toBe(8);
    expect(shownLines("cast", 9)).toBe(8);
  });

  it("starts the plot with the setting and the first part of the story", () => {
    expect(lineCount("plot")).toBe(PLOT_COUNT);
    expect(startLines("plot")).toBe(2);
    expect(shownLines("plot", 1)).toBe(2);
    expect(shownLines("plot", 6)).toBe(7);
  });

  it("keeps older six actor cast puzzles and the other modes at one line per attempt", () => {
    expect(startLines("cast", 6)).toBe(1);
    expect(shownLines("cast", 1, 6)).toBe(1);
    expect(shownLines("cast", 6, 6)).toBe(6);
    expect(shownLines("plot", 2, 6)).toBe(2);
    expect(lineCount("movies")).toBe(6);
    expect(shownLines("music", 0)).toBe(0);
  });
});
