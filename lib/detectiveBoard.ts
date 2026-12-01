import { ConvexHttpClient } from "convex/browser";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { dayIndex } from "@/lib/detective";
import { loadDetectiveCandidates } from "@/lib/detectiveCandidates";
import { loadFacts } from "@/lib/detectivePool";

function connect() {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  const secret = process.env.ADMIN_SECRET;
  if (!url || !secret) throw new Error("missing configuration");
  return { client: new ConvexHttpClient(url), secret };
}

async function selectedMovie(date: string, seed: string, currentId?: number) {
  if (!process.env.TMDB_API_KEY?.trim()) throw new ConvexError("Brak TMDB_API_KEY w konfiguracji hostingu.");
  const { client, secret } = connect();
  const used = new Set(await client.query(api.detective.recentAnswers, { secret }));
  if (currentId !== undefined) used.delete(currentId);
  const candidates = (await loadDetectiveCandidates()).filter(
    (candidate) => !used.has(candidate.tmdbId) && candidate.tmdbId !== currentId,
  );
  if (!candidates.length) return null;
  const candidate = candidates[dayIndex(seed || date, candidates.length)];
  const facts = await loadFacts(candidate.tmdbId);
  return facts ? { titleId: candidate.titleId as Id<"titles">, facts } : null;
}

export async function ensureDetectiveDay(date: string, create: boolean): Promise<Doc<"detectiveDays"> | null> {
  const { client, secret } = connect();
  const existing = await client.query(api.detective.getDay, { secret, date });
  if (existing || !create) return existing;
  const selected = await selectedMovie(date, date);
  if (!selected) return null;
  return client.mutation(api.detective.createDay, { secret, date, ...selected });
}

export async function rerollDetectiveDay(date: string): Promise<Doc<"detectiveDays"> | null> {
  const { client, secret } = connect();
  const existing = await client.query(api.detective.getDay, { secret, date });
  const selected = await selectedMovie(date, `${date}:${Date.now()}`, existing?.facts.id);
  if (!selected) return null;
  return client.mutation(api.detective.replaceDay, { secret, date, ...selected });
}
