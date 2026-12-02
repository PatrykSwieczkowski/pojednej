import type { TitleMode } from "../search";

export type ImportedTitle = {
  title: string;
  year: number;
  originalTitle?: string;
  englishTitle?: string;
  englishPoster?: string;
  platform?: string;
  artist?: string;
};

export const IMPORT_LIMIT = 500;

export const IMPORT_FORMAT: Record<TitleMode, string> = {
  movies: "Tytuł polski; rok; tytuł oryginalny",
  games: "Tytuł; rok; platforma",
  music: "Tytuł; rok; wykonawca",
};

export function parseTitleList(mode: TitleMode, text: string) {
  const rows: ImportedTitle[] = [];
  const errors: string[] = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (!line) return;
    const [title = "", yearText = "", extra = ""] = line.split(/;|\t/).map((part) => part.trim());
    const year = Number(yearText);
    if (!title || !Number.isInteger(year) || year < 1880 || year > 2100) {
      errors.push(`Linia ${index + 1}: wpisz „${IMPORT_FORMAT[mode]}”.`);
      return;
    }
    if (mode === "music" && !extra) {
      errors.push(`Linia ${index + 1}: brakuje wykonawcy.`);
      return;
    }
    const detail = extra || undefined;
    rows.push({
      title,
      year,
      originalTitle: mode === "movies" ? detail : undefined,
      platform: mode === "games" ? detail : undefined,
      artist: mode === "music" ? detail : undefined,
    });
  });
  if (rows.length > IMPORT_LIMIT) errors.push(`Jednorazowo można dodać najwyżej ${IMPORT_LIMIT} tytułów.`);
  return { rows: rows.slice(0, IMPORT_LIMIT), errors };
}
