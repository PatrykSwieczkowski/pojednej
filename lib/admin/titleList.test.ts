import { describe, expect, it } from "vitest";
import { IMPORT_LIMIT, parseTitleList } from "./titleList";

describe("parseTitleList", () => {
  it("reads songs, games and films separated by semicolons or tabs", () => {
    expect(parseTitleList("music", "Imagine; 1971; John Lennon\n\n Wonderwall\t1995\tOasis ").rows).toEqual([
      { title: "Imagine", year: 1971, artist: "John Lennon", originalTitle: undefined, platform: undefined },
      { title: "Wonderwall", year: 1995, artist: "Oasis", originalTitle: undefined, platform: undefined },
    ]);
    expect(parseTitleList("games", "Hades; 2020; PC").rows[0]).toMatchObject({ platform: "PC" });
    expect(parseTitleList("movies", "Miś; 1981").rows[0]).toMatchObject({ title: "Miś", originalTitle: undefined });
    expect(parseTitleList("movies", "Ojciec chrzestny; 1972; The Godfather").rows[0]).toMatchObject({
      originalTitle: "The Godfather",
    });
  });

  it("points to broken lines and the size limit", () => {
    const { errors } = parseTitleList("music", "Bez roku\nImagine; 1971");
    expect(errors).toEqual(["Linia 1: wpisz „Tytuł; rok; wykonawca”.", "Linia 2: brakuje wykonawcy."]);
    const many = Array.from({ length: IMPORT_LIMIT + 1 }, (_, i) => `Film ${i}; 2000`).join("\n");
    const result = parseTitleList("movies", many);
    expect(result.rows).toHaveLength(IMPORT_LIMIT);
    expect(result.errors).toEqual([`Jednorazowo można dodać najwyżej ${IMPORT_LIMIT} tytułów.`]);
  });
});
