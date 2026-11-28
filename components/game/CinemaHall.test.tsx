import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CinemaHall, HALL_FRONT_IMAGE, HALL_IMAGE } from "./CinemaHall";

describe("CinemaHall", () => {
  it("layers the frame between the hall and the curtains in front of the screen", () => {
    const { container, rerender } = render(
      <CinemaHall lights="dim" screen={<p>kadr</p>} strip={<p>numery</p>} ticket={<p>bilet</p>} />,
    );
    const hall = screen.getByRole("region", { name: "Sala kinowa" });
    expect(hall).toHaveAttribute("data-lights", "dim");
    const scene = container.querySelector(".cinema-scene")!;
    const layers = Array.from(scene.children).map((child) =>
      child.tagName === "IMG" ? child.getAttribute("src") : child.className,
    );
    expect(layers).toEqual([HALL_IMAGE, "cinema-screen", HALL_FRONT_IMAGE, "cinema-lights", "cinema-strip"]);
    expect(container.querySelector(".cinema-screen")).toHaveTextContent("kadr");
    expect(container.querySelector(".cinema-strip")).toHaveTextContent("numery");
    expect(container.querySelector(".cinema-ticket")).toHaveTextContent("bilet");
    for (const image of scene.querySelectorAll("img")) expect(image).toHaveAttribute("alt", "");
    rerender(<CinemaHall lights="up" screen={null} strip={null} ticket={null} />);
    expect(hall).toHaveAttribute("data-lights", "up");
  });
});
