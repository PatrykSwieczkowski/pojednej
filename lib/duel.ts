import { getJson, imageUrl, isImagePath } from "./admin/tmdb";

export type DuelMovie = { id: number; title: string; year: number; rating: number; poster: string };

export type DuelQuestion = "older" | "rating";

export const DUEL_QUESTIONS: Record<DuelQuestion, string> = {
  older: "Który film jest starszy?",
  rating: "Który film ma wyższą ocenę widzów?",
};

export const DUEL_PAGES = 20;

type DiscoverResult = {
  id?: number;
  title?: string;
  release_date?: string;
  vote_average?: number;
  vote_count?: number;
  poster_path?: string | null;
};

export function toDuelMovie(result: DiscoverResult): DuelMovie | null {
  const year = Number(result.release_date?.slice(0, 4));
  if (!result.id || !result.title?.trim()) return null;
  if (!Number.isInteger(year) || year < 1900) return null;
  if (typeof result.vote_average !== "number" || result.vote_average <= 0) return null;
  if (!result.poster_path || !isImagePath(result.poster_path)) return null;
  return {
    id: result.id,
    title: result.title.trim(),
    year,
    rating: Math.round(result.vote_average * 10) / 10,
    poster: imageUrl(result.poster_path, "w300"),
  };
}

export async function fetchDuelPool(key: string, fetcher: typeof fetch = fetch, pages = DUEL_PAGES) {
  const seen = new Map<number, DuelMovie>();
  for (let page = 1; page <= pages; page++) {
    const found = await getJson<{ results?: DiscoverResult[] }>(fetcher, key, "/discover/movie", {
      language: "pl-PL",
      sort_by: "vote_count.desc",
      include_adult: "false",
      page: String(page),
    });
    for (const result of found.results ?? []) {
      const movie = toDuelMovie(result);
      if (movie && !seen.has(movie.id)) seen.set(movie.id, movie);
    }
  }
  return [...seen.values()];
}

export function valueOf(question: DuelQuestion, movie: DuelMovie) {
  return question === "older" ? movie.year : movie.rating;
}

export function formatValue(question: DuelQuestion, movie: DuelMovie) {
  return question === "older" ? String(movie.year) : `${movie.rating.toFixed(1).replace(".", ",")} / 10`;
}

export function isCorrect(question: DuelQuestion, chosen: DuelMovie, other: DuelMovie) {
  return question === "older" ? chosen.year < other.year : chosen.rating > other.rating;
}

export type DuelRound = { question: DuelQuestion; pair: [DuelMovie, DuelMovie] };

export function nextRound(pool: DuelMovie[], used: ReadonlySet<number>, random = Math.random): DuelRound | null {
  const question: DuelQuestion = random() < 0.5 ? "older" : "rating";
  const fresh = pool.filter((movie) => !used.has(movie.id));
  const candidates = fresh.length >= 2 ? fresh : pool;
  for (let tries = 0; tries < 50; tries++) {
    const first = candidates[Math.floor(random() * candidates.length)];
    const second = candidates[Math.floor(random() * candidates.length)];
    if (!first || !second || first.id === second.id) continue;
    if (valueOf(question, first) === valueOf(question, second)) continue;
    return { question, pair: [first, second] };
  }
  return null;
}
