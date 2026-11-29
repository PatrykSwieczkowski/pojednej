export type StockImage = { thumb: string; full: string };

export type StockMatch = {
  title: string;
  year: number | null;
  details: string[];
  clues: Record<string, string>;
  poster: string | null;
  stills: StockImage[];
};

export type StockQuery = { title: string; originalTitle?: string; year?: number };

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
    name: "IGDB",
    search: "Pobierz zrzuty z IGDB",
    stills: "zrzuty",
    poster: "Użyj okładki z IGDB",
    missing: "IGDB nie zna tego tytułu. Wgraj zrzuty ręcznie.",
    empty: "IGDB nie ma zrzutów dla tej gry.",
    order: "Najpierw zrzuty z gry, potem grafiki promocyjne.",
    credit: "Dane i zrzuty ekranu pochodzą z IGDB.com.",
  },
} as const;

export type StockMode = keyof typeof STOCK_SOURCES;

export function hasStock(mode: string): mode is StockMode {
  return mode in STOCK_SOURCES;
}

export function bestByYear<T extends { year: number | null }>(items: T[], year?: number) {
  if (!items.length) return null;
  return (year ? items.find((item) => item.year === year) : undefined) ?? items[0];
}
