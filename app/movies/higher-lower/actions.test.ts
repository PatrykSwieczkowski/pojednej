import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DuelMovie } from "@/lib/duel";

const convex = vi.hoisted(() => ({ query: vi.fn(), mutation: vi.fn() }));
const pool = vi.hoisted(() => ({ load: vi.fn() }));

vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    query = convex.query;
    mutation = convex.mutation;
  },
}));
vi.mock("@/convex/_generated/api", () => ({
  api: {
    duel: {
      createRun: "duel:createRun",
      getRun: "duel:getRun",
      saveRun: "duel:saveRun",
      leaderboard: "duel:leaderboard",
      submitScore: "duel:submitScore",
    },
  },
}));
vi.mock("@/lib/duelPool", () => ({ loadDuelPool: pool.load }));

const { answerDuel, saveDuelName, startDuel } = await import("./actions");

const movie = (id: number, year: number): DuelMovie => ({
  id,
  title: `Film ${id}`,
  year,
  rating: 5 + id,
  votes: id * 1000,
  poster: `https://image.tmdb.org/t/p/w780/${id}.jpg`,
});

const movies = [movie(1, 1980), movie(2, 1990), movie(3, 2000), movie(4, 2010)];
const slot = (id: number, value: number) => ({
  id,
  title: `Film ${id}`,
  poster: `/${id}.jpg`,
  value,
  label: String(value),
});
const run = {
  _id: "run1",
  score: 4,
  used: [1, 2],
  question: "older",
  current: [slot(1, 1980), slot(2, 1990)],
  over: false,
  named: false,
};

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_CONVEX_URL", "https://example.convex.cloud");
  vi.stubEnv("ADMIN_SECRET", "secret-for-tests-only");
  pool.load.mockResolvedValue(movies);
});

afterEach(() => {
  vi.unstubAllEnvs();
  convex.query.mockReset();
  convex.mutation.mockReset();
  pool.load.mockReset();
});

describe("startDuel", () => {
  it("creates a run and sends only titles and posters", async () => {
    convex.mutation.mockResolvedValue("run1");
    const result = await startDuel();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.runId).toBe("run1");
    expect(JSON.stringify(result.data.round)).not.toMatch(/year|rating|votes/);
    expect(convex.mutation).toHaveBeenCalledWith(
      "duel:createRun",
      expect.objectContaining({ secret: "secret-for-tests-only", score: 0, kind: "live" }),
    );
    expect(pool.load).toHaveBeenLastCalledWith("live");
  });

  it("starts an animated run and treats unknown kinds as live action", async () => {
    convex.mutation.mockResolvedValue("run2");
    await startDuel("animated");
    expect(pool.load).toHaveBeenLastCalledWith("animated");
    expect(convex.mutation).toHaveBeenLastCalledWith("duel:createRun", expect.objectContaining({ kind: "animated" }));
    await startDuel("horror" as "live");
    expect(pool.load).toHaveBeenLastCalledWith("live");
  });

  it("explains a missing pool and a broken connection", async () => {
    pool.load.mockResolvedValue([]);
    expect(await startDuel()).toEqual({ ok: false, error: expect.stringContaining("filmów") });
    pool.load.mockResolvedValue(movies);
    vi.stubEnv("ADMIN_SECRET", "");
    expect(await startDuel()).toEqual({ ok: false, error: expect.stringContaining("połączyć") });
  });
});

describe("answerDuel", () => {
  it("adds a point and sends the next pair without its values", async () => {
    convex.query.mockResolvedValue(run);
    const result = await answerDuel("run1", 0);
    expect(result).toMatchObject({
      ok: true,
      data: { correct: true, values: ["1980", "1990"], score: 5, ranked: false },
    });
    if (!result.ok) return;
    expect(result.data.next?.pair).toHaveLength(2);
    expect(convex.mutation).toHaveBeenCalledWith(
      "duel:saveRun",
      expect.objectContaining({ score: 5, over: false, expectedScore: 4, expectedIds: [1, 2] }),
    );
  });

  it("ends the run on a mistake and checks the top 10", async () => {
    convex.query.mockImplementation(async (name: string) => (name === "duel:getRun" ? run : [{ score: 3 }]));
    const result = await answerDuel("run1", 1);
    expect(result).toMatchObject({ ok: true, data: { correct: false, score: 4, next: null, ranked: true } });
    expect(convex.mutation).toHaveBeenCalledWith("duel:saveRun", expect.objectContaining({ over: true }));
    expect(convex.query).toHaveBeenLastCalledWith("duel:leaderboard", { kind: "live" });
  });

  it("answers an animated run from the animated movies and ranking", async () => {
    const animated = { ...run, kind: "animated" };
    convex.query.mockImplementation(async (name: string) => (name === "duel:getRun" ? animated : []));
    await answerDuel("run1", 1);
    expect(pool.load).toHaveBeenLastCalledWith("animated");
    expect(convex.query).toHaveBeenLastCalledWith("duel:leaderboard", { kind: "animated" });
  });

  it("refuses finished, missing and broken runs", async () => {
    convex.query.mockResolvedValue({ ...run, over: true });
    expect(await answerDuel("run1", 0)).toMatchObject({ ok: false, error: expect.stringContaining("skończyła") });
    convex.query.mockResolvedValue(null);
    expect(await answerDuel("run1", 0)).toMatchObject({ ok: false });
    convex.query.mockResolvedValue({ ...run, question: "zgadnij" });
    expect(await answerDuel("run1", 0)).toMatchObject({ ok: false });
    convex.query.mockResolvedValue(run);
    expect(await answerDuel("run1", 5)).toMatchObject({ ok: false });
    convex.query.mockRejectedValue(new ConvexError("Brak dostępu do panelu admina."));
    expect(await answerDuel("run1", 0)).toEqual({ ok: false, error: expect.stringContaining("połączyć") });
    convex.query.mockResolvedValue({ ...run, current: [slot(1, 1980)] });
    expect(await answerDuel("run1", 0)).toMatchObject({ ok: false });
    convex.query.mockResolvedValue(run);
    convex.mutation.mockRejectedValue(new ConvexError("Ta odpowiedź została już policzona."));
    expect(await answerDuel("run1", 0)).toEqual({ ok: false, error: "Ta odpowiedź została już policzona." });
  });
});

describe("saveDuelName", () => {
  it("checks the name before saving it", async () => {
    expect(await saveDuelName("run1", "x")).toMatchObject({ ok: false, error: expect.stringContaining("od 2") });
    convex.query.mockResolvedValue(null);
    expect(await saveDuelName("run1", "Ola")).toMatchObject({
      ok: false,
      error: expect.stringContaining("nie istnieje"),
    });
    convex.query.mockResolvedValue({ ...run, over: true });
    convex.mutation.mockResolvedValue("score1");
    expect(await saveDuelName("run1", " Ola ")).toEqual({ ok: true, data: "score1" });
    expect(convex.mutation).toHaveBeenCalledWith("duel:submitScore", expect.objectContaining({ name: "Ola" }));
  });
});
