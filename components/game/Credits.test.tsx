import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Credits } from "./Credits";

describe("Credits", () => {
  it("rolls the revealed names and covers the rest", () => {
    const { container } = render(
      <Credits kind="cast" lines={["Joe Pantoliano", "Gloria Foster", "Keanu"]} revealed={2} />,
    );
    expect(screen.getByText("W rolach głównych")).toBeInTheDocument();
    expect(screen.getByText(/odsłonięte nazwiska: 2 z 6/)).toBeInTheDocument();
    expect(screen.getByText("Joe Pantoliano")).toBeInTheDocument();
    expect(screen.getByText("Gloria Foster").closest("li")).toHaveClass("is-new");
    expect(screen.queryByText("Keanu")).not.toBeInTheDocument();
    expect(screen.getAllByText("jeszcze zakryte")).toHaveLength(4);
    expect(container.querySelector("figure")).toHaveAttribute("data-count", "2");
  });

  it("bolds the label of each plot clue and scrolls to the newest one", () => {
    const scroll = { height: 500, client: 100 };
    Object.defineProperty(HTMLElement.prototype, "scrollHeight", { configurable: true, get: () => scroll.height });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => scroll.client });
    const lines = ["Gatunek: dramat", "Bez etykiety tutaj", "Etykieta zdecydowanie zbyt długa jak na etykietę: x"];
    const { container } = render(<Credits kind="plot" lines={lines} revealed={6} />);
    expect(screen.getByText("Fabuła")).toBeInTheDocument();
    expect(screen.getByText("Gatunek").tagName).toBe("B");
    expect(screen.getByText("Bez etykiety tutaj").tagName).toBe("LI");
    expect(container.querySelectorAll("b")).toHaveLength(1);
    expect(container.querySelector("figure")!.scrollTop).toBe(500);
    delete (HTMLElement.prototype as { scrollHeight?: number }).scrollHeight;
    delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
  });
});
