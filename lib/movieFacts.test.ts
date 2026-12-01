import { describe, expect, it, vi } from "vitest";
import { fetchFacts, toFacts } from "./movieFacts";

describe("movie facts", () => {
  it("keeps the billed cast, directors, Polish countries and real revenue", () => {
    const facts = toFacts({
      id: 603,
      title: " Matrix ",
      release_date: "1999-03-31",
      poster_path: "/poster.jpg",
      revenue: 463_517_383,
      genres: [{ id: 28, name: "Akcja" }, { name: " " }],
      production_companies: [{ id: 174, name: "Warner Bros.", logo_path: "/studio.png" }],
      production_countries: [{ iso_3166_1: "US" }, { iso_3166_1: "US" }, { name: "Atlantyda" }, {}],
      credits: {
        cast: [
          { id: 2, name: "Laurence Fishburne", order: 1 },
          { id: 1, name: "Keanu Reeves", order: 0, profile_path: "/keanu.jpg" },
          { name: "Bez numeru" },
          { id: 3, name: " " },
          ...Array.from({ length: 12 }, (_, index) => ({ id: 100 + index, name: `Aktor ${index}` })),
        ],
        crew: [
          { job: "Director", name: "Lana Wachowski" },
          { job: "Director", name: "Lana Wachowski", profile_path: "/lana.jpg" },
          { job: "Director", name: "Lilly Wachowski", profile_path: "javascript:alert(1)" },
          { job: "Producer", name: "Joel Silver" },
        ],
      },
    });
    expect(facts).toMatchObject({
      id: 603,
      title: "Matrix",
      year: 1999,
      poster: "https://image.tmdb.org/t/p/w500/poster.jpg",
      genres: ["akcja"],
      animated: false,
      countries: ["Stany Zjednoczone", "Atlantyda"],
      studios: [{ id: 174, name: "Warner Bros.", logo: "https://image.tmdb.org/t/p/w300/studio.png" }],
      directors: ["Lana Wachowski", "Lilly Wachowski"],
      directorPhotos: ["https://image.tmdb.org/t/p/w185/lana.jpg", null],
      revenue: 463_517_383,
    });
    expect(facts.cast[0].photo).toBe("https://image.tmdb.org/t/p/w185/keanu.jpg");
    expect(facts.cast[1].photo).toBeNull();
    expect(facts.cast.slice(0, 2).map((person) => person.name)).toEqual(["Keanu Reeves", "Laurence Fishburne"]);
    expect(facts.cast).toHaveLength(10);
  });

  it("copes with a movie TMDB knows little about", () => {
    expect(toFacts({ id: 7, poster_path: "javascript:alert(1)", revenue: 500 })).toEqual({
      id: 7,
      title: "",
      year: null,
      poster: null,
      genres: [],
      countries: [],
      studios: [],
      directors: [],
      directorPhotos: [],
      cast: [],
      revenue: null,
    });
  });

  it("loads the details with credits in Polish", async () => {
    const fetcher = vi.fn(() => Promise.resolve(new Response(JSON.stringify({ id: 9, title: "Film" }))));
    expect(await fetchFacts("key", 9, fetcher as never)).toMatchObject({ id: 9, title: "Film" });
    const url = new URL(String((fetcher.mock.calls[0] as unknown[])[0]));
    expect(url.pathname).toBe("/3/movie/9");
    expect(url.searchParams.get("append_to_response")).toBe("credits");
    expect(url.searchParams.get("language")).toBe("pl-PL");
  });
});
