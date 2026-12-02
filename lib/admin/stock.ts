import type { PlotDraft } from "./plotPrompt";
export const STILL_LIMIT = 200;

export const NOT_GAME = /soundtrack|\bost\b|\bdlc\b|demo|season pass|expansion|artbook|bundle|\bpack\b|playtest/i;

export type StockImage = { thumb: string; full: string };

export type StockMatch = {
  title: string;
  year: number | null;
  details: string[];
  clues: Record<string, string>;
  poster: string | null;
  stills: StockImage[];
  lines?: { cast: string[]; plot: string[] };
  source?: { label: string; url: string };
  rewritten?: boolean;
  plot?: PlotDraft;
};

export type StockQuery = { title: string; originalTitle?: string; englishTitle?: string; year?: number };

export const STOCK_SOURCES = {
  movies: {
    name: "TMDB",
    search: "Pobierz kadry z TMDB",
    stills: "kadry",
    poster: "Użyj plakatu z TMDB",
    missing: "TMDB nie zna tego tytułu. Wgraj kadry ręcznie.",
    empty: "TMDB nie ma kadrów dla tego filmu.",
    order: "Kadry bez napisów są na początku.",
    credit: "Ten produkt korzysta z API TMDB, ale nie jest wspierany ani certyfikowany przez TMDB.",
  },
  games: {
    name: "IGDB, Steam i RAWG",
    search: "Pobierz zrzuty z IGDB, Steama i RAWG",
    stills: "zrzuty",
    poster: "Użyj okładki gry",
    missing: "IGDB, Steam ani RAWG nie znają tego tytułu. Wgraj zrzuty ręcznie.",
    empty: "IGDB, Steam ani RAWG nie mają zrzutów dla tej gry.",
    order: "To zrzuty z rozgrywki: najpierw ze Steama (zwykle bez znaku wodnego), potem z RAWG i IGDB.",
    credit: "Dane i zrzuty ekranu pochodzą z IGDB.com, sklepu Steam i RAWG.",
  },
} as const;

export type StockMode = keyof typeof STOCK_SOURCES;

export function hasStock(mode: string): mode is StockMode {
  return mode in STOCK_SOURCES;
}

export function simplify(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function mergeStock(
  first: StockMatch | null,
  second: StockMatch | null,
  limit = STILL_LIMIT * 2,
): StockMatch | null {
  if (!first) return second;
  if (!second) return first;
  const stills = [...first.stills, ...second.stills].filter(
    (still, index, all) => all.findIndex((other) => other.full === still.full) === index,
  );
  return {
    ...first,
    year: first.year ?? second.year,
    details: first.details.length ? first.details : second.details,
    clues: { ...second.clues, ...first.clues },
    poster: first.poster ?? second.poster,
    stills: stills.slice(0, limit),
  };
}

export function bestByYear<T extends { year: number | null }>(items: T[], year?: number) {
  if (!items.length) return null;
  return (year ? items.find((item) => item.year === year) : undefined) ?? items[0];
}
