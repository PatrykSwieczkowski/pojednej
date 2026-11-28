import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CinemaHall, CinemaRows } from "./CinemaHall";

describe("CinemaHall", () => {
  it("puts the frame on the screen, the strip below and the ticket in hand", () => {
    const { container, rerender } = render(
      <CinemaHall lights="dim" screen={<p>kadr</p>} strip={<p>numery</p>} ticket={<p>bilet</p>} />,
    );
    const hall = screen.getByRole("region", { name: "Sala kinowa" });
    expect(hall).toHaveAttribute("data-lights", "dim");
    expect(container.querySelector(".cinema-screen")).toHaveTextContent("kadr");
    expect(container.querySelector(".cinema-strip")).toHaveTextContent("numery");
    expect(container.querySelector(".cinema-ticket")).toHaveTextContent("bilet");
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThanOrEqual(5);
    rerender(<CinemaHall lights="up" screen={null} strip={null} ticket={null} />);
    expect(hall).toHaveAttribute("data-lights", "up");
  });

  it("draws rows of seats with a few people in the audience", () => {
    const { container } = render(<CinemaRows />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg.querySelectorAll("circle").length).toBe(10);
    expect(svg.querySelectorAll("rect").length).toBeGreaterThan(80);
  });
});
