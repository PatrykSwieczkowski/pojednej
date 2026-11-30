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

const ABBREVIATION =
  /(?:^|[\s(„"])(?:\p{Lu}|m\.in|np|dr|św|tzw|ok|gen|prof|ks|mjr|płk|kpt|por|sierż|hr|im|ur|zm|tj|wg)\.$/iu;
const EDITORIAL = /^(?:źródło|opis|fabuła|streszczenie|film (?:został|powstał|jest adaptacją|oparty))(?=[\s,.:;]|$)/iu;
const WORD = /\p{L}[\p{L}\p{M}’'-]*/gu;
const STORY_LINES = 4;
const STORY_SPAN = 0.8;
const STORY_MIN = 40;
const STORY_REACH = 2;
const STORY_LIMIT = 110;
const HARD_WORD = 12;
const CLAUSE =
  /,\s(?=(?:który|która|które|którego|której|których|którym|którzy|a|ale|lecz|gdzie|gdy|kiedy|ponieważ|gdyż|aby|by|co|natomiast|jednak|przez co|dzięki czemu|w wyniku)\s)|\s[–—-]\s|;\s/giu;
const LOOSE_START = /^(on|ona|ono|oni|one|ich|jego|jej|tam|ten|ta|to|tego|jednak|wtedy|potem|następnie|w końcu)\b/iu;
const HERO = /^\p{Lu}[^']*$/u;

export function sentences(text: string) {
  const clean = text
    .replace(/\[\d+\]/g, "")
    .replace(/\s*\([^()]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const pieces = clean.split(/(?<=[.!?…])\s+(?=[„"]?\p{Lu})/u);
  const joined: string[] = [];
  for (const piece of pieces) {
    const last = joined.at(-1);
    if (last !== undefined && ABBREVIATION.test(last)) joined[joined.length - 1] = `${last} ${piece}`;
    else joined.push(piece);
  }
  return joined.map((item) => item.trim()).filter((item) => item && !EDITORIAL.test(item));
}

function stem(word: string) {
  const lower = word.toLowerCase();
  return lower.slice(0, Math.max(3, lower.length - 2));
}

export function properNames(list: string[], extra: string[] = []) {
  const stems = new Set<string>();
  for (const sentence of list) {
    const words = sentence.match(WORD) ?? [];
    for (const word of words.slice(1)) if (word.length >= 3 && /^\p{Lu}/u.test(word)) stems.add(stem(word));
  }
  for (const name of extra) for (const word of name.match(WORD) ?? []) if (word.length >= 3) stems.add(stem(word));
  return [...stems];
}

export function hideNames(text: string, stems: string[]) {
  const hidden = text.replace(WORD, (word) => {
    if (word.length < 3 || !/^\p{Lu}/u.test(word)) return word;
    const lower = word.toLowerCase();
    const own = stem(word);
    return stems.some((item) => lower.startsWith(item) || item.startsWith(own)) ? "___" : word;
  });
  return hidden
    .replace(/(?:\p{Lu}[\p{L}\p{M}’'-]*\s+)?(?:\p{Lu}\.\s+)+___/gu, "___")
    .replace(/___(?:[\s-]+___)+/g, "___");
}

export function blanks(text: string) {
  return text.match(/___/g)?.length ?? 0;
}

export function simplify(sentence: string) {
  if (sentence.length <= STORY_LIMIT) return sentence;
  let cut = -1;
  for (const match of sentence.matchAll(CLAUSE)) {
    if (match.index >= STORY_MIN && match.index < STORY_LIMIT) cut = match.index;
  }
  if (cut < 0) return shorten(sentence, STORY_LIMIT);
  return `${sentence.slice(0, cut).replace(/[\s,;:–—-]+$/u, "")}.`;
}

function cost(sentence: string) {
  const words = sentence.split(/\s+/);
  const hidden = blanks(sentence);
  const loose = LOOSE_START.test(sentence) ? 1.5 : 0;
  const crowded = hidden > 3 || hidden * 5 > words.length ? 2 * hidden : hidden / 2;
  const hard = words.filter((word) => word.replace(/[^\p{L}]/gu, "").length > HARD_WORD).length * 0.6;
  const cut = sentence.endsWith("...") ? 1.5 : 0;
  const content = Math.min(sentence.length, STORY_LIMIT) / 70;
  return crowded + loose + hard + cut - content;
}

export function storyLines(text: string, hide: string[], count = STORY_LINES) {
  const list = sentences(text);
  const stems = properNames(list, hide);
  const usable = list
    .map((sentence) => simplify(hideTitle(hideNames(sentence, stems), hide)))
    .filter((sentence) => sentence.replace(/___/g, "").trim().length >= STORY_MIN);
  if (usable.length <= count) return usable;
  const span = Math.max(count, Math.round(usable.length * STORY_SPAN));
  const targets = Array.from({ length: count }, (_, index) => Math.round(((span - 1) * index) / (count - 1)));
  const picked: number[] = [];
  targets.forEach((target, index) => {
    const low = Math.max(index === 0 ? 0 : target - STORY_REACH, (picked.at(-1) ?? -1) + 1);
    const reach = index === 0 && blanks(usable[0]) <= 3 ? (usable[0].endsWith("...") ? 1 : 0) : STORY_REACH;
    const high = Math.min(usable.length - (count - index), target + reach);
    let best = low;
    for (let candidate = low; candidate <= high; candidate++) {
      if (cost(usable[candidate]) < cost(usable[best])) best = candidate;
    }
    picked.push(best);
  });
  return picked.map((position) => usable[position]);
}

export type PlotSource = {
  title: string;
  originalTitle?: string | null;
  year: number | null;
  genres: string[];
  countries: string[];
  director?: string | null;
  cast?: CastMember[];
  tagline: string | null;
  overview: string | null;
  story?: string | null;
  clues?: string[] | null;
};

export function heroNames(cast: CastMember[] = []) {
  return [
    ...new Set(
      cast.map((member) => characterName(member.character)).filter((name): name is string => !!name && HERO.test(name)),
    ),
  ].slice(0, 3);
}

export function plotLines(movie: PlotSource) {
  const titles = [movie.title, movie.originalTitle ?? ""].filter(Boolean);
  const heroes = heroNames(movie.cast);
  const when = [movie.year ? decade(movie.year) : "", movie.countries.slice(0, 2).join(", ")].filter(Boolean);
  const facts = [movie.genres.length ? `Gatunek: ${movie.genres.slice(0, 3).join(", ")}.` : "", when.join(", ")].filter(
    Boolean,
  );
  const fromWiki = movie.story ? storyLines(movie.story, [...titles, ...heroes]) : [];
  const fromTmdb = movie.overview ? storyLines(movie.overview, [...titles, ...heroes]) : [];
  const story = movie.clues?.length ? movie.clues : fromWiki.length >= fromTmdb.length ? fromWiki : fromTmdb;
  const lines = [
    facts.join(" "),
    ...story,
    heroes.length ? `Bohaterowie: ${heroes.join(", ")}` : "",
    movie.director ? `Reżyseria: ${movie.director}` : movie.tagline ? `Hasło: ${hideTitle(movie.tagline, titles)}` : "",
  ];
  return lines.filter(Boolean).map((line) => shorten(line));
}
