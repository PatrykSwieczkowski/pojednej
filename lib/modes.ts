import { MAX_ATTEMPTS } from "./game";
import type { Mode, TitleMode } from "./search";

export const ALL_MODES: Mode[] = ["movies", "cast", "plot", "games", "music"];

export function isMode(value: string | undefined): value is Mode {
  return ALL_MODES.includes(value as Mode);
}

export function isTitleMode(value: string | undefined): value is TitleMode {
  return value === "movies" || value === "games" || value === "music";
}

export const UPCOMING_MODES: ReadonlySet<Mode> = new Set<Mode>(["music"]);

export function isReleased(mode: Mode) {
  return !UPCOMING_MODES.has(mode);
}

export const RELEASED_MODES = ALL_MODES.filter(isReleased);

export function isPuzzleNumber(value: string | undefined) {
  return value !== undefined && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value));
}

export type ModeCopy = {
  label: string;
  tab: string;
  group: TitleMode;
  titles: TitleMode;
  view: "frames" | "lines";
  path: string;
  tagline: string;
  show: string;
  next: string;
  ended: string;
  placeholder: string;
  frameAlt: string;
  missing: string;
  firstWin: string;
};

export const MODES: Record<Mode, ModeCopy> = {
  movies: {
    label: "Filmy",
    tab: "Kadry",
    group: "movies",
    titles: "movies",
    view: "frames",
    path: "/movies",
    tagline: "Zgadnij film po jednym kadrze",
    show: "Seans",
    next: "Następny seans za",
    ended: "KONIEC SEANSU",
    placeholder: "Wpisz tytuł filmu",
    frameAlt: "Kadr z filmu",
    missing: "Dzisiejszy seans jeszcze się nie zaczął",
    firstWin: "Wygraj pierwszy seans, a tu pojawi się rozkład prób.",
  },
  cast: {
    label: "Obsada",
    tab: "Obsada",
    group: "movies",
    titles: "movies",
    view: "lines",
    path: "/movies/cast",
    tagline: "Zgadnij film po aktorach",
    show: "Obsada",
    next: "Następna obsada za",
    ended: "KONIEC NAPISÓW",
    placeholder: "Wpisz tytuł filmu",
    frameAlt: "Obsada filmu",
    missing: "Dzisiejsza obsada jeszcze nie dotarła",
    firstWin: "Odgadnij pierwszy film po obsadzie, a tu pojawi się rozkład prób.",
  },
  plot: {
    label: "Fabuła",
    tab: "Fabuła",
    group: "movies",
    titles: "movies",
    view: "lines",
    path: "/movies/plot",
    tagline: "Zgadnij film po opisie fabuły",
    show: "Fabuła",
    next: "Następna fabuła za",
    ended: "KONIEC OPOWIEŚCI",
    placeholder: "Wpisz tytuł filmu",
    frameAlt: "Wskazówki o fabule filmu",
    missing: "Dzisiejsza fabuła jeszcze się nie zaczęła",
    firstWin: "Odgadnij pierwszy film po fabule, a tu pojawi się rozkład prób.",
  },
  games: {
    label: "Gry",
    tab: "Zrzuty",
    group: "games",
    titles: "games",
    view: "frames",
    path: "/games",
    tagline: "Zgadnij grę po zrzucie ekranu",
    show: "Sesja",
    next: "Następna sesja za",
    ended: "KONIEC SESJI",
    placeholder: "Wpisz tytuł gry",
    frameAlt: "Zrzut ekranu z gry",
    missing: "Dzisiejsza sesja jeszcze się nie zaczęła",
    firstWin: "Wygraj pierwszą sesję, a tu pojawi się rozkład prób.",
  },
  music: {
    label: "Muzyka",
    tab: "Tekst",
    group: "music",
    titles: "music",
    view: "lines",
    path: "/music",
    tagline: "Zgadnij piosenkę po tekście",
    show: "Utwór",
    next: "Następny utwór za",
    ended: "KONIEC UTWORU",
    placeholder: "Wpisz tytuł piosenki albo wykonawcę",
    frameAlt: "Fragment tekstu piosenki",
    missing: "Dzisiejszy utwór jeszcze nie zabrzmiał",
    firstWin: "Wygraj pierwszy utwór, a tu pojawi się rozkład prób.",
  },
};

export const CAST_COUNT = 8;
export const PLOT_COUNT = 7;

const LINE_SETUP: Partial<Record<Mode, { count: number; start: number }>> = {
  cast: { count: CAST_COUNT, start: 3 },
  plot: { count: PLOT_COUNT, start: 2 },
};

export function lineCount(mode: Mode) {
  return LINE_SETUP[mode]?.count ?? MAX_ATTEMPTS;
}

export function startLines(mode: Mode, total = lineCount(mode)) {
  const setup = LINE_SETUP[mode];
  return setup && total >= setup.count ? setup.start : 1;
}

export function shownLines(mode: Mode, revealed: number, total = lineCount(mode)) {
  return Math.max(0, Math.min(total, revealed + startLines(mode, total) - 1));
}

export function titleMode(mode: Mode): TitleMode {
  return MODES[mode].titles;
}

export function groupOf(mode: Mode): TitleMode {
  return MODES[mode].group;
}

export function modesInGroup(group: TitleMode): Mode[] {
  return ALL_MODES.filter((mode) => MODES[mode].group === group);
}
