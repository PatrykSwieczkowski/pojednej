import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

const modules: Record<string, () => Promise<unknown>> = {
  "./_generated/api.js": () => import("./_generated/api.js"),
  "./_generated/server.js": () => import("./_generated/server.js"),
  "./schema.ts": () => import("./schema"),
  "./admin.ts": () => import("./admin"),
  "./duel.ts": () => import("./duel"),
};

const secret = "admin-test-secret-long-enough";
const slot = (id: number) => ({ id, title: `Film ${id}`, poster: `/${id}.jpg`, value: id, label: String(id) });
const state = { score: 0, used: [1, 2], question: "older", current: [slot(1), slot(2)], over: false };
const expected = { expectedScore: 0, expectedIds: [1, 2] };

beforeEach(() => {
  process.env.ADMIN_SECRET = secret;
});

afterEach(() => {
  delete process.env.ADMIN_SECRET;
  vi.useRealTimers();
});

async function finishedRun(t: ReturnType<typeof convexTest>, score: number, kind: "live" | "animated" = "live") {
  const id = (await t.mutation(api.duel.createRun, { secret, kind, ...state })) as Id<"duelRuns">;
  await t.mutation(api.duel.saveRun, { secret, id, ...expected, ...state, score, over: true });
  return id;
}

describe("duel runs", () => {
  it("keeps the run on the server behind the secret", async () => {
    const t = convexTest(schema, modules);
    const id = (await t.mutation(api.duel.createRun, { secret, kind: "live", ...state })) as Id<"duelRuns">;
    expect(await t.query(api.duel.getRun, { secret, id })).toMatchObject({ score: 0, over: false, named: false });
    expect(await t.query(api.duel.getRun, { secret, id: "zly-numer" })).toBeNull();
    await expect(t.query(api.duel.getRun, { secret: "zle-haslo-do-panelu", id })).rejects.toThrow("Brak dostępu");
    await expect(
      t.mutation(api.duel.saveRun, { secret, id, expectedScore: 1, expectedIds: [1, 2], ...state }),
    ).rejects.toThrow("już policzona");
    await t.mutation(api.duel.saveRun, { secret, id, ...expected, ...state, score: 2, over: true });
    await expect(t.mutation(api.duel.saveRun, { secret, id, ...expected, ...state })).rejects.toThrow("skończyła");
  });

  it("saves a top 10 score once with a clean name and lists the best scores", async () => {
    const t = convexTest(schema, modules);
    const playing = (await t.mutation(api.duel.createRun, { secret, kind: "live", ...state })) as Id<"duelRuns">;
    await expect(t.mutation(api.duel.submitScore, { secret, runId: playing, name: "Ola" })).rejects.toThrow("dokończ");
    const zero = await finishedRun(t, 0);
    await expect(t.mutation(api.duel.submitScore, { secret, runId: zero, name: "Ola" })).rejects.toThrow("top 10");
    const good = await finishedRun(t, 7);
    await expect(t.mutation(api.duel.submitScore, { secret, runId: good, name: "kurwa" })).rejects.toThrow("inny nick");
    await t.mutation(api.duel.submitScore, { secret, runId: good, name: "  Ola  " });
    await expect(t.mutation(api.duel.submitScore, { secret, runId: good, name: "Ola" })).rejects.toThrow(
      "już w rankingu",
    );
    for (let score = 1; score <= 10; score++) {
      await t.mutation(api.duel.submitScore, { secret, runId: await finishedRun(t, score), name: `Gracz ${score}` });
    }
    const board = await t.query(api.duel.leaderboard, {});
    expect(board).toHaveLength(10);
    expect(board[0]).toMatchObject({ name: "Gracz 10", score: 10 });
    expect(board.findIndex((row) => row.name === "Ola")).toBeLessThan(board.findIndex((row) => row.name === "Gracz 7"));
    expect(board.map((row) => row.name)).toContain("Ola");
    const late = await finishedRun(t, 1);
    await expect(t.mutation(api.duel.submitScore, { secret, runId: late, name: "Za późno" })).rejects.toThrow("top 10");
  });

  it("keeps separate rankings for animated and live action movies", async () => {
    const t = convexTest(schema, modules);
    const old = await finishedRun(t, 4);
    await t.run(async (ctx) => {
      await ctx.db.insert("duelScores", { name: "Stary", score: 9, runId: old });
    });
    await t.mutation(api.duel.submitScore, { secret, runId: await finishedRun(t, 3, "animated"), name: "Kreska" });
    await t.mutation(api.duel.submitScore, { secret, runId: await finishedRun(t, 5), name: "Aktor" });
    expect((await t.query(api.duel.leaderboard, {})).map((row) => row.name)).toEqual(["Stary", "Aktor"]);
    expect((await t.query(api.duel.leaderboard, { kind: "live" })).map((row) => row.name)).toEqual(["Stary", "Aktor"]);
    expect((await t.query(api.duel.leaderboard, { kind: "animated" })).map((row) => row.name)).toEqual(["Kreska"]);
  });

  it("removes old runs in batches until none are left", async () => {
    vi.useFakeTimers();
    const t = convexTest(schema, modules);
    for (let index = 0; index < 501; index++) await t.mutation(api.duel.createRun, { secret, kind: "live", ...state });
    vi.setSystemTime(Date.now() + 25 * 60 * 60 * 1000);
    expect(await t.mutation(internal.duel.cleanupRuns, {})).toBe(500);
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await t.mutation(internal.duel.cleanupRuns, {})).toBe(0);
  });

  it("removes runs older than a day", async () => {
    vi.useFakeTimers();
    const t = convexTest(schema, modules);
    await t.mutation(api.duel.createRun, { secret, kind: "live", ...state });
    expect(await t.mutation(internal.duel.cleanupRuns, {})).toBe(0);
    vi.setSystemTime(Date.now() + 25 * 60 * 60 * 1000);
    expect(await t.mutation(internal.duel.cleanupRuns, {})).toBe(1);
  });
});
