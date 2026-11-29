import { simplify, type StockMatch, type StockQuery } from "./stock";

const SEARCH = "https://store.steampowered.com/api/storesearch/";
const DETAILS = "https://store.steampowered.com/api/appdetails";
const ASSETS = "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/";
const IMAGE_HOST = /^https:\/\/[a-z0-9.-]+\.(steamstatic|akamaihd)\.(com|net)\//;
const NOT_GAME = /soundtrack|\bost\b|\bdlc\b|demo|season pass|expansion|artbook|bundle|\bpack\b|playtest/i;
const CANDIDATES = 3;
const STILL_LIMIT = 20;

type Fetcher = typeof fetch;

type SearchItem = { id: number; name?: string; type?: string };

type App = {
  type?: string;
  name?: string;
  release_date?: { date?: string };
  developers?: string[];
  genres?: { description?: string }[];
  screenshots?: { path_thumbnail?: string; path_full?: string }[];
};

async function getJson<T>(fetcher: Fetcher, url: string) {
  const response = await fetcher(url, { cache: "no-store", headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`Steam odpowiedział błędem ${response.status}.`);
  return (await response.json()) as T;
}

function rank(items: SearchItem[], name: string) {
  const wanted = simplify(name);
  const score = (item: SearchItem) => {
    const title = simplify(item.name ?? "");
    if (title === wanted) return 0;
    if (title.startsWith(wanted)) return 1;
    return 2;
  };
  return items
    .filter((item) => item.type === "app" && item.name && !NOT_GAME.test(item.name))
    .map((item, index) => ({ item, index, score: score(item) }))
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map(({ item }) => item);
}

export function steamYear(date: string | undefined) {
  const year = Number(date?.match(/(\d{4})/)?.[1]);
  return Number.isFinite(year) && year > 0 ? year : null;
}

export function appToStock(id: number, app: App, poster: string | null): StockMatch {
  const studio = app.developers?.find(Boolean);
  const genre = (app.genres ?? [])
    .map((item) => item.description)
    .filter(Boolean)
    .slice(0, 2)
    .join(", ");
  const clues: Record<string, string> = {};
  if (studio) clues.studio = studio;
  if (genre) clues.genre = genre;
  const stills = (app.screenshots ?? [])
    .filter(
      (shot): shot is { path_thumbnail: string; path_full: string } =>
        Boolean(shot.path_thumbnail && shot.path_full) &&
        IMAGE_HOST.test(shot.path_full as string) &&
        IMAGE_HOST.test(shot.path_thumbnail as string),
    )
    .slice(0, STILL_LIMIT)
    .map((shot) => ({ thumb: shot.path_thumbnail, full: shot.path_full }));
  return {
    title: app.name ?? "",
    year: steamYear(app.release_date?.date),
    details: [studio, genre].filter((item): item is string => Boolean(item)),
    clues,
    poster,
    stills,
  };
}

async function posterFor(id: number, fetcher: Fetcher) {
  const url = `${ASSETS}${id}/library_600x900.jpg`;
  try {
    const response = await fetcher(url, { method: "HEAD", cache: "no-store" });
    return response.ok ? url : null;
  } catch {
    return null;
  }
}

export async function findSteamGame(query: StockQuery, fetcher: Fetcher = fetch): Promise<StockMatch | null> {
  const names = [
    ...new Set([query.originalTitle, query.title].filter((name): name is string => Boolean(name?.trim()))),
  ];
  const tried = new Set<number>();
  for (const name of names) {
    const found = await getJson<{ items?: SearchItem[] }>(
      fetcher,
      `${SEARCH}?term=${encodeURIComponent(name)}&l=english&cc=US`,
    );
    for (const item of rank(found.items ?? [], name).slice(0, CANDIDATES)) {
      if (tried.has(item.id)) continue;
      tried.add(item.id);
      const details = await getJson<Record<string, { success?: boolean; data?: App }>>(
        fetcher,
        `${DETAILS}?appids=${item.id}&l=english`,
      );
      const app = details[String(item.id)];
      if (!app?.success || !app.data || app.data.type !== "game") continue;
      const year = steamYear(app.data.release_date?.date);
      if (query.year && year && Math.abs(year - query.year) > 1) continue;
      return appToStock(item.id, app.data, await posterFor(item.id, fetcher));
    }
  }
  return null;
}
