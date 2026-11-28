import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import AppleIcon, { size as appleSize } from "./apple-icon";
import GamesOg, { alt as gamesAlt } from "./games/opengraph-image";
import GamesTwitter from "./games/twitter-image";
import manifest from "./manifest";
import MoviesOg, { alt as moviesAlt, contentType, size } from "./opengraph-image";
import robots from "./robots";
import sitemap from "./sitemap";
import MoviesTwitter from "./twitter-image";

vi.mock("next/og", () => ({
  ImageResponse: class {
    constructor(
      public element: React.ReactElement,
      public options: { width: number; height: number; fonts?: { name: string; data: Buffer }[] },
    ) {}
  },
}));

type Captured = { element: React.ReactElement; options: { width: number; fonts?: { name: string; data: Buffer }[] } };

describe("link previews", () => {
  it("renders a branded image per mode with Polish copy and bundled fonts", async () => {
    const movies = (await MoviesOg()) as unknown as Captured;
    const games = (await GamesOg()) as unknown as Captured;
    const moviesHtml = renderToStaticMarkup(movies.element);
    expect(moviesHtml).toContain("Zgadnij film po jednym kadrze");
    expect(moviesHtml).toContain("#ffb547");
    expect(renderToStaticMarkup(games.element)).toContain("Zgadnij grę po zrzucie ekranu");
    expect(movies.options.width).toBe(1200);
    expect(movies.options.fonts?.map((font) => font.name)).toEqual(["Marquee", "Atkinson", "Atkinson"]);
    expect(movies.options.fonts?.every((font) => font.data.byteLength > 10_000)).toBe(true);
    expect(size).toEqual({ width: 1200, height: 630 });
    expect(contentType).toBe("image/png");
    expect(moviesAlt).toContain("film");
    expect(gamesAlt).toContain("grę wideo");
    expect(renderToStaticMarkup(((await MoviesTwitter()) as unknown as Captured).element)).toBe(moviesHtml);
    expect(renderToStaticMarkup(((await GamesTwitter()) as unknown as Captured).element)).toContain("Sesja");
  });

  it("draws the apple touch icon", () => {
    const icon = AppleIcon() as unknown as Captured;
    expect(appleSize).toEqual({ width: 180, height: 180 });
    expect(renderToStaticMarkup(icon.element)).toContain("#ffb547");
  });
});

describe("search engines and install", () => {
  it("lists public pages and hides the admin", () => {
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: ["/admin"] },
      sitemap: "https://pojednej.com/sitemap.xml",
    });
    expect(sitemap().map((entry) => entry.url)).toEqual([
      "https://pojednej.com",
      "https://pojednej.com/games",
      "https://pojednej.com/archive/movies",
      "https://pojednej.com/archive/games",
    ]);
  });

  it("describes the app for home screens", () => {
    expect(manifest()).toMatchObject({ lang: "pl", short_name: "pojednej", display: "standalone" });
  });
});
