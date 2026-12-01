import { describe, expect, it } from "vitest";
import {
  DETECTIVE_ATTEMPTS,
  compareMovies,
  dayIndex,
  hintValue,
  knownClues,
  pickHint,
  detectiveShare,
  money,
  solvedFeedback,
  type DetectiveGuess,
  type MovieFacts,
} from "./detective";

const movie = (overrides: Partial<MovieFacts> = {}): MovieFacts => ({
  id: 1,
  title: "Matrix",
  year: 1999,
  poster: null,
  genres: ["akcja", "sci-fi"],
  countries: ["Stany Zjednoczone"],
  directors: ["Lana Wachowski", "Lilly Wachowski"],
  animated: false,
  studios: [{ id: 1, name: "Warner Bros." }],
  cast: [
    { id: 10, name: "Keanu Reeves" },
    { id: 11, name: "Laurence Fishburne" },
  ],
  revenue: 460_000_000,
  ...overrides,
});

describe("compareMovies", () => {
  it("marks exact, close, partial and missed clues with directions", () => {
    const answer = movie();
    const feedback = compareMovies(
      movie({
        id: 2,
        year: 2003,
        genres: ["akcja", "thriller"],
        countries: ["stany zjednoczone"],
        directors: ["Chad Stahelski"],
        studios: [{ id: 2, name: "Universal Pictures" }],
        cast: [{ id: 10, name: "Keanu Reeves" }],
        revenue: 300_000_000,
      }),
      answer,
    );
    expect(feedback.year).toEqual({ value: 2003, mark: "close", direction: "down" });
    expect(feedback.genres).toEqual({ value: ["akcja", "thriller"], shared: ["akcja"], mark: "partial" });
    expect(feedback.countries.mark).toBe("match");
    expect(feedback.studios).toMatchObject({ shared: [], mark: "none" });
    expect(feedback.media).toMatchObject({ value: "liveAction", mark: "match" });
    expect(feedback.cast).toEqual({ shared: ["Keanu Reeves"], mark: "partial" });
    expect(feedback.revenue).toEqual({ value: 300_000_000, mark: "close", direction: "up" });
  });

  it("tells far years and money apart from equal ones and missing data", () => {
    const answer = movie();
    expect(compareMovies(movie({ year: 1980, revenue: 50_000_000 }), answer)).toMatchObject({
      year: { mark: "none", direction: "up" },
      revenue: { mark: "none", direction: "up" },
    });
    expect(compareMovies(movie({ revenue: 470_000_000 }), answer)).toMatchObject({
      year: { mark: "match", direction: null },
      revenue: { mark: "match", direction: null },
      genres: { mark: "match" },
    });
    expect(compareMovies(movie({ year: null, revenue: null, genres: [], cast: [] }), answer)).toMatchObject({
      year: { mark: "unknown", direction: null },
      revenue: { mark: "unknown", direction: null },
      genres: { mark: "unknown" },
      cast: { mark: "unknown" },
    });
    expect(compareMovies(movie({ cast: [{ id: 99, name: "Ktoś" }] }), answer).cast.mark).toBe("none");
  });

  it("fills a solved row with the answer itself", () => {
    expect(solvedFeedback(movie())).toMatchObject({
      year: { value: 1999, mark: "match" },
      cast: { shared: ["Keanu Reeves", "Laurence Fishburne"], mark: "match" },
      revenue: { mark: "match" },
    });
  });
});

describe("detective helpers", () => {
  it("formats money in Polish", () => {
    expect(money(null)).toBe("brak danych");
    expect(money(2_264_000_000)).toBe("2,26 mld $");
    expect(money(463_517_383)).toBe("464 mln $");
    expect(money(250_000)).toBe("250 tys. $");
  });

  it("shares colored rows without titles", () => {
    const row = (feedback = solvedFeedback(movie())): DetectiveGuess => ({
      titleId: "t",
      title: "Matrix",
      year: 1999,
      poster: null,
      correct: true,
      feedback,
    });
    const miss = row(compareMovies(movie({ year: 2003, revenue: null, cast: [] }), movie()));
    expect(detectiveShare(31, [miss, row()], true)).toBe(
      "pojednej.com 🕵️ Detektyw #31 2/8\n🟨🟩🟩⬜🟩🟩⬜\n🟩🟩🟩🟩🟩🟩🟩",
    );
    expect(detectiveShare(31, [miss], false).split("\n")[0]).toBe(
      `pojednej.com 🕵️ Detektyw #31 X/${DETECTIVE_ATTEMPTS}`,
    );
  });

  it("picks the same day index for everyone and stays in range", () => {
    expect(dayIndex("2026-12-01", 100)).toBe(dayIndex("2026-12-01", 100));
    expect(dayIndex("2026-12-01", 100)).not.toBe(dayIndex("2026-12-02", 100));
    for (const date of ["2026-01-01", "2027-05-17", "2030-12-31"]) {
      expect(dayIndex(date, 7)).toBeGreaterThanOrEqual(0);
      expect(dayIndex(date, 7)).toBeLessThan(7);
    }
    expect(dayIndex("2026-12-01", 0)).toBe(0);
  });
});

describe("detective hints", () => {
  it("reveals the next unknown clue in a fixed order and skips missing data", () => {
    const answer = movie();
    expect(pickHint(answer, [])).toEqual({ key: "year", value: "1999" });
    expect(pickHint(answer, ["year"])).toEqual({ key: "genres", value: "akcja, sci-fi" });
    expect(pickHint(answer, ["year", "genres"])).toEqual({ key: "studios", value: "Warner Bros." });
    expect(pickHint(answer, ["year", "genres", "studios"])).toEqual({ key: "cast", value: "Keanu Reeves" });
    expect(pickHint(answer, ["year", "genres", "studios", "cast"])).toEqual({
      key: "countries",
      value: "Stany Zjednoczone",
    });
    expect(pickHint(answer, ["year", "genres", "studios", "cast", "countries"])).toEqual({
      key: "media",
      value: "Aktorski",
    });
    expect(pickHint(answer, ["year", "genres", "studios", "cast", "countries", "media"])).toEqual({
      key: "revenue",
      value: "460 mln $",
    });
    expect(pickHint(answer, ["year", "genres", "studios", "cast", "countries", "media", "revenue"])).toBeNull();
    const bare = movie({
      year: null,
      genres: [],
      countries: [],
      directors: [],
      studios: [],
      animated: undefined,
      cast: [],
      revenue: null,
    });
    expect(pickHint(bare, [])).toBeNull();
    for (const key of ["year", "genres", "countries", "studios", "cast", "media", "revenue"] as const) {
      expect(hintValue(key, bare)).toBeNull();
    }
  });

  it("collects facts known from hints and exact matches", () => {
    const answer = movie();
    const solvedRow = {
      titleId: "t",
      title: "Matrix",
      year: 1999,
      poster: null,
      correct: true,
      feedback: solvedFeedback(answer),
    };
    const known = knownClues([solvedRow], [{ key: "cast", value: "Keanu Reeves" }]);
    expect(Object.fromEntries(known)).toEqual({
      cast: "Keanu Reeves",
      year: "1999",
      genres: "akcja, sci-fi",
      countries: "Stany Zjednoczone",
      studios: "Warner Bros.",
      media: "Aktorski",
      revenue: "460 mln $",
    });
    const miss = {
      ...solvedRow,
      correct: false,
      feedback: compareMovies(
        movie({
          year: 1980,
          genres: ["dramat"],
          countries: ["Polska"],
          directors: ["X"],
          studios: [],
          animated: true,
          revenue: null,
        }),
        answer,
      ),
    };
    expect(knownClues([miss], []).size).toBe(0);
  });

  it("marks hints in the shared score", () => {
    const row = {
      titleId: "t",
      title: "M",
      year: 1999,
      poster: null,
      correct: true,
      feedback: solvedFeedback(movie()),
    };
    expect(detectiveShare(31, [row], true, 2).split("\n")[0]).toBe("pojednej.com 🕵️ Detektyw #31 3/8 💡2");
  });
});
