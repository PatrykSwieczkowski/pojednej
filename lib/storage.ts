import { emptyGame, emptyStats, statusOf, type GameState, type Stats } from "./game";
import type { Mode } from "./search";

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

export function hasSeenHelp() {
  return read<{ seen: boolean }>("help", () => ({ seen: false })).seen;
}

export function markHelpSeen() {
  write("help", { seen: true });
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
