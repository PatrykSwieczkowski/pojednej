import { describe, expect, it } from "vitest";
import {
  addAttempt,
  dailyShareText,
  emptyGame,
  emptyStats,
  hasGuessed,
  recordResult,
  revealedCount,
  shareText,
  statusOf,
  visibleStreak,
  winRate,
  type Attempt,
  type GameState,
} from "./game";

const wrong = (id: string): Attempt => ({ kind: "wrong", titleId: id, label: `Film ${id}` });
const correct = (id: string): Attempt => ({ kind: "correct", titleId: id, label: `Film ${id}` });
const skip: Attempt = { kind: "skip" };

function play(...attempts: Attempt[]): GameState {
  return attempts.reduce(addAttempt, emptyGame());
}

describe("game flow", () => {
  it("starts with the first frame visible", () => {
    expect(statusOf(emptyGame())).toBe("playing");
    expect(revealedCount(emptyGame())).toBe(1);
  });

  it("reveals the next frame after a wrong answer or a skip", () => {
    expect(revealedCount(play(wrong("a"), skip))).toBe(3);
  });

  it("is won after a correct answer and shows every frame", () => {
    const game = play(wrong("a"), correct("b"));
    expect(statusOf(game)).toBe("won");
    expect(revealedCount(game)).toBe(6);
  });

  it("is lost after six attempts", () => {
    const game = play(skip, skip, skip, wrong("a"), wrong("b"), wrong("c"));
    expect(statusOf(game)).toBe("lost");
  });

  it("ignores attempts after the game ended and repeated titles", () => {
    const finished = play(correct("a"));
    expect(addAttempt(finished, skip)).toBe(finished);
    const game = play(wrong("a"));
    expect(addAttempt(game, wrong("a"))).toBe(game);
    expect(hasGuessed(game, "a")).toBe(true);
    expect(hasGuessed(game, "b")).toBe(false);
  });
});

describe("stats", () => {
  it("records a win with its attempt number and builds a streak", () => {
    let stats = recordResult(emptyStats(), play(wrong("a"), correct("b")), 10);
    stats = recordResult(stats, play(correct("b")), 11);
    expect(stats.played).toBe(2);
    expect(stats.won).toBe(2);
    expect(stats.distribution).toEqual([1, 1, 0, 0, 0, 0]);
    expect(stats.currentStreak).toBe(2);
    expect(stats.maxStreak).toBe(2);
    expect(winRate(stats)).toBe(100);
  });

  it("resets the streak after a loss and after a missed day", () => {
    let stats = recordResult(emptyStats(), play(correct("a")), 1);
    stats = recordResult(stats, play(skip, skip, skip, skip, skip, skip), 2);
    expect(stats.currentStreak).toBe(0);
    expect(winRate(stats)).toBe(50);
    stats = recordResult(stats, play(correct("a")), 3);
    stats = recordResult(stats, play(correct("a")), 5);
    expect(stats.currentStreak).toBe(1);
    expect(stats.maxStreak).toBe(1);
  });

  it("does not count unfinished or repeated puzzles", () => {
    const stats = recordResult(emptyStats(), play(correct("a")), 4);
    expect(recordResult(stats, play(correct("a")), 4)).toBe(stats);
    expect(recordResult(stats, play(wrong("x")), 5)).toBe(stats);
  });

  it("hides a streak that was broken by a missed day", () => {
    const stats = recordResult(emptyStats(), play(correct("a")), 7);
    expect(visibleStreak(stats, 8)).toBe(1);
    expect(visibleStreak(stats, 9)).toBe(0);
    expect(visibleStreak(emptyStats(), 9)).toBe(0);
    expect(winRate(emptyStats())).toBe(0);
  });
});

describe("shareText", () => {
  it("builds the share message for movies", () => {
    expect(shareText("movies", 142, play(wrong("a"), wrong("b"), correct("c")))).toBe(
      "pojednej.com 🎬 #142\n🟥 🟥 🟩 ⬛ ⬛ ⬛",
    );
  });

  it("marks skips, the games mode and archive games", () => {
    expect(shareText("games", 3, play(skip, correct("c")), true)).toBe(
      "pojednej.com 🎮 #3 (archiwum)\n⬜ 🟩 ⬛ ⬛ ⬛ ⬛",
    );
  });

  it("counts the hints that were used", () => {
    const game = { ...play(correct("c")), hints: [{ label: "Studio", value: "Pixar" }] };
    expect(shareText("movies", 3, game)).toBe("pojednej.com 🎬 #3\n🟩 ⬛ ⬛ ⬛ ⬛ ⬛\n💡 1");
    expect(dailyShareText(3, [["movies", game]])).toBe("pojednej.com #3\n🎬 🟩 ⬛ ⬛ ⬛ ⬛ ⬛ 💡1");
  });
});
