import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { EndingProps } from "./Ending";
import { beatPercent } from "./Game";
import { ArcadeEnding, RpgEnding, SaveEnding, gameEndingStyle } from "./GameEndings";


const archive = vi.hoisted(() => ({ rows: undefined as { date: string; number: number }[] | undefined }));

vi.mock("convex/react", () => ({ useQuery: () => archive.rows, useConvex: () => ({}), useMutation: () => vi.fn() }));
vi.mock("@/convex/_generated/api", () => ({ api: { game: { archive: "game:archive" } } }));

const won: EndingProps = {
  mode: "games",
  date: "2026-11-29",
  archive: false,
  status: "won",
  attempts: [
    { kind: "skip" },
    { kind: "wrong", titleId: "x", label: "X" },
    { kind: "correct", titleId: "w", label: "Wiedźmin 3" },
  ],
  result: { title: "Wiedźmin 3: Dziki Gon", year: 2015, poster: null },
  streak: 2,
  next: { href: "/movies", label: "Filmy" },
  beat: 74,
  onClose: () => {},
};

const lost: Partial<EndingProps> = {
  status: "lost",
  attempts: Array.from({ length: 6 }, () => ({ kind: "skip" as const })),
  streak: 0,
  next: undefined,
  beat: null,
};

afterEach(() => {
  archive.rows = undefined;
  vi.useRealTimers();
});

describe("gameEndingStyle", () => {
  it("lets the address pick a style and falls back to the arcade", () => {
    expect(gameEndingStyle("?koniec=automat")).toBe("arcade");
    expect(gameEndingStyle("?koniec=rpg")).toBe("rpg");
    expect(gameEndingStyle("?koniec=zapis")).toBe("save");
    expect(gameEndingStyle("?koniec=cokolwiek")).toBe("arcade");
  });
});

describe("beatPercent", () => {
  it("counts players who needed more attempts or failed", () => {
    expect(beatPercent({ counts: [1, 1, 1, 1, 0, 0, 6], total: 10 }, 2)).toBe(80);
    expect(beatPercent({ counts: [1, 0, 0, 0, 0, 0, 0], total: 1 }, 1)).toBeNull();
    expect(beatPercent(null, 1)).toBeNull();
  });
});

describe("ArcadeEnding", () => {
  it("shows a cleared level with the score, lets the arrows move through the menu and counts down", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    archive.rows = [
      { date: "2026-11-28", number: 28 },
      { date: "2026-11-27", number: 27 },
    ];
    const onClose = vi.fn();
    render(<ArcadeEnding {...won} onClose={onClose} />);
    await act(async () => {
      vi.advanceTimersByTime(10);
    });
    expect(screen.getByRole("dialog", { name: "Brawo!" })).toBeInTheDocument();
    expect(screen.getByText("Poziom ukończony")).toBeInTheDocument();
    expect(screen.getByText("3 / 6")).toBeInTheDocument();
    expect(screen.getByText("2 dni")).toBeInTheDocument();
    expect(screen.getByText("74% graczy")).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveTextContent(/^\d{2}:\d{2}:\d{2}$/);
    const next = screen.getByRole("link", { name: "Graj dalej: Filmy" });
    expect(next).toHaveFocus();
    const menu = screen.getByRole("navigation", { name: "Co dalej" });
    fireEvent.keyDown(menu, { key: "ArrowDown" });
    expect(screen.getByRole("link", { name: "Archiwum (czeka: 2)" })).toHaveFocus();
    fireEvent.keyDown(menu, { key: "ArrowUp" });
    fireEvent.keyDown(menu, { key: "ArrowUp" });
    expect(screen.getByRole("button", { name: "Wróć do zagadki" })).toHaveFocus();
    fireEvent.keyDown(menu, { key: "Enter" });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(screen.getByRole("button", { name: "Wróć do zagadki" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("shows game over without the streak and the beaten players", async () => {
    archive.rows = [];
    render(<ArcadeEnding {...won} {...lost} />);
    expect(screen.getByRole("dialog", { name: "Tym razem nie wyszło" })).toBeInTheDocument();
    expect(screen.getByText("Game over")).toBeInTheDocument();
    expect(screen.getByText("- / 6")).toBeInTheDocument();
    expect(screen.queryByText("Seria")).not.toBeInTheDocument();
    expect(screen.queryByText(/graczy/)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("link", { name: "Archiwum" })).toHaveFocus());
  });
});

describe("RpgEnding", () => {
  it("reports a victory with experience and the streak bar", () => {
    render(<RpgEnding {...won} />);
    expect(screen.getByRole("heading", { name: "Zwycięstwo!" })).toBeInTheDocument();
    expect(screen.getByText("Wiedźmin 3: Dziki Gon")).toBeInTheDocument();
    expect(screen.getByText(/zdobyte doświadczenie: 40 PD/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Seria: 2 dni" })).toBeInTheDocument();
  });

  it("reports a defeat in the archive with the next archive puzzle", () => {
    archive.rows = [
      { date: "2026-11-20", number: 20 },
      { date: "2026-11-19", number: 19 },
    ];
    render(<RpgEnding {...won} {...lost} archive date="2026-11-20" result={null} />);
    expect(screen.getByRole("heading", { name: "Porażka..." })).toBeInTheDocument();
    expect(screen.getByText("Próby: 6/6")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Następna z archiwum: #19" })).toHaveAttribute("href", "/archive/games/19");
  });
});

describe("SaveEnding", () => {
  it("saves today's slot and offers empty archive slots", () => {
    archive.rows = [
      { date: "2026-11-28", number: 28 },
      { date: "2026-11-27", number: 27 },
      { date: "2026-11-26", number: 26 },
      { date: "2026-11-25", number: 25 },
    ];
    render(<SaveEnding {...won} />);
    expect(screen.getByText("#29")).toBeInTheDocument();
    expect(screen.getByText("2015, trafione w 3. próbie")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Pusty slot/ })).toHaveLength(3);
    expect(screen.getByRole("link", { name: /#28/ })).toHaveAttribute("href", "/archive/games/28");
    expect(screen.getByRole("link", { name: "Całe archiwum" })).toHaveAttribute("href", "/archive/games");
  });

  it("in the archive points to the next archive puzzle while the answer loads", () => {
    archive.rows = [{ date: "2026-11-19", number: 19 }];
    render(<SaveEnding {...won} {...lost} archive date="2026-11-20" result={undefined} />);
    expect(screen.getByText("Wczytywanie")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Następna z archiwum: #19" })).toBeInTheDocument();
  });
});
