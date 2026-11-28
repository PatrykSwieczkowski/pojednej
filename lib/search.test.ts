import { describe, expect, it } from "vitest";
import { createIndex, editDistance, formatTitle, normalize, search, type TitleEntry } from "./search";

describe("songs", () => {
  it("finds a song by its artist and shows the artist next to the title", () => {
    const song = { id: "s", title: "Bohemian Rhapsody", year: 1975, artist: "Queen" };
    const index = createIndex([song, { id: "t", title: "Imagine", year: 1971, artist: "John Lennon" }]);
    expect(search(index, "queen").map((entry) => entry.id)).toEqual(["s"]);
    expect(search(index, "bohemian").map((entry) => entry.id)).toEqual(["s"]);
    expect(formatTitle(song)).toBe("Bohemian Rhapsody (Queen, 1975)");
  });
});

const titles: TitleEntry[] = [
  { id: "1", title: "Ojciec chrzestny", originalTitle: "The Godfather", year: 1972 },
  { id: "2", title: "Ojciec chrzestny II", originalTitle: "The Godfather Part II", year: 1974 },
  { id: "3", title: "Miś", year: 1981 },
  { id: "4", title: "Seksmisja", year: 1984 },
  {
    id: "5",
    title: "Władca Pierścieni: Drużyna Pierścienia",
    originalTitle: "The Lord of the Rings: The Fellowship of the Ring",
    year: 2001,
  },
  {
    id: "6",
    title: "Wiedźmin 3: Dziki Gon",
    originalTitle: "The Witcher 3: Wild Hunt",
    year: 2015,
    platform: "PC, PS4, Xbox One",
  },
  { id: "7", title: "Matrix", originalTitle: "The Matrix", year: 1999 },
  { id: "8", title: "Szybcy i wściekli", originalTitle: "The Fast and the Furious", year: 2001 },
];

const index = createIndex(titles);
const ids = (query: string) => search(index, query).map((entry) => entry.id);

describe("normalize", () => {
  it("removes Polish diacritics and punctuation", () => {
    expect(normalize("Władca Pierścieni: Drużyna!")).toBe("wladca pierscieni druzyna");
    expect(normalize("  Łódź & Kraków ")).toBe("lodz and krakow");
  });
});

describe("editDistance", () => {
  it("counts edits and swapped letters", () => {
    expect(editDistance("matrix", "matrix")).toBe(0);
    expect(editDistance("matirx", "matrix")).toBe(1);
    expect(editDistance("kot", "pies")).toBe(4);
  });

  it("stops early above the limit", () => {
    expect(editDistance("abcdefgh", "zzzzzzzz", 2)).toBe(3);
    expect(editDistance("a", "abcdef", 2)).toBe(3);
  });
});

describe("search", () => {
  it("finds titles without Polish characters", () => {
    expect(ids("wiedzmin")[0]).toBe("6");
    expect(ids("mis")[0]).toBe("3");
  });

  it("finds titles by their original name", () => {
    expect(ids("godfather")).toEqual(["1", "2"]);
    expect(ids("witcher wild")[0]).toBe("6");
  });

  it("tolerates typos", () => {
    expect(ids("seksmisia")[0]).toBe("4");
    expect(ids("matirx")[0]).toBe("7");
    expect(ids("druzna pierscienia")[0]).toBe("5");
  });

  it("prefers an exact title over longer ones", () => {
    expect(ids("ojciec chrzestny")[0]).toBe("1");
  });

  it("matches the start of the last word while typing", () => {
    expect(ids("szybcy i wsc")[0]).toBe("8");
  });

  it("filters by year when one is typed", () => {
    expect(ids("ojciec chrzestny 1974")).toEqual(["2"]);
    expect(ids("1999")).toEqual([]);
  });

  it("returns nothing for empty or unrelated queries", () => {
    expect(ids("   ")).toEqual([]);
    expect(ids("xyzxyz")).toEqual([]);
  });

  it("respects the result limit", () => {
    expect(search(index, "the", 2)).toHaveLength(2);
  });
});

describe("formatTitle", () => {
  it("adds the year", () => {
    expect(formatTitle(titles[2])).toBe("Miś (1981)");
  });
});
