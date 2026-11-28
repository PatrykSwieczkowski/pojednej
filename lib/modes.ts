import type { Mode } from "./search";

export const MODES: Record<
  Mode,
  {
    label: string;
    path: string;
    show: string;
    next: string;
    ended: string;
    placeholder: string;
    frameAlt: string;
    missing: string;
  }
> = {
  movies: {
    label: "Filmy",
    path: "/",
    show: "Seans",
    next: "Następny seans za",
    ended: "KONIEC SEANSU",
    placeholder: "Wpisz tytuł filmu",
    frameAlt: "Kadr z filmu",
    missing: "Dzisiejszy seans jeszcze się nie zaczął",
  },
  games: {
    label: "Gry",
    path: "/games",
    show: "Sesja",
    next: "Następna sesja za",
    ended: "KONIEC SESJI",
    placeholder: "Wpisz tytuł gry",
    frameAlt: "Zrzut ekranu z gry",
    missing: "Dzisiejsza sesja jeszcze się nie zaczęła",
  },
};
