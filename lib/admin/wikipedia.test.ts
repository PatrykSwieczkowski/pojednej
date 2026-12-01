import { describe, expect, it, vi } from "vitest";
import { findWikiPlot, plotSection, polishArticle } from "./wikipedia";

const reply = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));
const story = "Haker odkrywa, że świat jest symulacją. ".repeat(5);
const extract = `Wstęp o filmie.\n\n== Fabuła ==\n${story}\n\n=== Zakończenie ===\nBohater wygrywa.\n\n== Obsada ==\nKeanu Reeves`;

function wiki(article: unknown, page: unknown) {
  return vi.fn((url: string) => (url.includes("wikidata.org") ? reply(article) : reply(page)));
}

describe("plotSection", () => {
  it("takes the plot section with its subsections and stops at the next section", () => {
    expect(plotSection(extract)).toBe(`${story.trim()} Bohater wygrywa.`);
    expect(plotSection(`== Opis fabuły ==\r\n${story}`)).toBe(story.trim());
  });

  it("ignores articles without a plot or with a very short one", () => {
    expect(plotSection("== Obsada ==\nKeanu Reeves")).toBeNull();
    expect(plotSection("== Fabuła ==\nKrótko.")).toBeNull();
  });
});

describe("findWikiPlot", () => {
  it("finds the Polish article through Wikidata and links to it", async () => {
    const fetcher = wiki(
      { entities: { Q83495: { sitelinks: { plwiki: { title: "Matrix" } } } } },
      { query: { pages: [{ title: "Matrix (film)", extract }] } },
    );
    const plot = await findWikiPlot("Q83495", fetcher as never);
    expect(plot?.text).toContain("symulacją");
    expect(plot?.source).toEqual({
      label: "Wikipedia: Matrix (film)",
      url: "https://pl.wikipedia.org/wiki/Matrix_(film)",
    });
    const [entity, page] = fetcher.mock.calls.map(([url]) => new URL(url));
    expect(entity.searchParams.get("sitefilter")).toBe("plwiki");
    expect(page.searchParams.get("titles")).toBe("Matrix");
    expect(((fetcher.mock.calls[0] as unknown[])[1] as RequestInit).headers).toMatchObject({
      "user-agent": expect.stringContaining("pojednej"),
    });
  });

  it("uses the article name when the page has no title", async () => {
    const fetcher = wiki(
      { entities: { Q1: { sitelinks: { plwiki: { title: "Miś" } } } } },
      { query: { pages: [{ extract }] } },
    );
    expect((await findWikiPlot("Q1", fetcher as never))?.source.label).toBe("Wikipedia: Miś");
  });

  it("returns nothing without an id, a Polish article, a plot or a working connection", async () => {
    const never = vi.fn();
    expect(await findWikiPlot(null, never as never)).toBeNull();
    expect(await findWikiPlot("zły", never as never)).toBeNull();
    expect(never).not.toHaveBeenCalled();
    expect(await polishArticle("Q2", wiki({}, {}) as never)).toBeNull();
    expect(await findWikiPlot("Q2", wiki({ entities: { Q2: {} } }, {}) as never)).toBeNull();
    const noPlot = wiki({ entities: { Q3: { sitelinks: { plwiki: { title: "X" } } } } }, { query: { pages: [{}] } });
    expect(await findWikiPlot("Q3", noPlot as never)).toBeNull();
    const empty = wiki({ entities: { Q3: { sitelinks: { plwiki: { title: "X" } } } } }, {});
    expect(await findWikiPlot("Q3", empty as never)).toBeNull();
    expect(await findWikiPlot("Q4", (() => reply({}, 503)) as never)).toBeNull();
  });
});
