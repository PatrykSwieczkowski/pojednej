import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Credits } from "./Credits";

describe("Credits", () => {
  it("rolls the revealed roles like end credits and covers the rest", () => {
    const { container } = render(
      <Credits
        kind="cast"
        lines={["Joe Pantoliano jako Cypher", "Gloria Foster", "Keanu Reeves jako Neo"]}
        revealed={2}
      />,
    );
    expect(container.querySelector(".credits-heading")).toHaveTextContent("Obsada");
    expect(screen.getByText(/odsłonięte role: 2 z 6/)).toBeInTheDocument();
    expect(screen.getByText("Cypher")).toHaveClass("credits-role");
    expect(screen.getByText("Joe Pantoliano")).toHaveClass("credits-actor");
    expect(screen.getByText("Gloria Foster")).toHaveClass("credits-actor", "is-solo");
    expect(screen.getByText("Gloria Foster").closest("li")).toHaveClass("is-new");
    expect(screen.queryByText("Neo")).not.toBeInTheDocument();
    expect(screen.getAllByText("jeszcze zakryte")).toHaveLength(4);
    expect(container.querySelector("figure")).toHaveAttribute("data-count", "2");
  });

  it("types plot clues with bold labels and scrolls to the newest one", () => {
    const scroll = { height: 500, client: 100 };
    Object.defineProperty(HTMLElement.prototype, "scrollHeight", { configurable: true, get: () => scroll.height });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => scroll.client });
    const lines = ["Gatunek: dramat", "Bez etykiety tutaj", "Etykieta zdecydowanie zbyt długa jak na etykietę: x"];
    const { container } = render(<Credits kind="plot" lines={lines} revealed={6} />);
    expect(container.querySelector(".credits-heading")).toHaveTextContent("Fabuła");
    expect(screen.getByText("Gatunek:").tagName).toBe("B");
    expect(screen.getByText("Bez etykiety tutaj").tagName).toBe("LI");
    expect(container.querySelectorAll("b")).toHaveLength(1);
    expect(container.querySelector("figure")!.scrollTop).toBe(500);
    delete (HTMLElement.prototype as { scrollHeight?: number }).scrollHeight;
    delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
  });
});

describe("Credits fitting", () => {
  function fakeLayout(height: (fit: number) => number, client = 300) {
    Object.defineProperty(HTMLElement.prototype, "scrollHeight", {
      configurable: true,
      get(this: HTMLElement) {
        return height(Number(this.style.getPropertyValue("--fit") || 1));
      },
    });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, get: () => client });
  }

  afterEach(() => {
    delete (HTMLElement.prototype as { scrollHeight?: number }).scrollHeight;
    delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight;
    vi.unstubAllGlobals();
  });

  it("shrinks the text until every clue fits on the page", () => {
    fakeLayout((fit) => Math.round(400 * fit));
    const { container } = render(<Credits kind="plot" lines={["A", "B", "C"]} revealed={3} total={7} />);
    const figure = container.querySelector("figure")!;
    expect(figure.style.getPropertyValue("--fit")).toBe("0.75");
    expect(figure.scrollTop).toBe(0);
  });

  it("stops shrinking when it does not help and fits again on resize", async () => {
    let callback: () => void = () => {};
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(next: () => void) {
          callback = next;
        }
        observe = observe;
        disconnect = disconnect;
      },
    );
    let height = () => 500;
    fakeLayout((fit) => height() * (fit > 0 ? 1 : 1));
    const { container, unmount } = render(<Credits kind="plot" lines={["A"]} revealed={1} total={7} />);
    const figure = container.querySelector("figure")!;
    expect(figure.style.getPropertyValue("--fit")).toBe("1");
    expect(observe).toHaveBeenCalledTimes(1);
    height = () => 200;
    callback();
    expect(figure.style.getPropertyValue("--fit")).toBe("1");
    await new Promise((resolve) => setTimeout(resolve, 100));
    unmount();
    callback();
    expect(disconnect).toHaveBeenCalled();
  });

  it("works without ResizeObserver and font loading", () => {
    vi.stubGlobal("ResizeObserver", undefined);
    fakeLayout(() => 100);
    const { unmount } = render(<Credits kind="cast" lines={["A"]} revealed={1} />);
    unmount();
  });
});
