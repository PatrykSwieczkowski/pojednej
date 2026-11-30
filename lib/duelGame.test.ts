import { describe, expect, it } from "vitest";
import type { DuelMovie } from "./duel";
import { USED_LIMIT, answer, begin, isQuestion, reveal, type RunState, type Slot } from "./duelGame";

const movie = (id: number, year: number): DuelMovie => ({
  id,
  title: `Film ${id}`,
  year,
  rating: 5 + id,
  votes: id * 1000,
  poster: `https://image.tmdb.org/t/p/w780/${id}.jpg`,
});

const pool = [movie(1, 1980), movie(2, 1990), movie(3, 2000), movie(4, 2010)];

const slot = (id: number, value: number): Slot => ({
  id,
  title: `Film ${id}`,
  poster: `/${id}.jpg`,
  value,
  label: String(value),
});

const state = (overrides: Partial<RunState> = {}): RunState => ({
  score: 0,
  used: [1, 2],
  question: "older",
  current: [slot(1, 1980), slot(2, 1990)],
  over: false,
  ...overrides,
});

describe("duel game", () => {
  it("recognises question names", () => {
    expect(isQuestion("older")).toBe(true);
    expect(isQuestion("toString")).toBe(false);
  });

  it("starts a run and shows only titles and posters", () => {
    const run = begin(pool)!;
    expect(run.score).toBe(0);
    expect(run.over).toBe(false);
    expect(run.used).toEqual(run.current.map((item) => item.id));
    expect(run.current[0].label).not.toBe("");
    const round = reveal(run);
    expect(round.pair.map((item) => Object.keys(item).sort())).toEqual([
      ["id", "poster", "title"],
      ["id", "poster", "title"],
    ]);
    expect(round.question).toMatch(/^Który film/);
    expect(begin([])).toBeNull();
  });

  it("judges the stored pair even when the movie list has changed", () => {
    const result = answer([movie(7, 1970), movie(8, 2020)], state(), 0)!;
    expect(result.correct).toBe(true);
    expect(result.values).toEqual(["1980", "1990"]);
    expect(result.state.score).toBe(1);
    expect(result.state.over).toBe(false);
    expect(result.state.question).not.toBe("older");
    expect(result.state.current.map((item) => item.id).sort()).toEqual([7, 8]);
  });

  it("ends the run on a wrong answer and refuses further answers", () => {
    const result = answer(pool, state({ score: 3 }), 1)!;
    expect(result.correct).toBe(false);
    expect(result.state).toMatchObject({ score: 3, over: true });
    expect(answer(pool, result.state, 0)).toBeNull();
    expect(answer(pool, state(), 2)).toBeNull();
  });

  it("finishes when no new pair can be found", () => {
    expect(answer([], state(), 0)!.state).toMatchObject({ score: 1, over: true });
  });

  it("keeps the list of used movies short", () => {
    const used = Array.from({ length: USED_LIMIT }, (_, index) => 1000 + index);
    expect(answer(pool, state({ used }), 0)!.state.used).toHaveLength(USED_LIMIT);
  });
});
