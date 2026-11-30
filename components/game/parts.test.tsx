import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FrameStage } from "./FrameStage";
import { FrameStrip } from "./FrameStrip";
import { ResultPanel } from "./ResultPanel";
import { Ticket } from "./Ticket";

describe("FrameStrip", () => {
  it("lets players return to revealed frames only", async () => {
    const onSelect = vi.fn();
    render(<FrameStrip revealed={3} active={2} onSelect={onSelect} />);
    expect(screen.getByRole("button", { name: "Pokaż kadr 3" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Kadr 4 jeszcze zakryty" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Pokaż kadr 1" }));
    expect(onSelect).toHaveBeenCalledWith(0);
  });
});

describe("FrameStage", () => {
  it("shows only the revealed frame, which cannot be dragged", () => {
    const { container } = render(
      <FrameStage frame={{ url: "http://127.0.0.1:3210/api/storage/a", svg: true }} index={1} alt="Kadr z filmu" />,
    );
    const image = screen.getByAltText("Kadr z filmu, kadr 2 z 6");
    expect(image).toHaveAttribute("draggable", "false");
    expect(container.querySelectorAll("img")).toHaveLength(1);
  });

  it("shows a loading state before the frame arrives", () => {
    render(<FrameStage frame={undefined} index={0} alt="Kadr z filmu" />);
    expect(screen.getByRole("status")).toHaveTextContent("Wczytuję kadr");
  });
});

describe("Ticket", () => {
  it("lists attempts as rows and marks free seats", () => {
    render(
      <Ticket
        show="Seans"
        number={28}
        dateLabel="28 listopada 2026"
        status="playing"
        endedLabel="KONIEC SEANSU"
        attempts={[{ kind: "wrong", titleId: "a", label: "Miś (1981)" }, { kind: "skip" }]}
      />,
    );
    expect(screen.getByText("Seans")).toBeInTheDocument();
    expect(screen.getByText("28 listopada 2026")).toBeInTheDocument();
    expect(screen.getByText("Źle:")).toBeInTheDocument();
    expect(screen.getByText("Miś (1981)")).toBeInTheDocument();
    expect(screen.getByText("pominięte")).toBeInTheDocument();
    expect(screen.getAllByText("wolne miejsce")).toHaveLength(4);
  });

  it("stamps a won and a lost ticket", () => {
    const { rerender } = render(
      <Ticket
        show="Seans"
        number={1}
        dateLabel="1 listopada 2026"
        status="won"
        endedLabel="KONIEC SEANSU"
        attempts={[{ kind: "correct", titleId: "a", label: "Matrix (1999)" }]}
        footer={<p>stopka</p>}
      />,
    );
    expect(screen.getByText("WYGRANA")).toBeInTheDocument();
    expect(screen.getByText("Dobrze:")).toBeInTheDocument();
    expect(screen.getByText("stopka")).toBeInTheDocument();
    rerender(<Ticket show="Sesja" number={1} dateLabel="" status="lost" endedLabel="KONIEC SESJI" attempts={[]} />);
    expect(screen.getByText("KONIEC SESJI")).toBeInTheDocument();
  });
});

describe("ResultPanel", () => {
  const result = {
    title: "Wiedźmin 3: Dziki Gon",
    originalTitle: "The Witcher 3: Wild Hunt",
    year: 2015,
    platform: "PC",
    poster: { url: "http://127.0.0.1:3210/api/storage/p", svg: true },
  };

  it("shows the answer and copies the share text", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    render(
      <ResultPanel
        result={result}
        status="won"
        attemptsUsed={2}
        share="pojednej.com 🎮 #3"
        others={{ counts: [1, 1, 0, 0, 0, 0, 0], total: 2 }}
      />,
    );
    expect(screen.getByText("Trafione w 2. próbie")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Wiedźmin 3: Dziki Gon" })).toBeInTheDocument();
    expect(screen.getByText("2015, The Witcher 3: Wild Hunt, PC")).toBeInTheDocument();
    expect(screen.getByAltText("Plakat: Wiedźmin 3: Dziki Gon")).toBeInTheDocument();
    expect(screen.getByText("W 2. próbie: 50%, to Twój wynik")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Kopiuj wynik" }));
    expect(writeText).toHaveBeenCalledWith("pojednej.com 🎮 #3");
    expect(screen.getByRole("button", { name: "Skopiowano" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "CC BY-SA" })).not.toBeInTheDocument();
  });

  it("credits Wikipedia for a plot summary", () => {
    const source = { label: "Wikipedia: Matrix", url: "https://pl.wikipedia.org/wiki/Matrix" };
    render(<ResultPanel result={{ ...result, source }} status="lost" attemptsUsed={6} share="x" others={null} />);
    expect(screen.getByRole("link", { name: "Wikipedia: Matrix" })).toHaveAttribute("href", source.url);
    expect(screen.getByRole("link", { name: "CC BY-SA" })).toHaveAttribute(
      "href",
      "https://creativecommons.org/licenses/by-sa/4.0/deed.pl",
    );
  });

  it("keeps working when the clipboard is blocked and while the answer loads", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("blocked"));
    render(
      <ResultPanel
        result={undefined}
        status="lost"
        attemptsUsed={6}
        share="x"
        others={{ counts: [0, 0, 0, 0, 0, 0, 2], total: 2 }}
      />,
    );
    expect(screen.getByText("Nie trafili: 100%, to Twój wynik")).toBeInTheDocument();
    expect(screen.getByText("Tym razem się nie udało")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Odsłaniam tytuł");
    await user.click(screen.getByRole("button", { name: "Kopiuj wynik" }));
    expect(screen.getByRole("button", { name: "Kopiuj wynik" })).toBeInTheDocument();
  });

  it("opens the phone share sheet and links to the next puzzle", async () => {
    const user = userEvent.setup();
    const share = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new DOMException("x", "AbortError"));
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    const matchMedia = window.matchMedia;
    window.matchMedia = vi.fn(() => ({ matches: true }) as MediaQueryList);
    render(
      <ResultPanel
        result={result}
        status="won"
        attemptsUsed={1}
        share="wynik"
        next={{ href: "/music", label: "Muzyka" }}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Udostępnij wynik" }));
    await user.click(screen.getByRole("button", { name: "Udostępnij wynik" }));
    expect(share).toHaveBeenCalledWith({ text: "wynik" });
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Następna zagadka: Muzyka" })).toHaveAttribute("href", "/music");
    window.matchMedia = matchMedia;
    Reflect.deleteProperty(navigator, "share");
  });
});
