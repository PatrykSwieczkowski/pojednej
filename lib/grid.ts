import type { MovieFacts } from "./detective";

export const GRID_SIZE = 2;
export const GRID_ATTEMPTS = GRID_SIZE * GRID_SIZE;
export const LEGACY_GRID_SIZE = 3;
export const BIG_MONEY = 500_000_000;
const MIN_PER_CELL = 3;
const MIN_ACTOR = 8;
const LEAD_ROLES = 3;
const MIN_COUNTRY = 8;
const MIN_GENRE = 15;
const MIN_STUDIO = 15;
const MAX_STUDIOS = 5;
const MONEY_SKIP = 0.6;

export type CategoryKind =
  | "actor"
  | "director"
  | "animated"
  | "liveAction"
  | "studio"
  | "decade"
  | "era"
  | "genre"
  | "country"
  | "money"
  | "oscar";

export type Category = { kind: CategoryKind; value: string; label: string; image?: string | null };

export type Board = { rows: Category[]; cols: Category[] };

export type GridHit = {
  cell: number;
  correct: boolean;
  tmdbId: number | null;
  title: string;
  englishTitle?: string;
  year: number;
  poster: string | null;
  englishPoster?: string | null;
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
    case "animated":
      return movie.genres.some((genre) => ["animacja", "animation"].includes(genre.toLocaleLowerCase("pl")));
    case "liveAction":
      return (
        movie.genres.length > 0 &&
        !movie.genres.some((genre) => ["animacja", "animation"].includes(genre.toLocaleLowerCase("pl")))
      );
    case "studio":
      return (movie.studios ?? []).some((studio) => studioLabel(studio.name) === category.value);
    case "decade":
      return String(decadeOf(movie.year)) === category.value;
    case "genre":
      return movie.genres.includes(category.value);
    case "country":
      return movie.countries.includes(category.value);
    case "money":
      return (movie.revenue ?? 0) >= (Number(category.value) || BIG_MONEY);
    case "oscar":
      return movie.oscar === true;
    case "era":
      if (movie.year === null) return false;
      if (category.value === "before-2000") return movie.year < 2000;
      if (category.value === "from-2000") return movie.year >= 2000;
      if (category.value === "from-2010") return movie.year >= 2010;
      if (category.value === "from-2020") return movie.year >= 2020;
      return false;
  }
}

function count<T>(items: T[]) {
  const counts = new Map<T, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return counts;
}

type StudioName = "Warner Bros." | "Pixar" | "Disney" | "DreamWorks" | "Marvel";

function studioLabel(name: string): StudioName | null {
  const normalized = name.toLocaleLowerCase("pl");
  if (normalized.includes("warner bros")) return "Warner Bros.";
  if (normalized.includes("pixar")) return "Pixar";
  if (normalized.includes("disney")) return "Disney";
  if (normalized.includes("dreamworks")) return "DreamWorks";
  if (normalized.includes("marvel")) return "Marvel";
  return null;
}

export function categoriesFrom(pool: MovieFacts[]): Category[] {
  const actorNames = new Map<number, string>();
  const actorPhotos = new Map<number, string>();
  for (const movie of pool) {
    for (const person of movie.cast) {
      actorNames.set(person.id, person.name);
      if (person.photo) actorPhotos.set(person.id, person.photo);
    }
  }
  const actors = count(
    pool.flatMap((movie) => [...new Set(movie.cast.slice(0, LEAD_ROLES).map((person) => person.id))]),
  );
  const decades = count(pool.flatMap((movie) => (decadeOf(movie.year) === null ? [] : [decadeOf(movie.year)!])));
  const genres = count(pool.flatMap((movie) => movie.genres));
  const countries = count(pool.flatMap((movie) => movie.countries));
  const eras = [
    { value: "before-2000", label: "przed 2000 r.", matches: (year: number) => year < 2000 },
    { value: "from-2000", label: "od 2000 r.", matches: (year: number) => year >= 2000 },
    { value: "from-2010", label: "od 2010 r.", matches: (year: number) => year >= 2010 },
    { value: "from-2020", label: "od 2020 r.", matches: (year: number) => year >= 2020 },
  ];
  const studioCounts = count(
    pool.flatMap((movie) =>
      [...new Set((movie.studios ?? []).map((studio) => studioLabel(studio.name)))].filter(
        (label): label is StudioName => label !== null,
      ),
    ),
  );
  const studioLogos = new Map<string, string>();
  for (const movie of pool) {
    for (const studio of movie.studios ?? []) {
      const label = studioLabel(studio.name);
      if (label && studio.logo) studioLogos.set(label, studio.logo);
    }
  }
  const animated = pool.filter((movie) => fits(movie, { kind: "animated", value: "true", label: "" })).length;
  const liveAction = pool.filter((movie) => fits(movie, { kind: "liveAction", value: "true", label: "" })).length;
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
  if (animated >= MIN_GENRE) list.push({ kind: "animated", value: "true", label: "filmy animowane" });
  if (liveAction >= MIN_GENRE) list.push({ kind: "liveAction", value: "true", label: "filmy aktorskie" });
  for (const [name] of [...studioCounts]
    .filter(([, total]) => total >= MIN_STUDIO)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, MAX_STUDIOS)) {
    list.push({ kind: "studio", value: name, label: `studio: ${name}`, image: studioLogos.get(name) ?? null });
  }
  for (const [decade, total] of decades) {
    if (total >= MIN_GENRE) list.push({ kind: "decade", value: String(decade), label: decadeLabel(decade) });
  }
  for (const era of eras) {
    if (pool.filter((movie) => movie.year !== null && era.matches(movie.year)).length >= MIN_GENRE) {
      list.push({ kind: "era", value: era.value, label: era.label });
    }
  }
  for (const [genre, total] of genres) {
    if (total >= MIN_GENRE) list.push({ kind: "genre", value: genre, label: `gatunek: ${genre}` });
  }
  for (const [country, total] of countries) {
    if (country !== "Stany Zjednoczone" && total >= MIN_COUNTRY) {
      list.push({ kind: "country", value: country, label: `produkcja: ${country}` });
    }
  }
  if (pool.filter((movie) => (movie.revenue ?? 0) >= 100_000_000).length >= MIN_GENRE) {
    list.push({ kind: "money", value: "100000000", label: "box office: ponad 100 mln $" });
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

const ROW_CATEGORIES: CategoryKind[] = ["actor", "animated", "liveAction"];
const TRAITS: CategoryKind[] = [
  "animated",
  "liveAction",
  "studio",
  "decade",
  "era",
  "genre",
  "country",
  "money",
  "oscar",
];

export type GridCategoryMatch = { row: string; col: string; answers: number };
export type GridBuilderOptions = { rows: Category[]; cols: Category[]; matches: GridCategoryMatch[] };

export function categoryKey(category: Category) {
  return `${category.kind}:${category.value}`;
}

export function gridBuilderOptions(pool: MovieFacts[]): GridBuilderOptions {
  const categories = categoriesFrom(pool);
  const pairCounts = new Map<string, { row: Category; col: Category; answers: number }>();
  for (const movie of pool) {
    const fitting = categories.filter((category) => fits(movie, category));
    for (const row of fitting) {
      for (const col of fitting) {
        if (categoryKey(row) === categoryKey(col)) continue;
        const key = `${categoryKey(row)}|${categoryKey(col)}`;
        const pair = pairCounts.get(key);
        if (pair) pair.answers += 1;
        else pairCounts.set(key, { row, col, answers: 1 });
      }
    }
  }
  const matches = [...pairCounts.values()]
    .filter((pair) => pair.answers >= MIN_PER_CELL)
    .map(({ row, col, answers }) => ({ row: categoryKey(row), col: categoryKey(col), answers }));
  return { rows: categories, cols: categories, matches };
}

export function resolveGridBoard(pool: MovieFacts[], rows: Category[], cols: Category[]): Board | null {
  if (rows.length !== GRID_SIZE || cols.length !== GRID_SIZE) return null;
  const options = gridBuilderOptions(pool);
  const rowMap = new Map(options.rows.map((category) => [categoryKey(category), category]));
  const colMap = new Map(options.cols.map((category) => [categoryKey(category), category]));
  const resolvedRows = rows.map((category) => rowMap.get(categoryKey(category)));
  const resolvedCols = cols.map((category) => colMap.get(categoryKey(category)));
  if (resolvedRows.some((category) => !category) || resolvedCols.some((category) => !category)) return null;
  const canonicalRows = resolvedRows as Category[];
  const canonicalCols = resolvedCols as Category[];
  if (new Set(canonicalRows.map(categoryKey)).size !== GRID_SIZE) return null;
  if (new Set(canonicalCols.map(categoryKey)).size !== GRID_SIZE) return null;
  if (canonicalRows.some((row) => canonicalCols.some((col) => categoryKey(row) === categoryKey(col)))) return null;
  if (
    canonicalCols.some((col, index) =>
      canonicalCols.some(
        (other, otherIndex) => otherIndex !== index && col.kind !== "genre" && col.kind === other.kind,
      ),
    )
  ) {
    return null;
  }
  if (
    canonicalCols.some((col) => col.kind === "animated" || col.kind === "liveAction") &&
    canonicalCols.some((col) => col.kind === "animated" || col.kind === "liveAction") &&
    canonicalCols[0].kind !== canonicalCols[1].kind
  ) {
    return null;
  }
  const matches = new Set(options.matches.map((match) => `${match.row}|${match.col}`));
  if (
    canonicalRows.some((row) => canonicalCols.some((col) => !matches.has(`${categoryKey(row)}|${categoryKey(col)}`)))
  ) {
    return null;
  }
  return { rows: canonicalRows, cols: canonicalCols };
}

export function makeBoard(pool: MovieFacts[], seed: string, exclude?: Board): Board | null {
  const categories = categoriesFrom(pool);
  const rowsPool = categories.filter((category) => ROW_CATEGORIES.includes(category.kind));
  const traits = categories.filter((category) => TRAITS.includes(category.kind));
  if (rowsPool.length < GRID_SIZE || traits.length < GRID_SIZE) return null;
  const compatible = new Map<string, boolean>();
  for (const row of rowsPool) {
    for (const col of traits) {
      compatible.set(
        `${row.kind}:${row.value}|${col.kind}:${col.value}`,
        cellAnswers(pool, row, col).length >= MIN_PER_CELL,
      );
    }
  }
  const random = seeded(seed);
  let selected: Board | null = null;
  let totalWeight = 0;
  let selectedFallback: Board | null = null;
  let fallbackWeight = 0;
  const consider = (cols: Category[]) => {
    const fitting = rowsPool.filter(
      (row) =>
        !cols.some((col) => col.kind === row.kind && col.value === row.value) &&
        cols.every((col) => compatible.get(`${row.kind}:${row.value}|${col.kind}:${col.value}`)),
    );
    if (fitting.length < GRID_SIZE) return;
    const fittingActors = fitting.filter((row) => row.kind === "actor");
    const considerRows = (start: number, rows: Category[]) => {
      if (rows.length === GRID_SIZE) {
        const board = { rows, cols: [...cols] };
        if (exclude && boardKey(board) === boardKey(exclude)) return;
        const actorCount = rows.filter((row) => row.kind === "actor").length;
        const preferred =
          fittingActors.length >= GRID_SIZE
            ? actorCount === GRID_SIZE
            : fittingActors.length === 1
              ? actorCount === 1
              : true;
        const weight =
          (cols.some((col) => col.kind === "studio") ? 5 : 1) *
          (cols.some((col) => col.kind === "money") ? 1 - MONEY_SKIP : 1);
        if (preferred) {
          totalWeight += weight;
          if (random() * totalWeight < weight) selected = board;
        } else {
          fallbackWeight += weight;
          if (random() * fallbackWeight < weight) selectedFallback = board;
        }
        return;
      }
      for (let index = start; index < fitting.length; index++) {
        const category = fitting[index];
        if (category.kind === "actor" && rows.filter((row) => row.kind === "actor").length >= 2) continue;
        considerRows(index + 1, [...rows, category]);
      }
    };
    considerRows(0, []);
  };
  const visit = (start: number, cols: Category[]) => {
    if (cols.length === GRID_SIZE) {
      consider(cols);
      return;
    }
    for (let index = start; index < traits.length; index++) {
      const next = traits[index];
      const sameKind = cols.filter((col) => col.kind === next.kind).length;
      if (next.kind !== "genre" && sameKind) continue;
      if (next.kind === "genre" && sameKind >= 2) continue;
      if (
        (next.kind === "animated" || next.kind === "liveAction") &&
        cols.some((col) => col.kind === "animated" || col.kind === "liveAction")
      )
        continue;
      visit(index + 1, [...cols, next]);
    }
  };
  visit(0, []);
  return selected ?? selectedFallback;
}

export function boardKey(board: Board) {
  const key = (categories: Category[]) =>
    categories
      .map((category) => `${category.kind}:${category.value}`)
      .sort()
      .join("|");
  return `${key(board.rows)}||${key(board.cols)}`;
}

const KIND_LABEL: Record<CategoryKind, string> = {
  actor: "Aktor",
  director: "Reżyseria",
  animated: "Typ filmu",
  liveAction: "Typ filmu",
  studio: "Studio",
  decade: "Dekada",
  era: "Okres",
  genre: "Gatunek",
  country: "Produkcja",
  money: "Box office",
  oscar: "Nagroda",
};

export function categoryParts(category: Category) {
  const split = category.label.indexOf(": ");
  return { kind: KIND_LABEL[category.kind], text: split >= 0 ? category.label.slice(split + 2) : category.label };
}

export function gridShare(
  number: number,
  filled: boolean[],
  attempts: number,
  size = GRID_SIZE,
  locale: "pl" | "en" = "pl",
) {
  const rows = Array.from({ length: size }, (_, row) =>
    filled
      .slice(row * size, row * size + size)
      .map((hit) => (hit ? "🟩" : "⬛"))
      .join(""),
  );
  const score = filled.filter(Boolean).length;
  return [
    `pojednej.com 🎞️ ${locale === "en" ? "Movie Grid" : "Siatka"} #${number} ${score}/${size * size} (${attempts} ${locale === "en" ? "guesses" : "prób"})`,
    ...rows,
  ].join("\n");
}
