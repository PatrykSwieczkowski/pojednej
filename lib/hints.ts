import type { Mode } from "./search";

export type HintSource = "clue" | "year" | "artist";
export type HintKind = { key: string; label: string; source: HintSource; placeholder?: string };
export type Hint = { label: string; value: string };

export const CLUE_LIMIT = 80;

export const HINTS: Record<Mode, HintKind[]> = {
  movies: [
    { key: "studio", label: "Studio", source: "clue", placeholder: "np. Pixar" },
    { key: "year", label: "Rok premiery", source: "year" },
    { key: "director", label: "Reżyseria", source: "clue", placeholder: "np. Pete Docter" },
  ],
  cast: [
    { key: "studio", label: "Studio", source: "clue", placeholder: "np. Pixar" },
    { key: "year", label: "Rok premiery", source: "year" },
    { key: "director", label: "Reżyseria", source: "clue", placeholder: "np. Pete Docter" },
  ],
  plot: [
    { key: "studio", label: "Studio", source: "clue", placeholder: "np. Pixar" },
    { key: "year", label: "Rok premiery", source: "year" },
    { key: "director", label: "Reżyseria", source: "clue", placeholder: "np. Pete Docter" },
  ],
  games: [
    { key: "studio", label: "Studio", source: "clue", placeholder: "np. CD Projekt Red" },
    { key: "year", label: "Rok wydania", source: "year" },
    { key: "genre", label: "Gatunek", source: "clue", placeholder: "np. RPG akcji" },
  ],
  music: [
    { key: "year", label: "Rok wydania", source: "year" },
    { key: "genre", label: "Gatunek", source: "clue", placeholder: "np. rock" },
    { key: "artist", label: "Wykonawca", source: "artist" },
  ],
};

export function clueFields(mode: Mode) {
  return HINTS[mode].filter((kind) => kind.source === "clue");
}

export function availableHints(
  mode: Mode,
  title: { year: number; artist?: string },
  clues: Record<string, string> | undefined,
): Hint[] {
  return HINTS[mode].flatMap((kind) => {
    const value =
      kind.source === "year" ? String(title.year) : kind.source === "artist" ? title.artist : clues?.[kind.key];
    return value?.trim() ? [{ label: kind.label, value: value.trim() }] : [];
  });
}

export function cleanClues(mode: Mode, clues: Record<string, string> | undefined) {
  const allowed = new Set(clueFields(mode).map((kind) => kind.key));
  const clean: Record<string, string> = {};
  for (const [key, value] of Object.entries(clues ?? {})) {
    const text = value.trim().slice(0, CLUE_LIMIT);
    if (allowed.has(key) && text) clean[key] = text;
  }
  return clean;
}
