import { act, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Celebration } from "./Celebration";

describe("Celebration", () => {
  it("throws confetti for a moment and then clears it", () => {
    vi.useFakeTimers();
    const { container } = render(<Celebration duration={1000} />);
    expect(container.querySelectorAll(".celebration span")).toHaveLength(32);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(container).toBeEmptyDOMElement();
    vi.useRealTimers();
  });
});
