import { QUESTIONS, formatValue, nextRound, valueOf, type DuelMovie, type DuelQuestion } from "./duel";

export type Slot = {
  id: number;
  title: string;
  englishTitle?: string;
  poster: string;
  englishPoster?: string;
  value: number;
  label: string;
};

export type RunState = {
  score: number;
  used: number[];
  question: DuelQuestion;
  current: [Slot, Slot];
  over: boolean;
};

export type PublicMovie = { id: number; title: string; englishTitle?: string; poster: string; englishPoster?: string };

export type PublicRound = { question: string; pair: [PublicMovie, PublicMovie] };

export type Answer = { state: RunState; correct: boolean; values: [string, string] };

export const USED_LIMIT = 300;

export function isQuestion(value: string): value is DuelQuestion {
  return Object.hasOwn(QUESTIONS, value);
}

function slot(question: DuelQuestion, movie: DuelMovie): Slot {
  return {
    id: movie.id,
    title: movie.title,
    ...(movie.englishTitle ? { englishTitle: movie.englishTitle } : {}),
    poster: movie.poster,
    ...(movie.englishPoster ? { englishPoster: movie.englishPoster } : {}),
    value: valueOf(question, movie) ?? 0,
    label: formatValue(question, movie),
  };
}

function round(pool: DuelMovie[], used: number[], random: () => number, previous?: DuelQuestion) {
  const next = nextRound(pool, new Set(used), random, previous);
  if (!next) return null;
  return {
    question: next.question,
    current: [slot(next.question, next.pair[0]), slot(next.question, next.pair[1])] as [Slot, Slot],
  };
}

export function begin(pool: DuelMovie[], random = Math.random): RunState | null {
  const first = round(pool, [], random);
  if (!first) return null;
  return { score: 0, used: first.current.map((item) => item.id), ...first, over: false };
}

export function reveal(state: RunState): PublicRound {
  const [a, b] = state.current;
  return {
    question: QUESTIONS[state.question].text,
    pair: [
      {
        id: a.id,
        title: a.title,
        ...(a.englishTitle ? { englishTitle: a.englishTitle } : {}),
        poster: a.poster,
        ...(a.englishPoster ? { englishPoster: a.englishPoster } : {}),
      },
      {
        id: b.id,
        title: b.title,
        ...(b.englishTitle ? { englishTitle: b.englishTitle } : {}),
        poster: b.poster,
        ...(b.englishPoster ? { englishPoster: b.englishPoster } : {}),
      },
    ],
  };
}

export function answer(pool: DuelMovie[], state: RunState, index: number, random = Math.random): Answer | null {
  if (state.over || (index !== 0 && index !== 1)) return null;
  const chosen = state.current[index].value;
  const other = state.current[1 - index].value;
  const correct = QUESTIONS[state.question].pick === "higher" ? chosen > other : chosen < other;
  const values: [string, string] = [state.current[0].label, state.current[1].label];
  if (!correct) return { state: { ...state, over: true }, correct, values };
  const next = round(pool, state.used, random, state.question);
  if (!next) return { state: { ...state, score: state.score + 1, over: true }, correct, values };
  return {
    correct,
    values,
    state: {
      score: state.score + 1,
      used: [...state.used, next.current[0].id, next.current[1].id].slice(-USED_LIMIT),
      ...next,
      over: false,
    },
  };
}
