import { NOT_GAME, STILL_LIMIT, simplify, type StockMatch, type StockQuery } from "./stock";

const API = "https://api.rawg.io/api/games";
const MEDIA = /^https:\/\/media\.rawg\.io\/media\/(.+)$/;
const CANDIDATES = 3;

type Fetcher = typeof fetch;

type Game = {
  id: number;
  name?: string;
  released?: string | null;
  genres?: { name?: string }[];
  developers?: { name?: string }[];
};

async function getJson<T>(fetcher: Fetcher, url: string) {
  const response = await fetcher(url, { cache: "no-store", headers: { accept: "application/json" } });
  if (response.status === 401) throw new Error("RAWG odrzucił klucz API. Sprawdź RAWG_API_KEY.");
  if (!response.ok) throw new Error(`RAWG odpowiedział błędem ${response.status}.`);
  return (await response.json()) as T;
}

export function rawgThumb(url: string) {
  const path = url.match(MEDIA)?.[1];
  return path ? `https://media.rawg.io/media/resize/640/-/${path}` : null;
}

function yearOf(released: string | null | undefined) {
  const year = Number(released?.slice(0, 4));
  return Number.isFinite(year) && year > 0 ? year : null;
}

function rank(games: Game[], name: string) {
  const wanted = simplify(name);
  const score = (game: Game) => {
    const title = simplify(game.name ?? "");
    if (title === wanted) return 0;
    if (title.startsWith(wanted)) return 1;
    return 2;
  };
  return games
    .filter((game) => game.name && !NOT_GAME.test(game.name))
    .map((game, index) => ({ game, index, score: score(game) }))
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map(({ game }) => game);
}

export function rawgToStock(game: Game, screenshots: string[]): StockMatch {
  const studio = game.developers?.map((item) => item.name).find(Boolean);
  const genre = (game.genres ?? [])
    .map((item) => item.name)
    .filter(Boolean)
    .slice(0, 2)
    .join(", ");
  const clues: Record<string, string> = {};
  if (studio) clues.studio = studio;
  if (genre) clues.genre = genre;
  const stills = [...new Set(screenshots)]
    .flatMap((full) => {
      const thumb = rawgThumb(full);
      return thumb ? [{ thumb, full }] : [];
    })
    .slice(0, STILL_LIMIT);
  return {
    title: game.name ?? "",
    year: yearOf(game.released),
    details: [studio, genre].filter((item): item is string => Boolean(item)),
    clues,
    poster: null,
    stills,
  };
}

export async function findRawgGame(
  key: string,
  query: StockQuery,
  fetcher: Fetcher = fetch,
): Promise<StockMatch | null> {
  const names = [
    ...new Set([query.originalTitle, query.title].filter((name): name is string => Boolean(name?.trim()))),
  ];
  const tried = new Set<number>();
  const auth = `key=${encodeURIComponent(key)}`;
  for (const name of names) {
    const found = await getJson<{ results?: Game[] }>(
      fetcher,
      `${API}?${auth}&search=${encodeURIComponent(name)}&page_size=10`,
    );
    for (const game of rank(found.results ?? [], name).slice(0, CANDIDATES)) {
      if (tried.has(game.id)) continue;
      tried.add(game.id);
      const year = yearOf(game.released);
      if (query.year && year && Math.abs(year - query.year) > 1) continue;
      const [details, shots] = await Promise.all([
        getJson<Game>(fetcher, `${API}/${game.id}?${auth}`),
        getJson<{ results?: { image?: string }[] }>(fetcher, `${API}/${game.id}/screenshots?${auth}&page_size=40`),
      ]);
      const images = (shots.results ?? []).map((shot) => shot.image).filter((url): url is string => Boolean(url));
      return rawgToStock({ ...game, ...details }, images);
    }
  }
  return null;
}
