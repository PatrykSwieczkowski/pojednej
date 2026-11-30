import { cacheLife } from "next/cache";
import { fetchDuelPool, type DuelKind, type DuelMovie } from "./duel";

export async function loadDuelPool(kind: DuelKind = "live"): Promise<DuelMovie[]> {
  "use cache: remote";
  const key = process.env.TMDB_API_KEY?.trim();
  let pool: DuelMovie[] = [];
  if (key) {
    try {
      pool = await fetchDuelPool(key, kind);
    } catch {
      pool = [];
    }
  }
  if (pool.length) cacheLife("days");
  else cacheLife("minutes");
  return pool;
}
