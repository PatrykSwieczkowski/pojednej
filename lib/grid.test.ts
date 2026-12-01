import { describe, expect, it } from "vitest";
import type { MovieFacts } from "./detective";
import {
  BIG_MONEY,
  boardKey,
  categoriesFrom,
  categoryParts,
  cellAnswers,
  decadeLabel,
  decadeOf,
  fits,
  gridShare,
  makeBoard,
  seeded,
  type Category,
} from "./grid";

let next = 0;
function movie(overrides: Partial<MovieFacts> = {}): MovieFacts {
  next += 1;
  return {
    id: next,
    title: `Film ${next}`,
    year: 2010,
    poster: null,
    genres: ["akcja"],
    countries: ["Stany Zjednoczone"],
    directors: [`Reżyser ${next}`],
    cast: [{ id: 9000 + next, name: `Aktor ${next}` }],
    revenue: null,
    ...overrides,
  };
}

const star = (id: number, name: string) => ({ id, name });

function richPool() {
  const pool: MovieFacts[] = [];
  const people = [
    { ...star(1, "Hugh Jackman"), photo: "https://image.tmdb.org/t/p/w185/hugh.jpg" },
    star(2, "Zoe Saldaña"),
    star(3, "Mark Ruffalo"),
    star(4, "Cate Blanchett"),
  ];
  for (const person of people) {
    for (let index = 0; index < 12; index++) {
      pool.push(
        movie({
          cast: [person, star(100 + index, `Epizod ${index}`)],
          year: 1990 + (index % 3) * 10,
          genres: index % 2 ? ["akcja", "przygodowy"] : ["dramat", "przygodowy"],
          countries: index % 4 === 0 ? ["Wielka Brytania"] : ["Stany Zjednoczone"],
          directors: [index < 6 ? "James Cameron" : "Ridley Scott"],
          directorPhotos: [index === 0 ? "https://image.tmdb.org/t/p/w185/cameron.jpg" : null],
          revenue: index % 3 === 0 ? BIG_MONEY + 1 : 10_000_000,
          oscar: index % 2 === 0,
        }),
      );
    }
  }
  return pool;
}

describe("grid categories", () => {
  it("checks every kind of category", () => {
    const film = movie({
      year: 2014,
      genres: ["sci-fi"],
      countries: ["Wielka Brytania"],
      directors: ["Christopher Nolan"],
      cast: [star(7, "Matthew McConaughey")],
      revenue: BIG_MONEY,
    });
    const cases: [Category, boolean][] = [
      [{ kind: "actor", value: "7", label: "" }, true],
      [{ kind: "actor", value: "8", label: "" }, false],
      [{ kind: "director", value: "Christopher Nolan", label: "" }, true],
      [{ kind: "decade", value: "2010", label: "" }, true],
      [{ kind: "decade", value: "2000", label: "" }, false],
      [{ kind: "genre", value: "sci-fi", label: "" }, true],
      [{ kind: "country", value: "Wielka Brytania", label: "" }, true],
      [{ kind: "money", value: String(BIG_MONEY), label: "" }, true],
      [{ kind: "oscar", value: "won", label: "" }, false],
    ];
    for (const [category, expected] of cases) expect(fits(film, category)).toBe(expected);
    expect(fits(movie({ year: null, revenue: null }), { kind: "money", value: "", label: "" })).toBe(false);
    expect(decadeOf(null)).toBeNull();
    expect(decadeLabel(1990)).toBe("lata 90.");
    expect(decadeLabel(2010)).toBe("lata 2010.");
  });

  it("builds categories only from people and traits that show up often enough", () => {
    const categories = categoriesFrom(richPool());
    const kinds = new Set(categories.map((category) => category.kind));
    expect(kinds).toEqual(new Set(["actor", "liveAction", "decade", "era", "genre", "country", "money", "oscar"]));
    expect(categories).toContainEqual({
      kind: "actor",
      value: "1",
      label: "z udziałem: Hugh Jackman",
      image: "https://image.tmdb.org/t/p/w185/hugh.jpg",
    });
    expect(categories).toContainEqual({ kind: "actor", value: "2", label: "z udziałem: Zoe Saldaña", image: null });
    expect(categories).toContainEqual({ kind: "oscar", value: "won", label: "zdobył Oscara" });
    expect(categories).toContainEqual({ kind: "decade", value: "2000", label: "lata 2000." });
    expect(categories.some((category) => category.label.includes("Epizod"))).toBe(false);
    expect(categories.some((category) => category.value === "Stany Zjednoczone")).toBe(false);
    expect(categoriesFrom([movie({ year: null })])).toEqual([]);
  });

  it("splits labels for headers", () => {
    expect(categoryParts({ kind: "actor", value: "1", label: "z udziałem: Hugh Jackman" })).toEqual({
      kind: "Aktor",
      text: "Hugh Jackman",
    });
    expect(categoryParts({ kind: "oscar", value: "won", label: "zdobył Oscara" })).toEqual({
      kind: "Nagroda",
      text: "zdobył Oscara",
    });
    expect(categoryParts({ kind: "decade", value: "1990", label: "lata 90." })).toEqual({
      kind: "Dekada",
      text: "lata 90.",
    });
  });
});

describe("making a board", () => {
  it("puts people in rows and traits in columns with at least three answers per cell", () => {
    const pool = richPool();
    const board = makeBoard(pool, "2026-12-01")!;
    expect(board.rows).toHaveLength(2);
    expect(board.cols).toHaveLength(2);
    expect(
      board.rows.every((row) => row.kind === "actor" || row.kind === "animated" || row.kind === "liveAction"),
    ).toBe(true);
    expect(board.cols.every((col) => !["actor", "director"].includes(col.kind))).toBe(true);
    expect(board.cols.filter((col) => col.kind === "genre").length).toBeLessThanOrEqual(2);
    for (const row of board.rows)
      for (const col of board.cols) expect(cellAnswers(pool, row, col).length).toBeGreaterThanOrEqual(3);
    expect(boardKey(makeBoard(pool, "2026-12-01")!)).toBe(boardKey(board));
    expect(boardKey(makeBoard(pool, "2026-12-01:reroll")!)).not.toBe(boardKey(board));
  });

  it("never returns the current board when rerolling", () => {
    const pool = richPool();
    const current = makeBoard(pool, "2026-12-01:reroll")!;
    const reordered = { rows: [...current.rows].reverse(), cols: [...current.cols].reverse() };
    expect(boardKey(reordered)).toBe(boardKey(current));
    const rerolled = makeBoard(pool, "2026-12-01:reroll", reordered);
    expect(rerolled).not.toBeNull();
    expect(boardKey(rerolled!)).not.toBe(boardKey(current));
    for (const row of rerolled!.rows)
      for (const col of rerolled!.cols) expect(cellAnswers(pool, row, col).length).toBeGreaterThanOrEqual(3);
  });

  it("gives up without enough people or traits", () => {
    expect(makeBoard([movie()], "2026-12-01")).toBeNull();
    const onlyPeople = Array.from({ length: 6 }, () => movie({ cast: [star(1, "A")], year: null, genres: [] }));
    expect(makeBoard(onlyPeople, "2026-12-01")).toBeNull();
  });

  it("makes a repeatable random sequence from a seed", () => {
    const a = seeded("x");
    const b = seeded("x");
    const values = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(values);
    expect(values.every((value) => value >= 0 && value < 1)).toBe(true);
  });
});

describe("grid share", () => {
  it("draws the filled cells without titles", () => {
    const filled = [true, false, true, false, false, false, false, false, true];
    expect(gridShare(31, filled, 9, 3)).toBe("pojednej.com 🎞️ Siatka #31 3/9 (9 prób)\n🟩⬛🟩\n⬛⬛⬛\n⬛⬛🟩");
    expect(gridShare(32, [true, false, false, true], 3)).toBe("pojednej.com 🎞️ Siatka #32 2/4 (3 prób)\n🟩⬛\n⬛🟩");
  });
});
