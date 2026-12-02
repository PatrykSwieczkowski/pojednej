import { cacheLife } from "next/cache";
import { findMovieId } from "./admin/tmdb";
import type { MovieFacts } from "./detective";
import { fetchFacts } from "./movieFacts";

function tmdbKey() {
  return process.env.TMDB_API_KEY?.trim() ?? "";
}

export async function loadFacts(id: number): Promise<MovieFacts | null> {
  "use cache: remote";
  const key = tmdbKey();
  try {
    const facts = key ? await fetchFacts(key, id) : null;
    if (facts) cacheLife("weeks");
    else cacheLife("minutes");
    return facts;
  } catch {
    cacheLife("minutes");
    return null;
  }
}

export async function loadTitleFacts(title: string, originalTitle: string | null, year: number, englishTitle?: string) {
  "use cache: remote";
  const key = tmdbKey();
  try {
    const id = key
      ? await findMovieId(key, { title, originalTitle: originalTitle ?? undefined, englishTitle, year })
      : null;
    const facts = id === null ? null : await fetchFacts(key, id);
    if (facts) cacheLife("weeks");
    else cacheLife("minutes");
    return facts;
  } catch {
    cacheLife("minutes");
    return null;
  }
}
