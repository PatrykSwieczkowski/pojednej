import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const cache = vi.hoisted(() => ({ life: vi.fn() }));
const tmdb = vi.hoisted(() => ({ fetch: vi.fn() }));

vi.mock("next/cache", () => ({ cacheLife: cache.life }));
vi.mock("@/lib/duel", async (original) => ({ ...(await original<object>()), fetchDuelPool: tmdb.fetch }));
vi.mock("@/components/AppShell", () => ({ DuelPage: () => <p>gra wyżej czy niżej</p> }));

const { loadDuelPool } = await import("@/lib/duelPool");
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
    expect(tmdb.fetch).toHaveBeenCalledWith("key", "live");
    expect(await loadDuelPool("animated")).toEqual([{ id: 1 }]);
    expect(tmdb.fetch).toHaveBeenLastCalledWith("key", "animated");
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
  it("has its own address and title and renders the game", () => {
    expect(metadata.alternates?.canonical).toBe("/movies/higher-lower");
    expect(metadata.title).toBe("Wyżej czy niżej: filmy bez limitu");
    render(<HigherLowerPage />);
    expect(screen.getByText("gra wyżej czy niżej")).toBeInTheDocument();
  });
});
