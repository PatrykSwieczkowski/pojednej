type Fetcher = typeof fetch;

export type WikiPlot = { text: string; source: { label: string; url: string } };

const HEADERS = { accept: "application/json", "user-agent": "pojednej.com/1.0 (https://pojednej.com)" };
const ENTITY = /^Q\d+$/;
const PLOT_HEADING = /^(fabuła|opis fabuły|zarys fabuły|treść|streszczenie|fabuła filmu)$/i;
const MIN_PLOT = 120;

async function getJson<T>(fetcher: Fetcher, url: string) {
  const response = await fetcher(url, { headers: HEADERS, cache: "no-store" });
  if (!response.ok) throw new Error(`Wikipedia odpowiedziała błędem ${response.status}.`);
  return (await response.json()) as T;
}

export function plotSection(extract: string) {
  const lines = extract.replace(/\r\n/g, "\n").split("\n");
  let level = 0;
  const body: string[] = [];
  for (const raw of lines) {
    const heading = raw.trim().match(/^(=+)\s*(.*?)\s*=+$/);
    if (heading) {
      if (level && heading[1].length <= level) break;
      if (!level && PLOT_HEADING.test(heading[2])) level = heading[1].length;
      continue;
    }
    if (level) body.push(raw);
  }
  const text = body.join(" ").replace(/\s+/g, " ").trim();
  return text.length >= MIN_PLOT ? text : null;
}

export async function polishArticle(wikidataId: string, fetcher: Fetcher) {
  if (!ENTITY.test(wikidataId)) return null;
  const url = new URL("https://www.wikidata.org/w/api.php");
  url.search = new URLSearchParams({
    action: "wbgetentities",
    ids: wikidataId,
    props: "sitelinks",
    sitefilter: "plwiki",
    format: "json",
  }).toString();
  const found = await getJson<{ entities?: Record<string, { sitelinks?: { plwiki?: { title?: string } } }> }>(
    fetcher,
    url.toString(),
  );
  return found.entities?.[wikidataId]?.sitelinks?.plwiki?.title ?? null;
}

export async function findWikiPlot(wikidataId: string | null | undefined, fetcher: Fetcher = fetch) {
  if (!wikidataId) return null;
  try {
    const article = await polishArticle(wikidataId, fetcher);
    if (!article) return null;
    const url = new URL("https://pl.wikipedia.org/w/api.php");
    url.search = new URLSearchParams({
      action: "query",
      prop: "extracts",
      explaintext: "1",
      exsectionformat: "wiki",
      redirects: "1",
      format: "json",
      formatversion: "2",
      titles: article,
    }).toString();
    const found = await getJson<{ query?: { pages?: { title?: string; extract?: string }[] } }>(
      fetcher,
      url.toString(),
    );
    const page = found.query?.pages?.[0];
    const text = page?.extract ? plotSection(page.extract) : null;
    if (!text) return null;
    const title = page?.title ?? article;
    const plot: WikiPlot = {
      text,
      source: {
        label: `Wikipedia: ${title}`,
        url: `https://pl.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
      },
    };
    return plot;
  } catch {
    return null;
  }
}
