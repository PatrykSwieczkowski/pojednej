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
  genres?: { id?: number; name?: string }[];
  production_countries?: { iso_3166_1?: string; name?: string }[];
  production_companies?: { id?: number; name?: string; logo_path?: string | null }[];
  credits?: {
    cast?: { id?: number; name?: string; order?: number; profile_path?: string | null }[];
    crew?: { job?: string; name?: string; profile_path?: string | null }[];
  };
};

function profile(path: string | null | undefined) {
  return path && isImagePath(path) ? imageUrl(path, "w185") : null;
}

export function toFacts(details: FactsResponse): MovieFacts {
  const regions = new Intl.DisplayNames(["pl"], { type: "region" });
  const year = Number(details.release_date?.slice(0, 4));
  const cast = [...(details.credits?.cast ?? [])]
    .filter((person) => typeof person.id === "number" && person.name?.trim())
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    .slice(0, CAST_SIZE)
    .map((person) => ({
      id: person.id as number,
      name: (person.name as string).trim(),
      photo: profile(person.profile_path),
    }));
  const crew = (details.credits?.crew ?? []).filter((person) => person.job === "Director" && person.name?.trim());
  const directors = [...new Set(crew.map((person) => (person.name as string).trim()))];
  const directorPhotos = directors.map(
    (name) => profile(crew.find((person) => person.name?.trim() === name && person.profile_path)?.profile_path) ?? null,
  );
  const countries = (details.production_countries ?? []).flatMap((country) => {
    const code = country.iso_3166_1?.trim();
    if (code && /^[A-Z]{2}$/.test(code)) return [regions.of(code) ?? code];
    return country.name?.trim() ? [country.name.trim()] : [];
  });
  const studios = (details.production_companies ?? [])
    .filter((studio) => typeof studio.id === "number" && studio.name?.trim())
    .map((studio) => ({
      id: studio.id as number,
      name: (studio.name as string).trim(),
      logo: studio.logo_path && isImagePath(studio.logo_path) ? imageUrl(studio.logo_path, "w300") : null,
    }));
  return {
    id: details.id,
    title: details.title?.trim() ?? "",
    year: Number.isInteger(year) && year > 0 ? year : null,
    poster: details.poster_path && isImagePath(details.poster_path) ? imageUrl(details.poster_path, "w500") : null,
    genres: (details.genres ?? []).flatMap((genre) => (genre.name?.trim() ? [genre.name.trim().toLowerCase()] : [])),
    ...(details.genres?.length
      ? {
          animated: details.genres.some(
            (genre) => genre.id === 16 || ["animation", "animacja"].includes(genre.name?.trim().toLowerCase() ?? ""),
          ),
        }
      : {}),
    countries: [...new Set(countries)],
    studios,
    directors,
    directorPhotos,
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
