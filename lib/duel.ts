import { getJson, imageUrl, isImagePath } from "./admin/tmdb";

export type DuelMovie = {
  id: number;
  title: string;
  englishTitle?: string;
  year: number;
  rating: number;
  votes: number;
  poster: string;
  englishPoster?: string;
  popularity?: number;
  budget?: number;
  revenue?: number;
};

type Numeric = "year" | "rating" | "votes" | "budget" | "revenue" | "profit" | "roi" | "popularity";

export type DuelQuestion =
  | "older"
  | "newer"
  | "rating"
  | "ratingLow"
  | "votes"
  | "votesLow"
  | "revenue"
  | "revenueLow"
  | "budget"
  | "budgetLow"
  | "profit"
  | "roi"
  | "popularity";

type QuestionSpec = { text: string; field: Numeric; pick: "higher" | "lower" };

const relative = (share: number) => (a: number, b: number) =>
  a !== b && Math.abs(a - b) >= share * Math.max(Math.abs(a), Math.abs(b));

const GAP: Record<Numeric, (a: number, b: number) => boolean> = {
  year: (a, b) => a !== b,
  rating: (a, b) => Math.abs(a - b) >= 0.3,
  votes: relative(0.15),
  budget: relative(0.15),
  revenue: relative(0.15),
  profit: relative(0.2),
  roi: (a, b) => Math.abs(a - b) >= 0.5,
  popularity: relative(0.25),
};

export const QUESTIONS: Record<DuelQuestion, QuestionSpec> = {
  older: { text: "Który film jest starszy?", field: "year", pick: "lower" },
  newer: { text: "Który film jest nowszy?", field: "year", pick: "higher" },
  rating: { text: "Który film ma wyższą ocenę widzów?", field: "rating", pick: "higher" },
  ratingLow: { text: "Który film ma niższą ocenę widzów?", field: "rating", pick: "lower" },
  votes: { text: "Który film oceniło więcej widzów?", field: "votes", pick: "higher" },
  votesLow: { text: "Który film oceniło mniej widzów?", field: "votes", pick: "lower" },
  revenue: { text: "Który film zarobił więcej w kinach?", field: "revenue", pick: "higher" },
  revenueLow: { text: "Który film zarobił mniej w kinach?", field: "revenue", pick: "lower" },
  budget: { text: "Który film miał większy budżet?", field: "budget", pick: "higher" },
  budgetLow: { text: "Który film miał mniejszy budżet?", field: "budget", pick: "lower" },
  profit: { text: "Który film przyniósł większy zysk?", field: "profit", pick: "higher" },
  roi: { text: "Który film bardziej zwrócił swój budżet?", field: "roi", pick: "higher" },
  popularity: { text: "Który film jest dziś popularniejszy?", field: "popularity", pick: "higher" },
};

function numeric(field: Numeric, movie: DuelMovie) {
  if (field === "profit") return movie.revenue && movie.budget ? movie.revenue - movie.budget : undefined;
  if (field === "roi") return movie.revenue && movie.budget ? movie.revenue / movie.budget : undefined;
  return movie[field];
}

export function farEnough(question: DuelQuestion, a: DuelMovie, b: DuelMovie) {
  const field = QUESTIONS[question].field;
  const first = numeric(field, a);
  const second = numeric(field, b);
  return first !== undefined && second !== undefined && GAP[field](first, second);
}

export const DUEL_QUESTION_KEYS = Object.keys(QUESTIONS) as DuelQuestion[];

export type DuelKind = "live" | "animated";

export const DUEL_KINDS: Record<DuelKind, { label: string; size: number; filter: Record<string, string> }> = {
  live: { label: "Aktorskie", size: 500, filter: { without_genres: "16" } },
  animated: { label: "Animowane", size: 300, filter: { with_genres: "16" } },
};

export const DUEL_KIND_KEYS = Object.keys(DUEL_KINDS) as DuelKind[];

export function isDuelKind(value: unknown): value is DuelKind {
  return value === "live" || value === "animated";
}

const PAGE_SIZE = 20;
const DETAIL_BATCH = 25;

type DiscoverResult = {
  id?: number;
  title?: string;
  release_date?: string;
  vote_average?: number;
  vote_count?: number;
  popularity?: number;
  poster_path?: string | null;
};

type EnglishDiscoverResult = { id?: number; title?: string; poster_path?: string | null };

type DetailResult = { budget?: number | null; revenue?: number | null };

export function toDuelMovie(result: DiscoverResult, english?: EnglishDiscoverResult): DuelMovie | null {
  const year = Number(result.release_date?.slice(0, 4));
  if (!result.id || !result.title?.trim()) return null;
  if (!Number.isInteger(year) || year < 1900) return null;
  if (typeof result.vote_average !== "number" || result.vote_average <= 0) return null;
  if (!result.poster_path || !isImagePath(result.poster_path)) return null;
  return {
    id: result.id,
    title: result.title.trim(),
    ...(english?.title?.trim() ? { englishTitle: english.title.trim() } : {}),
    year,
    rating: Math.round(result.vote_average * 10) / 10,
    votes: Math.max(0, Math.round(result.vote_count ?? 0)),
    poster: imageUrl(result.poster_path, "w780"),
    ...(english?.poster_path && isImagePath(english.poster_path)
      ? { englishPoster: imageUrl(english.poster_path, "w780") }
      : {}),
    ...(typeof result.popularity === "number" && result.popularity > 0
      ? { popularity: Math.round(result.popularity * 10) / 10 }
      : {}),
  };
}

function positive(value: number | null | undefined) {
  return typeof value === "number" && value > 0 ? value : undefined;
}

export function withDetails(movie: DuelMovie, details: DetailResult): DuelMovie {
  const extra: Partial<DuelMovie> = {};
  const budget = positive(details.budget);
  const revenue = positive(details.revenue);
  if (budget && budget >= 100_000) extra.budget = budget;
  if (revenue && revenue >= 100_000) extra.revenue = revenue;
  return { ...movie, ...extra };
}

export async function fetchDuelPool(
  key: string,
  kind: DuelKind = "live",
  fetcher: typeof fetch = fetch,
  pages = Math.ceil(DUEL_KINDS[kind].size / PAGE_SIZE),
) {
  const seen = new Map<number, DuelMovie>();
  for (let page = 1; page <= pages; page++) {
    const query = {
      sort_by: "vote_count.desc",
      include_adult: "false",
      ...DUEL_KINDS[kind].filter,
      page: String(page),
    };
    const [found, localized] = await Promise.all([
      getJson<{ results?: DiscoverResult[] }>(fetcher, key, "/discover/movie", { ...query, language: "pl-PL" }),
      getJson<{ results?: EnglishDiscoverResult[] }>(fetcher, key, "/discover/movie", { ...query, language: "en-US" }),
    ]);
    const english = new Map(
      (localized.results ?? []).flatMap((movie) => (movie.id ? [[movie.id, movie] as const] : [])),
    );
    for (const result of found.results ?? []) {
      const movie = toDuelMovie(result, result.id ? english.get(result.id) : undefined);
      if (movie && !seen.has(movie.id)) seen.set(movie.id, movie);
    }
  }
  const movies = [...seen.values()].slice(0, DUEL_KINDS[kind].size);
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
  return numeric(QUESTIONS[question].field, movie);
}

function money(value: number) {
  const sign = value < 0 ? "-" : "";
  const size = Math.abs(value);
  if (size >= 1_000_000_000) return `${sign}${(size / 1_000_000_000).toFixed(2).replace(".", ",")} mld $`;
  return `${sign}${Math.round(size / 1_000_000)} mln $`;
}

export function formatValue(question: DuelQuestion, movie: DuelMovie) {
  const field = QUESTIONS[question].field;
  const value = numeric(field, movie) ?? 0;
  if (field === "year") return String(value);
  if (field === "rating") return `${value.toFixed(1).replace(".", ",")} / 10`;
  if (field === "votes") return `${new Intl.NumberFormat("pl-PL").format(value)} ocen`;
  if (field === "roi") return `${value.toFixed(1).replace(".", ",")}× budżetu`;
  if (field === "popularity") return `${new Intl.NumberFormat("pl-PL").format(Math.round(value))} pkt`;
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
