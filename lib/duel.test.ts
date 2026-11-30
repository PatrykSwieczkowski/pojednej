import { describe, expect, it, vi } from "vitest";
import {
  QUESTIONS,
  farEnough,
  DUEL_KINDS,
  fetchDuelPool,
  isDuelKind,
  formatValue,
  isCorrect,
  nextRound,
  toDuelMovie,
  valueOf,
  withDetails,
  type DuelMovie,
} from "./duel";

const movie = (id: number, year: number, rating: number, extra: Partial<DuelMovie> = {}): DuelMovie => ({
  id,
  title: `Film ${id}`,
  year,
  rating,
  votes: id * 100,
  poster: `https://image.tmdb.org/t/p/w300/${id}.jpg`,
  ...extra,
});

describe("toDuelMovie", () => {
  it("keeps complete results and rounds the rating", () => {
    expect(
      toDuelMovie({
        id: 1,
        title: " Matrix ",
        release_date: "1999-03-31",
        vote_average: 8.216,
        vote_count: 25000.4,
        poster_path: "/m.jpg",
      }),
    ).toEqual({
      id: 1,
      title: "Matrix",
      year: 1999,
      rating: 8.2,
      votes: 25000,
      poster: "https://image.tmdb.org/t/p/w780/m.jpg",
    });
  });

  it("drops results without a title, a year, a rating or a safe poster", () => {
    const base = { id: 1, title: "A", release_date: "2000-01-01", vote_average: 7, poster_path: "/a.jpg" };
    expect(toDuelMovie(base)?.votes).toBe(0);
    expect(toDuelMovie({ ...base, id: undefined })).toBeNull();
    expect(toDuelMovie({ ...base, title: " " })).toBeNull();
    expect(toDuelMovie({ ...base, release_date: "" })).toBeNull();
    expect(toDuelMovie({ ...base, vote_average: 0 })).toBeNull();
    expect(toDuelMovie({ ...base, poster_path: null })).toBeNull();
    expect(toDuelMovie({ ...base, poster_path: "/../x.jpg" })).toBeNull();
  });
});

describe("withDetails", () => {
  it("adds runtime and money only when TMDB knows them", () => {
    const base = movie(1, 2000, 7);
    expect(withDetails(base, { runtime: 136, budget: 63_000_000, revenue: 463_517_383 })).toMatchObject({
      runtime: 136,
      budget: 63_000_000,
      revenue: 463_517_383,
    });
    expect(withDetails(base, { runtime: 0, budget: 1, revenue: null })).toEqual(base);
  });
});

describe("fetchDuelPool", () => {
  it("asks TMDB for the most rated movies, removes duplicates and adds the details", async () => {
    const fetcher = vi.fn(async (url: string) => {
      const address = new URL(url);
      if (address.pathname.startsWith("/3/movie/")) {
        if (address.pathname.endsWith("/3")) return new Response("{}", { status: 500 });
        return new Response(JSON.stringify({ runtime: 120, revenue: 5_000_000 }), { status: 200 });
      }
      const page = address.searchParams.get("page");
      const one = { id: 1, title: "A", release_date: "2000-01-01", vote_average: 7, poster_path: "/a.jpg" };
      const three = { id: 3, title: "C", release_date: "2002-01-01", vote_average: 6, poster_path: "/c.jpg" };
      const results =
        page === "1" ? [one, { id: 2, title: "B", release_date: "2001-01-01", vote_average: 6 }, three] : [one];
      return new Response(JSON.stringify({ results }), { status: 200 });
    });
    const pool = await fetchDuelPool("key", "live", fetcher as unknown as typeof fetch, 2);
    expect(pool.map((item) => item.id)).toEqual([1, 3]);
    expect(pool[0]).toMatchObject({ runtime: 120, revenue: 5_000_000 });
    expect(pool[1].runtime).toBeUndefined();
    expect(String(fetcher.mock.calls[0][0])).toContain("sort_by=vote_count.desc");
    expect(String(fetcher.mock.calls[0][0])).toContain("without_genres=16");
  });

  it("takes only animated movies for the animated game and stops at its size", async () => {
    const fetcher = vi.fn(async (url: string) => {
      const address = new URL(url);
      if (address.pathname.startsWith("/3/movie/")) return new Response("{}", { status: 200 });
      const page = Number(address.searchParams.get("page"));
      const results = Array.from({ length: 20 }, (_, index) => ({
        id: page * 100 + index,
        title: `Film ${page}-${index}`,
        release_date: "2010-01-01",
        vote_average: 7,
        poster_path: "/p.jpg",
      }));
      return new Response(JSON.stringify({ results }), { status: 200 });
    });
    const pool = await fetchDuelPool("key", "animated", fetcher as unknown as typeof fetch);
    expect(pool).toHaveLength(DUEL_KINDS.animated.size);
    const pages = fetcher.mock.calls.map(([url]) => String(url)).filter((url) => url.includes("discover"));
    expect(pages).toHaveLength(DUEL_KINDS.animated.size / 20);
    expect(pages[0]).toContain("with_genres=16");
    expect(isDuelKind("animated")).toBe(true);
    expect(isDuelKind("horror")).toBe(false);
  });

  it("copes with a page without results", async () => {
    const fetcher = vi.fn(async () => new Response("{}", { status: 200 }));
    expect(await fetchDuelPool("key", "live", fetcher as unknown as typeof fetch, 1)).toEqual([]);
  });
});

describe("questions", () => {
  const old = movie(1, 1990, 8.5, { runtime: 95, revenue: 2_500_000_000, budget: 200_000_000 });
  const fresh = movie(2, 2010, 6.1, { runtime: 136, revenue: 80_000_000, budget: 20_000_000 });

  it("checks the answer for every question", () => {
    const winners: Record<string, DuelMovie> = {
      older: old,
      newer: fresh,
      rating: old,
      votes: fresh,
      longer: fresh,
      shorter: old,
      revenue: old,
      budget: old,
    };
    for (const [question, winner] of Object.entries(winners)) {
      const loser = winner === old ? fresh : old;
      expect(isCorrect(question as keyof typeof QUESTIONS, winner, loser)).toBe(true);
      expect(isCorrect(question as keyof typeof QUESTIONS, loser, winner)).toBe(false);
    }
  });

  it("formats the revealed value", () => {
    expect(formatValue("older", old)).toBe("1990");
    expect(formatValue("rating", fresh)).toBe("6,1 / 10");
    expect(formatValue("votes", fresh)).toMatch(/^200 ocen$/);
    expect(formatValue("longer", fresh)).toBe("2 h 16 min");
    expect(formatValue("revenue", old)).toBe("2,50 mld $");
    expect(formatValue("budget", fresh)).toBe("20 mln $");
    expect(formatValue("budget", movie(3, 2000, 5))).toBe("0 mln $");
    expect(valueOf("rating", old)).toBe(8.5);
  });
});

describe("money questions", () => {
  it("compares profit, return on budget and popularity", () => {
    const hit = movie(1, 2000, 7, { budget: 20_000_000, revenue: 200_000_000, popularity: 80 });
    const flop = movie(2, 2000, 7, { budget: 100_000_000, revenue: 60_000_000, popularity: 12.4 });
    expect(isCorrect("profit", hit, flop)).toBe(true);
    expect(isCorrect("roi", hit, flop)).toBe(true);
    expect(isCorrect("popularity", flop, hit)).toBe(false);
    expect(formatValue("profit", flop)).toBe("-40 mln $");
    expect(formatValue("roi", hit)).toBe("10,0× budżetu");
    expect(formatValue("popularity", flop)).toBe("12 pkt");
    expect(valueOf("profit", movie(3, 2000, 7))).toBeUndefined();
    expect(farEnough("roi", hit, flop)).toBe(true);
    expect(
      toDuelMovie({
        id: 5,
        title: "P",
        release_date: "2001-01-01",
        vote_average: 6,
        poster_path: "/p.jpg",
        popularity: 33.33,
      })?.popularity,
    ).toBe(33.3);
  });
});

describe("farEnough", () => {
  it("asks only about differences a player can tell", () => {
    expect(farEnough("longer", movie(1, 2000, 7, { runtime: 93 }), movie(2, 2000, 7, { runtime: 91 }))).toBe(false);
    expect(farEnough("longer", movie(1, 2000, 7, { runtime: 98 }), movie(2, 2000, 7, { runtime: 91 }))).toBe(true);
    expect(farEnough("rating", movie(1, 2000, 7.1), movie(2, 2000, 7.3))).toBe(false);
    expect(farEnough("votes", movie(10, 2000, 7), movie(11, 2000, 7))).toBe(false);
    expect(farEnough("revenue", movie(1, 2000, 7, { revenue: 100 }), movie(2, 2000, 7))).toBe(false);
    expect(farEnough("older", movie(1, 2000, 7), movie(2, 2001, 7))).toBe(true);
    expect(farEnough("votes", movie(1, 2000, 7, { votes: 0 }), movie(2, 2000, 7, { votes: 0 }))).toBe(false);
  });
});

describe("nextRound", () => {
  it("asks only what both movies know, with different answers and a new question each time", () => {
    const pool = [
      movie(1, 1990, 7, { runtime: 100 }),
      movie(2, 1990, 8, { runtime: 120 }),
      movie(3, 2000, 7),
      movie(4, 2005, 9),
    ];
    let previous: ReturnType<typeof nextRound> = null;
    const asked = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const round = nextRound(pool, new Set([4]), Math.random, previous?.question);
      expect(round).not.toBeNull();
      const [a, b] = round!.pair;
      expect(a.id).not.toBe(b.id);
      expect(valueOf(round!.question, a)).toBeDefined();
      expect(farEnough(round!.question, a, b)).toBe(true);
      expect(round!.question).not.toBe(previous?.question);
      expect(["revenue", "budget"]).not.toContain(round!.question);
      asked.add(round!.question);
      previous = round;
    }
    expect(asked).toEqual(new Set(["older", "newer", "rating", "ratingLow", "votes", "votesLow", "longer", "shorter"]));
  });

  it("gives up when no pair can be told apart", () => {
    const twins = [movie(1, 1990, 7, { votes: 5 }), movie(2, 1990, 7, { votes: 5 })];
    expect(nextRound(twins, new Set(), () => 0.3)).toBeNull();
    expect(nextRound([], new Set())).toBeNull();
  });
});
