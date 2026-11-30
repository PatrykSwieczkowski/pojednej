import { describe, expect, it, vi } from "vitest";
import { CATALOG, catalogStep, catalogSteps, gameTitle, movieTitle } from "./catalog";

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));

describe("title catalog", () => {
  it("splits each source into steps that cover the target", () => {
    expect(catalogSteps("movies")).toBe(25);
    expect(catalogSteps("games")).toBe(15);
    expect(CATALOG.movies.target).toBe(5000);
    expect(CATALOG.games.target).toBe(3000);
  });

  it("turns a TMDB movie into a title and keeps the original only when it differs", () => {
    expect(movieTitle({ title: "Incepcja", original_title: "Inception", release_date: "2010-07-15" })).toEqual({
      title: "Incepcja",
      year: 2010,
      originalTitle: "Inception",
    });
    expect(movieTitle({ title: "Interstellar", original_title: "Interstellar", release_date: "2014-11-05" })).toEqual({
      title: "Interstellar",
      year: 2014,
      originalTitle: undefined,
    });
    expect(movieTitle({ title: "Bez daty", release_date: "" })).toBeNull();
    expect(movieTitle({ release_date: "2000-01-01" })).toBeNull();
  });

  it("turns a RAWG game into a title and skips soundtracks and missing years", () => {
    expect(
      gameTitle({
        name: "Hades",
        released: "2020-09-17",
        platforms: [{ platform: { name: "PC" } }, { platform: { name: "Nintendo Switch" } }, { platform: {} }],
      }),
    ).toEqual({ title: "Hades", year: 2020, platform: "PC, Nintendo Switch" });
    expect(gameTitle({ name: "Hades", released: "2020-09-17", platforms: null })).toEqual({
      title: "Hades",
      year: 2020,
      platform: undefined,
    });
    expect(gameTitle({ name: "Hades Original Soundtrack", released: "2020-09-17" })).toBeNull();
    expect(gameTitle({ name: "Nowa gra", released: null })).toBeNull();
  });

  it("loads the pages of a movie step from TMDB", async () => {
    const fetcher = vi.fn((url: string) =>
      json({ results: [{ title: `Film ${new URL(url).searchParams.get("page")}`, release_date: "2001-01-01" }] }),
    );
    const first = await catalogStep("movies", "key", 0, fetcher as unknown as typeof fetch);
    expect(first.titles.map((item) => item.title)).toEqual(Array.from({ length: 10 }, (_, i) => `Film ${i + 1}`));
    expect(first.done).toBe(false);
    expect(fetcher.mock.calls[0][0]).toContain("sort_by=vote_count.desc");
    expect((await catalogStep("movies", "key", 24, fetcher as unknown as typeof fetch)).done).toBe(true);
    expect(await catalogStep("movies", "key", 30, fetcher as unknown as typeof fetch)).toEqual({
      titles: [],
      done: true,
    });
  });

  it("loads the pages of a game step from RAWG and reports its errors", async () => {
    const fetcher = vi.fn((url: string) =>
      url ? json({ results: [{ name: "Portal 2", released: "2011-04-18" }] }) : json({}),
    );
    const load = fetcher as unknown as typeof fetch;
    const step = await catalogStep("games", "key", 14, load);
    expect(step).toMatchObject({ done: true });
    expect(step.titles).toHaveLength(5);
    expect(fetcher.mock.calls[0][0]).toContain("ordering=-added");
    fetcher.mockImplementation(() => json({}));
    expect((await catalogStep("games", "key", 0, load)).titles).toEqual([]);
    fetcher.mockImplementation(() => json({}, 401));
    await expect(catalogStep("games", "key", 0, load)).rejects.toThrow("RAWG_API_KEY");
    fetcher.mockImplementation(() => json({}, 500));
    await expect(catalogStep("games", "key", 0, load)).rejects.toThrow("błędem 500");
  });
});
