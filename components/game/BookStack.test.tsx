import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BookStack } from "./BookStack";

describe("BookStack", () => {
  it("writes the song number on the top book and each guess on the next ones", () => {
    const { container } = render(
      <BookStack
        show="Utwór"
        number={28}
        dateLabel="28 listopada 2026"
        status="playing"
        endedLabel="KONIEC UTWORU"
        attempts={[{ kind: "wrong", titleId: "a", label: "Wonderwall (Oasis, 1995)" }, { kind: "skip" }]}
      />,
    );
    expect(screen.getByRole("region", { name: "Stos książek: Utwór numer 28" })).toBeInTheDocument();
    expect(screen.getByText("Wonderwall")).toBeInTheDocument();
    expect(screen.getByText("(Oasis, 1995)")).toHaveClass("sr-only");
    expect(screen.getByText("pominięte")).toBeInTheDocument();
    expect(screen.getAllByText("jeszcze wolna")).toHaveLength(4);
    expect(screen.getByText("28 listopada 2026")).toBeInTheDocument();
    expect(screen.queryByText("KONIEC UTWORU")).not.toBeInTheDocument();
    const books = container.querySelectorAll("li");
    expect(books[0]).toHaveAttribute("data-tone", "dark");
    expect(books[0]).toHaveAttribute("title", "Wonderwall (Oasis, 1995)");
    expect(books[1].style.top).toBe(`${(32 / 150) * 100}%`);
  });

  it("stamps a won or lost song", () => {
    const { rerender } = render(
      <BookStack
        show="Utwór"
        number={3}
        dateLabel=""
        status="won"
        endedLabel="KONIEC UTWORU"
        attempts={[{ kind: "correct", titleId: "a", label: "Wonderwall" }]}
      />,
    );
    expect(screen.getByText("WYGRANA")).toBeInTheDocument();
    expect(screen.getByText("Wonderwall")).toHaveClass("font-bold");
    rerender(<BookStack show="Utwór" number={3} dateLabel="" status="lost" endedLabel="KONIEC UTWORU" attempts={[]} />);
    expect(screen.getByText("KONIEC UTWORU")).toBeInTheDocument();
  });
});
