import { QUESTIONS, formatValue, isCorrect, nextRound, type DuelMovie, type DuelQuestion } from "./duel";

export type RunState = {
  score: number;
  used: number[];
  question: DuelQuestion;
  pair: [number, number];
  over: boolean;
};

export type PublicMovie = { id: number; title: string; poster: string };

export type PublicRound = { question: string; pair: [PublicMovie, PublicMovie] };

export type Answer = { state: RunState; correct: boolean; values: [string, string] };

export const USED_LIMIT = 300;

export function isQuestion(value: string): value is DuelQuestion {
  return Object.hasOwn(QUESTIONS, value);
}

function toPublic(movie: DuelMovie): PublicMovie {
  return { id: movie.id, title: movie.title, poster: movie.poster };
}

function find(pool: DuelMovie[], state: RunState) {
  const first = pool.find((movie) => movie.id === state.pair[0]);
  const second = pool.find((movie) => movie.id === state.pair[1]);
  return first && second ? ([first, second] as const) : null;
}

export function begin(pool: DuelMovie[], random = Math.random): RunState | null {
  const round = nextRound(pool, new Set(), random);
  if (!round) return null;
  return {
    score: 0,
    used: round.pair.map((movie) => movie.id),
    question: round.question,
    pair: [round.pair[0].id, round.pair[1].id],
    over: false,
  };
}

export function reveal(pool: DuelMovie[], state: RunState): PublicRound | null {
  const pair = find(pool, state);
  if (!pair) return null;
  return { question: QUESTIONS[state.question].text, pair: [toPublic(pair[0]), toPublic(pair[1])] };
}

export function answer(pool: DuelMovie[], state: RunState, index: number, random = Math.random): Answer | null {
  if (state.over || (index !== 0 && index !== 1)) return null;
  const pair = find(pool, state);
  if (!pair) return null;
  const correct = isCorrect(state.question, pair[index], pair[1 - index]);
  const values: [string, string] = [formatValue(state.question, pair[0]), formatValue(state.question, pair[1])];
  if (!correct) return { state: { ...state, over: true }, correct, values };
  const next = nextRound(pool, new Set(state.used), random, state.question);
  if (!next) return { state: { ...state, score: state.score + 1, over: true }, correct, values };
  return {
    correct,
    values,
    state: {
      score: state.score + 1,
      used: [...state.used, next.pair[0].id, next.pair[1].id].slice(-USED_LIMIT),
      question: next.question,
      pair: [next.pair[0].id, next.pair[1].id],
      over: false,
    },
  };
}
