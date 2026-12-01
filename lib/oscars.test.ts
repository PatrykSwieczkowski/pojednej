import { afterEach, describe, expect, it, vi } from "vitest";

const cache = vi.hoisted(() => ({ life: vi.fn() }));
vi.mock("next/cache", () => ({ cacheLife: cache.life }));

const { fetchOscarWinners, loadOscarWinners } = await import("./oscars");

const reply = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));

afterEach(() => {
  vi.unstubAllGlobals();
  cache.life.mockReset();
});

describe("Oscar winners", () => {
  it("asks Wikidata for films with an Academy Award and keeps their TMDB ids", async () => {
    const fetcher = vi.fn(() =>
      reply({
        results: {
          bindings: [
            { tmdb: { value: "603" } },
            { tmdb: { value: "13" } },
            { tmdb: { value: "603" } },
            { tmdb: { value: "abc" } },
            {},
          ],
        },
      }),
    );
    expect(await fetchOscarWinners(fetcher as never)).toEqual([13, 603]);
    const url = new URL(String((fetcher.mock.calls[0] as unknown[])[0]));
    expect(url.hostname).toBe("query.wikidata.org");
    expect(url.searchParams.get("query")).toContain("wd:Q19020");
    expect(await fetchOscarWinners((() => reply({})) as never)).toEqual([]);
    await expect(fetchOscarWinners((() => reply({}, 503)) as never)).rejects.toThrow("503");
  });

  it("keeps the list for weeks and retries soon when Wikidata fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => reply({ results: { bindings: [{ tmdb: { value: "603" } }] } })),
    );
    expect(await loadOscarWinners()).toEqual([603]);
    expect(cache.life).toHaveBeenLastCalledWith("weeks");
    vi.stubGlobal(
      "fetch",
      vi.fn(() => reply({ results: { bindings: [] } })),
    );
    expect(await loadOscarWinners()).toEqual([]);
    expect(cache.life).toHaveBeenLastCalledWith("minutes");
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("down"))),
    );
    expect(await loadOscarWinners()).toEqual([]);
    expect(cache.life).toHaveBeenLastCalledWith("minutes");
  });
});
