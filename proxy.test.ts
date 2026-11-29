import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSessionToken, SESSION_COOKIE } from "./lib/admin/session";
import { config, proxy } from "./proxy";

const SECRET = "proxy-test-secret-long-enough";

function request(path: string, token?: string) {
  const req = new NextRequest(new URL(path, "http://localhost:3000"));
  if (token) req.cookies.set(SESSION_COOKIE, token);
  return req;
}

beforeEach(() => {
  process.env.ADMIN_SECRET = SECRET;
});

afterEach(() => {
  delete process.env.ADMIN_SECRET;
});

describe("admin proxy", () => {
  it("guards every admin route", () => {
    expect(config.matcher).toEqual(["/admin", "/admin/:path*", "/archive/:path*", "/music"]);
  });

  it("lets the login page through", async () => {
    const response = await proxy(request("/admin/login"));
    expect(response.headers.get("location")).toBeNull();
  });

  it("redirects visitors without a session to the login page and remembers the target", async () => {
    const root = await proxy(request("/admin"));
    expect(root.headers.get("location")).toBe("http://localhost:3000/admin/login");
    const deep = await proxy(request("/admin/puzzles/movies", "bad.token"));
    expect(deep.headers.get("location")).toBe("http://localhost:3000/admin/login?next=%2Fadmin%2Fpuzzles%2Fmovies");
  });

  it("lets signed in admins through", async () => {
    const response = await proxy(request("/admin/titles/games", await createSessionToken(SECRET)));
    expect(response.headers.get("location")).toBeNull();
    expect(response.status).toBe(200);
  });

  it("answers 404 for unknown admin modes", async () => {
    const token = await createSessionToken(SECRET);
    expect((await proxy(request("/admin/puzzles/seriale", token))).status).toBe(404);
    expect((await proxy(request("/admin/titles/seriale/x", token))).status).toBe(404);
    expect((await proxy(request("/admin/puzzles/movies/abc", token))).status).toBe(200);
  });
});

describe("upcoming modes", () => {
  it("sends players back to the dashboard until music is released", async () => {
    for (const path of ["/music", "/archive/music", "/archive/music/3"]) {
      expect((await proxy(request(path))).headers.get("location"), path).toBe("http://localhost:3000/");
    }
    const token = await createSessionToken(SECRET);
    expect((await proxy(request("/admin/puzzles/music", token))).headers.get("location")).toBeNull();
    expect((await proxy(request("/archive/games/3"))).headers.get("location")).toBeNull();
  });
});

describe("archive paths", () => {
  it("answers 404 for unknown modes and malformed numbers", async () => {
    for (const path of ["/archive/seriale", "/archive/movies/07", "/archive/movies/abc", "/archive/games/1/x"]) {
      const response = await proxy(request(path));
      expect(response.status, path).toBe(404);
      expect(response.headers.get("x-middleware-rewrite")).toContain("/_not-found-page");
    }
  });

  it("lets valid archive pages through", async () => {
    for (const path of [
      "/archive/movies",
      "/archive/games/",
      "/archive/games/142",
      "/archive/games/1234567",
      "/archive/games/opengraph-image",
      "/archive/movies/twitter-image",
    ]) {
      expect((await proxy(request(path))).status, path).toBe(200);
    }
  });
});
