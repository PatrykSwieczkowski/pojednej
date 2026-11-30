import { CAST_COUNT } from "../modes";

export const LINE_LIMIT = 160;
const CAST_POOL = 14;

export type CastMember = { name: string; character: string | null };

export function characterName(character: string | null) {
  const clean = (character ?? "")
    .replace(/\([^)]*\)/g, " ")
    .split("/")[0]
    .replace(/\s+/g, " ")
    .trim();
  if (!clean || /^(himself|herself|themselves|self|siebie|sam|sama)$/i.test(clean)) return null;
  return clean;
}

export function castLine(member: CastMember) {
  const character = characterName(member.character);
  return character ? `${member.name} jako ${character}` : member.name;
}

export function castLines(cast: CastMember[]) {
  const top = cast
    .filter((member, index) => cast.findIndex((other) => other.name === member.name) === index)
    .slice(0, CAST_POOL)
    .map(castLine);
  if (top.length <= CAST_COUNT) return [...top].reverse();
  const picked = Array.from({ length: CAST_COUNT }, (_, index) =>
    Math.round(((top.length - 1) * (CAST_COUNT - 1 - index)) / (CAST_COUNT - 1)),
  );
  return picked.map((position) => top[position]);
}

export function decade(year: number) {
  const start = Math.floor(year / 10) * 10;
  return start < 2000 ? `Lata ${String(start).slice(2)}.` : `Lata ${start}.`;
}

export function shorten(text: string, limit = LINE_LIMIT) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= limit) return clean;
  const cut = clean.slice(0, limit - 3);
  const space = cut.lastIndexOf(" ");
  return `${(space > limit / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:.]+$/, "")}...`;
}

function escape(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function hideTitle(text: string, titles: string[]) {
  const stems = titles
    .flatMap((title) => title.split(/[^\p{L}\p{N}]+/u))
    .filter((word) => word.length >= 4)
    .map((word) => word.toLowerCase().slice(0, Math.max(4, word.length - 2)));
  let hidden = text;
  for (const title of titles.filter((item) => item.trim())) {
    hidden = hidden.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escape(title.trim())}\\p{L}*`, "giu"), "___");
  }
  hidden = hidden.replace(/[\p{L}\p{N}]+/gu, (word) =>
    stems.some((stem) => word.toLowerCase().startsWith(stem)) ? "___" : word,
  );
  return hidden.replace(/___(\s+___)+/g, "___");
}

export type PlotSource = {
  title: string;
  year: number | null;
  genres: string[];
  countries: string[];
  keywords: string[];
  tagline: string | null;
  overview: string | null;
};

export function plotLines(movie: PlotSource) {
  const titles = [movie.title];
  const lines = [
    movie.genres.length ? `Gatunek: ${movie.genres.slice(0, 3).join(", ")}` : "",
    movie.year
      ? `${decade(movie.year)}${movie.countries.length ? `, produkcja: ${movie.countries.slice(0, 2).join(", ")}` : ""}`
      : "",
    movie.keywords.length ? `Słowa kluczowe: ${movie.keywords.slice(0, 3).join(", ")}` : "",
    movie.keywords.length > 3 ? `Słowa kluczowe: ${movie.keywords.slice(3, 6).join(", ")}` : "",
    movie.tagline ? `Hasło: ${hideTitle(movie.tagline, titles)}` : "",
    movie.overview ? `Opis: ${hideTitle(movie.overview, titles)}` : "",
  ];
  return lines.filter(Boolean).map((line) => shorten(line));
}
