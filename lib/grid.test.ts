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
  gridBuilderOptions,
  fits,
  gridShare,
  makeBoard,
  resolveGridBoard,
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
  it("offers only compatible categories and resolves canonical choices", () => {
    const tom = star(10, "Tom Holland");
    const coStar = star(11, "Zendaya");
    const pool = Array.from({ length: 20 }, (_, index) =>
      movie({
        cast: [tom, coStar],
        year: 2020 + (index % 3),
        genres: ["akcja"],
        studios: [{ id: 1, name: "Marvel Studios", logo: "/marvel.png" }],
      }),
    );
    const options = gridBuilderOptions(pool);
    const tomKey = "actor:10";
    expect(options.rows.map((category) => category.value)).toContain("10");
    expect(options.rows.map((category) => category.value)).toContain("Marvel");
    expect(options.cols.map((category) => category.value)).toContain("Marvel");
    expect(options.cols.map((category) => category.value)).toContain("10");
    expect(options.cols.some((category) => category.value === "1980")).toBe(false);
    expect(options.matches).toContainEqual({ row: tomKey, col: "studio:Marvel", answers: 20 });
    expect(options.matches).toContainEqual({ row: "studio:Marvel", col: tomKey, answers: 20 });
    expect(
      resolveGridBoard(
        pool,
        [
          { kind: "actor", value: "10", label: "untrusted" },
          { kind: "actor", value: "11", label: "untrusted" },
        ],
        [
          { kind: "era", value: "from-2020", label: "untrusted" },
          { kind: "studio", value: "Marvel", label: "untrusted" },
        ],
      ),
    ).toMatchObject({
      rows: [{ label: "z udziałem: Tom Holland" }, { label: "z udziałem: Zendaya" }],
      cols: [{ value: "from-2020" }, { image: "/marvel.png" }],
    });
    expect(
      resolveGridBoard(
        pool,
        [
          { kind: "actor", value: "10", label: "Tom" },
          { kind: "actor", value: "11", label: "Zendaya" },
        ],
        [
          { kind: "decade", value: "1980", label: "lata 80." },
          { kind: "studio", value: "Marvel", label: "studio: Marvel" },
        ],
      ),
    ).toBeNull();
  });

  it("puts people in rows and traits in columns with at least three answers per cell", () => {
    const pool = richPool();
    const board = makeBoard(pool, "2026-12-01")!;
    expect(board.rows).toHaveLength(2);
    expect(board.cols).toHaveLength(2);
    expect(board.rows.every((row) => row.kind === "actor")).toBe(true);
    expect(board.cols.every((col) => !["actor", "director"].includes(col.kind))).toBe(true);
    expect(board.cols.filter((col) => col.kind === "genre").length).toBeLessThanOrEqual(2);
    for (const row of board.rows)
      for (const col of board.cols) expect(cellAnswers(pool, row, col).length).toBeGreaterThanOrEqual(3);
    expect(boardKey(makeBoard(pool, "2026-12-01")!)).toBe(boardKey(board));
    expect(boardKey(makeBoard(pool, "2026-12-01:reroll")!)).not.toBe(boardKey(board));
  });

  it("favors popular studios while keeping actors in the rows", () => {
    const pool = richPool().map((film, index) => ({ ...film, studios: [{ id: index + 1, name: "Warner Bros." }] }));
    const studioBoards = Array.from({ length: 16 }, (_, index) => makeBoard(pool, `studio-${index}`)!).filter((board) =>
      board.cols.some((col) => col.kind === "studio"),
    );
    expect(studioBoards.length).toBeGreaterThanOrEqual(7);
    expect(studioBoards.every((board) => board.rows.every((row) => row.kind === "actor"))).toBe(true);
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
