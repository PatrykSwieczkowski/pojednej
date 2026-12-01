import { describe, expect, it, vi } from "vitest";
import { findMovie, imageUrl, isImagePath, toMovie } from "./tmdb";

function reply(body: unknown, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(body), { status }));
}

const details = {
  id: 603,
  title: "Matrix",
  release_date: "1999-03-30",
  poster_path: "/poster.jpg",
  production_companies: [{ name: "Warner Bros. Pictures" }, { name: "Village Roadshow" }],
  credits: {
    crew: [
      { job: "Director", name: "Lana Wachowski" },
      { job: "Producer", name: "Joel Silver" },
      { job: "Director", name: "Lilly Wachowski" },
    ],
  },
  images: {
    backdrops: [
      { file_path: "/with-text.jpg", iso_639_1: "en", vote_count: 50 },
      { file_path: "/clean-low.jpg", iso_639_1: null, vote_count: 1 },
      { file_path: "/clean-high.jpg", iso_639_1: null, vote_count: 9 },
      { file_path: "/clean-high.jpg", iso_639_1: null, vote_count: 9 },
      { file_path: "javascript:alert(1)", iso_639_1: null, vote_count: 99 },
    ],
  },
};

describe("tmdb", () => {
  it("builds image addresses and accepts only plain image paths", () => {
    expect(imageUrl("/a.jpg", "w300")).toBe("https://image.tmdb.org/t/p/w300/a.jpg");
    expect(imageUrl("/a.jpg")).toBe("https://image.tmdb.org/t/p/w1280/a.jpg");
    expect(isImagePath("/AbC_1-2.png")).toBe(true);
    expect(isImagePath("/../x.jpg")).toBe(false);
  });

  it("puts stills without text first and reads studio, directors and year", () => {
    expect(toMovie(details)).toEqual({
      id: 603,
      title: "Matrix",
      year: 1999,
      studio: "Warner Bros. Pictures",
      director: "Lana Wachowski, Lilly Wachowski",
      poster: "/poster.jpg",
      stills: ["/clean-high.jpg", "/clean-low.jpg", "/with-text.jpg"],
      cast: [],
      genres: [],
      countries: [],
      originalTitle: null,
      wikidataId: null,
      story: null,
      tagline: null,
      overview: null,
    });
    expect(toMovie({ id: 1 })).toEqual({
      id: 1,
      title: "",
      year: null,
      studio: null,
      director: null,
      poster: null,
      stills: [],
      cast: [],
      genres: [],
      countries: [],
      originalTitle: null,
      wikidataId: null,
      story: null,
      tagline: null,
      overview: null,
    });
  });

  it("searches by the original title and year, then loads the details with an API key", async () => {
    const fetcher = vi.fn((url: string) =>
      url.includes("/search/movie") ? reply({ results: [{ id: 603 }] }) : reply(details),
    );
    const movie = await findMovie(
      "abc123",
      { title: "Matrix", originalTitle: "The Matrix", year: 1999 },
      fetcher as never,
    );
    expect(movie?.studio).toBe("Warner Bros. Pictures");
    const [search, load] = fetcher.mock.calls.map(([url]) => new URL(url));
    expect(search.searchParams.get("query")).toBe("The Matrix");
    expect(search.searchParams.get("year")).toBe("1999");
    expect(search.searchParams.get("api_key")).toBe("abc123");
    expect(load.pathname).toBe("/3/movie/603");
    expect(load.searchParams.get("append_to_response")).toBe("credits,images,external_ids");
    expect(movie?.story).toBeNull();
  });

  it("adds the plot from the Polish Wikipedia when TMDB knows the Wikidata entry", async () => {
    const story = "Haker odkrywa, że świat, w którym żyje, jest komputerową symulacją. ".repeat(5);
    const fetcher = vi.fn((url: string) => {
      if (url.includes("/search/movie")) return reply({ results: [{ id: 603 }] });
      if (url.includes("wikidata.org"))
        return reply({ entities: { Q83495: { sitelinks: { plwiki: { title: "Matrix" } } } } });
      if (url.includes("wikipedia.org"))
        return reply({
          query: {
            pages: [
              {
                title: "Matrix",
                extract: `== Fabuła ==
${story}`,
              },
            ],
          },
        });
      return reply({ ...details, original_title: "The Matrix", external_ids: { wikidata_id: "Q83495" } });
    });
    const movie = await findMovie("k", { title: "Matrix" }, fetcher as never);
    expect(movie?.originalTitle).toBe("The Matrix");
    expect(movie?.wikidataId).toBe("Q83495");
    expect(movie?.story?.source.url).toBe("https://pl.wikipedia.org/wiki/Matrix");
    const { movieToStock } = await import("./tmdb");
    const stock = movieToStock(movie!);
    expect(stock.source).toEqual(movie?.story?.source);
    expect(stock.lines?.plot[1]).toContain("symulacją");
  });

  it("falls back to the Polish title and then to any year, sending a read token as a header", async () => {
    const calls: { query: string | null; year: string | null; auth?: string }[] = [];
    const fetcher = vi.fn((url: string, init?: RequestInit) => {
      const address = new URL(url);
      if (address.pathname === "/3/search/movie") {
        calls.push({
          query: address.searchParams.get("query"),
          year: address.searchParams.get("year"),
          auth: (init?.headers as Record<string, string>).authorization,
        });
        return reply({ results: calls.length === 3 ? [{ id: 7 }] : [] });
      }
      return reply({ ...details, id: 7 });
    });
    const movie = await findMovie("eyJ.token.x", { title: "Miś", originalTitle: "Mis", year: 1981 }, fetcher as never);
    expect(movie?.id).toBe(7);
    expect(calls).toEqual([
      { query: "Mis", year: "1981", auth: "Bearer eyJ.token.x" },
      { query: "Miś", year: "1981", auth: "Bearer eyJ.token.x" },
      { query: "Mis", year: null, auth: "Bearer eyJ.token.x" },
    ]);
  });

  it("returns nothing for unknown titles and explains rejected keys and server errors", async () => {
    const none = vi.fn(() => reply({ results: [] }));
    expect(await findMovie("k", { title: "Nieznany" }, none as never)).toBeNull();
    expect(await findMovie("k", { title: " " }, none as never)).toBeNull();
    await expect(findMovie("k", { title: "A" }, (() => reply({}, 401)) as never)).rejects.toThrow("klucz API");
    await expect(findMovie("k", { title: "A" }, (() => reply({}, 500)) as never)).rejects.toThrow("błędem 500");
  });
});

describe("movieToStock", () => {
  it("turns a TMDB movie into image addresses and hint values", async () => {
    const { movieToStock } = await import("./tmdb");
    const stock = movieToStock(toMovie(details));
    expect(stock.details).toEqual(["Warner Bros. Pictures", "reż. Lana Wachowski, Lilly Wachowski"]);
    expect(stock.clues).toEqual({ studio: "Warner Bros. Pictures", director: "Lana Wachowski, Lilly Wachowski" });
    expect(stock.poster).toBe("https://image.tmdb.org/t/p/w1280/poster.jpg");
    expect(stock.stills[0]).toEqual({
      thumb: "https://image.tmdb.org/t/p/w300/clean-high.jpg",
      full: "https://image.tmdb.org/t/p/w1280/clean-high.jpg",
    });
    expect(movieToStock(toMovie({ id: 2 }))).toMatchObject({ details: [], clues: {}, poster: null, stills: [] });
  });
  it("reads the billed cast, Polish country names and the story for the cast and plot clues", async () => {
    const { movieToStock } = await import("./tmdb");
    const movie = toMovie({
      id: 603,
      title: "Matrix",
      release_date: "1999-03-31",
      genres: [{ name: "Akcja" }, { name: " " }, { name: "Sci-Fi" }],
      production_countries: [{ iso_3166_1: "US", name: "United States of America" }, { name: "Atlantyda" }, {}],
      tagline: " Witaj w Matrix ",
      overview: "Haker poznaje prawdę o Matrix.",
      credits: {
        cast: [
          { name: "Hugo Weaving", character: "Agent Smith", order: 3 },
          { name: "Keanu Reeves", character: " Neo ", order: 0 },
          { name: " " },
          { name: "Carrie-Anne Moss" },
          { name: "Laurence Fishburne", order: 1 },
          { name: "Keanu Reeves", order: 5 },
        ],
      },
    });
    expect(movie.cast.map((person) => person.name)).toEqual([
      "Keanu Reeves",
      "Laurence Fishburne",
      "Hugo Weaving",
      "Carrie-Anne Moss",
    ]);
    expect(movie.cast[0].character).toBe("Neo");
    expect(movie.genres).toEqual(["akcja", "sci-fi"]);
    expect(movie.countries).toEqual(["Stany Zjednoczone", "Atlantyda"]);
    expect(movie.originalTitle).toBeNull();
    expect(movie.wikidataId).toBeNull();
    expect(movie.tagline).toBe("Witaj w Matrix");
    const stock = movieToStock(movie);
    expect(stock.lines?.cast).toEqual([
      "Carrie-Anne Moss",
      "Hugo Weaving jako Agent Smith",
      "Laurence Fishburne",
      "Keanu Reeves jako Neo",
    ]);
    expect(stock.lines?.plot).toEqual([
      "Gatunek: akcja, sci-fi. Lata 90., Stany Zjednoczone, Atlantyda",
      "Bohaterowie: Neo, Agent Smith",
      "Hasło: Witaj w ___",
    ]);
    expect(stock.source).toBeUndefined();
  });
});
