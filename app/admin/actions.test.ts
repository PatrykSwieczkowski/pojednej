import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSessionToken, SESSION_COOKIE } from "@/lib/admin/session";

const mocks = vi.hoisted(() => ({
  jar: new Map<string, string>(),
  set: vi.fn(),
  remove: vi.fn(),
  query: vi.fn(),
  mutation: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT ${url}`);
  }),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (mocks.jar.has(name) ? { value: mocks.jar.get(name) } : undefined),
    set: mocks.set,
    delete: mocks.remove,
  }),
}));

vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

const writer = vi.hoisted(() => ({ write: vi.fn() }));
vi.mock("@/lib/admin/plotWriter", () => ({ writePlotClues: writer.write }));

const boards = vi.hoisted(() => ({ ensure: vi.fn(), reroll: vi.fn() }));
vi.mock("@/lib/gridBoard", () => ({ ensureBoard: boards.ensure, rerollBoard: boards.reroll }));
const gridPool = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock("@/lib/gridPool", () => ({ loadGridPool: gridPool.load }));
const detective = vi.hoisted(() => ({ ensure: vi.fn(), reroll: vi.fn(), facts: vi.fn() }));
vi.mock("@/lib/detectiveBoard", () => ({
  ensureDetectiveDay: detective.ensure,
  rerollDetectiveDay: detective.reroll,
}));
vi.mock("@/lib/detectivePool", () => ({ loadTitleFacts: detective.facts }));
vi.mock("@/lib/date", async (original) => ({ ...(await original<object>()), warsawDate: () => "2026-12-01" }));

vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    query = mocks.query;
    mutation = mocks.mutation;
  },
}));

vi.mock("@/convex/_generated/api", () => ({
  api: {
    admin: new Proxy({}, { get: (_target, name) => `admin:${String(name)}` }),
    detective: new Proxy({}, { get: (_target, name) => `detective:${String(name)}` }),
    grid: new Proxy({}, { get: (_target, name) => `grid:${String(name)}` }),
  },
}));

const SECRET = "actions-test-secret-long-enough";

async function signIn() {
  mocks.jar.set(SESSION_COOKIE, await createSessionToken(SECRET));
}

beforeEach(() => {
  process.env.ADMIN_SECRET = SECRET;
  process.env.ADMIN_PASSWORD = "tajne-haslo";
  process.env.NEXT_PUBLIC_CONVEX_URL = "http://127.0.0.1:3210";
  mocks.jar.clear();
  vi.clearAllMocks();
});

afterEach(() => {
  delete process.env.ADMIN_SECRET;
  delete process.env.ADMIN_PASSWORD;
});

describe("login and logout", () => {
  it("explains a missing configuration", async () => {
    delete process.env.ADMIN_PASSWORD;
    const { login } = await import("./actions");
    expect(await login({ error: null }, new FormData())).toEqual({
      error: expect.stringContaining("ADMIN_PASSWORD"),
    });
  });

  it("rejects a wrong password", async () => {
    const { login } = await import("./actions");
    const form = new FormData();
    form.set("password", "zle");
    expect(await login({ error: null }, form)).toEqual({ error: "Nieprawidłowe hasło." });
    expect(mocks.set).not.toHaveBeenCalled();
  });

  it("sets a session cookie and only redirects inside the panel", async () => {
    const { login } = await import("./actions");
    const form = new FormData();
    form.set("password", "tajne-haslo");
    form.set("next", "/admin/titles/games");
    await expect(login({ error: null }, form)).rejects.toThrow("REDIRECT /admin/titles/games");
    expect(mocks.set).toHaveBeenCalledWith(
      SESSION_COOKIE,
      expect.stringMatching(/^\d+\.[a-f0-9]{64}$/),
      expect.objectContaining({ httpOnly: true, sameSite: "strict", path: "/" }),
    );
    form.set("next", "https://evil.example/admin");
    await expect(login({ error: null }, form)).rejects.toThrow("REDIRECT /admin");
  });

  it("clears the session on logout", async () => {
    const { logout } = await import("./actions");
    await expect(logout()).rejects.toThrow("REDIRECT /admin/login");
    expect(mocks.remove).toHaveBeenCalledWith(SESSION_COOKIE);
  });
});

describe("data actions", () => {
  it("refuse to run without a valid session", async () => {
    const actions = await import("./actions");
    expect(await actions.getOverview()).toEqual({ ok: false, error: "Sesja wygasła. Zaloguj się ponownie." });
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it("pass the secret to Convex and wrap the result", async () => {
    await signIn();
    const actions = await import("./actions");
    mocks.query.mockResolvedValue(["ok"]);
    mocks.mutation.mockResolvedValue("id1");

    expect(await actions.getOverview()).toEqual({ ok: true, data: ["ok"] });
    await actions.listPuzzles("games");
    await actions.getPuzzle("p1");
    await actions.listTitles("movies");
    expect(mocks.query.mock.calls.map((call) => call[0])).toEqual([
      "admin:overview",
      "admin:listPuzzles",
      "admin:getPuzzle",
      "admin:listTitles",
    ]);
    expect(mocks.query).toHaveBeenCalledWith("admin:listPuzzles", { secret: SECRET, mode: "games" });

    await actions.getUploadUrl();
    await actions.savePuzzle({ mode: "movies", date: "2026-12-01", titleId: "t1", frames: ["a"], poster: "p" });
    await actions.deletePuzzle("p1");
    await actions.discardUploads(["a"]);
    await actions.saveTitle({ mode: "games", title: "X", year: 2020 });
    await actions.deleteTitle("t1");
    expect(mocks.mutation.mock.calls.map((call) => call[0])).toEqual([
      "admin:generateUploadUrl",
      "admin:savePuzzle",
      "admin:deletePuzzle",
      "admin:discardUploads",
      "admin:saveTitle",
      "admin:deleteTitle",
    ]);
    expect(mocks.mutation).toHaveBeenCalledWith(
      "admin:savePuzzle",
      expect.objectContaining({ secret: SECRET, titleId: "t1", frames: ["a"] }),
    );
  });

  it("turn Convex errors into readable messages", async () => {
    await signIn();
    const actions = await import("./actions");
    mocks.mutation.mockRejectedValueOnce(new ConvexError("Na 2026-12-01 jest już zagadka w tym trybie."));
    expect(await actions.deletePuzzle("p1")).toEqual({
      ok: false,
      error: "Na 2026-12-01 jest już zagadka w tym trybie.",
    });
    mocks.query.mockRejectedValueOnce(new Error("network"));
    expect(await actions.getOverview()).toEqual({
      ok: false,
      error: "Nie udało się połączyć z bazą. Spróbuj ponownie za chwilę.",
    });
    delete process.env.NEXT_PUBLIC_CONVEX_URL;
    expect((await actions.getOverview()).ok).toBe(false);
  });
});

describe("findStock with RAWG", () => {
  afterEach(() => {
    delete process.env.RAWG_API_KEY;
    vi.unstubAllGlobals();
  });

  it("adds RAWG screenshots after Steam and passes RAWG errors through", async () => {
    await signIn();
    process.env.RAWG_API_KEY = "rawg";
    const rawgShot = "https://media.rawg.io/media/screenshots/r.jpg";
    const fetcher = vi.fn((url: string) => {
      if (url.includes("storesearch")) return Promise.resolve(new Response(JSON.stringify({ items: [] })));
      if (url.includes("api.rawg.io")) {
        if (url.includes("/screenshots")) {
          return Promise.resolve(new Response(JSON.stringify({ results: [{ image: rawgShot }] })));
        }
        if (url.includes("search=")) {
          return Promise.resolve(
            new Response(JSON.stringify({ results: [{ id: 9, name: "Hades", released: "2020-09-17" }] })),
          );
        }
        return Promise.resolve(new Response(JSON.stringify({ developers: [{ name: "Supergiant Games" }] })));
      }
      return Promise.resolve(new Response("{}", { status: 404 }));
    });
    vi.stubGlobal("fetch", fetcher);
    const { findStock } = await import("./actions");
    const found = await findStock("games", { title: "Hades", year: 2020 });
    expect(found).toMatchObject({ ok: true, data: { title: "Hades", clues: { studio: "Supergiant Games" } } });
    expect(found.ok && found.data?.stills.map((still) => still.full)).toEqual([rawgShot]);
    fetcher.mockImplementation((url: string) =>
      Promise.resolve(
        url.includes("storesearch") ? new Response(JSON.stringify({ items: [] })) : new Response("{}", { status: 401 }),
      ),
    );
    expect(await findStock("games", { title: "Hades" })).toEqual({
      ok: false,
      error: expect.stringContaining("RAWG_API_KEY"),
    });
  });
});

describe("findStock", () => {
  afterEach(() => {
    delete process.env.TMDB_API_KEY;
    delete process.env.IGDB_CLIENT_ID;
    delete process.env.IGDB_CLIENT_SECRET;
    delete process.env.RAWG_API_KEY;
    vi.unstubAllGlobals();
  });

  it("requires a session and the keys of each source", async () => {
    const { findStock } = await import("./actions");
    expect(await findStock("movies", { title: "Matrix" })).toEqual({
      ok: false,
      error: expect.stringContaining("Sesja"),
    });
    await signIn();
    expect(await findStock("movies", { title: "Matrix" })).toEqual({
      ok: false,
      error: expect.stringContaining("TMDB_API_KEY"),
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response(JSON.stringify({ items: [] })))),
    );
    expect(await findStock("games", { title: "Hades" })).toEqual({ ok: true, data: null });
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("{}", { status: 503 }))),
    );
    expect(await findStock("games", { title: "Hades" })).toEqual({
      ok: false,
      error: expect.stringContaining("Steam odpowiedział błędem 503"),
    });
    expect(await findStock("music", { title: "Wonderwall" })).toEqual({
      ok: false,
      error: expect.stringContaining("nie ma zewnętrznego źródła"),
    });
  });

  it("finds a movie in TMDB and a game in IGDB, and explains their errors", async () => {
    await signIn();
    process.env.TMDB_API_KEY = "abc";
    process.env.IGDB_CLIENT_ID = "client";
    process.env.IGDB_CLIENT_SECRET = "secret";
    const fetcher = vi.fn((url: string) => {
      if (url.includes("/search/")) return Promise.resolve(new Response(JSON.stringify({ results: [{ id: 1 }] })));
      if (url.includes("themoviedb")) return Promise.resolve(new Response(JSON.stringify({ id: 1, title: "Matrix" })));
      if (url.includes("oauth2")) {
        return Promise.resolve(new Response(JSON.stringify({ access_token: "t", expires_in: 3600 })));
      }
      return Promise.resolve(new Response(JSON.stringify([{ id: 2, name: "Hades" }])));
    });
    vi.stubGlobal("fetch", fetcher);
    const { findStock } = await import("./actions");
    expect(await findStock("movies", { title: "Matrix", year: 1999 })).toMatchObject({
      ok: true,
      data: { title: "Matrix" },
    });
    expect(await findStock("games", { title: "Hades" })).toMatchObject({ ok: true, data: { title: "Hades" } });
    const steamShot = "https://shared.akamai.steamstatic.com/full/s.jpg";
    fetcher.mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === "HEAD") return Promise.resolve(new Response(null, { status: 404 }));
      if (url.includes("oauth2")) {
        return Promise.resolve(new Response(JSON.stringify({ access_token: "t", expires_in: 3600 })));
      }
      if (url.includes("storesearch")) {
        return Promise.resolve(new Response(JSON.stringify({ items: [{ id: 5, name: "Hades", type: "app" }] })));
      }
      if (url.includes("appdetails")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              5: {
                success: true,
                data: {
                  type: "game",
                  name: "Hades",
                  screenshots: [{ path_thumbnail: steamShot, path_full: steamShot }],
                },
              },
            }),
          ),
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify([
            { id: 2, name: "Hades", screenshots: [{ image_id: "abc" }], genres: [{ name: "Roguelike" }] },
          ]),
        ),
      );
    });
    const both = await findStock("games", { title: "Hades" });
    expect(both).toMatchObject({ ok: true, data: { clues: { genre: "Roguelike" } } });
    expect(both.ok && both.data?.stills.map((still) => still.full)).toEqual([
      steamShot,
      "https://images.igdb.com/igdb/image/upload/t_1080p/abc.jpg",
    ]);
    fetcher.mockImplementation((url: string) =>
      Promise.resolve(
        url.includes("oauth2")
          ? new Response(JSON.stringify({ access_token: "t", expires_in: 3600 }))
          : url.includes("igdb")
            ? new Response("{}", { status: 500 })
            : new Response(JSON.stringify({ items: [] })),
      ),
    );
    expect(await findStock("games", { title: "Hades" })).toEqual({
      ok: false,
      error: expect.stringContaining("IGDB odpowiedziało błędem 500"),
    });
    fetcher.mockResolvedValue(new Response("{}", { status: 401 }));
    expect(await findStock("movies", { title: "Matrix" })).toEqual({
      ok: false,
      error: expect.stringContaining("klucz API"),
    });
    fetcher.mockRejectedValue(new Error("offline"));
    expect(await findStock("movies", { title: "Matrix" })).toEqual({
      ok: false,
      error: expect.stringContaining("zewnętrzną bazą"),
    });
  });
});

describe("importCatalog", () => {
  afterEach(() => {
    delete process.env.TMDB_API_KEY;
    delete process.env.RAWG_API_KEY;
    vi.unstubAllGlobals();
  });

  it("needs a session and a key, then saves one step of titles", async () => {
    const { importCatalog } = await import("./actions");
    expect(await importCatalog("movies", 0)).toEqual({ ok: false, error: expect.stringContaining("Sesja") });
    await signIn();
    expect(await importCatalog("movies", 0)).toEqual({ ok: false, error: "Brak klucza TMDB_API_KEY." });
    expect(await importCatalog("games", 0)).toEqual({ ok: false, error: "Brak klucza RAWG_API_KEY." });
    process.env.TMDB_API_KEY = "tmdb";
    const movies = { results: [{ title: "Matrix", release_date: "1999-03-31" }] };
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response(JSON.stringify(movies)))),
    );
    mocks.mutation.mockResolvedValue({ added: 1, skipped: 9 });
    expect(await importCatalog("movies", 7)).toEqual({ ok: true, data: { added: 1, skipped: 9, done: true } });
    expect(mocks.mutation).toHaveBeenCalledWith(
      "admin:importTitles",
      expect.objectContaining({ mode: "movies", titles: expect.arrayContaining([{ title: "Matrix", year: 1999 }]) }),
    );
  });

  it("passes source errors through and hides unknown ones", async () => {
    await signIn();
    process.env.RAWG_API_KEY = "rawg";
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("{}", { status: 401 }))),
    );
    const { importCatalog } = await import("./actions");
    expect(await importCatalog("games", 0)).toEqual({ ok: false, error: expect.stringContaining("RAWG_API_KEY") });
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("socket"))),
    );
    expect(await importCatalog("games", 0)).toEqual({
      ok: false,
      error: expect.stringContaining("Nie udało się pobrać"),
    });
  });
});

describe("findStock with Claude", () => {
  afterEach(() => {
    delete process.env.TMDB_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    vi.unstubAllGlobals();
  });

  it("rewrites the plot in simple words when a Claude key is set and falls back when it fails", async () => {
    await signIn();
    process.env.TMDB_API_KEY = "abc";
    const movie = {
      id: 1,
      title: "Matrix",
      release_date: "1999-03-31",
      overview: "Haker odkrywa, że świat, w którym żyje, jest komputerową symulacją maszyn.",
      credits: { cast: [{ name: "Keanu Reeves", character: "Neo", order: 0 }] },
    };
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        Promise.resolve(new Response(JSON.stringify(url.includes("/search/") ? { results: [{ id: 1 }] } : movie))),
      ),
    );
    const { findStock } = await import("./actions");
    const plain = await findStock("movies", { title: "Matrix" });
    expect(writer.write).not.toHaveBeenCalled();
    expect(plain).toMatchObject({ ok: true, data: { rewritten: false } });

    process.env.ANTHROPIC_API_KEY = "sk-test";
    const clues = ["Prosta pierwsza wskazówka.", "Prosta druga wskazówka.", "Prosta trzecia.", "Prosta czwarta."];
    writer.write.mockResolvedValueOnce(clues);
    const rewritten = await findStock("movies", { title: "Matrix" });
    expect(writer.write).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Matrix", heroes: ["Neo"], story: movie.overview }),
    );
    expect(rewritten.ok && rewritten.data?.lines?.plot.slice(1, 5)).toEqual(clues);
    expect(rewritten).toMatchObject({ data: { rewritten: true } });

    writer.write.mockRejectedValueOnce(new Error("overloaded"));
    expect(await findStock("movies", { title: "Matrix" })).toMatchObject({ ok: true, data: { rewritten: false } });

    writer.write.mockClear();
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        Promise.resolve(
          new Response(JSON.stringify(url.includes("/search/") ? { results: [{ id: 1 }] } : { id: 1, title: "X" })),
        ),
      ),
    );
    expect(await findStock("movies", { title: "X" })).toMatchObject({ ok: true, data: { rewritten: false } });
    expect(writer.write).not.toHaveBeenCalled();
  });
});

describe("grid boards in the panel", () => {
  const genre = (value: string) => ({ kind: "genre" as const, value, label: value });
  const board = { rows: [genre("a"), genre("b"), genre("c")], cols: [genre("d"), genre("e"), genre("f")] };

  it("shows a week of boards and marks days without one", async () => {
    const { gridBoards } = await import("./actions");
    expect(await gridBoards()).toEqual({ ok: false, error: expect.stringContaining("Sesja") });
    await signIn();
    boards.ensure.mockImplementation(async (date: string) => (date === "2026-12-03" ? null : board));
    const result = await gridBoards(3);
    expect(result).toEqual({
      ok: true,
      data: [
        { date: "2026-12-01", ...board },
        { date: "2026-12-02", ...board },
        { date: "2026-12-03", rows: null, cols: null },
      ],
    });
    expect(boards.ensure).toHaveBeenCalledWith("2026-12-01", true);
  });

  it("rerolls only today or a future day", async () => {
    await signIn();
    const { rerollGrid } = await import("./actions");
    expect(await rerollGrid("2026-11-30")).toEqual({ ok: false, error: expect.stringContaining("przyszłą") });
    expect(await rerollGrid("zła")).toMatchObject({ ok: false });
    boards.reroll.mockResolvedValue(board);
    expect(await rerollGrid("2026-12-02")).toEqual({ ok: true, data: { date: "2026-12-02", ...board } });
    boards.reroll.mockRejectedValue(new ConvexError("Pula nie spełnia warunków planszy."));
    expect(await rerollGrid("2026-12-02")).toEqual({ ok: false, error: "Pula nie spełnia warunków planszy." });
  });

  it("returns compatible categories and saves a validated custom board", async () => {
    const { gridBuilderData, setGridBoard } = await import("./actions");
    expect(await gridBuilderData()).toEqual({ ok: false, error: "Sesja wygasła. Zaloguj się ponownie." });
    await signIn();
    const cast = [
      { id: 10, name: "Tom Holland" },
      { id: 11, name: "Zendaya" },
    ];
    const pool = Array.from({ length: 20 }, (_, index) => ({
      id: index + 1,
      title: `Film ${index + 1}`,
      year: 2020 + (index % 3),
      poster: null,
      genres: ["akcja"],
      countries: ["USA"],
      directors: [],
      cast,
      studios: [{ name: "Marvel Studios", logo: "/marvel.png" }],
      revenue: null,
    }));
    gridPool.load.mockResolvedValueOnce(pool).mockResolvedValueOnce(pool);
    const options = await gridBuilderData();
    expect(options).toMatchObject({
      ok: true,
      data: {
        rows: expect.arrayContaining([expect.objectContaining({ label: expect.stringContaining("Tom Holland") })]),
      },
    });
    expect(options).toMatchObject({
      ok: true,
      data: { cols: expect.arrayContaining([expect.objectContaining({ value: "Marvel" })]) },
    });
    expect(options).toMatchObject({
      ok: true,
      data: { cols: expect.not.arrayContaining([expect.objectContaining({ value: "1980" })]) },
    });
    const rows = [
      { kind: "actor" as const, value: "10", label: "Tom Holland" },
      { kind: "actor" as const, value: "11", label: "Zendaya" },
    ];
    const cols = [
      { kind: "era" as const, value: "from-2020", label: "od 2020 r." },
      { kind: "studio" as const, value: "Marvel", label: "Marvel" },
    ];
    mocks.mutation.mockResolvedValueOnce({
      rows: [
        { ...rows[0], label: "z udziałem: Tom Holland" },
        { ...rows[1], label: "z udziałem: Zendaya" },
      ],
      cols: [
        { ...cols[0], label: "od 2020 r." },
        { ...cols[1], label: "studio: Marvel", image: "/marvel.png" },
      ],
    });
    expect(await setGridBoard("2026-12-02", rows, cols)).toMatchObject({
      ok: true,
      data: {
        date: "2026-12-02",
        rows: expect.arrayContaining([expect.objectContaining({ label: "z udziałem: Tom Holland" })]),
      },
    });
    expect(mocks.mutation).toHaveBeenCalledWith("grid:saveBoard", expect.objectContaining({ replace: true }));
    expect(await setGridBoard("2026-11-30", rows, cols)).toMatchObject({ ok: false });
  });
});

describe("detective days in the panel", () => {
  it("lists a week of answers and allows changing an upcoming case", async () => {
    const { detectiveDays, rerollDetective, setDetectiveFilm } = await import("./actions");
    expect(await detectiveDays(1)).toEqual({ ok: false, error: expect.stringContaining("Sesja") });
    await signIn();
    detective.ensure.mockImplementation(async (date: string) => ({
      titleId: `title-${date}`,
      facts: { title: `Film ${date}`, year: 2000, poster: null, id: 1 },
    }));
    mocks.query.mockImplementation(async (name: string, args: { date?: string }) => {
      if (name === "detective:hasProgress") return args.date === "2026-12-02";
      return null;
    });
    expect(await detectiveDays(2)).toEqual({
      ok: true,
      data: [
        {
          date: "2026-12-01",
          titleId: "title-2026-12-01",
          title: "Film 2026-12-01",
          year: 2000,
          poster: null,
          played: false,
        },
        {
          date: "2026-12-02",
          titleId: "title-2026-12-02",
          title: "Film 2026-12-02",
          year: 2000,
          poster: null,
          played: true,
        },
      ],
    });
    expect(await rerollDetective("2026-11-30")).toMatchObject({ ok: false });
    detective.reroll.mockResolvedValue({
      titleId: "matrix-id",
      facts: { title: "Matrix", year: 1999, poster: "/matrix.jpg" },
    });
    mocks.query.mockResolvedValue(false);
    expect(await rerollDetective("2026-12-02")).toEqual({
      ok: true,
      data: {
        date: "2026-12-02",
        titleId: "matrix-id",
        title: "Matrix",
        year: 1999,
        poster: "/matrix.jpg",
        played: false,
      },
    });

    mocks.query.mockImplementation(async (name: string) => {
      if (name === "detective:hasProgress") return false;
      if (name === "detective:title") {
        return { _id: "matrix-id", title: "Matrix", originalTitle: "The Matrix", year: 1999 };
      }
      return null;
    });
    detective.facts.mockResolvedValue({ title: "Matrix", year: 1999, poster: "/matrix.jpg" });
    mocks.mutation.mockResolvedValue({
      titleId: "matrix-id",
      facts: { title: "Matrix", year: 1999, poster: "/matrix.jpg" },
    });
    expect(await setDetectiveFilm("2026-12-03", "matrix-id")).toEqual({
      ok: true,
      data: {
        date: "2026-12-03",
        titleId: "matrix-id",
        title: "Matrix",
        year: 1999,
        poster: "/matrix.jpg",
        played: false,
      },
    });
    expect(mocks.mutation).toHaveBeenCalledWith("detective:replaceDay", {
      secret: SECRET,
      date: "2026-12-03",
      titleId: "matrix-id",
      facts: { title: "Matrix", year: 1999, poster: "/matrix.jpg" },
    });
    expect(mocks.query).toHaveBeenCalledWith("detective:hasProgress", { secret: SECRET, date: "2026-12-03" });
  });
});
