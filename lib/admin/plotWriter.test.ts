import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import { PLOT_MODEL, STORY_COUNT, cleanClues, writePlotClues } from "./plotWriter";

const draft = {
  title: "Matrix",
  originalTitle: "The Matrix",
  year: 1999,
  heroes: ["Neo", "Morpheus"],
  story: "Haker Neo odkrywa, że świat jest symulacją. Morpheus daje mu wybór.",
};

function fakeClient(reply: { stop_reason?: string; parsed_output: { clues: string[] } | null }) {
  const parse = vi.fn().mockResolvedValue({ stop_reason: "end_turn", ...reply });
  return { client: { beta: { messages: { parse } } } as unknown as Anthropic, parse };
}

const clues = [
  "Młody programista nocami włamuje się do cudzych komputerów.",
  "Tajemniczy nieznajomy proponuje mu wybór między dwiema pigułkami.",
  "Okazuje się, że ludzie żyją w świecie stworzonym przez maszyny.",
  "Bohater uczy się zatrzymywać kule w locie.",
];

describe("cleanClues", () => {
  it("trims the text, drops broken clues and covers names that slipped through", () => {
    expect(
      cleanClues(
        ["  Morfeusz   spotyka Neo w hotelu.  ", "Za krótko", "Haker z Matrixa ucieka agentom."],
        ["Matrix", "Morpheus", "Neo"],
      ),
    ).toEqual(["Morfeusz spotyka Neo w hotelu.", "Haker z ___ ucieka agentom."]);
    expect(cleanClues(["Bohater Morpheusa i Morpheus walczą razem z resztą."], ["Morpheus"])).toEqual([
      "Bohater ___ i ___ walczą razem z resztą.",
    ]);
  });
});

describe("writePlotClues", () => {
  it("asks Claude for simple clues with structured output and a refusal fallback", async () => {
    const { client, parse } = fakeClient({ parsed_output: { clues } });
    expect(await writePlotClues(draft, client)).toEqual(clues);
    const request = parse.mock.calls[0][0];
    expect(request).toMatchObject({
      model: PLOT_MODEL,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium" },
    });
    expect(request.output_config.format).toBeDefined();
    expect(request.system).toContain(`dokładnie ${STORY_COUNT} wskazówki`);
    expect(request.system).toContain("prostą, codzienną polszczyzną");
    expect(request.messages[0].content).toContain("Film: Matrix (1999)");
    expect(request.messages[0].content).toContain("Matrix, The Matrix, Neo, Morpheus");
    expect(request.messages[0].content).toContain(draft.story);
  });

  it("gives up when Claude refuses, returns nothing or the wrong number of clues", async () => {
    expect(
      await writePlotClues(draft, fakeClient({ stop_reason: "refusal", parsed_output: { clues } }).client),
    ).toBeNull();
    expect(await writePlotClues(draft, fakeClient({ parsed_output: null }).client)).toBeNull();
    expect(await writePlotClues(draft, fakeClient({ parsed_output: { clues: clues.slice(0, 3) } }).client)).toBeNull();
    const { client, parse } = fakeClient({ parsed_output: { clues } });
    await writePlotClues({ ...draft, year: null, originalTitle: null }, client);
    expect(parse.mock.calls[0][0].messages[0].content).toContain("Film: Matrix\n");
  });
});
