import { getJson, imageUrl, isImagePath } from "./admin/tmdb";
import type { MovieFacts } from "./detective";

const CAST_SIZE = 10;

type Fetcher = typeof fetch;

type FactsResponse = {
  id: number;
  title?: string;
  release_date?: string;
  poster_path?: string | null;
  revenue?: number | null;
  genres?: { name?: string }[];
  production_countries?: { iso_3166_1?: string; name?: string }[];
  credits?: {
    cast?: { id?: number; name?: string; order?: number }[];
    crew?: { job?: string; name?: string }[];
  };
};

export function toFacts(details: FactsResponse): MovieFacts {
  const regions = new Intl.DisplayNames(["pl"], { type: "region" });
  const year = Number(details.release_date?.slice(0, 4));
  const cast = [...(details.credits?.cast ?? [])]
    .filter((person) => typeof person.id === "number" && person.name?.trim())
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    .slice(0, CAST_SIZE)
    .map((person) => ({ id: person.id as number, name: (person.name as string).trim() }));
  const directors = (details.credits?.crew ?? [])
    .filter((person) => person.job === "Director" && person.name?.trim())
    .map((person) => (person.name as string).trim());
  const countries = (details.production_countries ?? []).flatMap((country) => {
    const code = country.iso_3166_1?.trim();
    if (code && /^[A-Z]{2}$/.test(code)) return [regions.of(code) ?? code];
    return country.name?.trim() ? [country.name.trim()] : [];
  });
  return {
    id: details.id,
    title: details.title?.trim() ?? "",
    year: Number.isInteger(year) && year > 0 ? year : null,
    poster: details.poster_path && isImagePath(details.poster_path) ? imageUrl(details.poster_path, "w500") : null,
    genres: (details.genres ?? []).flatMap((genre) => (genre.name?.trim() ? [genre.name.trim().toLowerCase()] : [])),
    countries: [...new Set(countries)],
    directors: [...new Set(directors)],
    cast,
    revenue: details.revenue && details.revenue >= 100_000 ? details.revenue : null,
  };
}

export async function fetchFacts(key: string, id: number, fetcher: Fetcher = fetch) {
  const details = await getJson<FactsResponse>(fetcher, key, `/movie/${id}`, {
    language: "pl-PL",
    append_to_response: "credits",
  });
  return toFacts(details);
}
