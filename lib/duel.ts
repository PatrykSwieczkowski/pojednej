import { getJson, imageUrl, isImagePath } from "./admin/tmdb";

export type DuelMovie = {
  id: number;
  title: string;
  year: number;
  rating: number;
  votes: number;
  poster: string;
  runtime?: number;
  budget?: number;
  revenue?: number;
};

type Numeric = "year" | "rating" | "votes" | "runtime" | "budget" | "revenue";

export type DuelQuestion = "older" | "newer" | "rating" | "votes" | "longer" | "shorter" | "revenue" | "budget";

type QuestionSpec = { text: string; field: Numeric; pick: "higher" | "lower" };

const GAP: Record<Numeric, (a: number, b: number) => boolean> = {
  year: (a, b) => a !== b,
  rating: (a, b) => Math.abs(a - b) >= 0.3,
  votes: (a, b) => Math.abs(a - b) >= 0.15 * Math.max(a, b),
  runtime: (a, b) => Math.abs(a - b) >= 5,
  budget: (a, b) => Math.abs(a - b) >= 0.15 * Math.max(a, b),
  revenue: (a, b) => Math.abs(a - b) >= 0.15 * Math.max(a, b),
};

export function farEnough(question: DuelQuestion, a: DuelMovie, b: DuelMovie) {
  const field = QUESTIONS[question].field;
  const first = a[field];
  const second = b[field];
  return first !== undefined && second !== undefined && GAP[field](first, second);
}

export const QUESTIONS: Record<DuelQuestion, QuestionSpec> = {
  older: { text: "Który film jest starszy?", field: "year", pick: "lower" },
  newer: { text: "Który film jest nowszy?", field: "year", pick: "higher" },
  rating: { text: "Który film ma wyższą ocenę widzów?", field: "rating", pick: "higher" },
  votes: { text: "Który film oceniło więcej widzów?", field: "votes", pick: "higher" },
  longer: { text: "Który film trwa dłużej?", field: "runtime", pick: "higher" },
  shorter: { text: "Który film jest krótszy?", field: "runtime", pick: "lower" },
  revenue: { text: "Który film zarobił więcej w kinach?", field: "revenue", pick: "higher" },
  budget: { text: "Który film miał większy budżet?", field: "budget", pick: "higher" },
};

export const DUEL_QUESTION_KEYS = Object.keys(QUESTIONS) as DuelQuestion[];

export const DUEL_PAGES = 20;
const DETAIL_BATCH = 10;

type DiscoverResult = {
  id?: number;
  title?: string;
  release_date?: string;
  vote_average?: number;
  vote_count?: number;
  poster_path?: string | null;
};

type DetailResult = { runtime?: number | null; budget?: number | null; revenue?: number | null };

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
    votes: Math.max(0, Math.round(result.vote_count ?? 0)),
    poster: imageUrl(result.poster_path, "w300"),
  };
}

function positive(value: number | null | undefined) {
  return typeof value === "number" && value > 0 ? value : undefined;
}

export function withDetails(movie: DuelMovie, details: DetailResult): DuelMovie {
  const extra: Partial<DuelMovie> = {};
  const runtime = positive(details.runtime);
  const budget = positive(details.budget);
  const revenue = positive(details.revenue);
  if (runtime) extra.runtime = runtime;
  if (budget && budget >= 100_000) extra.budget = budget;
  if (revenue && revenue >= 100_000) extra.revenue = revenue;
  return { ...movie, ...extra };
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
  const movies = [...seen.values()];
  for (let start = 0; start < movies.length; start += DETAIL_BATCH) {
    const batch = movies.slice(start, start + DETAIL_BATCH);
    const details = await Promise.allSettled(
      batch.map((movie) => getJson<DetailResult>(fetcher, key, `/movie/${movie.id}`, { language: "pl-PL" })),
    );
    details.forEach((result, index) => {
      if (result.status === "fulfilled") movies[start + index] = withDetails(batch[index], result.value);
    });
  }
  return movies;
}

export function valueOf(question: DuelQuestion, movie: DuelMovie) {
  return movie[QUESTIONS[question].field];
}

function money(value: number) {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2).replace(".", ",")} mld $`;
  return `${Math.round(value / 1_000_000)} mln $`;
}

export function formatValue(question: DuelQuestion, movie: DuelMovie) {
  const field = QUESTIONS[question].field;
  const value = movie[field] ?? 0;
  if (field === "year") return String(value);
  if (field === "rating") return `${value.toFixed(1).replace(".", ",")} / 10`;
  if (field === "votes") return `${new Intl.NumberFormat("pl-PL").format(value)} ocen`;
  if (field === "runtime") return `${Math.floor(value / 60)} h ${value % 60} min`;
  return money(value);
}

export function isCorrect(question: DuelQuestion, chosen: DuelMovie, other: DuelMovie) {
  const mine = valueOf(question, chosen) ?? 0;
  const theirs = valueOf(question, other) ?? 0;
  return QUESTIONS[question].pick === "higher" ? mine > theirs : mine < theirs;
}

export type DuelRound = { question: DuelQuestion; pair: [DuelMovie, DuelMovie] };

export function nextRound(
  pool: DuelMovie[],
  used: ReadonlySet<number>,
  random = Math.random,
  previous?: DuelQuestion,
): DuelRound | null {
  const options = DUEL_QUESTION_KEYS.filter(
    (question) => question !== previous && pool.filter((movie) => valueOf(question, movie) !== undefined).length >= 2,
  );
  const ordered = [...options];
  for (let i = ordered.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
  }
  for (const question of ordered) {
    const known = pool.filter((movie) => valueOf(question, movie) !== undefined);
    const fresh = known.filter((movie) => !used.has(movie.id));
    const candidates = fresh.length >= 2 ? fresh : known;
    for (let tries = 0; tries < 30; tries++) {
      const first = candidates[Math.floor(random() * candidates.length)];
      const second = candidates[Math.floor(random() * candidates.length)];
      if (!first || !second || first.id === second.id) continue;
      if (!farEnough(question, first, second)) continue;
      return { question, pair: [first, second] };
    }
  }
  return null;
}
