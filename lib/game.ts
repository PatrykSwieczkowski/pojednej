import type { Hint } from "./hints";
import type { Mode } from "./search";

export const MAX_ATTEMPTS = 6;

export type Attempt =
  | { kind: "wrong"; titleId: string; label: string }
  | { kind: "skip" }
  | { kind: "correct"; titleId: string; label: string };

export type GameStatus = "playing" | "won" | "lost";

export type GameState = {
  attempts: Attempt[];
  recorded: boolean;
  hints?: Hint[];
};

export type Stats = {
  played: number;
  won: number;
  currentStreak: number;
  maxStreak: number;
  distribution: number[];
  lastPlayedNumber: number | null;
  lastWonNumber: number | null;
};

export const emptyGame = (): GameState => ({ attempts: [], recorded: false });

export const emptyStats = (): Stats => ({
  played: 0,
  won: 0,
  currentStreak: 0,
  maxStreak: 0,
  distribution: Array(MAX_ATTEMPTS).fill(0),
  lastPlayedNumber: null,
  lastWonNumber: null,
});

export function statusOf(game: GameState): GameStatus {
  if (game.attempts.some((attempt) => attempt.kind === "correct")) return "won";
  if (game.attempts.length >= MAX_ATTEMPTS) return "lost";
  return "playing";
}

export function revealedCount(game: GameState) {
  if (statusOf(game) !== "playing") return MAX_ATTEMPTS;
  return Math.min(MAX_ATTEMPTS, game.attempts.length + 1);
}

export function addAttempt(game: GameState, attempt: Attempt): GameState {
  if (statusOf(game) !== "playing") return game;
  if (attempt.kind !== "skip" && game.attempts.some((a) => a.kind !== "skip" && a.titleId === attempt.titleId)) {
    return game;
  }
  return { ...game, attempts: [...game.attempts, attempt] };
}

export function hasGuessed(game: GameState, titleId: string) {
  return game.attempts.some((a) => a.kind !== "skip" && a.titleId === titleId);
}

export function recordResult(stats: Stats, game: GameState, number: number): Stats {
  const status = statusOf(game);
  if (status === "playing") return stats;
  if (stats.lastPlayedNumber !== null && stats.lastPlayedNumber >= number) return stats;
  const distribution = [...stats.distribution];
  if (status === "lost") {
    return {
      ...stats,
      played: stats.played + 1,
      currentStreak: 0,
      distribution,
      lastPlayedNumber: number,
    };
  }
  distribution[game.attempts.length - 1] += 1;
  const continues = stats.lastWonNumber === number - 1;
  const currentStreak = continues ? stats.currentStreak + 1 : 1;
  return {
    played: stats.played + 1,
    won: stats.won + 1,
    currentStreak,
    maxStreak: Math.max(stats.maxStreak, currentStreak),
    distribution,
    lastPlayedNumber: number,
    lastWonNumber: number,
  };
}

export function visibleStreak(stats: Stats, todayNumber: number) {
  if (stats.lastWonNumber === null) return 0;
  return stats.lastWonNumber >= todayNumber - 1 ? stats.currentStreak : 0;
}

export function winRate(stats: Stats) {
  return stats.played === 0 ? 0 : Math.round((stats.won / stats.played) * 100);
}

const MODE_EMOJI: Record<Mode, string> = { movies: "🎬", cast: "🎭", plot: "📜", games: "🎮", music: "🎵" };
const ATTEMPT_EMOJI = { wrong: "🟥", skip: "⬜", correct: "🟩" } as const;

function squares(game: GameState) {
  return Array.from({ length: MAX_ATTEMPTS }, (_, index) => {
    const attempt = game.attempts[index];
    return attempt ? ATTEMPT_EMOJI[attempt.kind] : "⬛";
  }).join(" ");
}

export function shareText(mode: Mode, number: number, game: GameState, archive = false, locale: "pl" | "en" = "pl") {
  const header = `pojednej.com ${MODE_EMOJI[mode]} #${number}${archive ? (locale === "en" ? " (archive)" : " (archiwum)") : ""}`;
  return `${header}\n${squares(game)}${game.hints?.length ? `\n💡 ${game.hints.length}` : ""}`;
}

export function dailyShareText(number: number, games: [Mode, GameState][]) {
  return [
    `pojednej.com #${number}`,
    ...games.map(
      ([mode, game]) => `${MODE_EMOJI[mode]} ${squares(game)}${game.hints?.length ? ` 💡${game.hints.length}` : ""}`,
    ),
  ].join("\n");
}
