import { cacheLife } from "next/cache";
import type { MovieFacts } from "./detective";
import { loadDetectiveCandidates } from "./detectiveCandidates";
import { loadFacts } from "./detectivePool";

const BATCH = 25;

export type GridMovie = MovieFacts & { titleId: string };

export async function loadGridPool(): Promise<GridMovie[]> {
  "use cache: remote";
  const candidates = await loadDetectiveCandidates();
  const pool: GridMovie[] = [];
  for (let start = 0; start < candidates.length; start += BATCH) {
    const batch = candidates.slice(start, start + BATCH);
    const facts = await Promise.all(batch.map((candidate) => loadFacts(candidate.tmdbId)));
    facts.forEach((item, index) => {
      if (item) pool.push({ ...item, titleId: batch[index].titleId });
    });
  }
  if (pool.length) cacheLife("days");
  else cacheLife("minutes");
  return pool;
}
