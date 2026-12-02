import { ConvexHttpClient } from "convex/browser";
import { cacheLife } from "next/cache";
import { api } from "@/convex/_generated/api";
import type { DuelMovie } from "./duel";
import { loadDuelPool } from "./duelPool";
import { normalize, type TitleEntry } from "./search";

export type Candidate = { tmdbId: number; titleId: string };

export function matchCandidates(pool: DuelMovie[], titles: TitleEntry[]): Candidate[] {
  const byName = new Map<string, TitleEntry[]>();
  for (const entry of titles) {
    for (const name of [entry.title, entry.originalTitle, entry.englishTitle]) {
      if (!name) continue;
      const key = normalize(name);
      byName.set(key, [...(byName.get(key) ?? []), entry]);
    }
  }
  const seen = new Set<string>();
  const found: Candidate[] = [];
  for (const movie of [...pool].sort((a, b) => a.id - b.id)) {
    const match = (byName.get(normalize(movie.title)) ?? []).find((entry) => Math.abs(entry.year - movie.year) <= 1);
    if (!match || seen.has(match.id)) continue;
    seen.add(match.id);
    found.push({ tmdbId: movie.id, titleId: match.id });
  }
  return found;
}

export async function loadDetectiveCandidates(): Promise<Candidate[]> {
  "use cache: remote";
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) {
    cacheLife("minutes");
    return [];
  }
  const [live, animated, titles] = await Promise.all([
    loadDuelPool("live"),
    loadDuelPool("animated"),
    new ConvexHttpClient(url).query(api.game.titles, { mode: "movies" }),
  ]);
  const found = matchCandidates([...live, ...animated], titles);
  if (found.length) cacheLife("days");
  else cacheLife("minutes");
  return found;
}
