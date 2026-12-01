import { beforeEach, describe, expect, it, vi } from "vitest";
import { solvedFeedback } from "./detective";
import { emptyStats } from "./game";
import {
  applySettings,
  casePlayed,
  gridPlayed,
  loadGrid,
  saveGrid,
  loadCase,
  loadCaseStats,
  recordCase,
  saveCase,
  hasSeenHelp,
  loadGame,
  loadSettings,
  loadStats,
  markHelpSeen,
  saveGame,
  saveSettings,
  saveStats,
  settingsScript,
} from "./storage";

function mockColorScheme(light: boolean) {
  window.matchMedia = vi.fn().mockReturnValue({ matches: light }) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.motion;
});

describe("game storage", () => {
  it("keeps daily and archive games apart", () => {
    saveGame("movies", "2026-11-28", { attempts: [{ kind: "skip" }], recorded: false });
    expect(loadGame("movies", "2026-11-28").attempts).toHaveLength(1);
    expect(loadGame("movies", "2026-11-28", true).attempts).toHaveLength(0);
    expect(loadGame("games", "2026-11-28").attempts).toHaveLength(0);
  });

  it("falls back to an empty game when stored data is broken", () => {
    window.localStorage.setItem("pojednej:v1:game:movies:2026-01-01", "{oops");
    expect(loadGame("movies", "2026-01-01")).toEqual({ attempts: [], recorded: false });
  });

  it("survives a storage that throws", () => {
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    expect(() => saveStats("movies", emptyStats())).not.toThrow();
    spy.mockRestore();
  });
});

describe("stats and settings storage", () => {
  it("stores stats per mode", () => {
    saveStats("games", { ...emptyStats(), played: 3 });
    expect(loadStats("games").played).toBe(3);
    expect(loadStats("movies").played).toBe(0);
  });

  it("stores settings and the help flag", () => {
    expect(loadSettings()).toEqual({ theme: "dark", motion: "system" });
    saveSettings({ theme: "light", motion: "reduced" });
    expect(loadSettings().theme).toBe("light");
    expect(hasSeenHelp()).toBe(false);
    markHelpSeen();
    expect(hasSeenHelp()).toBe(true);
  });
});

describe("applying settings", () => {
  it("uses the system preference for the system theme", () => {
    mockColorScheme(true);
    applySettings({ theme: "system", motion: "system" });
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement.dataset.motion).toBeUndefined();
  });

  it("applies an explicit theme and motion choice", () => {
    mockColorScheme(true);
    applySettings({ theme: "dark", motion: "reduced" });
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.dataset.motion).toBe("reduced");
  });

  it("starts in the dark theme even when the system is light", () => {
    mockColorScheme(true);
    new Function(settingsScript)();
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("runs the inline script before paint", () => {
    mockColorScheme(false);
    saveSettings({ theme: "system", motion: "full" });
    new Function(settingsScript)();
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.dataset.motion).toBe("full");
  });
});

describe("playerId", () => {
  it("creates one anonymous id per browser and survives blocked storage", async () => {
    const { playerId } = await import("./storage");
    window.localStorage.clear();
    const first = playerId();
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(playerId()).toBe(first);
    const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(playerId()).toBeNull();
    spy.mockRestore();
  });
});

describe("detective storage", () => {
  const guess = (correct: boolean) => ({
    titleId: correct ? "answer" : "other",
    title: "Film",
    year: 1999,
    poster: null,
    correct,
    feedback: solvedFeedback({
      id: 1,
      title: "Film",
      year: 1999,
      poster: null,
      genres: [],
      countries: [],
      directors: [],
      cast: [],
      revenue: null,
    }),
  });

  it("keeps the case and tells if it was solved, lost or is still going", () => {
    expect(casePlayed("2026-12-01")).toBeNull();
    saveCase("2026-12-01", { guesses: [guess(false)], hints: [], answer: null, recorded: false });
    expect(loadCase("2026-12-01").guesses).toHaveLength(1);
    expect(casePlayed("2026-12-01")).toEqual({ status: "playing", attempts: 1 });
    saveCase("2026-12-01", { guesses: [guess(false), guess(true)], hints: [], answer: null, recorded: false });
    expect(casePlayed("2026-12-01")).toEqual({ status: "won", attempts: 2 });
    saveCase("2026-12-01", {
      guesses: Array.from({ length: 8 }, () => guess(false)),
      hints: [],
      answer: null,
      recorded: false,
    });
    expect(casePlayed("2026-12-01")).toEqual({ status: "lost", attempts: 8 });
  });

  it("counts a streak of solved days once per day and resets it after a gap or a loss", () => {
    expect(recordCase("2026-11-29", true, "2026-11-28")).toMatchObject({ played: 1, won: 1, streak: 1, best: 1 });
    expect(recordCase("2026-11-30", true, "2026-11-29")).toMatchObject({ streak: 2, best: 2 });
    expect(recordCase("2026-11-30", true, "2026-11-29")).toMatchObject({ played: 2 });
    expect(recordCase("2026-12-02", true, "2026-12-01")).toMatchObject({ streak: 1, best: 2 });
    expect(recordCase("2026-12-03", false, "2026-12-02")).toMatchObject({ played: 4, won: 3, streak: 0, best: 2 });
    expect(loadCaseStats()).toMatchObject({ last: "2026-12-03" });
  });
});

describe("grid storage", () => {
  const hit = (cell: number) => ({ cell, correct: true, tmdbId: cell, title: "Film", year: 2000, poster: null });

  it("keeps the board progress and tells the dashboard how it went", () => {
    expect(gridPlayed("2026-12-01")).toBeNull();
    expect(loadGrid("2026-12-01")).toEqual({ hits: [], attempts: 0, used: [], summary: null });
    saveGrid("2026-12-01", { hits: [hit(0)], attempts: 3, used: ["t1"], summary: null });
    expect(gridPlayed("2026-12-01")).toEqual({ status: "playing", attempts: 3 });
    saveGrid("2026-12-01", { hits: [hit(0)], attempts: 9, used: ["t1"], summary: null });
    expect(gridPlayed("2026-12-01")).toEqual({ status: "lost", attempts: 9 });
    saveGrid("2026-12-01", { hits: [], attempts: 9, used: [], summary: null });
    expect(gridPlayed("2026-12-01")).toEqual({ status: "lost", attempts: 9 });
    saveGrid("2026-12-02", { hits: [hit(0)], attempts: 4, used: [], summary: null, size: 2 });
    expect(gridPlayed("2026-12-02")).toEqual({ status: "lost", attempts: 4 });
    saveGrid("2026-12-03", {
      hits: Array.from({ length: 4 }, (_, cell) => hit(cell)),
      attempts: 4,
      used: [],
      summary: null,
      size: 2,
    });
    expect(gridPlayed("2026-12-03")).toEqual({ status: "won", attempts: 4 });
  });
});
