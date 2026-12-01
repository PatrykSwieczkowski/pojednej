import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules: Record<string, () => Promise<unknown>> = {
  "./_generated/api.js": () => import("./_generated/api.js"),
  "./_generated/server.js": () => import("./_generated/server.js"),
  "./schema.ts": () => import("./schema"),
  "./admin.ts": () => import("./admin"),
  "./grid.ts": () => import("./grid"),
};

const secret = "admin-test-secret-long-enough";
const genre = (value: string) => ({ kind: "genre" as const, value, label: `gatunek: ${value}` });
const board = {
  rows: [genre("a"), genre("b"), genre("c")],
  cols: [genre("d"), genre("e"), genre("f")],
};
const other = [genre("x"), genre("y"), genre("z")];

beforeEach(() => {
  process.env.ADMIN_SECRET = secret;
});

afterEach(() => {
  delete process.env.ADMIN_SECRET;
});

describe("grid boards", () => {
  it("saves one board per day, replaces it before anyone plays and lists a range", async () => {
    const t = convexTest(schema, modules);
    expect(await t.query(api.grid.getBoard, { secret, date: "2026-12-01" })).toBeNull();
    await t.mutation(api.grid.saveBoard, { secret, date: "2026-12-01", ...board, replace: false });
    const kept = await t.mutation(api.grid.saveBoard, {
      secret,
      date: "2026-12-01",
      rows: other,
      cols: board.cols,
      replace: false,
    });
    expect(kept.rows[0].value).toBe("a");
    const replaced = await t.mutation(api.grid.saveBoard, {
      secret,
      date: "2026-12-01",
      rows: other,
      cols: board.cols,
      replace: true,
    });
    expect(replaced.rows[0].value).toBe("x");
    await t.mutation(api.grid.saveBoard, { secret, date: "2026-12-05", ...board, replace: false });
    const listed = await t.query(api.grid.listBoards, { secret, from: "2026-12-01", to: "2026-12-03" });
    expect(listed.map((day) => day.date)).toEqual(["2026-12-01"]);
    await expect(
      t.mutation(api.grid.saveBoard, {
        secret,
        date: "2026-12-02",
        rows: board.rows.slice(0, 2),
        cols: board.cols,
        replace: false,
      }),
    ).rejects.toThrow("2 albo 3 wiersze");
  });

  it("saves a two by two board and rejects attempts outside its four cells", async () => {
    const t = convexTest(schema, modules);
    const smallBoard = { rows: board.rows.slice(0, 2), cols: board.cols.slice(0, 2) };
    await t.mutation(api.grid.saveBoard, { secret, date: "2026-12-01", ...smallBoard, replace: false });
    const attempt = {
      secret,
      date: "2026-12-01",
      session: "player-1",
      cell: 3,
      titleId: "title-3",
      tmdbId: 3,
      correct: false,
      title: "Film 3",
      year: 2000,
      poster: null,
    };
    await t.mutation(api.grid.recordAttempt, attempt);
    await expect(
      t.mutation(api.grid.recordAttempt, { ...attempt, cell: 4, titleId: "title-4", tmdbId: 4 }),
    ).rejects.toThrow("Nie ma takiej kratki");
  });

  it("counts picks per cell and stops rerolls once people play", async () => {
    const t = convexTest(schema, modules);
    await t.mutation(api.grid.saveBoard, { secret, date: "2026-12-01", ...board, replace: false });
    const attempt = {
      secret,
      date: "2026-12-01",
      cell: 0,
      titleId: "title-603",
      tmdbId: 603,
      correct: true,
      title: "Film 603",
      year: 2000,
      poster: null,
    };
    await t.mutation(api.grid.recordAttempt, { ...attempt, session: "player-1" });
    await t.mutation(api.grid.recordAttempt, { ...attempt, session: "player-2" });
    await t.mutation(api.grid.recordAttempt, {
      ...attempt,
      session: "player-3",
      cell: 4,
      titleId: "title-27205",
      tmdbId: 27205,
    });
    const stats = await t.query(api.grid.cellStats, { secret, date: "2026-12-01" });
    expect(stats).toEqual(
      expect.arrayContaining([
        { cell: 0, tmdbId: 603, count: 2 },
        { cell: 4, tmdbId: 27205, count: 1 },
      ]),
    );
    await expect(
      t.mutation(api.grid.recordAttempt, { ...attempt, session: "player-4", cell: 9, tmdbId: 1 }),
    ).rejects.toThrow("Nie ma takiej kratki");
    await expect(
      t.mutation(api.grid.saveBoard, { secret, date: "2026-12-01", ...board, replace: true }),
    ).rejects.toThrow("już gra");
    await expect(t.query(api.grid.cellStats, { secret: "zle-haslo-do-panelu", date: "2026-12-01" })).rejects.toThrow(
      "Brak dostępu",
    );
  });
});
