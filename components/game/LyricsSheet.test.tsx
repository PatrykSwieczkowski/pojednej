import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CinemaHall, SCENES } from "./CinemaHall";
import { LyricsSheet } from "./LyricsSheet";

describe("LyricsSheet", () => {
  it("shows only the revealed lines and keeps the rest covered", () => {
    render(<LyricsSheet lines={["pierwsza", "druga", "trzecia"]} revealed={2} />);
    expect(screen.getByText("Tekst piosenki, odsłonięte linijki: 2 z 6")).toBeInTheDocument();
    expect(screen.getByText("druga")).toBeInTheDocument();
    expect(screen.queryByText("trzecia")).not.toBeInTheDocument();
    expect(screen.getAllByText("linijka jeszcze zakryta")).toHaveLength(4);
  });

  it("puts the lyrics on the wall of the music room without a front layer", () => {
    const { container } = render(
      <CinemaHall scene="music" lights="dim" screen={<p>tekst</p>} strip={null} ticket={null} />,
    );
    expect(screen.getByRole("region", { name: "Pokój z gramofonem" })).toHaveAttribute("data-scene", "music");
    const images = Array.from(container.querySelectorAll(".cinema-scene img")).map((img) => img.getAttribute("src"));
    expect(images).toEqual([SCENES.music.back]);
  });
});
