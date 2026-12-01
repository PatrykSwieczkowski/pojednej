import { describe, expect, it } from "vitest";
import { STORY_COUNT, bannedNames, chatPrompt, cleanClues, plotRequest, readReply } from "./plotPrompt";

const draft = {
  title: "Matrix",
  originalTitle: "The Matrix",
  year: 1999,
  heroes: ["Neo", "Morpheus"],
  story: "Haker Neo odkrywa, że świat jest symulacją. Morpheus daje mu wybór.",
};

describe("plot prompt", () => {
  it("lists the names to avoid and the summary", () => {
    expect(bannedNames(draft)).toEqual(["Matrix", "The Matrix", "Neo", "Morpheus"]);
    expect(bannedNames({ ...draft, originalTitle: null })).toEqual(["Matrix", "Neo", "Morpheus"]);
    expect(bannedNames({ ...draft, originalTitle: "matrix", heroes: ["Neo", " neo "] })).toEqual(["Matrix", "Neo"]);
    expect(plotRequest(draft)).toContain("Film: Matrix (1999)");
    expect(plotRequest({ ...draft, year: null })).toContain("Film: Matrix\n");
    expect(plotRequest(draft)).toContain(draft.story);
  });

  it("asks for plain lines in a chat prompt", () => {
    const prompt = chatPrompt(draft);
    expect(prompt).toContain(`dokładnie ${STORY_COUNT} wskazówki`);
    expect(prompt).toContain("prostą, codzienną polszczyzną");
    expect(prompt).toContain("bez numeracji");
    expect(prompt).toContain("Nazwy, których nie wolno użyć: Matrix, The Matrix, Neo, Morpheus");
  });
});

describe("clue cleanup", () => {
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

  it("reads a pasted reply with numbers, bullets, quotes and empty lines", () => {
    const reply = [
      "1. Młody programista nocami włamuje się do komputerów.",
      "",
      "- Nieznajomy proponuje mu wybór między pigułkami.",
      "• „Świat okazuje się symulacją stworzoną przez maszyny.”",
      "4) Bohater w końcu walczy z agentami w Matrixie.",
    ].join("\r\n");
    expect(readReply(reply, ["Matrix"])).toEqual([
      "Młody programista nocami włamuje się do komputerów.",
      "Nieznajomy proponuje mu wybór między pigułkami.",
      "Świat okazuje się symulacją stworzoną przez maszyny.",
      "Bohater w końcu walczy z agentami w ___.",
    ]);
  });
});
