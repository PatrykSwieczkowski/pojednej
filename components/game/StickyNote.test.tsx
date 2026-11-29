import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StickyNote } from "./StickyNote";

describe("StickyNote", () => {
  it("lists attempts and leaves free lines", () => {
    render(
      <StickyNote
        show="Sesja"
        number={28}
        dateLabel="28 listopada 2026"
        status="playing"
        endedLabel="KONIEC SESJI"
        attempts={[{ kind: "wrong", titleId: "a", label: "Minecraft (2011)" }, { kind: "skip" }]}
      />,
    );
    expect(screen.getByRole("region", { name: "Karteczka: Sesja numer 28" })).toBeInTheDocument();
    expect(screen.getByText("1.")).toBeInTheDocument();
    expect(screen.getByText("Minecraft (2011)")).toBeInTheDocument();
    expect(screen.getByText("Źle:")).toBeInTheDocument();
    expect(screen.getByText("pominięte")).toBeInTheDocument();
    expect(screen.getAllByText("jeszcze wolna")).toHaveLength(4);
    expect(screen.getByText("28 listopada 2026")).toBeInTheDocument();
    expect(screen.queryByText("KONIEC SESJI")).not.toBeInTheDocument();
  });

  it("stamps a won or lost session and shows the countdown", () => {
    const { rerender } = render(
      <StickyNote
        show="Sesja"
        number={3}
        dateLabel=""
        status="won"
        endedLabel="KONIEC SESJI"
        attempts={[{ kind: "correct", titleId: "a", label: "Hades (2020)" }]}
        footer={<p>odliczanie</p>}
      />,
    );
    expect(screen.getByText("WYGRANA")).toBeInTheDocument();
    expect(screen.getByText("Hades (2020)")).toHaveClass("font-bold");
    expect(screen.getByText("odliczanie")).toBeInTheDocument();
    rerender(<StickyNote show="Sesja" number={3} dateLabel="" status="lost" endedLabel="KONIEC SESJI" attempts={[]} />);
    expect(screen.getByText("KONIEC SESJI")).toBeInTheDocument();
  });
});
