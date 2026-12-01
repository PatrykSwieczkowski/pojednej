import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { PLOT_RULES, STORY_COUNT, bannedNames, cleanClues, plotRequest, type PlotDraft } from "./plotPrompt";

export const PLOT_MODEL = "claude-opus-5-5";

const Clues = z.object({ clues: z.array(z.string()) });

export async function writePlotClues(draft: PlotDraft, client = new Anthropic({ timeout: 45_000, maxRetries: 1 })) {
  const response = await client.beta.messages.parse({
    model: PLOT_MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(Clues) },
    system: PLOT_RULES,
    messages: [{ role: "user", content: plotRequest(draft) }],
  });
  if (response.stop_reason === "refusal" || !response.parsed_output) return null;
  const clues = cleanClues(response.parsed_output.clues, bannedNames(draft));
  return clues.length === STORY_COUNT ? clues : null;
}
