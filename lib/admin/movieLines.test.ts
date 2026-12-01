import { describe, expect, it } from "vitest";
import {
  blanks,
  castLine,
  castLines,
  characterName,
  decade,
  hideNames,
  hideTitle,
  plotLines,
  properNames,
  sentences,
  shorten,
  simplify,
  storyLines,
} from "./movieLines";

const actor = (name: string, character: string | null = null) => ({ name, character });
const names = (count: number) => Array.from({ length: count }, (_, index) => actor(`Aktor ${index + 1}`));

describe("castLines", () => {
  it("goes from supporting roles to the lead", () => {
    expect(castLines(names(20)).map((line) => Number(line.split(" ")[1]))).toEqual([14, 12, 10, 8, 7, 5, 3, 1]);
    expect(castLines(names(9)).map((line) => Number(line.split(" ")[1]))).toEqual([9, 8, 7, 6, 4, 3, 2, 1]);
    expect(castLines(names(7))).toHaveLength(7);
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

describe("story from a plot summary", () => {
  it("splits sentences without breaking abbreviations, initials and editor notes", () => {
    expect(
      sentences(
        "Źródło na podstawie scenariusza. Film został zrealizowany na podstawie powieści. Thomas A. Anderson (Keanu Reeves) jest m.in. hakerem[1]. Spotyka dr. Smitha. Koniec!",
      ),
    ).toEqual(["Thomas A. Anderson jest m.in. hakerem.", "Spotyka dr. Smitha.", "Koniec!"]);
  });

  it("finds proper names inside sentences and hides them in every form", () => {
    const list = ["Batman chroni miasto Gotham City.", "Policja ufa Batmanowi.", "Joker ma plan."];
    const stems = properNames(list, ["Harvey Dent", "Al"]);
    expect(stems).toEqual(["goth", "cit", "batmano", "harv", "den"]);
    expect(hideNames("Batman chroni miasto Gotham City.", stems)).toBe("___ chroni miasto ___.");
    expect(hideNames("Thomas A. Batman ratuje Harveya.", stems)).toBe("___ ratuje ___.");
    expect(hideNames("Joker ma plan, a batmanowie nie.", stems)).toBe("Joker ma plan, a batmanowie nie.");
    expect(hideNames("W tym czasie Al i Batman walczą.", ["wal", "w"])).toBe(
      "W tym czasie Al i ___ walczą.".replace("___", "Batman"),
    );
    expect(blanks("___ i ___")).toBe(2);
    expect(blanks("nic")).toBe(0);
  });

  it("picks readable sentences spread over the story", () => {
    const story = Array.from(
      { length: 12 },
      (_, index) => `Zdanie numer ${index + 1} opowiada o wydarzeniach, które dzieją się w tym filmie.`,
    );
    story[3] = "Ono krótko.";
    story[4] = "Kowalski spotyka Nowaka, Malinowskiego i Zielińskiego oraz Wiśniewskiego w porcie.";
    const lines = storyLines(story.join(" "), ["Kowalski"]);
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain("numer 1 ");
    expect(lines.some((line) => line.includes("Ono krótko"))).toBe(false);
    expect(lines.some((line) => blanks(line) > 3)).toBe(false);
    expect(storyLines("Pierwsze dość długie zdanie o bohaterze, który ratuje świat.", [])).toEqual([
      "Pierwsze dość długie zdanie o bohaterze, który ratuje świat.",
    ]);
  });
});

describe("simplify", () => {
  it("keeps short sentences and cuts long ones before a side clause", () => {
    expect(simplify("Haker odkrywa prawdę o świecie.")).toBe("Haker odkrywa prawdę o świecie.");
    const long =
      "Programista prowadzi podwójne życie i nocami włamuje się do sieci jako haker, który szuka odpowiedzi na pytanie o naturę rzeczywistości.";
    expect(simplify(long)).toBe("Programista prowadzi podwójne życie i nocami włamuje się do sieci jako haker.");
    const flat = `${"słowo ".repeat(30)}koniec`;
    expect(simplify(flat).endsWith("...")).toBe(true);
    expect(simplify(flat).length).toBeLessThanOrEqual(110);
  });
});

describe("plotLines", () => {
  const base = {
    title: "Matrix",
    originalTitle: "The Matrix",
    year: 1999,
    genres: ["akcja", "science fiction"],
    countries: ["Stany Zjednoczone", "Australia", "Kanada"],
    director: "Lana Wachowski",
    cast: [
      { name: "Keanu Reeves", character: "Neo" },
      { name: "Ktoś", character: "Morpheus's friend" },
      { name: "Laurence Fishburne", character: "Morpheus" },
      { name: "Carrie-Anne Moss", character: "Trinity" },
      { name: "Hugo Weaving", character: "Agent Smith" },
    ],
    tagline: "Witaj w Matrix",
    overview: "Haker Neo odkrywa, że świat jest symulacją sterowaną przez maszyny.",
  };
  const story = [
    "Neo wiedzie podwójne życie programisty i hakera w wielkim mieście przyszłości.",
    "Tajemniczy Morpheus proponuje mu wybór między dwiema pigułkami w opuszczonym hotelu.",
    "Okazuje się, że ludzie są hodowani przez maszyny, a świat to iluzja zwana Matrix.",
    "Załoga statku ukrywa się pod ziemią przed agentami, którzy polują na wolnych ludzi.",
    "Zdrajca z załogi sprzedaje przyjaciół agentom w zamian za powrót do wygodnej iluzji.",
    "W finale bohater pokonuje agenta i zaczyna widzieć kod, z którego zbudowany jest świat.",
  ].join(" ");

  it("starts with the setting, tells the story from Wikipedia, then names heroes and the director", () => {
    const lines = plotLines({ ...base, story });
    expect(lines[0]).toBe("Gatunek: akcja, science fiction. Lata 90., Stany Zjednoczone, Australia");
    expect(lines).toHaveLength(7);
    expect(lines.slice(1, 5).join(" ")).not.toMatch(/Neo|Morpheus|Matrix/);
    expect(lines[1]).toContain("___ wiedzie podwójne życie");
    expect(lines[5]).toBe("Bohaterowie: Neo, Morpheus, Trinity");
    expect(lines[6]).toBe("Reżyseria: Lana Wachowski");
  });

  it("falls back to the TMDB overview and the tagline when Wikipedia and the director are missing", () => {
    const lines = plotLines({ ...base, director: null, story: null });
    expect(lines).toEqual([
      "Gatunek: akcja, science fiction. Lata 90., Stany Zjednoczone, Australia",
      "Haker ___ odkrywa, że świat jest symulacją sterowaną przez maszyny.",
      "Bohaterowie: Neo, Morpheus, Trinity",
      "Hasło: Witaj w ___",
    ]);
  });

  it("skips what TMDB does not know", () => {
    expect(plotLines({ title: "X", year: 2005, genres: [], countries: [], tagline: null, overview: null })).toEqual([
      "Lata 2000.",
    ]);
    expect(
      plotLines({ title: "X", year: null, genres: ["dramat"], countries: [], tagline: null, overview: null }),
    ).toEqual(["Gatunek: dramat."]);
    expect(plotLines({ title: "X", year: null, genres: [], countries: [], tagline: null, overview: null })).toEqual([]);
  });
});
