import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import AppleIcon, { size as appleSize } from "./apple-icon";
import ArchiveOg, { alt as archiveAlt, generateStaticParams } from "./archive/[mode]/opengraph-image";
import ArchiveTwitter from "./archive/[mode]/twitter-image";
import GamesOg, { alt as gamesAlt } from "./games/opengraph-image";
import GamesTwitter from "./games/twitter-image";
import manifest from "./manifest";
import MoviesRouteOg from "./movies/opengraph-image";
import MoviesRouteTwitter from "./movies/twitter-image";
import MusicOg from "./music/opengraph-image";
import MusicTwitter from "./music/twitter-image";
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
    const movies = (await MoviesRouteOg()) as unknown as Captured;
    const games = (await GamesOg()) as unknown as Captured;
    const moviesHtml = renderToStaticMarkup(movies.element);
    expect(moviesHtml).toContain("Zgadnij film po jednym kadrze");
    expect(moviesHtml).toContain("#ffb547");
    expect(moviesHtml).toContain("pojednej");
    expect(moviesHtml).toContain("#F2B33D");
    expect(renderToStaticMarkup(games.element)).toContain("Zgadnij grę po zrzucie ekranu");
    expect(movies.options.width).toBe(1200);
    expect(movies.options.fonts?.map((font) => font.name)).toEqual(["Marquee", "Bricolage", "Atkinson", "Atkinson"]);
    expect(movies.options.fonts?.every((font) => font.data.byteLength > 10_000)).toBe(true);
    expect(size).toEqual({ width: 1200, height: 630 });
    expect(contentType).toBe("image/png");
    expect(moviesAlt).toContain("film");
    expect(gamesAlt).toContain("grę wideo");
    expect(renderToStaticMarkup(((await MoviesTwitter()) as unknown as Captured).element)).toContain(
      "Zgadnij film, grę i piosenkę",
    );
    expect(renderToStaticMarkup(((await GamesTwitter()) as unknown as Captured).element)).toContain("Sesja");
    expect(renderToStaticMarkup(((await MoviesOg()) as unknown as Captured).element)).toContain("3 zagadki dziennie");
    expect(renderToStaticMarkup(((await MusicOg()) as unknown as Captured).element)).toContain("Utwór codziennie");
    expect(renderToStaticMarkup(((await MusicTwitter()) as unknown as Captured).element)).toContain("piosenkę");
    expect(renderToStaticMarkup(((await MoviesRouteTwitter()) as unknown as Captured).element)).toBe(moviesHtml);
  });

  it("renders the archive preview for its own mode", async () => {
    const html = async (mode: string, image = ArchiveOg) =>
      renderToStaticMarkup(((await image({ params: Promise.resolve({ mode }) })) as unknown as Captured).element);
    expect(await html("games")).toContain("Zgadnij grę po zrzucie ekranu");
    expect(await html("movies", ArchiveTwitter)).toContain("Zgadnij film po jednym kadrze");
    expect(await html("seriale")).toContain("Zgadnij film po jednym kadrze");
    expect(generateStaticParams()).toEqual([
      { mode: "movies" },
      { mode: "cast" },
      { mode: "plot" },
      { mode: "games" },
      { mode: "music" },
    ]);
    expect(archiveAlt).toContain("film, grę albo piosenkę");
    expect(await html("music")).toContain("Zgadnij piosenkę po tekście");
  });

  it("draws the apple touch icon", () => {
    const icon = AppleIcon() as unknown as Captured;
    expect(appleSize).toEqual({ width: 180, height: 180 });
    expect(renderToStaticMarkup(icon.element)).toContain("#ffb547");
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("search engines and install", () => {
  it("lists public pages and hides the admin", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: ["/admin"] },
      sitemap: "https://pojednej.com/sitemap.xml",
    });
    expect(sitemap().map((entry) => entry.url)).toEqual([
      "https://pojednej.com",
      "https://pojednej.com/movies",
      "https://pojednej.com/movies/cast",
      "https://pojednej.com/movies/plot",
      "https://pojednej.com/games",
      "https://pojednej.com/archive/movies",
      "https://pojednej.com/archive/cast",
      "https://pojednej.com/archive/plot",
      "https://pojednej.com/archive/games",
    ]);
  });

  it("uses the configured site address without a trailing slash", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://staging.pojednej.com/");
    expect(robots().sitemap).toBe("https://staging.pojednej.com/sitemap.xml");
    expect(sitemap()[4].url).toBe("https://staging.pojednej.com/games");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(sitemap()[0].url).toBe("https://pojednej.com");
  });

  it("describes the app for home screens with installable icons", () => {
    const app = manifest();
    expect(app).toMatchObject({ lang: "pl", short_name: "pojednej", display: "standalone" });
    expect(app.icons?.map((icon) => icon.sizes)).toEqual(["any", "192x192", "512x512", "512x512"]);
    expect(app.icons?.at(-1)?.purpose).toBe("maskable");
  });
});
