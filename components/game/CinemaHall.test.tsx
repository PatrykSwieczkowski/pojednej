import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CinemaHall, SCENES } from "./CinemaHall";

describe("CinemaHall", () => {
  it("layers the frame between the hall and the curtains in front of the screen", () => {
    const { container, rerender } = render(
      <CinemaHall lights="dim" screen={<p>kadr</p>} strip={<p>numery</p>} ticket={<p>bilet</p>} />,
    );
    const hall = screen.getByRole("region", { name: "Sala kinowa" });
    expect(hall).toHaveAttribute("data-lights", "dim");
    expect(hall).toHaveAttribute("data-scene", "cinema");
    const scene = container.querySelector(".cinema-scene")!;
    const layers = Array.from(scene.children).map((child) =>
      child.tagName === "IMG" ? child.getAttribute("src") : child.className,
    );
    expect(layers).toEqual([SCENES.cinema.back, "cinema-screen", SCENES.cinema.front, "cinema-lights", "cinema-strip"]);
    expect(container.querySelector(".cinema-screen")).toHaveTextContent("kadr");
    expect(container.querySelector(".cinema-strip")).toHaveTextContent("numery");
    expect(container.querySelector(".cinema-ticket")).toHaveTextContent("bilet");
    for (const image of scene.querySelectorAll("img")) expect(image).toHaveAttribute("alt", "");
    rerender(<CinemaHall lights="up" screen={null} strip={null} ticket={null} />);
    expect(hall).toHaveAttribute("data-lights", "up");
  });

  it("shows game screenshots on an old computer in a gamer's room", () => {
    const { container } = render(
      <CinemaHall scene="room" lights="dim" screen={<p>zrzut</p>} strip={null} ticket={null} />,
    );
    const room = screen.getByRole("region", { name: "Pokój gracza przy starym komputerze" });
    expect(room).toHaveAttribute("data-scene", "room");
    const sources = Array.from(container.querySelectorAll(".cinema-scene img")).map((img) => img.getAttribute("src"));
    expect(sources).toEqual([SCENES.room.back, SCENES.room.front]);
  });
});

describe("CinemaHall notes", () => {
  it("announces a hint next to the sample note", () => {
    render(
      <CinemaHall lights="dim" screen={null} strip={null} ticket={null} note="Przykład" hint="Podpowiedź: lata" />,
    );
    expect(screen.getByText("Przykład")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Podpowiedź: lata");
  });
});
