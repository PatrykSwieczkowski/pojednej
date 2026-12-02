import { emptyGame, emptyStats, statusOf, type GameState, type Stats } from "./game";
import { DETECTIVE_ATTEMPTS, type DetectiveAnswer, type DetectiveGuess, type DetectiveHint } from "./detective";
import type { Mode } from "./search";
import type { GridCellSummary, GridHit } from "./grid";

const PREFIX = "pojednej:v1";

export type Theme = "system" | "dark" | "light";
export type Motion = "system" | "reduced" | "full";
export type Settings = { theme: Theme; motion: Motion };

export const defaultSettings = (): Settings => ({ theme: "dark", motion: "system" });

function read<T>(key: string, fallback: () => T): T {
  try {
    const raw = window.localStorage.getItem(`${PREFIX}:${key}`);
    return raw ? { ...fallback(), ...(JSON.parse(raw) as T) } : fallback();
  } catch {
    return fallback();
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(`${PREFIX}:${key}`, JSON.stringify(value));
  } catch {}
}

const gameKey = (mode: Mode, date: string, archive: boolean) => `${archive ? "archive" : "game"}:${mode}:${date}`;

export function loadGame(mode: Mode, date: string, archive = false): GameState {
  return read(gameKey(mode, date, archive), emptyGame);
}

export function saveGame(mode: Mode, date: string, game: GameState, archive = false) {
  write(gameKey(mode, date, archive), game);
}

export type PlayedState = { status: "won" | "lost" | "playing"; attempts: number } | null;

export function playedState(mode: Mode, date: string): PlayedState {
  for (const archive of [false, true]) {
    const game = loadGame(mode, date, archive);
    if (game.attempts.length === 0) continue;
    const status = statusOf(game);
    return { status, attempts: game.attempts.length };
  }
  return null;
}

export function loadStats(mode: Mode): Stats {
  return read(`stats:${mode}`, emptyStats);
}

export function saveStats(mode: Mode, stats: Stats) {
  write(`stats:${mode}`, stats);
}

export function loadSettings(): Settings {
  return read("settings", defaultSettings);
}

export function saveSettings(settings: Settings) {
  write("settings", settings);
}

export function hasSeenHelp(topic?: string) {
  return read<{ seen: boolean }>(topic ? `help:${topic}` : "help", () => ({ seen: false })).seen;
}

export function markHelpSeen(topic?: string) {
  write(topic ? `help:${topic}` : "help", { seen: true });
}

export const settingsScript = `(function(){try{var s=JSON.parse(localStorage.getItem("${PREFIX}:settings")||"{}");var d=document.documentElement;var t=s.theme==="light"?"light":s.theme==="system"&&matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";d.dataset.theme=t;if(s.motion==="reduced"||s.motion==="full")d.dataset.motion=s.motion;}catch(e){document.documentElement.dataset.theme="dark";}})();`;

export function applySettings(settings: Settings) {
  const root = document.documentElement;
  const theme =
    settings.theme === "system"
      ? window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark"
      : settings.theme;
  root.dataset.theme = theme;
  if (settings.motion === "system") delete root.dataset.motion;
  else root.dataset.motion = settings.motion;
}

export function playerId() {
  const key = `${PREFIX}:player`;
  try {
    const saved = window.localStorage.getItem(key);
    if (saved) return saved;
    const created = window.crypto.randomUUID();
    window.localStorage.setItem(key, created);
    return created;
  } catch {
    return null;
  }
}

function duelKey(kind: "live" | "animated") {
  return kind === "live" ? "duel" : `duel-${kind}`;
}

export function loadDuelBest(kind: "live" | "animated" = "live") {
  return read<{ best: number }>(duelKey(kind), () => ({ best: 0 })).best;
}

export function saveDuelBest(best: number, kind: "live" | "animated" = "live") {
  write(duelKey(kind), { best });
}

export function loadDuelKind(): "live" | "animated" {
  return read<{ kind: string }>("duel-kind", () => ({ kind: "live" })).kind === "animated" ? "animated" : "live";
}

export function saveDuelKind(kind: "live" | "animated") {
  write("duel-kind", { kind });
}

export type CaseState = {
  guesses: DetectiveGuess[];
  hints: DetectiveHint[];
  answer: DetectiveAnswer | null;
  recorded: boolean;
};

export type CaseStats = { played: number; won: number; streak: number; best: number; last: string | null };

const emptyCase = (): CaseState => ({ guesses: [], hints: [], answer: null, recorded: false });
const emptyCaseStats = (): CaseStats => ({ played: 0, won: 0, streak: 0, best: 0, last: null });

export function loadCase(date: string) {
  return read<CaseState>(`detective:${date}`, emptyCase);
}

export function saveCase(date: string, state: CaseState) {
  write(`detective:${date}`, state);
}

export function loadCaseStats() {
  return read<CaseStats>("detective-stats", emptyCaseStats);
}

export function recordCase(date: string, won: boolean, previous: string) {
  const stats = loadCaseStats();
  if (stats.last === date) return stats;
  const streak = won ? (stats.last === previous ? stats.streak + 1 : 1) : 0;
  const next: CaseStats = {
    played: stats.played + 1,
    won: stats.won + (won ? 1 : 0),
    streak,
    best: Math.max(stats.best, streak),
    last: date,
  };
  write("detective-stats", next);
  return next;
}

export function casePlayed(date: string): PlayedState {
  const state = loadCase(date);
  const used = state.guesses.length + state.hints.length;
  if (!used) return null;
  const won = state.guesses.some((guess) => guess.correct);
  const status = won ? "won" : used >= DETECTIVE_ATTEMPTS ? "lost" : "playing";
  return { status, attempts: used };
}

export type GridState = {
  hits: GridHit[];
  attempts: number;
  used: string[];
  summary: GridCellSummary[] | null;
  size?: number;
};

const emptyGrid = (): GridState => ({ hits: [], attempts: 0, used: [], summary: null });

export function loadGrid(date: string) {
  return read<GridState>(`grid:${date}`, emptyGrid);
}

export function saveGrid(date: string, state: GridState) {
  write(`grid:${date}`, state);
}

export function gridPlayed(date: string): PlayedState {
  const state = loadGrid(date);
  if (!state.attempts) return null;
  const cells = (state.size ?? 3) ** 2;
  const done = state.attempts >= cells || state.hits.length >= cells;
  return {
    status: done ? (state.hits.length === cells ? "won" : "lost") : "playing",
    attempts: state.attempts,
  };
}
