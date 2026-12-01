import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { TitleEntry } from "@/lib/search";
import { GuessInput } from "./GuessInput";

const titles: TitleEntry[] = [
  { id: "a", title: "Matrix", originalTitle: "The Matrix", year: 1999 },
  { id: "b", title: "Matrix Reaktywacja", originalTitle: "The Matrix Reloaded", year: 2003 },
  { id: "c", title: "Miś", year: 1981 },
  { id: "d", title: "Wiedźmin 3: Dziki Gon", originalTitle: "The Witcher 3: Wild Hunt", year: 2015, platform: "PC" },
];

function setup(props: Partial<Parameters<typeof GuessInput>[0]> = {}) {
  const onGuess = vi.fn();
  const onSkip = vi.fn();
  render(
    <GuessInput
      titles={titles}
      placeholder="Wpisz tytuł filmu"
      disabled={false}
      excluded={new Set()}
      shakeKey={0}
      onGuess={onGuess}
      onSkip={onSkip}
      {...props}
    />,
  );
  return { onGuess, onSkip, input: screen.getByRole("combobox"), user: userEvent.setup() };
}

describe("GuessInput", () => {
  it("can work without a skip button", async () => {
    const { user } = setup({ onSkip: undefined });
    expect(screen.queryByRole("button", { name: "Pomiń kadr" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Zgadnij" }));
    expect(screen.getByRole("status")).toHaveTextContent("Wpisz tytuł filmu.");
  });

  it("suggests titles without Polish characters and submits with the keyboard", async () => {
    const { input, onGuess, user } = setup();
    await user.type(input, "wiedzmin");
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /Wiedźmin 3/ })).toHaveTextContent("The Witcher 3: Wild Hunt, PC");
    await user.keyboard("{Enter}");
    expect(input).toHaveValue("Wiedźmin 3: Dziki Gon (2015)");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await user.keyboard("{Enter}");
    expect(onGuess).toHaveBeenCalledWith(titles[3]);
    expect(input).toHaveValue("");
  });

  it("moves through suggestions with arrow keys", async () => {
    const { input, onGuess, user } = setup();
    await user.type(input, "matrix");
    expect(input).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{ArrowDown}");
    expect(screen.getAllByRole("option")[1]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowUp}{ArrowUp}");
    expect(screen.getAllByRole("option")[1]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Enter}");
    await user.click(screen.getByRole("button", { name: "Zgadnij" }));
    expect(onGuess).toHaveBeenCalledWith(titles[1]);
  });

  it("chooses a suggestion with the mouse and closes the list with Escape", async () => {
    const { input, user } = setup();
    await user.type(input, "mi");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await user.type(input, "s");
    await user.hover(screen.getByRole("option", { name: /Miś/ }));
    await user.click(screen.getByRole("option", { name: /Miś/ }));
    expect(input).toHaveValue("Miś (1981)");
  });

  it("accepts an exact title typed without choosing it", async () => {
    const { input, onGuess, user } = setup();
    await user.type(input, "Matrix");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Zgadnij" }));
    expect(onGuess).toHaveBeenCalledWith(titles[0]);
  });

  it("explains what to do when nothing was chosen", async () => {
    const { input, onGuess, user } = setup();
    await user.click(screen.getByRole("button", { name: "Zgadnij" }));
    expect(screen.getByText("Wpisz tytuł albo pomiń kadr.")).toBeInTheDocument();
    await user.type(input, "zzzz");
    await user.keyboard("{Enter}");
    expect(screen.getByText("Wybierz tytuł z listy podpowiedzi.")).toBeInTheDocument();
    expect(onGuess).not.toHaveBeenCalled();
  });

  it("hides titles that were already guessed", async () => {
    const { input, onGuess, user } = setup({ excluded: new Set(["a"]) });
    await user.type(input, "matrix");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    await user.keyboard("{Escape}");
    await user.clear(input);
    await user.type(input, "Matrix{Escape}");
    await user.click(screen.getByRole("button", { name: "Zgadnij" }));
    expect(onGuess).not.toHaveBeenCalled();
  });

  it("skips a frame", async () => {
    const { input, onSkip, user } = setup();
    await user.type(input, "mi");
    await user.click(screen.getByRole("button", { name: "Pomiń kadr" }));
    expect(onSkip).toHaveBeenCalled();
    expect(input).toHaveValue("");
  });

  it("waits for titles and blocks input while disabled", async () => {
    const { input, onSkip, user } = setup({ titles: undefined, disabled: true });
    expect(input).toHaveAttribute("placeholder", "Wczytuję tytuły");
    expect(input).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Pomiń kadr" }));
    expect(onSkip).not.toHaveBeenCalled();
  });

  it("shakes after a wrong answer", () => {
    setup({ shakeKey: 2 });
    expect(screen.getByRole("combobox").parentElement).toHaveClass("animate-shake");
  });
});
