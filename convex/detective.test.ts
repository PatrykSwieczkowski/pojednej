import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

const modules: Record<string, () => Promise<unknown>> = {
  "./_generated/api.js": () => import("./_generated/api.js"),
  "./_generated/server.js": () => import("./_generated/server.js"),
  "./schema.ts": () => import("./schema"),
  "./admin.ts": () => import("./admin"),
  "./detective.ts": () => import("./detective"),
};

const secret = "admin-test-secret-long-enough";
const facts = (id: number) => ({
  id,
  title: `Film ${id}`,
  year: 1999,
  poster: null,
  genres: ["akcja"],
  countries: ["Stany Zjednoczone"],
  directors: ["Reżyser"],
  cast: [{ id: 1, name: "Aktor" }],
  revenue: null,
});

beforeEach(() => {
  process.env.ADMIN_SECRET = secret;
});

afterEach(() => {
  delete process.env.ADMIN_SECRET;
});

async function setup() {
  const t = convexTest(schema, modules);
  const [movie, game] = await t.run(async (ctx) => [
    await ctx.db.insert("titles", { mode: "movies", title: "Matrix", year: 1999 }),
    await ctx.db.insert("titles", { mode: "games", title: "Hades", year: 2020 }),
  ]);
  return { t, movie: movie as Id<"titles">, game: game as Id<"titles"> };
}

describe("detective days", () => {
  it("stores one answer per day behind the secret and keeps the first one", async () => {
    const { t, movie } = await setup();
    expect(await t.query(api.detective.getDay, { secret, date: "2026-12-01" })).toBeNull();
    const first = await t.mutation(api.detective.createDay, {
      secret,
      date: "2026-12-01",
      titleId: movie,
      facts: facts(603),
    });
    const again = await t.mutation(api.detective.createDay, {
      secret,
      date: "2026-12-01",
      titleId: movie,
      facts: facts(999),
    });
    expect(again._id).toBe(first._id);
    expect(again.facts.id).toBe(603);
    expect(await t.query(api.detective.getDay, { secret, date: "2026-12-01" })).toMatchObject({ titleId: movie });
    expect(await t.query(api.detective.hasProgress, { secret, date: "2026-12-01" })).toBe(false);
    await expect(t.query(api.detective.getDay, { secret: "zle-haslo-do-panelu", date: "2026-12-01" })).rejects.toThrow(
      "Brak dostępu",
    );
  });

  it("replaces an unplayed answer and locks it once a player starts", async () => {
    const { t, movie } = await setup();
    const day = await t.mutation(api.detective.createDay, {
      secret,
      date: "2026-12-01",
      titleId: movie,
      facts: facts(603),
    });
    const replaced = await t.mutation(api.detective.replaceDay, {
      secret,
      date: "2026-12-01",
      titleId: movie,
      facts: facts(999),
    });
    expect(replaced._id).toBe(day._id);
    expect(replaced.facts.id).toBe(999);
    await t.run(async (ctx) => {
      await ctx.db.insert("detectiveProgress", {
        date: "2026-12-01",
        session: "test-session",
        guesses: [],
        hints: [],
        known: [],
        solved: false,
      });
    });
    expect(await t.query(api.detective.hasProgress, { secret, date: "2026-12-01" })).toBe(true);
    await expect(
      t.mutation(api.detective.replaceDay, {
        secret,
        date: "2026-12-01",
        titleId: movie,
        facts: facts(1000),
      }),
    ).rejects.toThrow("Ktoś już rozpoczął tę sprawę");
  });

  it("lists recent answers newest first", async () => {
    const { t, movie } = await setup();
    for (const [date, id] of [
      ["2026-11-30", 1],
      ["2026-12-01", 2],
    ] as const) {
      await t.mutation(api.detective.createDay, { secret, date, titleId: movie, facts: facts(id) });
    }
    expect(await t.query(api.detective.recentAnswers, { secret })).toEqual([2, 1]);
  });

  it("returns only movie titles", async () => {
    const { t, movie, game } = await setup();
    expect(await t.query(api.detective.title, { secret, id: movie })).toMatchObject({ title: "Matrix" });
    expect(await t.query(api.detective.title, { secret, id: game })).toBeNull();
    expect(await t.query(api.detective.title, { secret, id: "zly-numer" })).toBeNull();
  });
});
