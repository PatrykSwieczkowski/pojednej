export type TitleMode = "movies" | "games" | "music";
export type Mode = TitleMode | "cast" | "plot";

export type TitleEntry = {
  id: string;
  title: string;
  originalTitle?: string;
  englishTitle?: string;
  englishPoster?: string;
  year: number;
  platform?: string;
  artist?: string;
};

type IndexedTitle = {
  entry: TitleEntry;
  variants: { text: string; words: string[] }[];
};

const SPECIAL_LETTERS: Record<string, string> = {
  ł: "l",
  ß: "ss",
  æ: "ae",
  œ: "oe",
  ø: "o",
  đ: "d",
  "&": " and ",
};

export function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[łßæœøđ&]/g, (letter) => SPECIAL_LETTERS[letter])
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function editDistance(a: string, b: string, limit = Infinity) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let previousPrevious: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, previousPrevious[j - 2] + 1);
      }
      current.push(value);
      rowMin = Math.min(rowMin, value);
    }
    if (rowMin > limit) return limit + 1;
    previousPrevious = previous;
    previous = current;
  }
  return previous[b.length];
}

function tolerance(length: number) {
  if (length <= 3) return 0;
  if (length <= 6) return 1;
  return 2;
}

function wordScore(queryWord: string, word: string, isLastQueryWord: boolean) {
  if (word === queryWord) return 10;
  if (isLastQueryWord && word.startsWith(queryWord)) return 8;
  const allowed = tolerance(queryWord.length);
  if (allowed === 0) return 0;
  const target = isLastQueryWord && word.length > queryWord.length ? word.slice(0, queryWord.length) : word;
  const distance = editDistance(queryWord, target, allowed);
  return distance <= allowed ? 6 - distance * 2 : 0;
}

export function createIndex(entries: TitleEntry[]): IndexedTitle[] {
  return entries.map((entry) => {
    const texts = [
      entry.title,
      entry.originalTitle,
      entry.englishTitle,
      entry.artist ? `${entry.title} ${entry.artist}` : undefined,
    ].filter((text, index, all): text is string => Boolean(text) && all.indexOf(text) === index);
    return {
      entry,
      variants: texts.map((text) => {
        const normalized = normalize(text);
        return { text: normalized, words: normalized.split(" ").filter(Boolean) };
      }),
    };
  });
}

function scoreVariant(queryText: string, queryWords: string[], variant: IndexedTitle["variants"][number]) {
  if (variant.text === queryText) return 1000;
  if (variant.text.startsWith(queryText)) return 500 - variant.text.length;
  let total = 0;
  const used = new Set<number>();
  for (let q = 0; q < queryWords.length; q++) {
    let best = 0;
    let bestIndex = -1;
    for (let w = 0; w < variant.words.length; w++) {
      if (used.has(w)) continue;
      const score = wordScore(queryWords[q], variant.words[w], q === queryWords.length - 1);
      if (score > best) {
        best = score;
        bestIndex = w;
      }
    }
    if (best === 0) return 0;
    used.add(bestIndex);
    total += best;
  }
  const coverage = queryText.length / variant.text.length;
  return total * 10 + Math.round(coverage * 20);
}

export function search(index: IndexedTitle[], query: string, limit = 8): TitleEntry[] {
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) return [];
  const allWords = normalizedQuery.split(" ");
  const yearWord = allWords.find((word) => /^(18|19|20)\d{2}$/.test(word));
  const queryWords = allWords.filter((word) => word !== yearWord);
  const queryText = queryWords.join(" ");
  if (!queryText) return [];

  const results: { entry: TitleEntry; score: number }[] = [];
  for (const item of index) {
    if (yearWord && String(item.entry.year) !== yearWord) continue;
    let best = 0;
    for (const variant of item.variants) {
      best = Math.max(best, scoreVariant(queryText, queryWords, variant));
    }
    if (best > 0) results.push({ entry: item.entry, score: best });
  }

  return results
    .sort(
      (a, b) => b.score - a.score || b.entry.year - a.entry.year || a.entry.title.localeCompare(b.entry.title, "pl"),
    )
    .slice(0, limit)
    .map((result) => result.entry);
}

export function formatTitle(entry: TitleEntry, locale: "pl" | "en" = "pl") {
  const title = locale === "en" ? (entry.englishTitle ?? entry.title) : entry.title;
  if (entry.artist) return `${title} (${entry.artist}, ${entry.year})`;
  return `${title} (${entry.year})`;
}
