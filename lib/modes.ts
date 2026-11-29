import type { Mode } from "./search";

export function isMode(value: string | undefined): value is Mode {
  return value === "movies" || value === "games" || value === "music";
}

export const UPCOMING_MODES: ReadonlySet<Mode> = new Set<Mode>(["music"]);

export function isReleased(mode: Mode) {
  return !UPCOMING_MODES.has(mode);
}

export const RELEASED_MODES = (["movies", "games", "music"] as Mode[]).filter(isReleased);

export function isPuzzleNumber(value: string | undefined) {
  return value !== undefined && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value));
}

export const MODES: Record<
  Mode,
  {
    label: string;
    path: string;
    tagline: string;
    show: string;
    next: string;
    ended: string;
    placeholder: string;
    frameAlt: string;
    missing: string;
    firstWin: string;
  }
> = {
  movies: {
    label: "Filmy",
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
  games: {
    label: "Gry",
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
