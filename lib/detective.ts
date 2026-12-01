export const DETECTIVE_ATTEMPTS = 8;
const CLOSE_YEARS = 5;
const SAME_MONEY = 0.1;
const CLOSE_MONEY = 0.5;

export type MovieFacts = {
  id: number;
  title: string;
  year: number | null;
  poster: string | null;
  genres: string[];
  countries: string[];
  directors: string[];
  cast: { id: number; name: string }[];
  revenue: number | null;
};

export type Mark = "match" | "close" | "partial" | "none" | "unknown";
export type Direction = "up" | "down" | null;

export type Feedback = {
  year: { value: number | null; mark: Mark; direction: Direction };
  genres: { value: string[]; shared: string[]; mark: Mark };
  countries: { value: string[]; shared: string[]; mark: Mark };
  directors: { value: string[]; shared: string[]; mark: Mark };
  cast: { shared: string[]; mark: Mark };
  revenue: { value: number | null; mark: Mark; direction: Direction };
};

export type DetectiveGuess = {
  titleId: string;
  title: string;
  year: number | null;
  poster: string | null;
  correct: boolean;
  feedback: Feedback;
};

export type DetectiveAnswer = { title: string; year: number | null; poster: string | null; facts: MovieFacts };

export const CLUE_KEYS = ["year", "genres", "countries", "directors", "cast", "revenue"] as const;

function overlap(guess: string[], answer: string[]) {
  const wanted = new Set(answer.map((item) => item.toLowerCase()));
  const shared = guess.filter((item) => wanted.has(item.toLowerCase()));
  const same = shared.length === guess.length && shared.length === answer.length && shared.length > 0;
  const mark: Mark = !guess.length || !answer.length ? "unknown" : same ? "match" : shared.length ? "partial" : "none";
  return { value: guess, shared, mark };
}

function direction(guess: number, answer: number): Direction {
  if (answer > guess) return "up";
  if (answer < guess) return "down";
  return null;
}

function compareYear(guess: number | null, answer: number | null): Feedback["year"] {
  if (guess === null || answer === null) return { value: guess, mark: "unknown", direction: null };
  const gap = Math.abs(guess - answer);
  return {
    value: guess,
    mark: gap === 0 ? "match" : gap <= CLOSE_YEARS ? "close" : "none",
    direction: direction(guess, answer),
  };
}

function compareRevenue(guess: number | null, answer: number | null): Feedback["revenue"] {
  if (!guess || !answer) return { value: guess, mark: "unknown", direction: null };
  const gap = Math.abs(guess - answer) / Math.max(guess, answer);
  return {
    value: guess,
    mark: gap <= SAME_MONEY ? "match" : gap <= CLOSE_MONEY ? "close" : "none",
    direction: gap <= SAME_MONEY ? null : direction(guess, answer),
  };
}

export function compareMovies(guess: MovieFacts, answer: MovieFacts): Feedback {
  const actors = new Set(answer.cast.map((person) => person.id));
  const shared = guess.cast.filter((person) => actors.has(person.id)).map((person) => person.name);
  return {
    year: compareYear(guess.year, answer.year),
    genres: overlap(guess.genres, answer.genres),
    countries: overlap(guess.countries, answer.countries),
    directors: overlap(guess.directors, answer.directors),
    cast: { shared, mark: !guess.cast.length || !answer.cast.length ? "unknown" : shared.length ? "partial" : "none" },
    revenue: compareRevenue(guess.revenue, answer.revenue),
  };
}

export function solvedFeedback(answer: MovieFacts): Feedback {
  return {
    year: { value: answer.year, mark: "match", direction: null },
    genres: { value: answer.genres, shared: answer.genres, mark: "match" },
    countries: { value: answer.countries, shared: answer.countries, mark: "match" },
    directors: { value: answer.directors, shared: answer.directors, mark: "match" },
    cast: { shared: answer.cast.slice(0, 3).map((person) => person.name), mark: "match" },
    revenue: { value: answer.revenue, mark: "match", direction: null },
  };
}

export function money(value: number | null) {
  if (!value) return "brak danych";
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2).replace(".", ",")} mld $`;
  if (value >= 1_000_000) return `${Math.round(value / 1_000_000)} mln $`;
  return `${Math.round(value / 1000)} tys. $`;
}

const SQUARE: Record<Mark, string> = {
  match: "🟩",
  close: "🟨",
  partial: "🟨",
  none: "⬛",
  unknown: "⬜",
};

export function detectiveShare(number: number, guesses: DetectiveGuess[], won: boolean) {
  const score = won ? `${guesses.length}/${DETECTIVE_ATTEMPTS}` : `X/${DETECTIVE_ATTEMPTS}`;
  const rows = guesses.map((guess) => CLUE_KEYS.map((key) => SQUARE[guess.feedback[key].mark]).join(""));
  return [`pojednej.com 🕵️ Detektyw #${number} ${score}`, ...rows].join("\n");
}

export function dayIndex(date: string, size: number) {
  let hash = 2166136261;
  for (const char of `detektyw:${date}`) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return size ? (hash >>> 0) % size : 0;
}
