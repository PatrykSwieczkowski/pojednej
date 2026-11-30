import { NOT_GAME } from "./stock";
import { getJson } from "./tmdb";
import type { ImportedTitle } from "./titleList";

export type CatalogMode = "movies" | "games";

export const CATALOG = {
  movies: { source: "TMDB", target: 5000, perPage: 20, pagesPerStep: 10 },
  games: { source: "RAWG", target: 3000, perPage: 40, pagesPerStep: 5 },
} as const;

export function catalogSteps(mode: CatalogMode) {
  const { target, perPage, pagesPerStep } = CATALOG[mode];
  return Math.ceil(target / perPage / pagesPerStep);
}

type Fetcher = typeof fetch;

type MovieResult = { title?: string; original_title?: string; release_date?: string };

type GameResult = { name?: string; released?: string | null; platforms?: { platform?: { name?: string } }[] | null };

function yearOf(date: string | null | undefined) {
  const year = Number(date?.slice(0, 4));
  return Number.isInteger(year) && year >= 1880 && year <= 2100 ? year : null;
}

export function movieTitle(result: MovieResult): ImportedTitle | null {
  const title = result.title?.trim();
  const year = yearOf(result.release_date);
  if (!title || !year) return null;
  const original = result.original_title?.trim();
  return { title, year, originalTitle: original && original !== title ? original : undefined };
}

export function gameTitle(result: GameResult): ImportedTitle | null {
  const title = result.name?.trim();
  const year = yearOf(result.released);
  if (!title || !year || NOT_GAME.test(title)) return null;
  const platform = (result.platforms ?? [])
    .map((item) => item.platform?.name?.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(", ");
  return { title, year, platform: platform || undefined };
}

function pagesFor(mode: CatalogMode, step: number) {
  const { pagesPerStep } = CATALOG[mode];
  const last = Math.ceil(CATALOG[mode].target / CATALOG[mode].perPage);
  const first = step * pagesPerStep + 1;
  return Array.from({ length: pagesPerStep }, (_, index) => first + index).filter((page) => page <= last);
}

async function moviePage(key: string, page: number, fetcher: Fetcher) {
  const found = await getJson<{ results?: MovieResult[] }>(fetcher, key, "/discover/movie", {
    language: "pl-PL",
    sort_by: "vote_count.desc",
    include_adult: "false",
    page: String(page),
  });
  return (found.results ?? []).map(movieTitle).filter((item): item is ImportedTitle => item !== null);
}

async function gamePage(key: string, page: number, fetcher: Fetcher) {
  const url = new URL("https://api.rawg.io/api/games");
  url.searchParams.set("key", key);
  url.searchParams.set("ordering", "-added");
  url.searchParams.set("page_size", String(CATALOG.games.perPage));
  url.searchParams.set("page", String(page));
  const response = await fetcher(url.toString(), { cache: "no-store", headers: { accept: "application/json" } });
  if (response.status === 401) throw new Error("RAWG odrzucił klucz API. Sprawdź RAWG_API_KEY.");
  if (!response.ok) throw new Error(`RAWG odpowiedział błędem ${response.status}.`);
  const found = (await response.json()) as { results?: GameResult[] };
  return (found.results ?? []).map(gameTitle).filter((item): item is ImportedTitle => item !== null);
}

export async function catalogStep(mode: CatalogMode, key: string, step: number, fetcher: Fetcher = fetch) {
  const pages = pagesFor(mode, step);
  const load = mode === "movies" ? moviePage : gamePage;
  const lists = await Promise.all(pages.map((page) => load(key, page, fetcher)));
  return { titles: lists.flat(), done: step + 1 >= catalogSteps(mode) };
}
