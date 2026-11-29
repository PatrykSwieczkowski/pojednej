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

vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    query = mocks.query;
    mutation = mocks.mutation;
  },
}));

vi.mock("@/convex/_generated/api", () => ({
  api: {
    admin: new Proxy({}, { get: (_target, name) => `admin:${String(name)}` }),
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

describe("findTmdbMovie", () => {
  afterEach(() => {
    delete process.env.TMDB_API_KEY;
    vi.unstubAllGlobals();
  });

  it("requires a session and a TMDB key", async () => {
    const { findTmdbMovie } = await import("./actions");
    expect(await findTmdbMovie({ title: "Matrix" })).toEqual({ ok: false, error: expect.stringContaining("Sesja") });
    await signIn();
    expect(await findTmdbMovie({ title: "Matrix" })).toEqual({
      ok: false,
      error: expect.stringContaining("TMDB_API_KEY"),
    });
  });

  it("finds a movie and explains TMDB and connection errors", async () => {
    await signIn();
    process.env.TMDB_API_KEY = "abc";
    const fetcher = vi.fn((url: string) =>
      Promise.resolve(
        new Response(JSON.stringify(url.includes("/search/") ? { results: [{ id: 1 }] } : { id: 1, title: "Matrix" })),
      ),
    );
    vi.stubGlobal("fetch", fetcher);
    const { findTmdbMovie } = await import("./actions");
    expect(await findTmdbMovie({ title: "Matrix", year: 1999 })).toMatchObject({ ok: true, data: { title: "Matrix" } });
    fetcher.mockResolvedValue(new Response("{}", { status: 401 }));
    expect(await findTmdbMovie({ title: "Matrix" })).toEqual({
      ok: false,
      error: expect.stringContaining("klucz API"),
    });
    fetcher.mockRejectedValue(new Error("offline"));
    expect(await findTmdbMovie({ title: "Matrix" })).toEqual({
      ok: false,
      error: expect.stringContaining("połączyć z TMDB"),
    });
  });
});
