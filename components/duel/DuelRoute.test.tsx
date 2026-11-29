import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const cache = vi.hoisted(() => ({ life: vi.fn() }));
const tmdb = vi.hoisted(() => ({ fetch: vi.fn() }));

vi.mock("next/cache", () => ({ cacheLife: cache.life }));
vi.mock("@/lib/duel", async (original) => ({ ...(await original<object>()), fetchDuelPool: tmdb.fetch }));
vi.mock("@/components/AppShell", () => ({
  DuelPage: ({ pool }: { pool: unknown[] }) => <p>filmów: {pool.length}</p>,
}));

const { loadDuelPool } = await import("@/lib/duelPool");
const { DuelRoute } = await import("./DuelRoute");
const { default: HigherLowerPage, metadata } = await import("@/app/movies/higher-lower/page");

afterEach(() => {
  vi.unstubAllEnvs();
  cache.life.mockReset();
  tmdb.fetch.mockReset();
});

describe("loadDuelPool", () => {
  it("keeps the movies for a day when TMDB answers", async () => {
    vi.stubEnv("TMDB_API_KEY", " key ");
    tmdb.fetch.mockResolvedValue([{ id: 1 }]);
    expect(await loadDuelPool()).toEqual([{ id: 1 }]);
    expect(tmdb.fetch).toHaveBeenCalledWith("key");
    expect(cache.life).toHaveBeenCalledWith("days");
  });

  it("retries soon when TMDB fails or the key is missing", async () => {
    vi.stubEnv("TMDB_API_KEY", "key");
    tmdb.fetch.mockRejectedValue(new Error("down"));
    expect(await loadDuelPool()).toEqual([]);
    expect(cache.life).toHaveBeenLastCalledWith("minutes");
    vi.stubEnv("TMDB_API_KEY", "");
    expect(await loadDuelPool()).toEqual([]);
    expect(tmdb.fetch).toHaveBeenCalledTimes(1);
  });
});

describe("higher or lower page", () => {
  it("passes the loaded movies to the game", async () => {
    vi.stubEnv("TMDB_API_KEY", "key");
    tmdb.fetch.mockResolvedValue([{ id: 1 }, { id: 2 }]);
    render(await DuelRoute());
    expect(screen.getByText("filmów: 2")).toBeInTheDocument();
  });

  it("has its own address and title", () => {
    expect(metadata.alternates?.canonical).toBe("/movies/higher-lower");
    expect(metadata.title).toBe("Wyżej czy niżej: filmy bez limitu");
    expect(HigherLowerPage()).toBeTruthy();
  });
});
