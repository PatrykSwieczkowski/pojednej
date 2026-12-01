import type { MovieFacts } from "./detective";

export const GRID_SIZE = 3;
export const GRID_ATTEMPTS = 9;
export const BIG_MONEY = 500_000_000;
const MIN_PER_CELL = 3;
const MIN_ACTOR = 5;
const LEAD_ROLES = 5;
const MIN_DIRECTOR = 4;
const MIN_COUNTRY = 8;
const MIN_GENRE = 15;
const TRIES = 400;
const MONEY_SKIP = 0.6;

export type CategoryKind = "actor" | "director" | "decade" | "genre" | "country" | "money" | "oscar";

export type Category = { kind: CategoryKind; value: string; label: string; image?: string | null };

export type Board = { rows: Category[]; cols: Category[] };

export type GridHit = {
  cell: number;
  correct: boolean;
  tmdbId: number | null;
  title: string;
  year: number;
  poster: string | null;
};

export type GridPick = { cell: number; tmdbId: number };

export type GridCellSummary = { cell: number; total: number; yours: number | null; examples: string[] };

export function decadeOf(year: number | null) {
  return year === null ? null : Math.floor(year / 10) * 10;
}

export function decadeLabel(decade: number) {
  return decade < 2000 ? `lata ${String(decade).slice(2)}.` : `lata ${decade}.`;
}

export function fits(movie: MovieFacts, category: Category) {
  switch (category.kind) {
    case "actor":
      return movie.cast.some((person) => String(person.id) === category.value);
    case "director":
      return movie.directors.includes(category.value);
    case "decade":
      return String(decadeOf(movie.year)) === category.value;
    case "genre":
      return movie.genres.includes(category.value);
    case "country":
      return movie.countries.includes(category.value);
    case "money":
      return (movie.revenue ?? 0) >= BIG_MONEY;
    case "oscar":
      return movie.oscar === true;
  }
}

function count<T>(items: T[]) {
  const counts = new Map<T, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return counts;
}

export function categoriesFrom(pool: MovieFacts[]): Category[] {
  const actorNames = new Map<number, string>();
  const actorPhotos = new Map<number, string>();
  const directorPhotos = new Map<string, string>();
  for (const movie of pool) {
    for (const person of movie.cast) {
      actorNames.set(person.id, person.name);
      if (person.photo) actorPhotos.set(person.id, person.photo);
    }
    movie.directors.forEach((name, index) => {
      const photo = movie.directorPhotos?.[index];
      if (photo) directorPhotos.set(name, photo);
    });
  }
  const actors = count(
    pool.flatMap((movie) => [...new Set(movie.cast.slice(0, LEAD_ROLES).map((person) => person.id))]),
  );
  const directors = count(pool.flatMap((movie) => movie.directors));
  const decades = count(pool.flatMap((movie) => (decadeOf(movie.year) === null ? [] : [decadeOf(movie.year)!])));
  const genres = count(pool.flatMap((movie) => movie.genres));
  const countries = count(pool.flatMap((movie) => movie.countries));
  const list: Category[] = [];
  for (const [id, total] of actors) {
    if (total >= MIN_ACTOR) {
      list.push({
        kind: "actor",
        value: String(id),
        label: `z udziałem: ${actorNames.get(id)}`,
        image: actorPhotos.get(id) ?? null,
      });
    }
  }
  for (const [name, total] of directors) {
    if (total >= MIN_DIRECTOR) {
      list.push({
        kind: "director",
        value: name,
        label: `reżyseria: ${name}`,
        image: directorPhotos.get(name) ?? null,
      });
    }
  }
  for (const [decade, total] of decades) {
    if (total >= MIN_GENRE) list.push({ kind: "decade", value: String(decade), label: decadeLabel(decade) });
  }
  for (const [genre, total] of genres) {
    if (total >= MIN_GENRE) list.push({ kind: "genre", value: genre, label: `gatunek: ${genre}` });
  }
  for (const [country, total] of countries) {
    if (country !== "Stany Zjednoczone" && total >= MIN_COUNTRY) {
      list.push({ kind: "country", value: country, label: `produkcja: ${country}` });
    }
  }
  if (pool.filter((movie) => (movie.revenue ?? 0) >= BIG_MONEY).length >= MIN_GENRE) {
    list.push({ kind: "money", value: String(BIG_MONEY), label: "zarobił ponad 500 mln $" });
  }
  if (pool.filter((movie) => movie.oscar).length >= MIN_GENRE) {
    list.push({ kind: "oscar", value: "won", label: "zdobył Oscara" });
  }
  return list.sort((a, b) => `${a.kind}:${a.value}`.localeCompare(`${b.kind}:${b.value}`));
}

export function cellAnswers(pool: MovieFacts[], row: Category, col: Category) {
  return pool.filter((movie) => fits(movie, row) && fits(movie, col));
}

export function seeded(seed: string) {
  let state = 2166136261;
  for (const char of seed) {
    state ^= char.charCodeAt(0);
    state = Math.imul(state, 16777619);
  }
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822507);
    state = Math.imul(state ^ (state >>> 13), 3266489909);
    state ^= state >>> 16;
    return (state >>> 0) / 4294967296;
  };
}

function pick<T>(items: T[], random: () => number) {
  return items[Math.floor(random() * items.length)];
}

const PEOPLE: CategoryKind[] = ["actor", "director"];
const TRAITS: CategoryKind[] = ["decade", "genre", "country", "money", "oscar"];

export function makeBoard(pool: MovieFacts[], seed: string): Board | null {
  const categories = categoriesFrom(pool);
  const people = categories.filter((category) => PEOPLE.includes(category.kind));
  const traits = categories.filter((category) => TRAITS.includes(category.kind));
  const traitKinds = [...new Set(traits.map((trait) => trait.kind))];
  if (people.length < GRID_SIZE || traits.length < GRID_SIZE) return null;
  const random = seeded(seed);
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const cols: Category[] = [];
    let guard = 0;
    while (cols.length < GRID_SIZE && guard++ < 50) {
      const kind = pick(traitKinds, random);
      if (kind === "money" && random() < MONEY_SKIP) continue;
      const next = pick(
        traits.filter((trait) => trait.kind === kind),
        random,
      );
      const genres = cols.filter((col) => col.kind === "genre").length;
      const taken = cols.some((col) => col.kind === next.kind && (kind !== "genre" || col.value === next.value));
      if ((kind === "genre" && genres >= 2) || taken) continue;
      cols.push(next);
    }
    if (cols.length < GRID_SIZE) continue;
    const fitting = people.filter((person) =>
      cols.every((col) => cellAnswers(pool, person, col).length >= MIN_PER_CELL),
    );
    if (fitting.length < GRID_SIZE) continue;
    const rows: Category[] = [];
    while (rows.length < GRID_SIZE) {
      const next = pick(fitting, random);
      if (!rows.includes(next)) rows.push(next);
    }
    return { rows, cols };
  }
  return null;
}

export function boardKey(board: Board) {
  return [...board.rows, ...board.cols].map((category) => `${category.kind}:${category.value}`).join("|");
}

const KIND_LABEL: Record<CategoryKind, string> = {
  actor: "Aktor",
  director: "Reżyseria",
  decade: "Dekada",
  genre: "Gatunek",
  country: "Produkcja",
  money: "Box office",
  oscar: "Nagroda",
};

export function categoryParts(category: Category) {
  const split = category.label.indexOf(": ");
  return { kind: KIND_LABEL[category.kind], text: split >= 0 ? category.label.slice(split + 2) : category.label };
}

export function gridShare(number: number, filled: boolean[], attempts: number) {
  const rows = Array.from({ length: GRID_SIZE }, (_, row) =>
    filled
      .slice(row * GRID_SIZE, row * GRID_SIZE + GRID_SIZE)
      .map((hit) => (hit ? "🟩" : "⬛"))
      .join(""),
  );
  const score = filled.filter(Boolean).length;
  return [`pojednej.com 🎞️ Siatka #${number} ${score}/${GRID_SIZE * GRID_SIZE} (${attempts} prób)`, ...rows].join("\n");
}
