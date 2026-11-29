import { describe, expect, it } from "vitest";
import type { DuelMovie } from "./duel";
import { USED_LIMIT, answer, begin, isQuestion, reveal, type RunState } from "./duelGame";

const movie = (id: number, year: number): DuelMovie => ({
  id,
  title: `Film ${id}`,
  year,
  rating: 5 + id,
  votes: id * 1000,
  poster: `https://image.tmdb.org/t/p/w780/${id}.jpg`,
});

const pool = [movie(1, 1980), movie(2, 1990), movie(3, 2000), movie(4, 2010)];

const state = (overrides: Partial<RunState> = {}): RunState => ({
  score: 0,
  used: [1, 2],
  question: "older",
  pair: [1, 2],
  over: false,
  ...overrides,
});

describe("duel game", () => {
  it("recognises question names", () => {
    expect(isQuestion("older")).toBe(true);
    expect(isQuestion("toString")).toBe(false);
  });

  it("starts a run without revealing any values", () => {
    const run = begin(pool)!;
    expect(run.score).toBe(0);
    expect(run.over).toBe(false);
    expect(run.used).toEqual(run.pair);
    const round = reveal(pool, run)!;
    expect(round.pair.map((item) => Object.keys(item).sort())).toEqual([
      ["id", "poster", "title"],
      ["id", "poster", "title"],
    ]);
    expect(round.question).toMatch(/^Który film/);
    expect(begin([])).toBeNull();
  });

  it("adds a point and a new pair for a right answer", () => {
    const result = answer(pool, state(), 0)!;
    expect(result.correct).toBe(true);
    expect(result.values).toEqual(["1980", "1990"]);
    expect(result.state.score).toBe(1);
    expect(result.state.over).toBe(false);
    expect(result.state.question).not.toBe("older");
    expect(result.state.used.length).toBe(4);
  });

  it("ends the run on a wrong answer and refuses further answers", () => {
    const result = answer(pool, state({ score: 3 }), 1)!;
    expect(result.correct).toBe(false);
    expect(result.state).toMatchObject({ score: 3, over: true });
    expect(answer(pool, result.state, 0)).toBeNull();
    expect(answer(pool, state(), 2)).toBeNull();
  });

  it("finishes when no new pair can be found and when the movies left the pool", () => {
    const twins = [1, 2].map((id) => ({ ...movie(id, 1990), rating: 7, votes: 10, popularity: id * 100 }));
    const lonely = answer(twins, state({ question: "popularity" }), 1)!;
    expect(lonely.state).toMatchObject({ score: 1, over: true });
    expect(answer([movie(1, 1980)], state(), 0)).toBeNull();
    expect(reveal([movie(1, 1980)], state())).toBeNull();
  });

  it("keeps the list of used movies short", () => {
    const used = Array.from({ length: USED_LIMIT }, (_, index) => 1000 + index);
    expect(answer(pool, state({ used }), 0)!.state.used).toHaveLength(USED_LIMIT);
  });
});
