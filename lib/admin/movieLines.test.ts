import { describe, expect, it } from "vitest";
import { castLine, castLines, characterName, decade, hideTitle, plotLines, shorten } from "./movieLines";

const actor = (name: string, character: string | null = null) => ({ name, character });
const names = (count: number) => Array.from({ length: count }, (_, index) => actor(`Aktor ${index + 1}`));

describe("castLines", () => {
  it("goes from supporting roles to the lead", () => {
    expect(castLines(names(20))).toEqual(["Aktor 12", "Aktor 10", "Aktor 8", "Aktor 5", "Aktor 3", "Aktor 1"]);
    expect(castLines(names(7))).toEqual(["Aktor 7", "Aktor 6", "Aktor 5", "Aktor 3", "Aktor 2", "Aktor 1"]);
  });

  it("keeps a short cast in reverse order without duplicates", () => {
    expect(castLines([actor("A"), actor("B"), actor("A"), actor("C")])).toEqual(["C", "B", "A"]);
    expect(castLines([])).toEqual([]);
  });

  it("writes the role next to the actor like end credits", () => {
    expect(castLine(actor("Keanu Reeves", "Neo"))).toBe("Keanu Reeves jako Neo");
    expect(castLine(actor("Hugo Weaving", "Agent Smith (voice)"))).toBe("Hugo Weaving jako Agent Smith");
    expect(castLine(actor("Ktoś", "Thomas Anderson / Neo"))).toBe("Ktoś jako Thomas Anderson");
    expect(castLine(actor("Sam Siebie", "Himself"))).toBe("Sam Siebie");
    expect(characterName(null)).toBeNull();
  });
});

describe("plot helpers", () => {
  it("names the decade the Polish way", () => {
    expect(decade(1994)).toBe("Lata 90.");
    expect(decade(2003)).toBe("Lata 2000.");
    expect(decade(2019)).toBe("Lata 2010.");
  });

  it("shortens long text at a word boundary", () => {
    expect(shorten("  krótki   tekst ")).toBe("krótki tekst");
    const long = `${"słowo ".repeat(40)}koniec`;
    const cut = shorten(long, 40);
    expect(cut.length).toBeLessThanOrEqual(40);
    expect(cut.endsWith("słowo...")).toBe(true);
    expect(shorten("a".repeat(50), 20)).toBe(`${"a".repeat(17)}...`);
  });

  it("hides the title and its longer words", () => {
    expect(hideTitle("Matrix to symulacja, a w matrixie żyją ludzie.", ["Matrix"])).toBe(
      "___ to symulacja, a w ___ żyją ludzie.",
    );
    expect(hideTitle("Władca Pierścieni wraca. Pierścień to klucz.", ["Władca Pierścieni"])).toBe(
      "___ wraca. ___ to klucz.",
    );
    expect(hideTitle("Gdzie jest Nemo, pyta Nemo.", ["Gdzie jest Nemo"])).toBe("___, pyta ___.");
    expect(hideTitle("Gdzie Szukać", ["Gdzie Szukać", " "])).toBe("___");
  });
});

describe("plotLines", () => {
  it("builds clues from general to specific", () => {
    expect(
      plotLines({
        title: "Matrix",
        year: 1999,
        genres: ["akcja", "science fiction"],
        countries: ["Stany Zjednoczone", "Australia", "Kanada"],
        keywords: ["hacker", "simulation", "chosen one", "rebellion", "kung fu", "dystopia", "extra"],
        tagline: "Witaj w Matrix",
        overview: "Haker odkrywa, że świat to Matrix.",
      }),
    ).toEqual([
      "Gatunek: akcja, science fiction",
      "Lata 90., produkcja: Stany Zjednoczone, Australia",
      "Słowa kluczowe: hacker, simulation, chosen one",
      "Słowa kluczowe: rebellion, kung fu, dystopia",
      "Hasło: Witaj w ___",
      "Opis: Haker odkrywa, że świat to ___.",
    ]);
  });

  it("skips what TMDB does not know", () => {
    expect(
      plotLines({
        title: "X",
        year: 2005,
        genres: [],
        countries: [],
        keywords: ["one"],
        tagline: null,
        overview: null,
      }),
    ).toEqual(["Lata 2000.", "Słowa kluczowe: one"]);
    expect(
      plotLines({ title: "X", year: null, genres: [], countries: [], keywords: [], tagline: null, overview: null }),
    ).toEqual([]);
  });
});
