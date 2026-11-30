import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

export const PLOT_MODEL = "claude-opus-5-5";
export const STORY_COUNT = 4;
const CLUE_LIMIT = 100;
const SOURCE_LIMIT = 12000;

const Clues = z.object({ clues: z.array(z.string()) });

export type PlotDraft = {
  title: string;
  originalTitle?: string | null;
  year: number | null;
  heroes: string[];
  story: string;
};

const SYSTEM = `Piszesz wskazówki do polskiej gry, w której gracze zgadują film po fabule.
Dostajesz streszczenie fabuły filmu. Napisz dokładnie ${STORY_COUNT} wskazówki o tym, co dzieje się w filmie.

Zasady:
- Pisz prostą, codzienną polszczyzną, jak do znajomego. Krótkie zdania, bez trudnych słów i bez wtrąceń.
- Każda wskazówka to jedno zdanie, najwyżej ${CLUE_LIMIT} znaków.
- Kolejność od ogółu do szczegółu: pierwsza opisuje punkt wyjścia historii tak, żeby pasowała do kilku filmów, ostatnia mówi o najbardziej charakterystycznej scenie lub zwrocie akcji.
- Nie podawaj tytułu, imion i nazwisk postaci, nazw miast, planet, firm ani innych nazw własnych. Zamiast imienia pisz, kim jest postać, na przykład „młody haker” albo „jego przyjaciółka”.
- Nie podawaj nazwisk aktorów ani reżysera i nie pisz, z jakiego roku jest film.
- Opieraj się tylko na podanym streszczeniu, niczego nie dopisuj.`;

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

export async function writePlotClues(draft: PlotDraft, client = new Anthropic({ timeout: 45_000, maxRetries: 1 })) {
  const names = [draft.title, draft.originalTitle ?? "", ...draft.heroes].filter(Boolean);
  const response = await client.beta.messages.parse({
    model: PLOT_MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(Clues) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: `Film: ${draft.title}${draft.year ? ` (${draft.year})` : ""}
Nazwy, których nie wolno użyć: ${names.join(", ")}

Streszczenie:
${draft.story.slice(0, SOURCE_LIMIT)}`,
      },
    ],
  });
  if (response.stop_reason === "refusal" || !response.parsed_output) return null;
  const clues = cleanClues(response.parsed_output.clues, names);
  return clues.length === STORY_COUNT ? clues : null;
}
