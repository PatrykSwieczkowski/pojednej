export const STORY_COUNT = 4;
const CLUE_LIMIT = 100;
const SOURCE_LIMIT = 12000;

export type PlotDraft = {
  title: string;
  originalTitle?: string | null;
  year: number | null;
  heroes: string[];
  story: string;
};

export const PLOT_RULES = `Piszesz wskazówki do polskiej gry, w której gracze zgadują film po fabule.
Dostajesz streszczenie fabuły filmu. Napisz dokładnie ${STORY_COUNT} wskazówki o tym, co dzieje się w filmie.

Zasady:
- Pisz prostą, codzienną polszczyzną, jak do znajomego. Krótkie zdania, bez trudnych słów i bez wtrąceń.
- Każda wskazówka to jedno zdanie, najwyżej ${CLUE_LIMIT} znaków.
- Kolejność od ogółu do szczegółu: pierwsza opisuje punkt wyjścia historii tak, żeby pasowała do kilku filmów, ostatnia mówi o najbardziej charakterystycznej scenie lub zwrocie akcji.
- Nie podawaj tytułu, imion i nazwisk postaci, nazw miast, planet, firm ani innych nazw własnych. Zamiast imienia pisz, kim jest postać, na przykład „młody haker” albo „jego przyjaciółka”.
- Nie podawaj nazwisk aktorów ani reżysera i nie pisz, z jakiego roku jest film.
- Opieraj się tylko na podanym streszczeniu, niczego nie dopisuj.`;

export function bannedNames(draft: PlotDraft) {
  const names = [draft.title, draft.originalTitle ?? "", ...draft.heroes].map((name) => name.trim()).filter(Boolean);
  return names.filter(
    (name, index) => names.findIndex((other) => other.toLowerCase() === name.toLowerCase()) === index,
  );
}

export function plotRequest(draft: PlotDraft) {
  return `Film: ${draft.title}${draft.year ? ` (${draft.year})` : ""}
Nazwy, których nie wolno użyć: ${bannedNames(draft).join(", ")}

Streszczenie:
${draft.story.slice(0, SOURCE_LIMIT)}`;
}

export function chatPrompt(draft: PlotDraft) {
  return `${PLOT_RULES}
- Odpowiedz samymi ${STORY_COUNT} wskazówkami, każda w osobnej linii, bez numeracji i bez żadnego innego tekstu.

${plotRequest(draft)}`;
}

export function cleanClues(clues: string[], banned: string[]) {
  const words = banned
    .flatMap((name) => name.split(/[^\p{L}\p{N}]+/u))
    .filter((word) => word.length >= 4)
    .map((word) => word.toLowerCase().slice(0, Math.max(4, word.length - 2)));
  return clues
    .map((clue) => clue.replace(/\s+/g, " ").trim())
    .filter((clue) => clue.length >= 15 && clue.length <= CLUE_LIMIT + 40)
    .map((clue) =>
      clue
        .replace(/[\p{L}\p{N}]+/gu, (word) =>
          words.some((stem) => word.toLowerCase().startsWith(stem)) ? "___" : word,
        )
        .replace(/___(?:[\s-]+___)+/g, "___"),
    );
}

export function readReply(reply: string, banned: string[]) {
  const lines = reply
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        .replace(/^(?:\d+[.)]|[-*•])\s*/u, "")
        .replace(/^["„”]|["„”]$/gu, "")
        .trim(),
    )
    .filter(Boolean);
  return cleanClues(lines, banned);
}
