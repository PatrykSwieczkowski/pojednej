import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MovieFacts } from "@/lib/detective";

const convex = vi.hoisted(() => ({ query: vi.fn(), mutation: vi.fn() }));
const data = vi.hoisted(() => ({ candidates: vi.fn(), facts: vi.fn(), titleFacts: vi.fn(), progress: vi.fn() }));

vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    query = convex.query;
    mutation = convex.mutation;
  },
}));
vi.mock("@/convex/_generated/api", () => ({
  api: {
    detective: {
      getDay: "detective:getDay",
      getProgress: "detective:getProgress",
      recordGuess: "detective:recordGuess",
      recordHint: "detective:recordHint",
      recentAnswers: "detective:recentAnswers",
      title: "detective:title",
      createDay: "detective:createDay",
    },
  },
}));
vi.mock("@/lib/date", async (original) => ({ ...(await original<object>()), warsawDate: () => "2026-12-01" }));
vi.mock("@/lib/detectiveCandidates", () => ({ loadDetectiveCandidates: data.candidates }));
vi.mock("@/lib/detectivePool", () => ({ loadFacts: data.facts, loadTitleFacts: data.titleFacts }));
vi.mock("@/lib/playerSession", () => ({ playerSessionId: async () => "test-session" }));

const { guessMovie, hintCase, openCase, revealCase } = await import("./actions");

const facts = (id: number, overrides: Partial<MovieFacts> = {}): MovieFacts => ({
  id,
  title: `Film ${id}`,
  year: 1999,
  poster: `/p${id}.jpg`,
  genres: ["akcja"],
  countries: ["Stany Zjednoczone"],
  directors: ["Reżyser"],
  animated: false,
  cast: [{ id: 1, name: "Aktor" }],
  studios: [{ id: 5, name: "Warner Bros." }],
  revenue: null,
  ...overrides,
});
const day = { _id: "d1", date: "2026-12-01", titleId: "answer", facts: facts(603) };

type Handler = (name: string, args: Record<string, unknown>) => unknown;
function queries(handler: Handler) {
  convex.query.mockImplementation(async (name: string, args: Record<string, unknown>) =>
    name === "detective:getProgress" ? data.progress() : handler(name, args),
  );
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_CONVEX_URL", "http://127.0.0.1:3210");
  vi.stubEnv("ADMIN_SECRET", "secret-for-tests-only");
  data.progress.mockResolvedValue(null);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("openCase", () => {
  it("opens today's case and picks a movie that was not used lately", async () => {
    queries((name) => (name === "detective:recentAnswers" ? [1] : null));
    data.candidates.mockResolvedValue([
      { tmdbId: 1, titleId: "used" },
      { tmdbId: 603, titleId: "t603" },
    ]);
    data.facts.mockResolvedValue(facts(603));
    convex.mutation.mockResolvedValue(day);
    expect(await openCase("2026-12-01")).toEqual({
      ok: true,
      data: { number: expect.any(Number), guesses: [], hints: [] },
    });
    expect(data.facts).toHaveBeenCalledWith(603);
    expect(convex.mutation).toHaveBeenCalledWith(
      "detective:createDay",
      expect.objectContaining({ date: "2026-12-01", titleId: "t603", facts: facts(603) }),
    );
  });

  it("reuses a stored day, closes old days and explains missing movies", async () => {
    queries((name) => (name === "detective:getDay" ? day : []));
    expect(await openCase("2026-11-30")).toMatchObject({ ok: true });
    expect(convex.mutation).not.toHaveBeenCalled();
    expect(await openCase("2026-11-20")).toEqual({ ok: false, error: expect.stringContaining("zamknięta") });
    queries((name) => (name === "detective:recentAnswers" ? [] : null));
    expect(await openCase("2026-11-30")).toMatchObject({ ok: false });
    data.candidates.mockResolvedValue([]);
    expect(await openCase("2026-12-01")).toEqual({ ok: false, error: expect.stringContaining("wybrać filmu") });
    data.candidates.mockResolvedValue([{ tmdbId: 5, titleId: "t5" }]);
    data.facts.mockResolvedValue(null);
    expect(await openCase("2026-12-01")).toMatchObject({ ok: false });
  });

  it("hides access errors and passes other database messages", async () => {
    convex.query.mockRejectedValue(new ConvexError("Brak dostępu do panelu admina."));
    expect(await openCase("2026-12-01")).toEqual({ ok: false, error: expect.stringContaining("połączyć") });
    convex.query.mockRejectedValue(new ConvexError("Coś poszło nie tak."));
    expect(await openCase("2026-12-01")).toEqual({ ok: false, error: "Coś poszło nie tak." });
    vi.stubEnv("ADMIN_SECRET", "");
    expect(await openCase("2026-12-01")).toEqual({ ok: false, error: expect.stringContaining("połączyć") });
  });
});

describe("guessMovie", () => {
  const title = (id: string, extra: Record<string, unknown> = {}) => ({
    _id: id,
    title: `Tytuł ${id}`,
    year: 2001,
    ...extra,
  });

  it("compares a wrong guess and solves by title or by TMDB id", async () => {
    queries((name, args) => (name === "detective:getDay" ? day : title(String(args.id))));
    data.titleFacts.mockResolvedValue(facts(27205, { year: 2010 }));
    const wrong = await guessMovie("2026-12-01", "t2");
    expect(wrong).toMatchObject({
      ok: true,
      data: {
        titleId: "t2",
        correct: false,
        poster: "/p27205.jpg",
        feedback: { year: { mark: "none", direction: "down" } },
      },
    });
    expect(data.titleFacts).toHaveBeenCalledWith("Tytuł t2", null, 2001);
    expect(await guessMovie("2026-12-01", "answer")).toMatchObject({
      ok: true,
      data: { correct: true, poster: "/p603.jpg", feedback: { year: { mark: "match" } } },
    });
    queries((name, args) =>
      name === "detective:getDay" ? day : title(String(args.id), { originalTitle: "Original" }),
    );
    data.titleFacts.mockResolvedValue(facts(603));
    expect(await guessMovie("2026-12-01", "duplicate")).toMatchObject({ ok: true, data: { correct: true } });
    expect(data.titleFacts).toHaveBeenLastCalledWith("Tytuł duplicate", "Original", 2001);
  });

  it("refuses closed days, unknown titles and movies without data", async () => {
    expect(await guessMovie("2026-11-01", "t2")).toMatchObject({ ok: false });
    queries((name) => (name === "detective:getDay" ? day : null));
    expect(await guessMovie("2026-12-01", "zly")).toEqual({ ok: false, error: "Wybierz film z listy podpowiedzi." });
    queries((name) => (name === "detective:getDay" ? day : title("t2")));
    data.titleFacts.mockResolvedValue(null);
    expect(await guessMovie("2026-12-01", "t2")).toEqual({ ok: false, error: expect.stringContaining("Wybierz inny") });
    queries(() => null);
    expect(await guessMovie("2026-11-30", "t2")).toMatchObject({ ok: false });
  });
});

describe("revealCase", () => {
  it("shows the answer only when server progress is solved or exhausted", async () => {
    queries((name) => (name === "detective:getDay" ? day : { _id: "answer", title: "Matrix", year: 1999 }));
    expect(await revealCase("2026-12-01")).toEqual({ ok: false, error: "Najpierw dokończ śledztwo." });
    data.progress.mockResolvedValue({ guesses: [], hints: [], known: [], solved: true });
    expect(await revealCase("2026-12-01")).toEqual({
      ok: true,
      data: { title: "Matrix", year: 1999, poster: "/p603.jpg", facts: facts(603) },
    });
    data.progress.mockResolvedValue({
      guesses: Array.from({ length: 8 }, (_, index) => ({ titleId: `t${index}`, tmdbId: index })),
      hints: [],
      known: [],
      solved: false,
    });
    expect(await revealCase("2026-12-01")).toMatchObject({
      ok: true,
      data: { title: "Film 603", year: 1999 },
    });
    data.progress.mockResolvedValue({ guesses: [], hints: [], known: [], solved: false });
    expect(await revealCase("2026-12-01")).toMatchObject({ ok: false });
    queries(() => null);
    expect(await revealCase("2026-12-01")).toMatchObject({ ok: false });
  });
});

describe("hintCase", () => {
  it("gives the next server-tracked unknown clue of today's movie", async () => {
    queries((name) => (name === "detective:getDay" ? day : null));
    expect(await hintCase("2026-12-01")).toEqual({ ok: true, data: { key: "year", value: "1999" } });
    data.progress.mockResolvedValue({
      guesses: [],
      hints: ["year", "genres", "studios", "cast", "countries", "media", "revenue"],
      known: ["year", "genres", "studios", "cast", "countries", "media", "revenue"],
      solved: false,
    });
    expect(await hintCase("2026-12-01")).toEqual({
      ok: false,
      error: "Wszystkie poszlaki są już znane.",
    });
    expect(await hintCase("2026-11-01")).toMatchObject({ ok: false });
    queries(() => null);
    expect(await hintCase("2026-11-30")).toMatchObject({ ok: false });
  });
});
