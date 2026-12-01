import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MovieFacts } from "@/lib/detective";

const convex = vi.hoisted(() => ({ query: vi.fn(), mutation: vi.fn() }));
const data = vi.hoisted(() => ({ ensure: vi.fn(), titleFacts: vi.fn(), pool: vi.fn() }));

vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    query = convex.query;
    mutation = convex.mutation;
  },
}));
vi.mock("@/convex/_generated/api", () => ({
  api: {
    detective: { title: "detective:title" },
    grid: { getProgress: "grid:getProgress", recordAttempt: "grid:recordAttempt", cellStats: "grid:cellStats" },
  },
}));
vi.mock("@/lib/date", async (original) => ({ ...(await original<object>()), warsawDate: () => "2026-12-01" }));
vi.mock("@/lib/gridBoard", () => ({ ensureBoard: data.ensure }));
vi.mock("@/lib/detectivePool", () => ({ loadTitleFacts: data.titleFacts }));
vi.mock("@/lib/gridPool", () => ({ loadGridPool: data.pool }));
vi.mock("@/lib/oscars", () => ({ loadOscarWinners: async () => [36657] }));
vi.mock("@/lib/playerSession", () => ({ playerSessionId: async () => "test-session" }));

const { gridSummary, guessCell, openGrid } = await import("./actions");

const facts = (id: number, overrides: Partial<MovieFacts> = {}): MovieFacts => ({
  id,
  title: `Film ${id}`,
  year: 2010,
  poster: `/p${id}.jpg`,
  genres: ["akcja"],
  countries: ["Stany Zjednoczone"],
  directors: ["Reżyser"],
  cast: [{ id: 1, name: "Hugh Jackman" }],
  revenue: null,
  ...overrides,
});
const actor = { kind: "actor" as const, value: "1", label: "z udziałem: Hugh Jackman" };
const other = { kind: "actor" as const, value: "2", label: "z udziałem: Ktoś" };
const action = { kind: "genre" as const, value: "akcja", label: "gatunek: akcja" };
const decade = { kind: "decade" as const, value: "2010", label: "lata 2010." };
const oscar = { kind: "oscar" as const, value: "won", label: "zdobył Oscara" };
const board = { rows: [actor, other, other], cols: [action, oscar, decade] };

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_CONVEX_URL", "http://127.0.0.1:3210");
  vi.stubEnv("ADMIN_SECRET", "secret-for-tests-only");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("openGrid", () => {
  it("opens today's board, makes it only for today and closes old days", async () => {
    data.ensure.mockResolvedValue(board);
    expect(await openGrid("2026-12-01")).toEqual({
      ok: true,
      data: { number: expect.any(Number), ...board, attempts: [] },
    });
    expect(data.ensure).toHaveBeenLastCalledWith("2026-12-01", true);
    await openGrid("2026-11-30");
    expect(data.ensure).toHaveBeenLastCalledWith("2026-11-30", false);
    expect(await openGrid("2026-11-01")).toEqual({ ok: false, error: expect.stringContaining("zamknięta") });
    data.ensure.mockResolvedValue(null);
    expect(await openGrid("2026-12-01")).toEqual({ ok: false, error: expect.stringContaining("ułożyć planszy") });
  });

  it("hides access errors and passes other messages", async () => {
    data.ensure.mockRejectedValue(new ConvexError("Brak dostępu do panelu admina."));
    expect(await openGrid("2026-12-01")).toEqual({ ok: false, error: expect.stringContaining("połączyć") });
    data.ensure.mockRejectedValue(new ConvexError("Coś nie tak."));
    expect(await openGrid("2026-12-01")).toEqual({ ok: false, error: "Coś nie tak." });
    data.ensure.mockRejectedValue(new Error("x"));
    expect(await openGrid("2026-12-01")).toMatchObject({ ok: false });
  });
});

describe("guessCell", () => {
  it("uses the four cell indexes and attempt limit of a two by two board", async () => {
    data.ensure.mockResolvedValue({ rows: [actor, other], cols: [action, oscar] });
    convex.query.mockResolvedValue({ _id: "t1", title: "X-Men", year: 2000, originalTitle: "X-Men" });
    data.titleFacts.mockResolvedValue(facts(36657));
    expect(await guessCell("2026-12-01", 3, "t1")).toMatchObject({ ok: true });
    expect(await guessCell("2026-12-01", 4, "t2")).toEqual({ ok: false, error: "Nie ma takiej kratki." });
  });

  it("accepts a movie that fits the row and the column and counts the pick", async () => {
    data.ensure.mockResolvedValue(board);
    convex.query.mockResolvedValue({ _id: "t1", title: "X-Men", year: 2000, originalTitle: "X-Men" });
    data.titleFacts.mockResolvedValue(facts(36657));
    expect(await guessCell("2026-12-01", 0, "t1")).toEqual({
      ok: true,
      data: { cell: 0, correct: true, tmdbId: 36657, title: "X-Men", year: 2000, poster: "/p36657.jpg" },
    });
    expect(data.titleFacts).toHaveBeenCalledWith("X-Men", "X-Men", 2000);
    expect(convex.mutation).toHaveBeenCalledWith(
      "grid:recordAttempt",
      expect.objectContaining({ cell: 0, tmdbId: 36657, titleId: "t1", session: "test-session", correct: true }),
    );
    convex.mutation.mockClear();
    expect(await guessCell("2026-12-01", 1, "t1")).toMatchObject({ ok: true, data: { correct: true } });
    convex.mutation.mockClear();
    data.titleFacts.mockResolvedValue(facts(5));
    expect(await guessCell("2026-12-01", 1, "t1")).toMatchObject({ ok: true, data: { correct: false } });
    expect(convex.mutation).toHaveBeenCalledWith(
      "grid:recordAttempt",
      expect.objectContaining({ cell: 1, titleId: "t1", correct: false }),
    );
    convex.query.mockResolvedValue({ _id: "t2", title: "Bez", year: 2001 });
    data.titleFacts.mockResolvedValue(facts(5));
    await guessCell("2026-12-01", 2, "t2");
    expect(data.titleFacts).toHaveBeenLastCalledWith("Bez", null, 2001);
  });

  it("refuses closed days, wrong cells, unknown titles and movies without data", async () => {
    expect(await guessCell("2026-11-01", 0, "t1")).toMatchObject({ ok: false });
    data.ensure.mockResolvedValue(null);
    expect(await guessCell("2026-12-01", 0, "t1")).toEqual({ ok: false, error: "Nie ma takiej kratki." });
    data.ensure.mockResolvedValue(board);
    expect(await guessCell("2026-12-01", 9, "t1")).toEqual({ ok: false, error: "Nie ma takiej kratki." });
    expect(await guessCell("2026-12-01", 1.5, "t1")).toEqual({ ok: false, error: "Nie ma takiej kratki." });
    convex.query.mockResolvedValue(null);
    expect(await guessCell("2026-12-01", 0, "zly")).toEqual({ ok: false, error: "Wybierz film z listy podpowiedzi." });
    convex.query.mockResolvedValue({ _id: "t1", title: "X", year: 2000 });
    data.titleFacts.mockResolvedValue(null);
    expect(await guessCell("2026-12-01", 0, "t1")).toEqual({
      ok: false,
      error: expect.stringContaining("Wybierz inny"),
    });
  });
});

describe("gridSummary", () => {
  it("returns four cell summaries for a two by two board", async () => {
    data.ensure.mockResolvedValue({ rows: [actor, other], cols: [action, oscar] });
    convex.query.mockResolvedValueOnce({
      attempts: Array.from({ length: 4 }, (_, cell) => ({
        cell,
        tmdbId: cell,
        titleId: `t${cell}`,
        correct: false,
        title: `Film ${cell}`,
        year: 2000,
        poster: null,
      })),
    });
    convex.query.mockResolvedValueOnce([]);
    data.pool.mockResolvedValue([facts(1)]);
    const result = await gridSummary("2026-12-01");
    expect(result).toMatchObject({ ok: true, data: Array.from({ length: 4 }, (_, cell) => ({ cell })) });
  });

  it("tells how many players picked each movie and gives examples", async () => {
    data.ensure.mockResolvedValue(board);
    convex.query
      .mockResolvedValueOnce({
        attempts: [
          { cell: 0, tmdbId: 2, titleId: "t2", correct: true, title: "X-Men", year: 2000, poster: null },
          ...Array.from({ length: 8 }, (_, index) => ({
            cell: index + 1,
            tmdbId: index + 10,
            titleId: `wrong-${index}`,
            correct: false,
            title: `Wrong ${index}`,
            year: 2000,
            poster: null,
          })),
        ],
      })
      .mockResolvedValueOnce([
        { cell: 0, tmdbId: 1, count: 3 },
        { cell: 0, tmdbId: 2, count: 1 },
      ]);
    data.pool.mockResolvedValue([
      { ...facts(1), title: "Logan", year: 2017, titleId: "a" },
      { ...facts(2), title: "X-Men", year: null, titleId: "b" },
    ]);
    const result = await gridSummary("2026-12-01");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toHaveLength(9);
    expect(result.data[0]).toEqual({ cell: 0, total: 4, yours: 1, examples: ["Logan (2017)", "X-Men"] });
    expect(result.data[4]).toEqual({ cell: 4, total: 0, yours: null, examples: [] });
    expect(result.data[1].yours).toBeNull();
    data.ensure.mockResolvedValue(null);
    expect(await gridSummary("2026-12-01")).toMatchObject({ ok: false });
  });
});
