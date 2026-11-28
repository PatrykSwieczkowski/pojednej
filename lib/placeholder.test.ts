import { describe, expect, it } from "vitest";
import { placeholderFrame, placeholderPoster } from "./placeholder";

describe("placeholderFrame", () => {
  it("draws a numbered frame that is stable for the same seed", () => {
    const svg = placeholderFrame("movies", "matrix", 3);
    expect(svg).toContain(">3</text>");
    expect(svg).toContain("Przykładowy kadr 3 z 6");
    expect(placeholderFrame("movies", "matrix", 3)).toBe(svg);
    expect(placeholderFrame("games", "matrix", 3)).not.toBe(svg);
  });
});

describe("placeholderPoster", () => {
  it("shows the title and year without unsafe characters", () => {
    const svg = placeholderPoster("games", "seed", "Tom & <Jerry>", 1999);
    expect(svg).toContain("Tom  Jerry");
    expect(svg).toContain(">1999</text>");
  });
});
