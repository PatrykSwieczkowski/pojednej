import { beforeEach, describe, expect, it, vi } from "vitest";
import { findGame, igdbImage, resetIgdbToken, toStock } from "./igdb";
import { bestByYear, hasStock } from "./stock";

function reply(body: unknown, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(body), { status }));
}

const witcher = {
  id: 1942,
  name: "The Witcher 3: Wild Hunt",
  first_release_date: 1431993600,
  cover: { image_id: "co1wyy" },
  screenshots: [{ image_id: "sc1" }, { image_id: "sc2" }, { image_id: "bad id" }],
  artworks: [{ image_id: "ar1" }, { image_id: "sc1" }],
  genres: [{ name: "Role-playing (RPG)" }, { name: "Adventure" }, { name: "Shooter" }],
  involved_companies: [
    { developer: false, company: { name: "Bandai Namco" } },
    { developer: true, company: { name: "CD Projekt RED" } },
  ],
};

beforeEach(() => resetIgdbToken());

describe("igdb", () => {
  it("turns a game into screenshots first, then artworks, with studio, genres and cover", () => {
    expect(toStock(witcher)).toEqual({
      title: "The Witcher 3: Wild Hunt",
      year: 2015,
      details: ["CD Projekt RED", "Role-playing (RPG), Adventure"],
      clues: { studio: "CD Projekt RED", genre: "Role-playing (RPG), Adventure" },
      poster: igdbImage("co1wyy", "t_cover_big"),
      stills: ["sc1", "sc2", "ar1"].map((id) => ({
        thumb: igdbImage(id, "t_screenshot_med"),
        full: igdbImage(id, "t_1080p"),
      })),
    });
    expect(toStock({ id: 1 })).toEqual({ title: "", year: null, details: [], clues: {}, poster: null, stills: [] });
    expect(igdbImage("abc", "t_720p")).toBe("https://images.igdb.com/igdb/image/upload/t_720p/abc.jpg");
  });

  it("logs in once, searches the original title and prefers the matching year", async () => {
    const fetcher = vi.fn((url: string, init?: RequestInit) => {
      if (url.includes("oauth2")) return reply({ access_token: "tok", expires_in: 3600 });
      expect(init?.headers).toMatchObject({ "Client-ID": "id", Authorization: "Bearer tok" });
      return reply([{ id: 1, name: "The Witcher 3 remake", first_release_date: 1893456000 }, witcher]);
    });
    const query = { title: "Wiedźmin 3: Dziki Gon", originalTitle: 'The Witcher 3: "Wild" Hunt', year: 2015 };
    expect((await findGame("id", "secret", query, fetcher as never))?.title).toBe("The Witcher 3: Wild Hunt");
    expect((await findGame("id", "secret", query, fetcher as never))?.year).toBe(2015);
    const calls = fetcher.mock.calls.map(([url]) => url);
    expect(calls.filter((url) => url.includes("oauth2"))).toHaveLength(1);
    const body = String((fetcher.mock.calls[1][1] as RequestInit).body);
    expect(body).toContain('search "The Witcher 3:  Wild  Hunt";');
  });

  it("prefers the game with the exact title over bundles and remakes when the year is unknown", async () => {
    const fetcher = vi.fn((url: string) =>
      url.includes("oauth2")
        ? reply({ access_token: "tok", expires_in: 3600 })
        : reply([
            { id: 7, name: "The Witcher 3: Wild Hunt + Dark Souls III", first_release_date: 1514764800 },
            witcher,
            { id: 8, name: "The Witcher 3: Wild Hunt Remastered", first_release_date: 1767225600 },
          ]),
    );
    const game = await findGame(
      "id",
      "secret",
      { title: "Wiedźmin 3", originalTitle: "the witcher 3 wild hunt" },
      fetcher as never,
    );
    expect(game?.title).toBe("The Witcher 3: Wild Hunt");
  });

  it("falls back to the Polish title, returns nothing for unknown games and explains errors", async () => {
    const searches: string[] = [];
    const fetcher = vi.fn((url: string, init?: RequestInit) => {
      if (url.includes("oauth2")) return reply({ access_token: "tok", expires_in: 3600 });
      searches.push(String(init?.body).match(/search "([^"]*)"/)?.[1] ?? "");
      return reply(searches.length === 2 ? [witcher] : []);
    });
    expect(await findGame("id", "s", { title: "Wiedźmin", originalTitle: "Witcher" }, fetcher as never)).not.toBeNull();
    expect(searches).toEqual(["Witcher", "Wiedźmin"]);
    const none = vi.fn((url: string) =>
      url.includes("oauth2") ? reply({ access_token: "t", expires_in: 60 }) : reply([]),
    );
    expect(await findGame("id", "s", { title: "Nic" }, none as never)).toBeNull();
    resetIgdbToken();
    await expect(findGame("id", "s", { title: "A" }, (() => reply({}, 400)) as never)).rejects.toThrow(
      "IGDB_CLIENT_ID",
    );
    resetIgdbToken();
    const rejected = vi.fn((url: string) =>
      url.includes("oauth2") ? reply({ access_token: "t", expires_in: 3600 }) : reply({}, 401),
    );
    await expect(findGame("id", "s", { title: "A" }, rejected as never)).rejects.toThrow("dane logowania");
    const broken = vi.fn((url: string) =>
      url.includes("oauth2") ? reply({ access_token: "t", expires_in: 3600 }) : reply({}, 500),
    );
    await expect(findGame("id", "s", { title: "A" }, broken as never)).rejects.toThrow("błędem 500");
  });

  it("knows which modes have an image source and picks a match by year", () => {
    expect(hasStock("movies")).toBe(true);
    expect(hasStock("games")).toBe(true);
    expect(hasStock("music")).toBe(false);
    expect(bestByYear([], 2000)).toBeNull();
    expect(bestByYear([{ year: 1 }, { year: 2 }], 2)).toEqual({ year: 2 });
    expect(bestByYear([{ year: 1 }, { year: 2 }])).toEqual({ year: 1 });
    expect(bestByYear([{ year: 1 }], 5)).toEqual({ year: 1 });
  });
});
