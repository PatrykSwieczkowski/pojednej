import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Corkboard } from "./Corkboard";

describe("Corkboard", () => {
  it("pins attempts as notes and leaves free spots", () => {
    render(
      <Corkboard
        show="Sesja"
        number={28}
        dateLabel="28 listopada 2026"
        status="playing"
        endedLabel="KONIEC SESJI"
        attempts={[{ kind: "wrong", titleId: "a", label: "Minecraft (2011)" }, { kind: "skip" }]}
      />,
    );
    expect(screen.getByRole("region", { name: "Tablica: Sesja numer 28" })).toBeInTheDocument();
    expect(screen.getByText("Próba 1")).toBeInTheDocument();
    expect(screen.getByText("Minecraft (2011)")).toBeInTheDocument();
    expect(screen.getByText("Źle:")).toBeInTheDocument();
    expect(screen.getByText("pominięte")).toBeInTheDocument();
    expect(screen.getAllByText("jeszcze wolna")).toHaveLength(4);
    expect(screen.queryByText("wolne miejsce")).not.toBeInTheDocument();
    expect(screen.queryByText("KONIEC SESJI")).not.toBeInTheDocument();
  });

  it("puts a sticker on a won or lost session and shows the countdown", () => {
    const { rerender } = render(
      <Corkboard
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
    rerender(<Corkboard show="Sesja" number={3} dateLabel="" status="lost" endedLabel="KONIEC SESJI" attempts={[]} />);
    expect(screen.getByText("KONIEC SESJI")).toBeInTheDocument();
  });
});
