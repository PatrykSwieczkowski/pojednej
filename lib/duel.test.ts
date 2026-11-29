import { describe, expect, it, vi } from "vitest";
import { fetchDuelPool, formatValue, isCorrect, nextRound, toDuelMovie, valueOf, type DuelMovie } from "./duel";

const movie = (id: number, year: number, rating: number): DuelMovie => ({
  id,
  title: `Film ${id}`,
  year,
  rating,
  poster: `https://image.tmdb.org/t/p/w300/${id}.jpg`,
});

describe("toDuelMovie", () => {
  it("keeps complete results and rounds the rating", () => {
    expect(
      toDuelMovie({ id: 1, title: " Matrix ", release_date: "1999-03-31", vote_average: 8.216, poster_path: "/m.jpg" }),
    ).toEqual({ id: 1, title: "Matrix", year: 1999, rating: 8.2, poster: "https://image.tmdb.org/t/p/w300/m.jpg" });
  });

  it("drops results without a title, a year, a rating or a safe poster", () => {
    const base = { id: 1, title: "A", release_date: "2000-01-01", vote_average: 7, poster_path: "/a.jpg" };
    expect(toDuelMovie({ ...base, id: undefined })).toBeNull();
    expect(toDuelMovie({ ...base, title: " " })).toBeNull();
    expect(toDuelMovie({ ...base, release_date: "" })).toBeNull();
    expect(toDuelMovie({ ...base, vote_average: 0 })).toBeNull();
    expect(toDuelMovie({ ...base, poster_path: null })).toBeNull();
    expect(toDuelMovie({ ...base, poster_path: "/../x.jpg" })).toBeNull();
  });
});

describe("fetchDuelPool", () => {
  it("asks TMDB for the most rated movies page by page and removes duplicates", async () => {
    const fetcher = vi.fn(async (url: string) => {
      const page = new URL(url).searchParams.get("page");
      const results =
        page === "1"
          ? [
              { id: 1, title: "A", release_date: "2000-01-01", vote_average: 7, poster_path: "/a.jpg" },
              { id: 2, title: "B", release_date: "2001-01-01", vote_average: 6 },
            ]
          : [{ id: 1, title: "A", release_date: "2000-01-01", vote_average: 7, poster_path: "/a.jpg" }];
      return new Response(JSON.stringify({ results }), { status: 200 });
    });
    const pool = await fetchDuelPool("key", fetcher as unknown as typeof fetch, 2);
    expect(pool.map((item) => item.id)).toEqual([1]);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(String(fetcher.mock.calls[0][0])).toContain("sort_by=vote_count.desc");
  });

  it("copes with a page without results", async () => {
    const fetcher = vi.fn(async () => new Response("{}", { status: 200 }));
    expect(await fetchDuelPool("key", fetcher as unknown as typeof fetch, 1)).toEqual([]);
  });
});

describe("questions", () => {
  const old = movie(1, 1990, 8.5);
  const fresh = movie(2, 2010, 6.1);

  it("checks the answer for both questions", () => {
    expect(isCorrect("older", old, fresh)).toBe(true);
    expect(isCorrect("older", fresh, old)).toBe(false);
    expect(isCorrect("rating", old, fresh)).toBe(true);
    expect(isCorrect("rating", fresh, old)).toBe(false);
  });

  it("formats the revealed value", () => {
    expect(formatValue("older", old)).toBe("1990");
    expect(formatValue("rating", fresh)).toBe("6,1 / 10");
    expect(valueOf("rating", old)).toBe(8.5);
  });
});

describe("nextRound", () => {
  it("picks two different unused movies with different values", () => {
    const pool = [movie(1, 1990, 7), movie(2, 1990, 8), movie(3, 2000, 7), movie(4, 2005, 9)];
    const values = [0.1, 0, 0, 0, 0.4, 0, 0.7];
    const random = () => values.shift() ?? 0;
    const round = nextRound(pool, new Set([4]), random);
    expect(round?.question).toBe("older");
    expect(round?.pair.map((item) => item.id)).toEqual([1, 3]);
  });

  it("starts over when every movie was used", () => {
    const pool = [movie(1, 1990, 7), movie(2, 2000, 8)];
    const values = [0.9, 0, 0.6];
    const round = nextRound(pool, new Set([1, 2]), () => values.shift() ?? 0.6);
    expect(round?.question).toBe("rating");
    expect(round?.pair.map((item) => item.id)).toEqual([1, 2]);
  });

  it("gives up when no pair can be told apart", () => {
    expect(nextRound([movie(1, 1990, 7), movie(2, 1990, 7)], new Set(), () => 0.2)).toBeNull();
    expect(nextRound([], new Set())).toBeNull();
  });
});
