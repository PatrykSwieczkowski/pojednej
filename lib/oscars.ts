import { cacheLife } from "next/cache";

const ENDPOINT = "https://query.wikidata.org/sparql";
const QUERY = `SELECT DISTINCT ?tmdb WHERE {
  ?film wdt:P166 ?award .
  ?award wdt:P31 wd:Q19020 .
  ?film wdt:P4947 ?tmdb .
}`;

type Fetcher = typeof fetch;

type SparqlReply = { results?: { bindings?: { tmdb?: { value?: string } }[] } };

export async function fetchOscarWinners(fetcher: Fetcher = fetch) {
  const url = new URL(ENDPOINT);
  url.searchParams.set("format", "json");
  url.searchParams.set("query", QUERY);
  const response = await fetcher(url.toString(), {
    headers: { accept: "application/sparql-results+json", "user-agent": "pojednej.com/1.0 (https://pojednej.com)" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Wikidata odpowiedziała błędem ${response.status}.`);
  const reply = (await response.json()) as SparqlReply;
  const ids = (reply.results?.bindings ?? []).map((row) => Number(row.tmdb?.value));
  return [...new Set(ids.filter((id) => Number.isInteger(id) && id > 0))].sort((a, b) => a - b);
}

export async function loadOscarWinners(): Promise<number[]> {
  "use cache: remote";
  try {
    const ids = await fetchOscarWinners();
    if (ids.length) cacheLife("weeks");
    else cacheLife("minutes");
    return ids;
  } catch {
    cacheLife("minutes");
    return [];
  }
}
