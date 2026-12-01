import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ClaudeClues } from "./ClaudeClues";

const draft = {
  title: "Matrix",
  originalTitle: null,
  year: 1999,
  heroes: ["Neo"],
  story: "Haker odkrywa, że świat jest symulacją.",
};

describe("ClaudeClues", () => {
  it("copies the prompt and inserts four pasted clues", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const onInsert = vi.fn();
    render(<ClaudeClues draft={draft} onInsert={onInsert} />);
    expect(screen.getByRole("link", { name: "Otwórz claude.ai" })).toHaveAttribute("href", "https://claude.ai/new");
    expect(screen.getByRole("button", { name: "Wstaw wskazówki" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Kopiuj polecenie dla Claude" }));
    expect(writeText.mock.calls[0][0]).toContain("Nazwy, których nie wolno użyć: Matrix, Neo");
    expect(screen.getByRole("status")).toHaveTextContent("Skopiowano");

    await user.type(screen.getByLabelText("Odpowiedź Claude"), "Tylko jedna wskazówka o hakerze.");
    await user.click(screen.getByRole("button", { name: "Wstaw wskazówki" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Rozpoznano 1.");
    expect(onInsert).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText("Odpowiedź Claude"));
    await user.type(
      screen.getByLabelText("Odpowiedź Claude"),
      "Pierwsza wskazówka o hakerze.{enter}Druga wskazówka o pigułkach.{enter}Trzecia o maszynach i ludziach.{enter}Czwarta o walce z Matrixem.",
    );
    await user.click(screen.getByRole("button", { name: "Wstaw wskazówki" }));
    expect(onInsert).toHaveBeenCalledWith([
      "Pierwsza wskazówka o hakerze.",
      "Druga wskazówka o pigułkach.",
      "Trzecia o maszynach i ludziach.",
      "Czwarta o walce z ___.",
    ]);
    expect(screen.getByLabelText("Odpowiedź Claude")).toHaveValue("");
  });

  it("explains when the browser blocks copying", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("blocked"));
    render(<ClaudeClues draft={draft} onInsert={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Kopiuj polecenie dla Claude" }));
    expect(screen.getByRole("alert")).toHaveTextContent("nie pozwoliła skopiować");
  });
});
