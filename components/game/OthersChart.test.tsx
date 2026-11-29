import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OthersChart, playersLabel } from "./OthersChart";

describe("OthersChart", () => {
  it("shows how many players needed each attempt and marks your own result", () => {
    render(
      <OthersChart
        distribution={{ counts: [1, 2, 1, 0, 0, 0, 0], total: 4, mistake: { title: "Miś", percent: 25 } }}
        mine={1}
      />,
    );
    expect(screen.getByText("Najczęściej mylono z:", { exact: false })).toHaveTextContent("Miś (25%)");
    expect(screen.getByText("Jak poszło innym", { exact: false })).toHaveTextContent("(4 gracze)");
    expect(screen.getByText("W 1. próbie: 25%")).toBeInTheDocument();
    expect(screen.getByText("W 2. próbie: 50%, to Twój wynik")).toBeInTheDocument();
    expect(screen.getByText("Nie trafili: 0%")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(7);
  });

  it("stays hidden until someone has played", () => {
    const { container } = render(<OthersChart distribution={{ counts: [0, 0, 0, 0, 0, 0, 0], total: 0 }} mine={6} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("declines the word for players in Polish", () => {
    expect(playersLabel(1)).toBe("1 gracz");
    expect(playersLabel(3)).toBe("3 gracze");
    expect(playersLabel(12)).toBe("12 graczy");
    expect(playersLabel(22)).toBe("22 gracze");
    expect(playersLabel(25)).toBe("25 graczy");
  });
});
