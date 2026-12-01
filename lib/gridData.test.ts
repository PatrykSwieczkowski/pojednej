import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cache = vi.hoisted(() => ({ life: vi.fn() }));
const data = vi.hoisted(() => ({
  candidates: vi.fn(),
  facts: vi.fn(),
  query: vi.fn(),
  mutation: vi.fn(),
  make: vi.fn(),
}));

vi.mock("next/cache", () => ({ cacheLife: cache.life }));
vi.mock("./detectiveCandidates", () => ({ loadDetectiveCandidates: data.candidates }));
vi.mock("./detectivePool", () => ({ loadFacts: data.facts }));
vi.mock("./oscars", () => ({ loadOscarWinners: async () => [2] }));
vi.mock("./grid", async (original) => ({ ...(await original<object>()), makeBoard: data.make }));
vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    query = data.query;
    mutation = data.mutation;
  },
}));
vi.mock("@/convex/_generated/api", () => ({
  api: { grid: { getBoard: "grid:getBoard", saveBoard: "grid:saveBoard" } },
}));

const { loadGridPool } = await import("./gridPool");
const { ensureBoard, rerollBoard } = await import("./gridBoard");

const category = (value: string) => ({ kind: "genre" as const, value, label: value });
const board = {
  rows: [category("a"), category("b"), category("c")],
  cols: [category("d"), category("e"), category("f")],
};

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_CONVEX_URL", "http://127.0.0.1:3210");
  vi.stubEnv("ADMIN_SECRET", "secret-for-tests-only");
  vi.stubEnv("TMDB_API_KEY", "tmdb-test-key");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("grid pool", () => {
  it("loads facts for every candidate in batches and keeps them for days", async () => {
    data.candidates.mockResolvedValue(
      Array.from({ length: 30 }, (_, index) => ({ tmdbId: index + 1, titleId: `t${index + 1}` })),
    );
    data.facts.mockImplementation(async (id: number) => (id === 5 ? null : { id }));
    const pool = await loadGridPool();
    expect(pool).toHaveLength(29);
    expect(pool[0]).toEqual({ id: 1, oscar: false, titleId: "t1" });
    expect(pool[1]).toEqual({ id: 2, oscar: true, titleId: "t2" });
    expect(data.facts).toHaveBeenCalledTimes(30);
    expect(cache.life).toHaveBeenLastCalledWith("days");
    data.candidates.mockResolvedValue([]);
    expect(await loadGridPool()).toEqual([]);
    expect(cache.life).toHaveBeenLastCalledWith("minutes");
  });
});

describe("grid boards", () => {
  it("returns a stored board, makes a new one when asked and saves it once", async () => {
    data.query.mockResolvedValue({ ...board, date: "2026-12-01" });
    expect(await ensureBoard("2026-12-01", true)).toEqual(board);
    expect(data.mutation).not.toHaveBeenCalled();
    data.query.mockResolvedValue(null);
    expect(await ensureBoard("2026-12-01", false)).toBeNull();
    data.candidates.mockResolvedValue([]);
    data.make.mockReturnValue(board);
    data.mutation.mockResolvedValue({ ...board, date: "2026-12-01" });
    expect(await ensureBoard("2026-12-01", true)).toEqual(board);
    expect(data.make).toHaveBeenLastCalledWith([], "2026-12-01");
    expect(data.mutation).toHaveBeenCalledWith("grid:saveBoard", expect.objectContaining({ replace: false }));
    data.make.mockReturnValue(null);
    expect(await ensureBoard("2026-12-02", true)).toBeNull();
  });

  it("rerolls with a fresh seed and replaces the board", async () => {
    data.query.mockResolvedValue({ ...board, date: "2026-12-03" });
    data.candidates.mockResolvedValue([{ tmdbId: 1, titleId: "t1" }]);
    data.facts.mockResolvedValue({
      id: 1,
      title: "Film",
      year: 2000,
      poster: null,
      genres: [],
      countries: [],
      cast: [],
    });
    data.make.mockReturnValue(board);
    data.mutation.mockResolvedValue({ ...board, date: "2026-12-03" });
    expect(await rerollBoard("2026-12-03")).toEqual(board);
    expect(data.make.mock.calls[0][1]).toMatch(/^2026-12-03:\d+$/);
    expect(data.mutation).toHaveBeenCalledWith("grid:saveBoard", expect.objectContaining({ replace: true }));
    data.make.mockReturnValueOnce(null).mockReturnValueOnce(board);
    expect(await rerollBoard("2026-12-03")).toEqual(board);
    expect(data.make.mock.calls.at(-1)?.[1]).toMatch(/^2026-12-03:\d+$/);
    expect(data.make.mock.calls.at(-1)?.[3]).toBe(1);
    data.make.mockReturnValue(null);
    await expect(rerollBoard("2026-12-03")).rejects.toThrow("Nie ma innej");
    vi.stubEnv("ADMIN_SECRET", "");
    await expect(ensureBoard("2026-12-01", true)).rejects.toThrow("missing configuration");
  });
});
