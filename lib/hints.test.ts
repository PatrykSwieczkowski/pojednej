import { describe, expect, it } from "vitest";
import { availableHints, cleanClues, clueFields } from "./hints";

describe("hints", () => {
  it("builds hints in order and skips empty clues", () => {
    expect(availableHints("movies", { year: 1999 }, { director: " Wachowskie " })).toEqual([
      { label: "Rok premiery", value: "1999" },
      { label: "Reżyseria", value: "Wachowskie" },
    ]);
    expect(availableHints("music", { year: 1995, artist: "Oasis" }, undefined).map((hint) => hint.value)).toEqual([
      "1995",
      "Oasis",
    ]);
  });

  it("keeps only the clue fields of the mode, trimmed and shortened", () => {
    expect(clueFields("games").map((kind) => kind.key)).toEqual(["studio", "genre"]);
    expect(cleanClues("games", { studio: "  Mojang ", director: "x", genre: " ", extra: "y" })).toEqual({
      studio: "Mojang",
    });
    expect(cleanClues("music", { genre: "a".repeat(120) }).genre).toHaveLength(80);
    expect(cleanClues("movies", undefined)).toEqual({});
  });
});
