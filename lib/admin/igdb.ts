import { bestByYear, type StockMatch, type StockQuery } from "./stock";

const TOKEN_URL = "https://id.twitch.tv/oauth2/token";
const API = "https://api.igdb.com/v4/games";
const IMAGES = "https://images.igdb.com/igdb/image/upload/";
const IMAGE_ID = /^[a-z0-9]+$/;
const STILL_LIMIT = 18;

type Fetcher = typeof fetch;

type Image = { image_id?: string };

type Game = {
  id: number;
  name?: string;
  first_release_date?: number;
  cover?: Image;
  screenshots?: Image[];
  artworks?: Image[];
  genres?: { name?: string }[];
  involved_companies?: { developer?: boolean; company?: { name?: string } }[];
};

let cached: { key: string; token: string; expires: number } | null = null;

export function resetIgdbToken() {
  cached = null;
}

export function igdbImage(id: string, size: "t_screenshot_med" | "t_1080p" | "t_cover_big" | "t_720p") {
  return `${IMAGES}${size}/${id}.jpg`;
}

async function token(clientId: string, secret: string, fetcher: Fetcher) {
  const key = `${clientId}:${secret}`;
  if (cached && cached.key === key && cached.expires > Date.now()) return cached.token;
  const body = new URLSearchParams({ client_id: clientId, client_secret: secret, grant_type: "client_credentials" });
  const response = await fetcher(TOKEN_URL, { method: "POST", body, cache: "no-store" });
  if (!response.ok) throw new Error("IGDB odrzuciło dane logowania. Sprawdź IGDB_CLIENT_ID i IGDB_CLIENT_SECRET.");
  const data = (await response.json()) as { access_token: string; expires_in: number };
  cached = { key, token: data.access_token, expires: Date.now() + (data.expires_in - 60) * 1000 };
  return data.access_token;
}

function simplify(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function quote(text: string) {
  return text.replace(/["\\]/g, " ").trim();
}

async function search(clientId: string, secret: string, name: string, fetcher: Fetcher) {
  const bearer = await token(clientId, secret, fetcher);
  const response = await fetcher(API, {
    method: "POST",
    headers: { "Client-ID": clientId, Authorization: `Bearer ${bearer}`, accept: "application/json" },
    body: `search "${quote(name)}"; fields name,first_release_date,cover.image_id,screenshots.image_id,artworks.image_id,genres.name,involved_companies.developer,involved_companies.company.name; where version_parent = null; limit 10;`,
    cache: "no-store",
  });
  if (response.status === 401) {
    resetIgdbToken();
    throw new Error("IGDB odrzuciło dane logowania. Sprawdź IGDB_CLIENT_ID i IGDB_CLIENT_SECRET.");
  }
  if (!response.ok) throw new Error(`IGDB odpowiedziało błędem ${response.status}.`);
  return (await response.json()) as Game[];
}

function ids(images: Image[] | undefined) {
  return (images ?? []).map((image) => image.image_id).filter((id): id is string => Boolean(id && IMAGE_ID.test(id)));
}

export function toStock(game: Game): StockMatch & { year: number | null } {
  const year = game.first_release_date ? new Date(game.first_release_date * 1000).getUTCFullYear() : null;
  const studio = (game.involved_companies ?? []).find((item) => item.developer && item.company?.name)?.company?.name;
  const genre = (game.genres ?? [])
    .map((item) => item.name)
    .filter(Boolean)
    .slice(0, 2)
    .join(", ");
  const cover = ids(game.cover ? [game.cover] : [])[0];
  const stills = [...new Set([...ids(game.screenshots), ...ids(game.artworks)])].slice(0, STILL_LIMIT);
  const clues: Record<string, string> = {};
  if (studio) clues.studio = studio;
  if (genre) clues.genre = genre;
  return {
    title: game.name ?? "",
    year,
    details: [studio, genre].filter((item): item is string => Boolean(item)),
    clues,
    poster: cover ? igdbImage(cover, "t_cover_big") : null,
    stills: stills.map((id) => ({ thumb: igdbImage(id, "t_screenshot_med"), full: igdbImage(id, "t_1080p") })),
  };
}

export async function findGame(
  clientId: string,
  secret: string,
  query: StockQuery,
  fetcher: Fetcher = fetch,
): Promise<StockMatch | null> {
  const names = [
    ...new Set([query.originalTitle, query.title].filter((name): name is string => Boolean(name?.trim()))),
  ];
  for (const name of names) {
    const games = (await search(clientId, secret, name, fetcher)).map(toStock);
    const exact = games.filter((game) => simplify(game.title) === simplify(name));
    const best = bestByYear(exact.length ? exact : games, query.year);
    if (best) return best;
  }
  return null;
}
