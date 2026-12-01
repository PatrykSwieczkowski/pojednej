import { afterEach, describe, expect, it, vi } from "vitest";

const cache = vi.hoisted(() => ({ life: vi.fn() }));
const tmdb = vi.hoisted(() => ({ findId: vi.fn(), facts: vi.fn(), pool: vi.fn(), titles: vi.fn() }));

vi.mock("next/cache", () => ({ cacheLife: cache.life }));
vi.mock("./admin/tmdb", () => ({ findMovieId: tmdb.findId }));
vi.mock("./movieFacts", () => ({ fetchFacts: tmdb.facts }));
vi.mock("./duelPool", () => ({ loadDuelPool: tmdb.pool }));
vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    query = tmdb.titles;
  },
}));
vi.mock("@/convex/_generated/api", () => ({ api: { game: { titles: "game:titles" } } }));

const { loadFacts, loadTitleFacts } = await import("./detectivePool");
const { loadDetectiveCandidates, matchCandidates } = await import("./detectiveCandidates");

const facts = { id: 603, title: "Matrix" };
const duel = (id: number, title: string, year: number) => ({ id, title, year, rating: 7, votes: 1, poster: "" });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("detective pool", () => {
  it("keeps facts for weeks and retries soon when TMDB fails or the key is missing", async () => {
    vi.stubEnv("TMDB_API_KEY", " key ");
    tmdb.facts.mockResolvedValue(facts);
    expect(await loadFacts(603)).toBe(facts);
    expect(tmdb.facts).toHaveBeenCalledWith("key", 603);
    expect(cache.life).toHaveBeenLastCalledWith("weeks");
    tmdb.facts.mockRejectedValue(new Error("down"));
    expect(await loadFacts(603)).toBeNull();
    expect(cache.life).toHaveBeenLastCalledWith("minutes");
    vi.stubEnv("TMDB_API_KEY", "");
    expect(await loadFacts(603)).toBeNull();
    expect(cache.life).toHaveBeenLastCalledWith("minutes");
  });

  it("finds a title in TMDB before loading its facts", async () => {
    vi.stubEnv("TMDB_API_KEY", "key");
    tmdb.findId.mockResolvedValue(603);
    tmdb.facts.mockResolvedValue(facts);
    expect(await loadTitleFacts("Matrix", "The Matrix", 1999)).toBe(facts);
    expect(tmdb.findId).toHaveBeenCalledWith("key", { title: "Matrix", originalTitle: "The Matrix", year: 1999 });
    tmdb.findId.mockResolvedValue(null);
    expect(await loadTitleFacts("Nieznany", null, 2000)).toBeNull();
    expect(tmdb.findId).toHaveBeenLastCalledWith("key", { title: "Nieznany", originalTitle: undefined, year: 2000 });
    tmdb.findId.mockRejectedValue(new Error("down"));
    expect(await loadTitleFacts("Matrix", null, 1999)).toBeNull();
    vi.stubEnv("TMDB_API_KEY", "");
    expect(await loadTitleFacts("Matrix", null, 1999)).toBeNull();
  });
});

describe("detective candidates", () => {
  it("keeps popular movies that players can type, matched by title and year", () => {
    const titles = [
      { id: "t1", title: "Matrix", originalTitle: "The Matrix", year: 1999 },
      { id: "t2", title: "Incepcja", originalTitle: "Inception", year: 2010 },
      { id: "t3", title: "Inny film", year: 2001 },
    ];
    expect(
      matchCandidates(
        [
          duel(27205, "Incepcja", 2010),
          duel(603, "Matrix", 1998),
          duel(5, "Matrix", 2015),
          duel(604, "Matrix", 1999),
          duel(9, "Brak", 2000),
        ],
        titles,
      ),
    ).toEqual([
      { tmdbId: 603, titleId: "t1" },
      { tmdbId: 27205, titleId: "t2" },
    ]);
  });

  it("joins both higher or lower pools with the title base", async () => {
    vi.stubEnv("NEXT_PUBLIC_CONVEX_URL", "http://127.0.0.1:3210");
    tmdb.pool.mockImplementation(async (kind: string) => (kind === "live" ? [duel(603, "Matrix", 1999)] : []));
    tmdb.titles.mockResolvedValue([{ id: "t1", title: "Matrix", year: 1999 }]);
    expect(await loadDetectiveCandidates()).toEqual([{ tmdbId: 603, titleId: "t1" }]);
    expect(cache.life).toHaveBeenLastCalledWith("days");
    tmdb.titles.mockResolvedValue([]);
    expect(await loadDetectiveCandidates()).toEqual([]);
    expect(cache.life).toHaveBeenLastCalledWith("minutes");
    vi.stubEnv("NEXT_PUBLIC_CONVEX_URL", "");
    expect(await loadDetectiveCandidates()).toEqual([]);
  });
});
