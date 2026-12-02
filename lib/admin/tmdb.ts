import { castLines, heroNames, plotLines, type CastMember } from "./movieLines";
import type { PlotDraft } from "./plotPrompt";
import { STILL_LIMIT, type StockMatch } from "./stock";
import { findWikiPlot, type WikiPlot } from "./wikipedia";

export const TMDB_IMAGES = "https://image.tmdb.org/t/p/";
const API = "https://api.themoviedb.org/3";
const IMAGE_PATH = /^\/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/;

export type TmdbMovie = {
  id: number;
  title: string;
  originalTitle: string | null;
  year: number | null;
  studio: string | null;
  director: string | null;
  poster: string | null;
  stills: string[];
  cast: CastMember[];
  genres: string[];
  countries: string[];
  tagline: string | null;
  overview: string | null;
  wikidataId: string | null;
  story: WikiPlot | null;
};

export type MovieQuery = { title: string; originalTitle?: string; englishTitle?: string; year?: number };

type Fetcher = typeof fetch;

type SearchResponse = { results?: { id: number }[] };

type DetailsResponse = {
  id: number;
  title?: string;
  original_title?: string;
  release_date?: string;
  poster_path?: string | null;
  production_companies?: { name: string }[];
  production_countries?: { iso_3166_1?: string; name?: string }[];
  genres?: { name?: string }[];
  tagline?: string | null;
  overview?: string | null;
  external_ids?: { wikidata_id?: string | null };
  credits?: {
    crew?: { job?: string; name?: string }[];
    cast?: { name?: string; character?: string; order?: number }[];
  };
  images?: { backdrops?: { file_path?: string; iso_639_1?: string | null; vote_count?: number }[] };
};

export function imageUrl(path: string, size: "w185" | "w300" | "w500" | "w780" | "w1280" | "original" = "w1280") {
  return `${TMDB_IMAGES}${size}${path}`;
}

export function isImagePath(path: string) {
  return IMAGE_PATH.test(path);
}

function request(key: string, path: string, params: Record<string, string>) {
  const url = new URL(`${API}${path}`);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  const bearer = key.includes(".");
  if (!bearer) url.searchParams.set("api_key", key);
  const headers: Record<string, string> = { accept: "application/json" };
  if (bearer) headers.authorization = `Bearer ${key}`;
  return { url: url.toString(), headers };
}

export async function getJson<T>(fetcher: Fetcher, key: string, path: string, params: Record<string, string>) {
  const { url, headers } = request(key, path, params);
  const response = await fetcher(url, { headers, cache: "no-store" });
  if (response.status === 401) throw new Error("TMDB odrzuciło klucz API. Sprawdź TMDB_API_KEY.");
  if (!response.ok) throw new Error(`TMDB odpowiedziało błędem ${response.status}.`);
  return (await response.json()) as T;
}

async function search(fetcher: Fetcher, key: string, query: string, year?: number) {
  const params: Record<string, string> = { query, language: "pl-PL", include_adult: "false" };
  if (year) params.year = String(year);
  const found = await getJson<SearchResponse>(fetcher, key, "/search/movie", params);
  return found.results?.[0]?.id ?? null;
}

export function toMovie(details: DetailsResponse): TmdbMovie {
  const backdrops = [...(details.images?.backdrops ?? [])]
    .filter((image) => image.file_path && isImagePath(image.file_path))
    .sort(
      (a, b) => Number(a.iso_639_1 != null) - Number(b.iso_639_1 != null) || (b.vote_count ?? 0) - (a.vote_count ?? 0),
    );
  const directors = (details.credits?.crew ?? [])
    .filter((person) => person.job === "Director" && person.name)
    .map((person) => person.name as string);
  const year = Number(details.release_date?.slice(0, 4));
  const cast = [...(details.credits?.cast ?? [])]
    .filter((person) => person.name?.trim())
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    .map((person) => ({ name: (person.name as string).trim(), character: person.character?.trim() || null }));
  const regions = new Intl.DisplayNames(["pl"], { type: "region" });
  const countries = (details.production_countries ?? []).flatMap((country) => {
    const code = country.iso_3166_1?.trim();
    if (code && /^[A-Z]{2}$/.test(code)) return [regions.of(code) ?? country.name ?? code];
    return country.name?.trim() ? [country.name.trim()] : [];
  });
  return {
    id: details.id,
    title: details.title ?? "",
    originalTitle: details.original_title?.trim() || null,
    year: Number.isFinite(year) && year > 0 ? year : null,
    studio: details.production_companies?.[0]?.name ?? null,
    director: directors.length ? [...new Set(directors)].join(", ") : null,
    poster: details.poster_path && isImagePath(details.poster_path) ? details.poster_path : null,
    stills: [...new Set(backdrops.map((image) => image.file_path as string))].slice(0, STILL_LIMIT),
    cast: cast.filter((person, index) => cast.findIndex((other) => other.name === person.name) === index),
    genres: (details.genres ?? []).flatMap((genre) => (genre.name?.trim() ? [genre.name.trim().toLowerCase()] : [])),
    countries,
    tagline: details.tagline?.trim() || null,
    overview: details.overview?.trim() || null,
    wikidataId: details.external_ids?.wikidata_id?.trim() || null,
    story: null,
  };
}

export async function findMovieId(key: string, query: MovieQuery, fetcher: Fetcher = fetch) {
  const names = [
    ...new Set(
      [query.originalTitle, query.englishTitle, query.title].filter((name): name is string => Boolean(name?.trim())),
    ),
  ];
  let id: number | null = null;
  for (const name of names) {
    id = await search(fetcher, key, name, query.year);
    if (id !== null) break;
  }
  if (id === null && names.length) id = await search(fetcher, key, names[0]);
  return id;
}

export async function findMovie(key: string, query: MovieQuery, fetcher: Fetcher = fetch): Promise<TmdbMovie | null> {
  const id = await findMovieId(key, query, fetcher);
  if (id === null) return null;
  const details = await getJson<DetailsResponse>(fetcher, key, `/movie/${id}`, {
    language: "pl-PL",
    append_to_response: "credits,images,external_ids",
    include_image_language: "null,en,pl",
  });
  const movie = toMovie(details);
  return { ...movie, story: await findWikiPlot(movie.wikidataId, fetcher) };
}

export function plotDraft(movie: TmdbMovie): PlotDraft | null {
  const story = movie.story?.text ?? movie.overview;
  if (!story) return null;
  return {
    title: movie.title,
    originalTitle: movie.originalTitle,
    year: movie.year,
    heroes: heroNames(movie.cast),
    story,
  };
}

export function movieToStock(movie: TmdbMovie, rewrite: string[] | null = null): StockMatch {
  const clues: Record<string, string> = {};
  if (movie.studio) clues.studio = movie.studio;
  if (movie.director) clues.director = movie.director;
  return {
    title: movie.title,
    year: movie.year,
    details: [movie.studio, movie.director && `reż. ${movie.director}`].filter((item): item is string => Boolean(item)),
    clues,
    poster: movie.poster ? imageUrl(movie.poster, "w1280") : null,
    stills: movie.stills.map((path) => ({ thumb: imageUrl(path, "w300"), full: imageUrl(path, "w1280") })),
    lines: { cast: castLines(movie.cast), plot: plotLines({ ...movie, story: movie.story?.text, clues: rewrite }) },
    rewritten: Boolean(rewrite?.length),
    plot: plotDraft(movie) ?? undefined,
    source: movie.story?.source,
  };
}
